create table softyen.checkout_keys (key_hash text primary key, expires_at timestamptz not null);
alter table softyen.checkout_keys enable row level security;
revoke all on softyen.checkout_keys from public,anon,authenticated;

create function softyen.save_pickup(payload jsonb, request_id text, signature text, dry_run boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 secret text := current_setting('request.headers',true)::jsonb->>'x-softyen-write';
 saved softyen.orders%rowtype;
begin
 if not exists(select from softyen.checkout_keys where expires_at>now()
   and key_hash=encode(sha256(convert_to(secret,'UTF8')),'hex')) then
   raise insufficient_privilege using message='Checkout server required';
 end if;
 if payload is not null then
   if (payload->>'payment',payload->>'paymentStatus',payload->>'status') is distinct from
      ('at_pickup'::text,'unpaid'::text,'confirmed'::text)
      or coalesce((payload->>'totalPaise')::bigint,0)<=0 then raise exception 'Invalid receipt'; end if;
   insert into softyen.orders(id,request_key,fingerprint,receipt)
   values((payload->>'id')::uuid,request_id,signature,payload)
   on conflict(request_key) do nothing;
 end if;
 select * into saved from softyen.orders where request_key=request_id;
 if found and saved.fingerprint is distinct from signature then raise sqlstate 'PT409' using message='Request already used'; end if;
 if dry_run and saved.id=(payload->>'id')::uuid then
   raise sqlstate 'PT422' using message='Pickup insert rolled back';
 end if;
 return saved.receipt;
end $$;
create function public.submit_pickup(payload jsonb, request_id text, signature text, dry_run boolean)
returns jsonb language sql security invoker set search_path='' as $$
 select softyen.save_pickup(payload,request_id,signature,dry_run)
$$;
revoke all on function softyen.save_pickup(jsonb,text,text,boolean), public.submit_pickup(jsonb,text,text,boolean) from public,anon,authenticated;
grant usage on schema softyen to anon;
grant execute on function softyen.save_pickup(jsonb,text,text,boolean),public.submit_pickup(jsonb,text,text,boolean) to anon;
