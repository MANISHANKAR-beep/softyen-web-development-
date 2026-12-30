begin;
create or replace function public.can_watch_softyen_orders() returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from softyen.admin_roles r join auth.users u on u.id=r.user_id
 where u.id=auth.uid() and r.access_role in ('owner','staff') and u.deleted_at is null
 and u.email_confirmed_at is not null and (u.banned_until is null or u.banned_until<now()))
$$;
revoke all on function public.can_watch_softyen_orders() from public,anon;
grant execute on function public.can_watch_softyen_orders() to authenticated;
drop policy if exists softyen_desk_read on realtime.messages;
create policy softyen_desk_read on realtime.messages for select to authenticated
 using (extension='broadcast' and realtime.topic()='order-desk' and (select public.can_watch_softyen_orders()));
create or replace function softyen.signal_orders() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform realtime.send('{}'::jsonb,'changed','order-desk',true);
 return null;
exception when others then
 raise warning 'Order signal unavailable';
 return null;
end $$;
revoke all on function softyen.signal_orders() from public,anon,authenticated;
create or replace trigger signal_orders after insert or update of receipt or delete on softyen.orders
for each statement execute function softyen.signal_orders();

-- Track just the newest change per order, including deletion. The counter row
-- orders concurrent commits so a reader cannot skip a slower transaction.
create table if not exists softyen.desk_version(
 singleton boolean primary key default true check(singleton), revision bigint not null default 0
);
insert into softyen.desk_version default values on conflict do nothing;
create table if not exists softyen.desk_changes(order_id uuid primary key,revision bigint unique not null);
alter table softyen.desk_changes enable row level security;
alter table softyen.desk_version enable row level security;
revoke all on softyen.desk_changes,softyen.desk_version from public,anon,authenticated;
create index if not exists orders_phone_time on softyen.orders ((receipt->>'phone'),created_at desc);
create or replace function softyen.track_desk_change() returns trigger
language plpgsql security definer set search_path='' as $$
declare v bigint;
begin
 update softyen.desk_version set revision=revision+1 where singleton=true returning revision into strict v;
 insert into softyen.desk_changes(order_id,revision)
 values(case when tg_op='DELETE' then old.id else new.id end,v)
 on conflict(order_id) do update set revision=excluded.revision;
 return null;
end $$;
revoke all on function softyen.track_desk_change() from public,anon,authenticated;
create or replace trigger track_desk_change after insert or update of receipt or delete on softyen.orders
for each row execute function softyen.track_desk_change();

-- A stable snapshot covers both the cursor and the receipts. A role change
-- invalidates the cursor so an owner view cannot remain on a staff account.
create or replace function public.desk_updates(since bigint, previous_role text) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor text; v bigint; result jsonb;
begin
 if not public.can_watch_softyen_orders() then raise insufficient_privilege; end if;
 select access_role into strict actor from softyen.admin_roles where user_id=auth.uid();
 select revision into strict v from softyen.desk_version;
 if since is null or since<0 or since>v or actor is distinct from previous_role then
  result:=softyen.team_access('orders','') || '{"full":true}'::jsonb;
 elsif since=v then
  result:='{"orders":[]}'::jsonb;
 else
  select jsonb_build_object('orders',coalesce(jsonb_agg(
   case when o.id is null or (actor='staff' and (receipt->>'status') is distinct from 'confirmed')
   then jsonb_build_object('removed',c.order_id)
   else jsonb_build_object('created_at',o.created_at,'receipt',
    case when actor='owner' then receipt else jsonb_build_object(
     'id',o.id,'orderNumber',receipt->'orderNumber','name',receipt->'name','phone',receipt->'phone',
     'payment',receipt->'payment','pickupMethod',receipt->'pickupMethod','paymentStatus',receipt->'paymentStatus',
     'staffPaymentCorrected',receipt->'staffPaymentCorrected','totalPaise',receipt->'totalPaise','pickup',receipt->'pickup',
     'items',(select jsonb_agg(jsonb_build_object('id',i->'id','quantity',i->'quantity','grams',i->'grams','extras',i->'extras') order by n)
       from jsonb_array_elements(receipt->'items') with ordinality as items(i,n))
    ) end) end order by c.revision),'[]'::jsonb)) into result
  from softyen.desk_changes c left join softyen.orders o on o.id=c.order_id where c.revision>since;
 end if;
 return result || jsonb_build_object('revision',v,'role',actor);
end $$;
revoke all on function public.desk_updates(bigint,text) from public,anon;
grant execute on function public.desk_updates(bigint,text) to authenticated;
commit;
