create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
do $$
begin
 if not exists(select from vault.secrets where name='softyen_daily_token') then
 perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'softyen_daily_token');
 end if;
end $$;
create or replace function public.check_daily_token(candidate text) returns boolean
language sql security definer set search_path='' as $$
 select exists(select from vault.decrypted_secrets where name='softyen_daily_token' and length(candidate)=64 and decrypted_secret=candidate)
$$;
revoke all on function public.check_daily_token(text) from public,anon,authenticated;
grant execute on function public.check_daily_token(text) to service_role;
