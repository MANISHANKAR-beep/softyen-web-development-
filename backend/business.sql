begin;
create table softyen.order_activity(
 seq bigint generated always as identity primary key,
 created_at timestamptz not null default clock_timestamp(),
 actor_id uuid, actor text not null, action text not null, order_id uuid not null,
 amount bigint not null, method text
);
alter table softyen.order_activity enable row level security;
revoke all on softyen.order_activity from public,anon,authenticated;
create function softyen.audit_order_change() returns trigger language plpgsql security definer set search_path='' as $$
declare kind text;
begin
 if new.receipt->>'paymentStatus'='paid' and old.receipt->>'paymentStatus' is distinct from 'paid' then
   kind:='Payment confirmed';
 elsif old.receipt->>'status' is distinct from new.receipt->>'status' then
   kind:=case when old.receipt->>'status'='deleted' then 'Order restored'
      when new.receipt->>'status'='deleted' then 'Order deleted' else 'Order cancelled' end;
 else return new; end if;
 insert into softyen.order_activity(actor_id,actor,action,order_id,amount,method)
 values(auth.uid(),coalesce((select username from softyen.login_ids where user_id=auth.uid()),auth.uid()::text,'System'),kind,
  new.id,(new.receipt->>'totalPaise')::bigint,case when new.receipt->>'paymentStatus'='paid' then new.receipt->>'payment' end);
 return new;
end $$;
create trigger log_order_changes after update of receipt on softyen.orders for each row execute function softyen.audit_order_change();
create function public.shop_activity(page_number integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from softyen.admin_roles r join auth.users u on r.user_id=u.id
    where u.id=auth.uid() and r.access_role='owner' and u.deleted_at is null and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<now())) then raise insufficient_privilege; end if;
 if page_number is null or page_number<0 then raise sqlstate 'PT400'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(a)-'actor_id' order by seq desc),'[]'::jsonb)
 from (select * from softyen.order_activity order by seq desc limit 26 offset page_number::bigint*25) a);
end $$;
revoke all on function public.shop_activity(integer) from public,anon;
grant execute on function public.shop_activity(integer) to authenticated;

-- Only owners with existing push subscriptions receive the daily report reminder.
create function public.daily_owner_targets() returns setof jsonb language sql security definer set search_path='' as $$
 select d.device from softyen.push_devices d join softyen.admin_roles r on r.user_id=d.owner_id
 join auth.users u on u.id=d.owner_id where r.access_role='owner' and u.deleted_at is null
 and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now())
$$;
revoke all on function public.daily_owner_targets() from public,anon,authenticated;
grant execute on function public.daily_owner_targets() to service_role;
commit;
