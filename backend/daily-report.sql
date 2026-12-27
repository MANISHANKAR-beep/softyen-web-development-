-- Apply daily-auth.sql first. 16:57 UTC is 22:27 in Chennai.
do $$
begin
 if not exists(select 1 from vault.decrypted_secrets where name='softyen_daily_token' and length(decrypted_secret)>=32)
 then raise exception 'Configure softyen_daily_token first'; end if;
end $$;
select cron.schedule('softyen-daily-report','57 16 * * *',$job$
 select net.http_post(url:='https://pyusurrakelvdxvzxqye.supabase.co/functions/v1/pickup',
 headers:=jsonb_build_object('x-softyen-mode','daily','Authorization','Bearer '||
 (select decrypted_secret from vault.decrypted_secrets where name='softyen_daily_token')),
 body:='{}'::jsonb,timeout_milliseconds:=30000)
$job$);
