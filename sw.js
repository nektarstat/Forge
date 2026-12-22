// Lets the app open without a connection. The network copy always wins when there is one.
const NAME='training-v1',FILES=['./','index.html','config.js','supabase.js','cloud.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png','barlow-latin-400-normal.woff2','barlow-latin-500-normal.woff2','barlow-latin-600-normal.woff2','barlow-condensed-latin-600-normal.woff2','barlow-condensed-latin-700-normal.woff2'];
self.addEventListener('install',e=>e.waitUntil(caches.open(NAME).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==NAME&&n.startsWith('training-')).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{if(r.ok){const c=r.clone();e.waitUntil(caches.open(NAME).then(x=>x.put(e.request,c)))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('index.html'):Response.error()))))});
