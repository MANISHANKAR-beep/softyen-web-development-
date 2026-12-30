begin;
create table if not exists softyen.order_policy(
 singleton boolean primary key default true check(singleton),
 paused boolean not null default false,
 opens time not null, closes time not null,
 version integer not null default 0,
 check(opens<>closes and closes<'24:00' and opens<'24:00' and extract(second from opens)=0 and extract(second from closes)=0)
);
insert into softyen.order_policy(opens,closes) values('11:00','22:00') on conflict (singleton) do nothing;
alter table softyen.order_policy enable row level security;
revoke all on softyen.order_policy from public,anon,authenticated;

-- Keep legacy time columns for existing snapshots only.
drop function if exists public.save_ordering(integer,boolean,time,time);
create or replace function public.ordering_status() returns jsonb language sql volatile security definer set search_path='' as $$
 select jsonb_build_object('paused',paused,'version',version,'open',not paused)
 from softyen.order_policy
$$;
revoke all on function public.ordering_status() from public;
grant execute on function public.ordering_status() to anon,authenticated;

create or replace function public.save_ordering(expected integer, hold boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from softyen.admin_roles r join auth.users u on u.id=r.user_id
   where u.id=auth.uid() and r.access_role='owner' and u.deleted_at is null and u.email_confirmed_at is not null
   and (u.banned_until is null or u.banned_until<now())) then raise insufficient_privilege; end if;
 update softyen.order_policy set paused=hold, version=version+1 where version=expected;
 if not found then raise sqlstate 'PT409'; end if;
 return public.ordering_status();
end $$;
revoke all on function public.save_ordering(integer,boolean) from public,anon;
grant execute on function public.save_ordering(integer,boolean) to authenticated;

-- Idempotent retries return the existing receipt before this insert trigger runs.
create or replace function softyen.check_order_policy() returns trigger language plpgsql security definer set search_path='' as $$
declare p softyen.order_policy; phone_number text:=new.receipt->>'phone';
begin
 select * into strict p from softyen.order_policy for share;
 if p.paused then raise sqlstate 'PT423'; end if;
 perform pg_advisory_xact_lock(hashtextextended(phone_number,1));
 if (select count(*) from softyen.orders where created_at>now()-interval '10 minutes'
   and receipt->>'phone'=phone_number)>=8 then raise sqlstate 'PT429'; end if;
 return new;
end $$;
drop function if exists softyen.in_hours(time,time,time);
create or replace trigger check_order_policy before insert on softyen.orders for each row execute function softyen.check_order_policy();
commit;
