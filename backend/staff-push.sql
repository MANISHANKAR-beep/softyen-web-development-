create or replace function public.order_push_device(operation text, device_data jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare target text := device_data->>'endpoint';
begin
 if not exists(select 1 from softyen.admin_roles r join auth.users u on u.id=r.user_id
 where u.id=auth.uid() and r.access_role in ('owner','staff') and u.deleted_at is null and u.email_confirmed_at is not null
 and (u.banned_until is null or u.banned_until<now())) then
 raise insufficient_privilege using message='Team access required'; end if;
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

create or replace function public.order_push_targets(expired text default null)
returns setof jsonb language plpgsql security definer set search_path='' as $$
begin
 if expired is not null then delete from softyen.push_devices where endpoint=expired; return; end if;
 return query select d.device from softyen.push_devices d join softyen.admin_roles r on r.user_id=d.owner_id
 join auth.users u on u.id=d.owner_id where r.access_role in ('owner','staff') and u.deleted_at is null
 and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now());
end $$;
revoke all on function public.order_push_targets(text) from public,anon,authenticated;
grant execute on function public.order_push_targets(text) to service_role;

-- Remove bindings on revocation so a later rehire requires a fresh opt-in.
create function softyen.remove_push_devices() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from softyen.push_devices where owner_id=old.user_id;
 return old;
end $$;
revoke all on function softyen.remove_push_devices() from public,anon,authenticated;
create trigger remove_team_push after delete on softyen.admin_roles
for each row execute function softyen.remove_push_devices();
