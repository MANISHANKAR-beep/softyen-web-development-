-- Apply before enabling the storefront measurement handler. Only aggregated
-- counts leave the private schema. The shop's reporting day is Asia/Kolkata.
begin;
create table if not exists softyen.web_events (
  event_id uuid primary key,
  visit uuid not null,
  browser uuid not null,
  recorded timestamptz not null default now(),
  kind text not null check(kind in ('view','cart','checkout')),
  page text not null check(page in ('Home','Menu','Cakes','Galleria','About','Contact')),
  device text not null check(device in ('Phone','Desktop','Tablet')),
  channel text not null
);
alter table softyen.web_events drop constraint if exists web_events_channel_check;
alter table softyen.web_events add constraint web_events_channel_check
  check(channel in ('Direct','Search','Instagram','Facebook','WhatsApp','Referral','Shop QR'));
create index if not exists web_visit on softyen.web_events(visit,recorded);
create index if not exists web_time on softyen.web_events(recorded);
create table if not exists softyen.web_conversions (
  order_id uuid primary key references softyen.orders(id) on delete cascade,
  visit uuid not null, recorded timestamptz not null default now()
);
create index if not exists conversion_visit on softyen.web_conversions(visit);
create index if not exists conversion_time on softyen.web_conversions(recorded);
alter table softyen.web_events enable row level security;
alter table softyen.web_conversions enable row level security;
revoke all on softyen.web_events,softyen.web_conversions from public,anon,authenticated;

create or replace function public.record_store_event(event_id uuid, visit_id uuid, browser_id uuid,
  event_kind text, page_name text, device_type text, source_name text)
returns void language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(visit_id::text,31));
  if exists(select 1 from softyen.web_events e where e.visit=visit_id and e.browser<>browser_id)
     or (select count(*) from softyen.web_events e where e.visit=visit_id and e.recorded>now()-interval '1 minute')>=60
     then return; end if;
  insert into softyen.web_events(event_id,visit,browser,kind,page,device,channel)
    values(event_id,visit_id,browser_id,event_kind,page_name,device_type,source_name) on conflict do nothing;
  if random()<0.01 then
    delete from softyen.web_events where recorded < now()-interval '93 days';
    delete from softyen.web_conversions where recorded < now()-interval '93 days';
  end if;
end $$;

-- Called by checkout only for a newly persisted receipt. Never accept a
-- purchase, amount or payment status from the browser analytics endpoint.
create or replace function public.attribute_store_order(order_key uuid, visit_id uuid)
returns void language sql security definer set search_path='' as $$
  insert into softyen.web_conversions(order_id,visit) values(order_key,visit_id) on conflict do nothing;
$$;
revoke all on function public.record_store_event(uuid,uuid,uuid,text,text,text,text),public.attribute_store_order(uuid,uuid) from public,anon,authenticated;
grant execute on function public.record_store_event(uuid,uuid,uuid,text,text,text,text),public.attribute_store_order(uuid,uuid) to service_role;

create or replace function public.store_insights(start_day date,end_day date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not exists(select 1 from softyen.admin_roles r join auth.users u on r.user_id=u.id
    where u.id=auth.uid() and r.access_role='owner' and u.deleted_at is null and u.email_confirmed_at is not null
    and (u.banned_until is null or u.banned_until<now())) then
    raise insufficient_privilege using message='Owner access required';
  end if;
  if start_day is null or end_day is null or end_day-start_day not between 0 and 61 then
    raise sqlstate 'PT400'; end if;
  with events as (
    select *, (recorded at time zone 'Asia/Kolkata')::date d from softyen.web_events
    where recorded >= start_day::timestamp at time zone 'Asia/Kolkata'
      and recorded < (end_day+1)::timestamp at time zone 'Asia/Kolkata'
  ), visits as (
    select visit,browser,min(d) d, min(device) device, min(channel) channel,
      count(*) filter(where kind='view') views,
      bool_or(kind='view' and page in ('Menu','Cakes')) browsed,
      bool_or(kind in ('cart','checkout')) cart,bool_or(kind='checkout') checkout,
      max(recorded)<=now()-interval '30 minutes' idle
    from events group by visit,browser
  ), journey as (
    select v.*,p.placed,p.paid,p.paid_orders,p.paid_paise from visits v cross join lateral (
      select count(*)>0 placed, coalesce(bool_or(o.receipt->>'status'='confirmed'
        and o.receipt->>'paymentStatus'='paid'),false) paid,
        count(*) filter(where o.receipt->>'status'='confirmed' and o.receipt->>'paymentStatus'='paid') paid_orders,
        sum((o.receipt->>'totalPaise')::bigint) filter(where o.receipt->>'status'='confirmed' and o.receipt->>'paymentStatus'='paid') paid_paise
      from softyen.web_conversions c join softyen.orders o on c.order_id=o.id
      where c.visit=v.visit and o.receipt->>'status'<>'deleted'
    ) p
  ), counts as (
    select coalesce(d::text,'total') bucket,count(*) visits,count(distinct browser) visitors,
      coalesce(sum(views),0) views, count(distinct browser) filter(where browsed) browsed,
      count(distinct browser) filter(where cart) carts,
      count(distinct browser) filter(where checkout) checkouts,
      count(distinct browser) filter(where placed) buyers,
      count(distinct browser) filter(where paid) paid,
      count(*) filter(where cart) cart_sessions,
      count(*) filter(where cart and not placed and idle) abandoned,
      count(*) filter(where cart and not placed and not idle) pending
    from journey group by grouping sets ((d),())
  )
  select jsonb_build_object(
    'counts',(select jsonb_object_agg(bucket,to_jsonb(c)-'bucket') from counts c),
    'devices',(select jsonb_object_agg(device,n) from (select device,count(*) n from visits group by device) t),
    'sources',(select jsonb_object_agg(channel,n) from (select channel,count(*) n from visits group by channel) t),
    'shopQR',(select jsonb_build_object('visits',count(*),'visitors',count(distinct browser),
      'paidOrders',coalesce(sum(paid_orders),0),'paidPaise',coalesce(sum(paid_paise),0),
      'ordered',count(*) filter(where placed),'paid',count(*) filter(where paid))
      from journey where channel='Shop QR'),
    'pages',(select jsonb_object_agg(page,n) from (select page,count(*) n from events where kind='view' group by page) t),
    'firstDay',(select (min(recorded) at time zone 'Asia/Kolkata')::date from softyen.web_events)
  ) into result;
  return result;
end $$;
revoke all on function public.store_insights(date,date) from public,anon;
grant execute on function public.store_insights(date,date) to authenticated;
commit;
