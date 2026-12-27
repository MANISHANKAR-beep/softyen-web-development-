begin;
create table softyen.customer_news(
 endpoint text primary key,device jsonb not null,created_at timestamptz not null default now()
);
alter table softyen.customer_news enable row level security;
revoke all on softyen.customer_news from public,anon,authenticated;
create index customer_news_created on softyen.customer_news(created_at);
create function public.shop_news(operation text,subscription jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare target text:=subscription->>'endpoint';
begin
 if operation='list' then
  return coalesce((select jsonb_agg(device) from softyen.customer_news),'[]');
 end if;
 if operation='remove' then
  delete from softyen.customer_news where endpoint=target and device=subscription;
  return 'true';
 end if;
 if operation is distinct from 'add' or length(subscription::text)>4096
 or coalesce(target,'') !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)/'
 or coalesce(subscription#>>'{keys,p256dh}','') !~ '^[A-Za-z0-9_-]{87}$'
 or coalesce(subscription#>>'{keys,auth}','') !~ '^[A-Za-z0-9_-]{22}$' then raise sqlstate 'PT400'; end if;
 perform pg_advisory_xact_lock(1750031);
 if (select count(*) from softyen.customer_news where created_at>now()-interval '1 minute')>=30 then raise sqlstate 'PT429'; end if;
 insert into softyen.customer_news values(target,subscription,now()) on conflict do nothing;
 return 'true';
end $$;
revoke all on function public.shop_news(text,jsonb) from public,anon,authenticated;
grant execute on function public.shop_news(text,jsonb) to service_role;
commit;
