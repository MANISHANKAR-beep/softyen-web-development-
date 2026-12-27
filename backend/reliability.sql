begin;
alter table softyen.push_devices add column device_id uuid unique not null default gen_random_uuid(),
 add column orders_enabled boolean not null default true,
 add column reports text not null default 'all' check(reports in ('all','closing','off'));
create function softyen.reset_device_preferences() returns trigger language plpgsql set search_path='' as $$
begin
 if new.owner_id<>old.owner_id then
  new.device_id:=gen_random_uuid(); new.orders_enabled:=true; new.reports:='all';
 end if;
 return new;
end $$;
create trigger reset_device before update of owner_id on softyen.push_devices for each row execute function softyen.reset_device_preferences();

create table softyen.report_dispatch(day date primary key, attempted int not null, failed int not null);
alter table softyen.report_dispatch enable row level security;
revoke all on softyen.report_dispatch from public,anon,authenticated;
create function public.record_dispatch(sent_day date,targets int,failures int) returns void language sql security definer set search_path='' as $$
 insert into softyen.report_dispatch values(sent_day,targets,failures)
 on conflict(day) do update set attempted=excluded.attempted,failed=excluded.failed;
 delete from softyen.report_dispatch where day<sent_day-90;
$$;
revoke all on function public.record_dispatch(date,int,int) from public,anon,authenticated;
grant execute on function public.record_dispatch(date,int,int) to service_role;

create function public.desk_status(operation text,device uuid default null,setting text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from softyen.admin_roles r join auth.users u on r.user_id=u.id where r.user_id=auth.uid()
 and r.access_role='owner' and u.email_confirmed_at is not null and u.deleted_at is null
 and (u.banned_until is null or u.banned_until<now())) then raise insufficient_privilege; end if;
 if operation='remove' then delete from softyen.push_devices where device_id=desk_status.device;
 elsif operation='orders' and setting in ('on','off') then update softyen.push_devices set orders_enabled=setting='on' where device_id=desk_status.device;
 elsif operation='reports' and setting in ('all','closing','off') then update softyen.push_devices set reports=setting where device_id=desk_status.device;
 elsif operation is distinct from 'read' then raise sqlstate 'PT400'; end if;
 return jsonb_build_object(
 'devices',coalesce((select jsonb_agg(jsonb_build_object('id',d.device_id,'name',l.username,'role',r.access_role,'orders',d.orders_enabled,'reports',d.reports) order by l.username,d.device_id)
 from softyen.push_devices d join softyen.admin_roles r on d.owner_id=r.user_id join softyen.login_ids l on d.owner_id=l.user_id),'[]'),
 'snapshots',coalesce((select jsonb_agg(saved_at order by saved_at desc) from softyen.business_snapshots),'[]'),
 'runs',coalesce((select jsonb_agg(t order by t.day desc) from softyen.report_dispatch t where day>=current_date-35),'[]'),
 'accounts',(select count(*) from softyen.admin_roles where access_role='owner'));
end $$;
revoke all on function public.desk_status(text,uuid,text) from public,anon;
grant execute on function public.desk_status(text,uuid,text) to authenticated;
create or replace function public.order_push_targets(expired text default null)
returns setof jsonb language plpgsql security definer set search_path='' as $$
begin
 if expired is not null then delete from softyen.push_devices where endpoint=expired; return; end if;
 return query select d.device from softyen.push_devices d join softyen.admin_roles r on r.user_id=d.owner_id
 join auth.users u on u.id=d.owner_id where d.orders_enabled and r.access_role in ('owner','staff') and u.deleted_at is null
 and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now());
end $$;
create or replace function public.daily_owner_targets() returns setof jsonb language sql security definer set search_path='' as $$
 select d.device from softyen.push_devices d join softyen.admin_roles r on r.user_id=d.owner_id
 join auth.users u on u.id=d.owner_id where (d.reports='all' or (d.reports='closing' and (extract(isodow from now() at time zone 'Asia/Kolkata')=7 or extract(day from (now() at time zone 'Asia/Kolkata')+interval '1 day')=1))) and r.access_role='owner' and u.deleted_at is null
 and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now())
$$;
commit;
