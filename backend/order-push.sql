begin;
create table softyen.push_devices (
 endpoint text primary key check(length(endpoint) between 15 and 2048),
 owner_id uuid not null references auth.users(id) on delete cascade,
 device jsonb not null
);
alter table softyen.push_devices enable row level security;
revoke all on softyen.push_devices from public,anon,authenticated;
create index push_owner on softyen.push_devices(owner_id);

create function public.order_push_device(operation text, device_data jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare target text := device_data->>'endpoint';
begin
 if not exists(select 1 from softyen.admin_roles r join auth.users u on u.id=r.user_id
 where u.id=auth.uid() and r.access_role='owner' and u.deleted_at is null and u.email_confirmed_at is not null
 and (u.banned_until is null or u.banned_until<now())) then
 raise insufficient_privilege using message='Owner required'; end if;
 if operation='key' then return true; end if;
 if operation='disable' then
 delete from softyen.push_devices where endpoint=target and owner_id=auth.uid();
 return true;
 elsif operation='enable' then
 if length(device_data::text)>4096 or target !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
 or coalesce(device_data#>>'{keys,p256dh}','') !~ '^[A-Za-z0-9_-]{87}$'
 or coalesce(device_data#>>'{keys,auth}','') !~ '^[A-Za-z0-9_-]{22}$' then raise sqlstate 'PT400'; end if;
 insert into softyen.push_devices values(target,auth.uid(),device_data)
 on conflict(endpoint) do update set device=excluded.device,owner_id=excluded.owner_id;
 elsif operation not in ('test','status') then raise sqlstate 'PT400'; end if;
 return exists(select 1 from softyen.push_devices where endpoint=target and owner_id=auth.uid() and device=device_data);
end $$;
revoke all on function public.order_push_device(text,jsonb) from public,anon;
grant execute on function public.order_push_device(text,jsonb) to authenticated;

create function public.order_push_targets(expired text default null)
returns setof jsonb language plpgsql security definer set search_path='' as $$
begin
 if expired is not null then delete from softyen.push_devices where endpoint=expired; return; end if;
 return query select d.device from softyen.push_devices d join softyen.admin_roles r on r.user_id=d.owner_id
 join auth.users u on u.id=d.owner_id where r.access_role='owner' and u.deleted_at is null
 and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now());
end $$;
revoke all on function public.order_push_targets(text) from public,anon,authenticated;
grant execute on function public.order_push_targets(text) to service_role;
commit;
