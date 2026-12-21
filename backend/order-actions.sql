create function softyen.manage_order(order_id uuid, operation text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare current_receipt jsonb; state text; target text;
begin
 if not exists(select 1 from softyen.admin_roles r join auth.users u on u.id=r.user_id
  where u.id=auth.uid() and r.access_role='owner' and u.deleted_at is null
  and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now())) then
  raise insufficient_privilege using message='Owner access required';
 end if;
 select receipt into current_receipt from softyen.orders where id=order_id for update;
 state:=current_receipt->>'status';
 target:=case
  when operation='cancel' and state='confirmed' then 'cancelled'
  when operation='delete' and state in ('confirmed','cancelled') then 'deleted'
  when operation='restore' and state='deleted' then current_receipt->>'beforeDelete'
 end;
 if target is null or target not in ('confirmed','cancelled','deleted') then
  raise sqlstate 'PT409' using message='Invalid order transition';
 end if;
 current_receipt:=(current_receipt-'beforeDelete')||jsonb_build_object('status',target,'statusChangedAt',now());
 if operation='delete' then current_receipt:=current_receipt||jsonb_build_object('beforeDelete',state); end if;
 update softyen.orders set receipt=current_receipt where id=order_id;
 return current_receipt;
end $$;
create function public.manage_softyen_order(order_id uuid,operation text)
returns jsonb language sql security invoker set search_path='' as $$select softyen.manage_order(order_id,operation)$$;
revoke all on function softyen.manage_order(uuid,text),public.manage_softyen_order(uuid,text) from public,anon,authenticated;
grant execute on function softyen.manage_order(uuid,text),public.manage_softyen_order(uuid,text) to authenticated;
create or replace function softyen.read_dashboard() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if not exists(select 1 from softyen.admin_roles r join auth.users u on u.id=r.user_id where u.id=auth.uid() and r.access_role='owner' and u.deleted_at is null and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now())) then
 raise insufficient_privilege using message='Owner access required';
 end if;
 select jsonb_build_object('orders',coalesce(jsonb_agg(jsonb_build_object('created_at',created_at,'receipt',receipt) order by created_at desc),'[]'::jsonb),'unpaid_paise',coalesce(sum((receipt->>'totalPaise')::bigint) filter(where receipt->>'status'='confirmed' and receipt->>'paymentStatus'='unpaid'),0)) into result from softyen.orders;
 return result;
end $$;
