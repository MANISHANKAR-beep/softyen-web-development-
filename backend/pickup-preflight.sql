-- The final edge_pickup call still checks the fingerprint and current revision
-- under lock. A retry can return a saved receipt without reading the menu.
begin;
create or replace function public.pickup_preflight(request_id text,signature text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare saved jsonb;
begin
 saved:=public.edge_pickup(request_id,signature,null,null,false);
 if saved is not null then return jsonb_build_object('saved',saved); end if;
 return jsonb_build_object('menu',public.softyen_menu());
end $$;
revoke all on function public.pickup_preflight(text,text) from public,anon,authenticated;
grant execute on function public.pickup_preflight(text,text) to service_role;
commit;
