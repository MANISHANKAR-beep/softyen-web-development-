create function public.collect_softyen_payment(order_id uuid, method text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare updated jsonb;
begin
 if not exists(select 1 from softyen.admin_roles r join auth.users u on u.id=r.user_id
  where u.id=auth.uid() and r.access_role='owner' and u.deleted_at is null
  and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now())) then
  raise insufficient_privilege using message='Owner access required';
 end if;
 if method is null or method not in ('cash','upi','card') then raise sqlstate 'PT400'; end if;
 update softyen.orders set receipt=receipt||jsonb_build_object(
  'payment',method,'paymentStatus','paid','paidAt',now(),'paidBy',auth.uid())
 where id=order_id and receipt->>'status'='confirmed' and receipt->>'paymentStatus'='unpaid'
 returning receipt into updated;
 if not found then raise sqlstate 'PT409' using message='Order no longer payable'; end if;
 return updated;
end $$;
revoke all on function public.collect_softyen_payment(uuid,text) from public,anon,authenticated;
grant execute on function public.collect_softyen_payment(uuid,text) to authenticated;
