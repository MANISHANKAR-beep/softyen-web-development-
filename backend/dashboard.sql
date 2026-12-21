create table softyen.admin_roles(user_id uuid primary key references auth.users(id) on delete cascade, access_role text not null check(access_role in ('owner','staff')));
alter table softyen.admin_roles enable row level security;
revoke all on softyen.admin_roles from public,anon,authenticated;

create function softyen.read_dashboard() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not exists(select 1 from softyen.admin_roles r join auth.users u on u.id=r.user_id where u.id=auth.uid() and r.access_role='owner' and u.deleted_at is null and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now())) then
 raise insufficient_privilege using message='Owner access required';
 end if;
 select jsonb_build_object('orders',coalesce(jsonb_agg(jsonb_build_object('created_at',created_at,'receipt',receipt) order by created_at desc),'[]'::jsonb),'unpaid_paise',coalesce(sum((receipt->>'totalPaise')::bigint) filter(where receipt->>'paymentStatus'='unpaid'),0)) into result from softyen.orders;
 return result;
end $$;
create function public.softyen_dashboard() returns jsonb language sql stable security invoker set search_path='' as $$select softyen.read_dashboard()$$;
revoke all on function softyen.read_dashboard(), public.softyen_dashboard() from public,anon,authenticated;
grant usage on schema softyen to authenticated;
grant execute on function softyen.read_dashboard(), public.softyen_dashboard() to authenticated;
