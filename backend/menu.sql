create table softyen.menu_versions(
 revision integer primary key,
 entries jsonb not null,
 published_at timestamptz not null default now(),
 published_by uuid not null
);
alter table softyen.menu_versions enable row level security;
revoke all on softyen.menu_versions from public,anon,authenticated;

create function softyen.menu_snapshot() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce((select jsonb_build_object('revision',revision,'entries',entries)
 from softyen.menu_versions order by revision desc limit 1),'{"revision":0}'::jsonb)
$$;
create function public.softyen_menu() returns jsonb language sql stable security invoker set search_path='' as $$select softyen.menu_snapshot()$$;
create function softyen.publish_menu(expected integer, products jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare current_revision integer;
begin
 if not exists(select 1 from softyen.admin_roles r join auth.users u on u.id=r.user_id
 where r.user_id=auth.uid() and r.access_role='owner' and u.email_confirmed_at is not null
 and u.deleted_at is null and (u.banned_until is null or u.banned_until<now())) then
 raise insufficient_privilege using message='Owner access required';end if;
 if products is null or jsonb_typeof(products)<>'array' or jsonb_array_length(products) not between 1 and 1500
 or exists(select from jsonb_array_elements(products) p where
   jsonb_typeof(p->'name') is distinct from 'string' or length(btrim(p->>'name')) not between 1 and 90
   or p->>'name' ~ '[|<>[:cntrl:]]' or jsonb_typeof(p->'available') is distinct from 'boolean'
   or jsonb_typeof(p->'price') is distinct from 'number' or p->>'price' !~ '^[1-9][0-9]{0,4}$'
   or (p->>'groupId' in ('softy','passion','waffle','falooda','bowl','sundae','fantasy','jello','shakes','softysoda','soda','fast','sandwich','pizza','combo','extras') and p->>'size'='0'
     or p->>'groupId'='small' and p->>'size'='250'
     or p->>'groupId' in ('eggless','double','special','cheese','icecake') and p->>'size' in ('500','1000')) is not true
   or jsonb_typeof(p->'size') is distinct from 'number'
   or p - array['name','groupId','size','price','available'] <> '{}'::jsonb)
 or exists(select from jsonb_array_elements(products) p group by p->>'groupId',lower(btrim(p->>'name')),p->>'size' having count(*)>1)
 then raise exception 'Invalid menu';end if;
 lock table softyen.menu_versions in share row exclusive mode;
 select coalesce(max(revision),0) into current_revision from softyen.menu_versions;
 if expected is distinct from current_revision then raise sqlstate 'PT409' using message='Stale menu'; end if;
 insert into softyen.menu_versions(revision,entries,published_by) values(current_revision+1,products,auth.uid());
 return current_revision+1;
end $$;
create function public.publish_softyen_menu(expected integer,products jsonb) returns integer language sql security invoker set search_path='' as $$select softyen.publish_menu(expected,products)$$;
revoke all on function softyen.menu_snapshot(),public.softyen_menu(),softyen.publish_menu(integer,jsonb),public.publish_softyen_menu(integer,jsonb) from public,anon,authenticated;
grant execute on function softyen.menu_snapshot(),public.softyen_menu() to authenticated,anon;
grant execute on function softyen.publish_menu(integer,jsonb),public.publish_softyen_menu(integer,jsonb) to authenticated;
