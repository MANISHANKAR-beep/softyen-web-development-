create function public.edge_pickup(request_id text, signature text, payload jsonb, revision integer, dry_run boolean)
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
 insert into softyen.orders(id,request_key,fingerprint,receipt) values((payload->>'id')::uuid,request_id,signature,payload);
 if dry_run then raise sqlstate 'PT422' using message='Rollback verified'; end if;
 return payload;
end $$;
revoke all on function public.edge_pickup(text,text,jsonb,integer,boolean) from public,anon,authenticated;
grant execute on function public.edge_pickup(text,text,jsonb,integer,boolean) to service_role;
grant usage on schema softyen to service_role;
grant execute on function public.softyen_menu(),softyen.menu_snapshot() to service_role;
