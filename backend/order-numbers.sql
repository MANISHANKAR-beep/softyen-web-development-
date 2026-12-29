-- After edge-pickup, analytics, usernames and business. Existing receipts keep their references.
begin;
create table softyen.daily_numbers (
 shop_day date primary key,
 last_number integer not null check (last_number > 0)
);
alter table softyen.daily_numbers enable row level security;
revoke all on softyen.daily_numbers from public,anon,authenticated;

create function softyen.number_order() returns trigger language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 insert into softyen.daily_numbers as counter(shop_day,last_number)
 values((new.created_at at time zone 'Asia/Kolkata')::date,1)
 on conflict(shop_day) do update set last_number=counter.last_number+1
 returning last_number into n;
 new.receipt := new.receipt || jsonb_build_object('orderNumber',n,'placedAt',new.created_at);
 return new;
end $$;
revoke all on function softyen.number_order() from public,anon,authenticated;
create trigger assign_order_number before insert on softyen.orders for each row execute function softyen.number_order();
create unique index orders_day_number on softyen.orders
 (((created_at at time zone 'Asia/Kolkata')::date),((receipt->>'orderNumber')::int))
 where receipt ? 'orderNumber';

-- Extend the installed staff projection without granting access to other receipt fields.
do $migration$
declare
 body text := pg_get_functiondef('softyen.team_access(text,text)'::regprocedure);
 field text := $key$'id',receipt->'id',$key$;
begin
 if array_length(string_to_array(body,field),1) <> 2 then raise exception 'Unexpected staff projection';end if;
 execute replace(body,field,field || $extra$'orderNumber',receipt->'orderNumber',$extra$);
end $migration$;
create or replace function public.edge_pickup(request_id text, signature text, payload jsonb, revision integer, dry_run boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare saved softyen.orders%rowtype;
begin
 perform pg_advisory_xact_lock(hashtextextended(request_id,0));
 select * into saved from softyen.orders where request_key=request_id;
 if found then
   if saved.fingerprint <> signature then raise sqlstate 'PT409'; end if;
   return saved.receipt;
 end if;
 if payload is null then return null; end if;
 if revision is distinct from coalesce((select max(m.revision) from softyen.menu_versions m),0) then raise sqlstate 'PT409'; end if;
 perform pg_advisory_xact_lock(hashtextextended(payload->>'phone',1));
 if (select count(*) from softyen.orders where created_at>now()-interval '1 minute' and receipt->>'phone'=payload->>'phone')>=5 then raise sqlstate 'PT429'; end if;
 insert into softyen.orders(id,request_key,fingerprint,receipt) values((payload->>'id')::uuid,request_id,signature,payload-'trackingVisit') returning * into saved;
 if payload ? 'trackingVisit' then
   begin
     perform public.attribute_store_order(saved.id,(payload->>'trackingVisit')::uuid);
   exception when others then raise warning 'Visit attribution unavailable'; end;
 end if;
 if dry_run then raise sqlstate 'PT422' using message='Rollback verified'; end if;
 return saved.receipt;
end $$;
create or replace function public.shop_activity(page_number integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if not exists(select 1 from softyen.admin_roles r join auth.users u on r.user_id=u.id
    where u.id=auth.uid() and r.access_role='owner' and u.deleted_at is null and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<now())) then raise insufficient_privilege; end if;
 if page_number is null or page_number<0 then raise sqlstate 'PT400'; end if;
 return (select coalesce(jsonb_agg(to_jsonb(a)-'actor_id' order by seq desc),'[]'::jsonb)
 from (select e.*, (select receipt->'orderNumber' from softyen.orders where id=e.order_id) as order_number from softyen.order_activity e order by seq desc limit 26 offset page_number::bigint*25) a);
end $$;
commit;
