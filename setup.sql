-- Run this once in the Supabase SQL editor. It is safe to run again.
create table if not exists public.docs (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  path       text        not null check (length(path) between 1 and 200),
  data       jsonb       not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now(),
  primary key (user_id, path)
);

-- Each signed-in person can reach only their own rows.
alter table public.docs enable row level security;
drop policy if exists "own rows" on public.docs;
create policy "own rows" on public.docs for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.docs from anon, authenticated;
grant select, insert, update, delete on public.docs to authenticated;

-- Merging lets two devices change the same month without overwriting each other.
create or replace function public.docs_merge(a jsonb, b jsonb) returns jsonb
language plpgsql immutable set search_path = '' as $$
declare k text; v jsonb;
begin
  if jsonb_typeof(a) is distinct from 'object' or jsonb_typeof(b) is distinct from 'object' then return b; end if;
  for k, v in select * from jsonb_each(b) loop
    a := jsonb_set(a, array[k], case when a ? k then public.docs_merge(a -> k, v) else v end, true);
  end loop;
  return a;
end $$;

create or replace function public.merge_doc(p_path text, p_data jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.docs as d (path, data) values (p_path, p_data)
  on conflict (user_id, path) do update
    set data = public.docs_merge(d.data, excluded.data), updated_at = now();
$$;

revoke all on function public.docs_merge(jsonb, jsonb), public.merge_doc(text, jsonb) from public, anon;
grant execute on function public.docs_merge(jsonb, jsonb), public.merge_doc(text, jsonb) to authenticated;
