// Storage for the app: keeps a copy on this device, queues changes made offline and syncs with Supabase.
{
const $=i=>document.getElementById(i),C=window.APP_CONFIG||{};
const get=k=>{try{return localStorage.getItem(k)}catch{return null}},put=(k,v)=>{try{localStorage.setItem(k,v)}catch{}},del=k=>{try{localStorage.removeItem(k)}catch{}};
const sb=C.url&&C.key?supabase.createClient(C.url.trim().replace(/\/+$/,''),C.key.trim()):null;
let uid=null,server={},have=false,subs=[],last=0,problem='',resolveReady;
const ready=new Promise(r=>resolveReady=r);
const cacheKey=()=>'tt:cache:'+uid,qPrefix=()=>'tt:q:'+uid+':';
const queue=()=>{const a=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(qPrefix()))a.push(k)}}catch{}return a.sort().map(k=>({k,...JSON.parse(get(k)||'{}')})).filter(o=>o.op)};
const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
const merge=(a,b)=>{if(!isObj(a)||!isObj(b))return b;const o={...a};for(const k in b)o[k]=k in o?merge(o[k],b[k]):b[k];return o};
const apply=(S,o)=>{if(o.op==='delete')delete S[o.path];else S[o.path]=o.op==='merge'?merge(S[o.path]||{},o.data):o.data};
const view=()=>{const S={...server};queue().forEach(o=>apply(S,o));return S};
const emit=()=>{const S=view();subs.forEach(f=>f(S));status()};

// one sync at a time, also across open tabs
let chain=Promise.resolve(),n=0;
const lock=fn=>navigator.locks?navigator.locks.request('tt-sync',fn):(chain=chain.then(fn,fn));
const offline=e=>!e.code&&(!e.status||e.status>=500)||/fetch|network|load failed/i.test(e.message||'');
async function send(o){
  if(o.op==='delete')return sb.from('docs').delete().eq('path',o.path);
  if(o.op==='merge')return sb.rpc('merge_doc',{p_path:o.path,p_data:o.data});
  return sb.from('docs').upsert({path:o.path,data:o.data,updated_at:new Date().toISOString()},{onConflict:'user_id,path'})}
const sync=()=>uid&&sb?lock(async()=>{
  const {data:{session},error}=await sb.auth.getSession();if(!session){problem=navigator.onLine&&!error?'signin':'offline';return status()}
  for(let q;(q=queue())[0];){const o=q[0],r=await send(o);
    if(r.error){const e={...r.error,message:r.error.message,status:r.status};if(offline(e)){problem='offline';return status()}
      if(e.status===401||/JWT/i.test(e.message)){problem='signin';return status()}
      problem='error:'+e.message;return status()}
    apply(server,o);put(cacheKey(),JSON.stringify(server));del(o.k)}
  const all={};for(let from=0;;from+=1000){const r=await sb.from('docs').select('path,data').order('path').range(from,from+999);
    if(r.error){problem=offline({...r.error,message:r.error.message,status:r.status})?'offline':'error:'+r.error.message;return status()}
    r.data.forEach(d=>all[d.path]=d.data);if(r.data.length<1000)break}
  problem='';last=Date.now();const j=JSON.stringify(all),changed=!have||j!==JSON.stringify(server);server=all;have=true;put(cacheKey(),j);if(changed)emit();else status()
}).catch(()=>{problem='offline';status()}):Promise.resolve();
function push(op,path,data){const v=JSON.stringify({op,path,data}),k=qPrefix()+String(Date.now()).padStart(15,'0')+':'+String(n++).padStart(6,'0')+Math.random().toString(36).slice(2,6);
  try{localStorage.setItem(k,v)}catch{return Promise.reject({code:'quota_exceeded'})}emit();sync();return Promise.resolve()}

