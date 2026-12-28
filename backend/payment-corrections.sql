-- Apply after usernames, business and collect-payment. Keep the installed account logic intact.
begin;
do $migration$
declare
  body text := pg_get_functiondef('softyen.team_access(text,text)'::regprocedure);
  field text := $key$'payment',receipt->'payment',$key$;
begin
  if strpos(body, 'pickupMethod') = 0 then
    if array_length(string_to_array(body,field),1) <> 2 then
      raise exception 'Unexpected team_access definition';
    end if;
    execute replace(body,field,field || $extra$'pickupMethod',receipt->'pickupMethod',$extra$);
  end if;
end $migration$;

create or replace function public.correct_softyen_payment(order_id uuid,previous_method text,method text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare updated jsonb;
begin
 if not exists(select 1 from softyen.admin_roles r join auth.users u on u.id=r.user_id
  where u.id=auth.uid() and r.access_role in ('owner','staff') and u.deleted_at is null
  and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now())) then
  raise insufficient_privilege using message='Team access required';
 end if;
 if coalesce(method,'') not in ('cash','upi','card') or coalesce(previous_method,'') not in ('cash','upi','card')
    or method=previous_method then raise sqlstate 'PT400'; end if;
 update softyen.orders o set receipt=o.receipt || jsonb_build_object('payment',method)
 where o.id=order_id and o.receipt->>'status'='confirmed' and o.receipt->>'paymentStatus'='paid'
 and o.receipt->>'payment'=previous_method returning o.receipt into updated;
 if not found then raise sqlstate 'PT409' using message='Refresh order'; end if;
 insert into softyen.order_activity(actor_id,actor,action,order_id,amount,method)
 values(auth.uid(),coalesce((select username from softyen.login_ids where user_id=auth.uid()),auth.uid()::text),
 'Payment corrected from '||previous_method,order_id,(updated->>'totalPaise')::bigint,method);
 return jsonb_build_object('payment',method,'paymentStatus','paid');
end $$;
revoke all on function public.correct_softyen_payment(uuid,text,text) from public,anon,authenticated;
grant execute on function public.correct_softyen_payment(uuid,text,text) to authenticated;
commit;
