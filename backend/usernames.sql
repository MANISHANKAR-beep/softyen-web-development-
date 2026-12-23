create table softyen.login_ids(
 user_id uuid primary key references auth.users(id) on delete cascade,
 username text unique not null,
 attempts int not null default 0, window_start timestamptz);
alter table softyen.login_ids enable row level security;
revoke all on softyen.login_ids from public,anon,authenticated;
create sequence softyen.owner_number;
create sequence softyen.staff_number;
create function softyen.assign_login() returns trigger language plpgsql security definer set search_path='' as $$
declare n text;
begin
 n:=case when new.access_role='owner' then nextval('softyen.owner_number') else nextval('softyen.staff_number') end::text;
 insert into softyen.login_ids(user_id,username) values(new.user_id,'SY-'||upper(new.access_role)||'-'||lpad(n,greatest(2,length(n)),'0')) on conflict(user_id) do nothing;
 return new;
end $$;
revoke all on function softyen.assign_login() from public,anon,authenticated;
lock table softyen.admin_roles in share row exclusive mode;
insert into softyen.login_ids(user_id,username)
select user_id,'SY-'||upper(access_role)||'-'||lpad(n,greatest(2,length(n)),'0')
from (select user_id,access_role,(row_number() over(partition by access_role order by u.created_at,u.id))::text n from softyen.admin_roles r join auth.users u on u.id=r.user_id) x;
select setval('softyen.owner_number',1+count(*),false) from softyen.admin_roles where access_role='owner';
select setval('softyen.staff_number',1+count(*),false) from softyen.admin_roles where access_role='staff';
create trigger assign_login after insert on softyen.admin_roles for each row execute function softyen.assign_login();

create function public.softyen_login_attempt(login text, success_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare rec softyen.login_ids%rowtype;
begin
 select * into rec from softyen.login_ids where username=upper(trim(login)) for update;
 if not found then return null; end if;
 if success_id is not null then
  if rec.user_id<>success_id or not exists(select from softyen.admin_roles where user_id=success_id) then return null; end if;
  update softyen.login_ids set attempts=0,window_start=null where user_id=success_id;
  return 'true'::jsonb;
 end if;
 if rec.window_start is null or rec.window_start<=now()-interval '15 minutes' then
  rec.window_start:=now();rec.attempts:=0;
 end if;
 if rec.attempts>=5 then return null;end if;
 update softyen.login_ids set attempts=rec.attempts+1,window_start=rec.window_start where user_id=rec.user_id;
 return (select jsonb_build_object('email',u.email,'id',u.id) from auth.users u join softyen.admin_roles r on r.user_id=u.id where u.id=rec.user_id and u.deleted_at is null and u.email_confirmed_at is not null);
end $$;
revoke all on function public.softyen_login_attempt(text,uuid) from public,anon,authenticated;
grant execute on function public.softyen_login_attempt(text,uuid) to service_role;
create or replace function softyen.team_access(action text, target text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor text; member uuid;
begin
 select r.access_role into actor from softyen.admin_roles r join auth.users u on u.id=r.user_id
 where u.id=auth.uid() and u.deleted_at is null and u.email_confirmed_at is not null
 and (u.banned_until is null or u.banned_until<now());
 if action='orders' and actor='owner' then return softyen.read_dashboard(); end if;
 if action='orders' and actor='staff' then
  return jsonb_build_object('orders',(select coalesce(jsonb_agg(jsonb_build_object(
    'created_at',created_at,'receipt',jsonb_build_object(
    'id',receipt->'id','phone',receipt->'phone','totalPaise',receipt->'totalPaise',
    'payment',receipt->'payment','paymentStatus',receipt->'paymentStatus','pickup',receipt->'pickup',
    'items',(select jsonb_agg(jsonb_build_object('id',i->'id','quantity',i->'quantity',
      'grams',i->'grams','extras',i->'extras') order by n)
      from jsonb_array_elements(receipt->'items') with ordinality as items(i,n))
    )) order by created_at desc),'[]'::jsonb) from softyen.orders
    where receipt->>'status'='confirmed'));
 end if;
 if actor is distinct from 'owner' then raise insufficient_privilege; end if;
 if action='directory' then
  return (select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'username',(select username from softyen.login_ids where user_id=u.id),'role',r.access_role,
    'self',u.id=auth.uid()) order by r.access_role,u.email),'[]'::jsonb)
    from softyen.admin_roles r join auth.users u on u.id=r.user_id where u.deleted_at is null);
 elsif action='provision_owner' then
  select id into strict member from auth.users where id=target::uuid
    and raw_app_meta_data->>'created_by'=auth.uid()::text
    and raw_app_meta_data->>'initial_role'='owner'
    and created_at>now()-interval '2 minutes'
    and email_confirmed_at is not null and deleted_at is null and banned_until is null;
  insert into softyen.admin_roles(user_id,access_role) values(member,'owner');
 elsif action='add' then
  select id into strict member from auth.users where lower(email)=lower(trim(target))
    and email_confirmed_at is not null and deleted_at is null and (banned_until is null or banned_until<now());
  insert into softyen.admin_roles values(member,'staff');
 elsif action='remove' then
  delete from softyen.admin_roles where user_id=target::uuid and access_role='staff';
  if not found then raise exception 'Staff account unavailable'; end if;
 elsif action is distinct from 'list' then raise exception 'Invalid operation';
 end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'email',u.email) order by u.email),'[]'::jsonb)
 from softyen.admin_roles r join auth.users u on u.id=r.user_id where r.access_role='staff');
end $$;
