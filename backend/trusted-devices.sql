begin;
create table if not exists softyen.staff_sessions(
 sid uuid primary key references auth.sessions(id) on delete cascade,
 label text, revoked boolean not null default false
);
alter table softyen.staff_sessions enable row level security;
revoke all on softyen.staff_sessions from public,anon,authenticated;

create or replace function softyen.session_actor() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); sid_claim uuid:=(auth.jwt()->>'session_id')::uuid;
begin
 if actor is not null and not exists(
  select 1 from auth.sessions s left join softyen.staff_sessions d on s.id=d.sid
  where s.id=sid_claim and s.user_id=actor and (s.not_after is null or s.not_after>now())
  and not coalesce(d.revoked,false)
 ) then raise insufficient_privilege; end if;
 return actor;
end $$;
revoke all on function softyen.session_actor() from public,anon;
grant execute on function softyen.session_actor() to authenticated;

-- Preserve installed RPC signatures, permissions and business logic.
do $$
declare f record;
begin
 for f in select pg_get_functiondef(p.oid) as def from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where p.prokind='f' and p.prosrc like '%auth.uid()%'
 and ((n.nspname='public' and p.proname in ('can_watch_softyen_orders','collect_softyen_payment','correct_softyen_payment','desk_status','desk_updates','order_push_device','save_ordering','shop_activity','store_insights'))
 or (n.nspname='softyen' and p.proname in ('gallery_owner','manage_order','publish_menu','read_dashboard','team_access')))
 loop execute replace(f.def,'auth.uid()','softyen.session_actor()'); end loop;
end $$;

alter table softyen.push_devices add column if not exists login_session uuid;
create or replace function softyen.bind_push_session() returns trigger language plpgsql set search_path='' as $$
begin
 if auth.uid()=new.owner_id then new.login_session:=(auth.jwt()->>'session_id')::uuid; end if;
 return new;
end $$;
create or replace trigger bind_push_session before insert or update on softyen.push_devices
 for each row execute function softyen.bind_push_session();

create or replace function public.shop_devices(operation text, target uuid default null, device_label text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=softyen.session_actor(); actor_role text;
begin
 select access_role into actor_role from softyen.admin_roles r join auth.users u on r.user_id=u.id
 where user_id=actor and u.deleted_at is null and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now());
 if operation='register' and actor_role in ('staff','owner') then
  if actor_role='staff' and nullif(trim(device_label),'') is not null then
   insert into softyen.staff_sessions(sid,label) values((auth.jwt()->>'session_id')::uuid,left(trim(device_label),40))
   on conflict(sid) do update set label=excluded.label;
   return 'true'::jsonb;
  end if;
  return 'false'::jsonb;
 end if;
 if actor_role is distinct from 'owner' or operation not in ('list','revoke') then raise insufficient_privilege; end if;
 if operation='revoke' then
  insert into softyen.staff_sessions(sid,revoked)
  select s.id,true from auth.sessions s join softyen.admin_roles r on r.user_id=s.user_id
  where s.id=target and r.access_role='staff'
  on conflict(sid) do update set revoked=true;
  if not found then raise insufficient_privilege; end if;
  delete from softyen.push_devices where login_session=target;
 end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'user',s.user_id,'label',d.label,'started',s.created_at)
 order by s.created_at desc),'[]'::jsonb)
 from auth.sessions s join softyen.admin_roles r on r.user_id=s.user_id left join softyen.staff_sessions d on d.sid=s.id
 where r.access_role='staff' and not coalesce(d.revoked,false) and (s.not_after is null or s.not_after>now()));
end $$;
revoke all on function public.shop_devices(text,uuid,text) from public,anon;
grant execute on function public.shop_devices(text,uuid,text) to authenticated;
commit;
