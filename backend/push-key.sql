-- Only the edge worker can initialize or retrieve the VAPID key pair.
create function public.order_push_key(candidate jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare pair jsonb;
begin
 perform pg_advisory_xact_lock(hashtextextended('softyen_order_push',0));
 select decrypted_secret::jsonb into pair from vault.decrypted_secrets where name='softyen_order_push';
 if pair is null and candidate is not null then
   perform vault.create_secret(candidate::text,'softyen_order_push');
   pair := candidate;
 end if;
 return pair;
end $$;
revoke all on function public.order_push_key(jsonb) from public,anon,authenticated;
grant execute on function public.order_push_key(jsonb) to service_role;
