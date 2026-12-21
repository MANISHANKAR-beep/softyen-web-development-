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
  return (select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'email',u.email,'role',r.access_role,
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