// the same small interface the page already uses
const rel=p=>p.split('/lists/')[1],clone=x=>x===undefined?x:JSON.parse(JSON.stringify(x)),meta={fromCache:false};
const mergeOnly=p=>/^(days|settings)\//.test(p); // never replace these whole: another device may have added to them
const snap=(S,p)=>({id:p.split('/').pop(),exists:p in S,data:()=>clone(S[p]),metadata:meta});
const listen=f=>{subs.push(f);if(have)setTimeout(()=>f(view()));return()=>subs=subs.filter(x=>x!==f)};
const db={doc(full){const p=rel(full);return{set:d=>push(mergeOnly(p)?'merge':'set',p,d),update:d=>push('merge',p,d),delete:()=>push('delete',p),onSnapshot:f=>listen(S=>f(snap(S,p)))}},
  collection(full){const c=rel(full)+'/';return{onSnapshot:f=>listen(S=>f({docs:Object.keys(S).filter(k=>k.startsWith(c)).map(k=>snap(S,k)),metadata:meta}))}}};
window.claude={use:async name=>{await ready;return name==='db'?db:name==='user'?{id:async()=>uid}:null}};
window.cloudReady=ready;

// sign-in
const gate=(on,msg='')=>{$('gate').hidden=!on;$('gM').textContent=msg;$('gM').hidden=!msg};
function begin(id){if(uid&&uid!==id){put('tt:user',id);return location.reload()}
  if(!uid){uid=id;put('tt:user',id);const c=get(cacheKey());if(c)try{server=JSON.parse(c);have=true}catch{}resolveReady()}gate(false);sync()}
$('gF').onsubmit=async e=>{e.preventDefault();const b=$('gB');b.disabled=true;gate(true);
  const {data,error}=await sb.auth.signInWithPassword({email:$('gE').value.trim(),password:$('gP').value}).catch(error=>({error}));b.disabled=false;
  if(error)return gate(true,/invalid login/i.test(error.message)?'That email and password don’t match.':/fetch|network|load failed/i.test(error.message)?'Can’t reach the database. Check your connection. If it has been idle for a while, resume the project in Supabase.':error.message);
  $('gP').value='';begin(data.user.id)};
function status(){const q=uid?queue().length:0,w=q?q+(q===1?' change':' changes')+' waiting to sync':'';
  $('sy').textContent=problem==='signin'?'Signed out. Sign in again to sync.':problem==='offline'?'Offline. '+(w||'Showing the copy saved on this device')+'.':problem?'Sync problem: '+problem.slice(6):w?w+'.':last?'Synced at '+new Date(last).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})+'.':'Syncing…';
  $('warn').hidden=!problem;$('warnT').textContent=$('sy').textContent;$('warnB').textContent=problem==='signin'?'Sign in':'Try again'}
$('warnB').onclick=()=>problem==='signin'?gate(true):sync();
$('out').onclick=async()=>{const b=$('out');if(queue().length&&b.dataset.sure!=='1'){b.dataset.sure='1';b.textContent='Unsynced changes will be lost. Sign out anyway?';return}
  queue().forEach(o=>del(o.k));del(cacheKey());del('tt:user');await sb.auth.signOut({scope:'local'}).catch(()=>{});location.reload()};

// backup
$('bk').onclick=async()=>{const name='training-backup-'+new Date().toLocaleDateString('sv')+'.json',f=new File([JSON.stringify({app:'training-and-to-dos',docs:view()},null,1)],name,{type:'application/json'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]}))return navigator.share({files:[f]}).catch(()=>{});
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),9e3)};
$('rs').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;let d;try{d=JSON.parse(await f.text()).docs}catch{}
  const ok=isObj(d)?Object.entries(d).filter(([p,v])=>/^(tasks|training|days|settings)\/[\w.-]{1,150}$/.test(p)&&isObj(v)):[];
  if(!ok.length)return $('rM').textContent='That isn’t a backup from this app.';
  ok.forEach(([p,v])=>push(mergeOnly(p)?'merge':'set',p,v));$('rM').textContent='Added '+ok.length+(ok.length===1?' saved item.':' saved items.')};

// start
if(!sb){gate(true,'Almost there: add your Supabase address and publishable key to config.js.');$('gF').hidden=true}
else{const known=get('tt:user');if(known)begin(known);
  sb.auth.getSession().then(({data,error})=>{if(data.session)begin(data.session.user.id);else if(!known)gate(true);else if(!error&&navigator.onLine){problem='signin';status()}});
  for(const e of['online','focus'])addEventListener(e,()=>sync());document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
  setInterval(()=>{if(!document.hidden)sync()},30000);addEventListener('storage',e=>{if(uid&&e.key?.startsWith('tt:'))emit()})}
if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
}
