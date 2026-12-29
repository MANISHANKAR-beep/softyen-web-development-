do $$
begin
 if not exists(select from vault.secrets where name='softyen_snapshot_key') then
 perform vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'softyen_snapshot_key');
 end if;
end $$;
create table softyen.business_snapshots(day date primary key, saved_at timestamptz not null default now(), payload bytea not null);
alter table softyen.business_snapshots enable row level security;
revoke all on softyen.business_snapshots from public,anon,authenticated,service_role;
create or replace function softyen.snapshot_business() returns void language plpgsql set search_path='' as $$
declare
 d date := (now() at time zone 'Asia/Kolkata')::date;
 k text;
 doc jsonb;
 encrypted bytea;
begin
 select decrypted_secret into strict k from vault.decrypted_secrets where name='softyen_snapshot_key';
 select jsonb_build_object(
 'orders',array(select to_jsonb(o) from softyen.orders o),
 'order_activity',array(select to_jsonb(a) from softyen.order_activity a),
 'menu_versions',array(select to_jsonb(m) from softyen.menu_versions m),
 'daily_numbers',array(select to_jsonb(n) from softyen.daily_numbers n),
 'softyen_gallery',array(select to_jsonb(g) from public.softyen_gallery g),
 'order_policy',array(select to_jsonb(p) from softyen.order_policy p)) into doc;
 encrypted:=extensions.pgp_sym_encrypt(doc::text,k,'cipher-algo=aes256,compress-algo=1');
 if extensions.pgp_sym_decrypt(encrypted,k)::jsonb is distinct from doc then raise exception 'Snapshot verification failed'; end if;
 insert into softyen.business_snapshots(day,payload) values(d,encrypted) on conflict(day) do update set payload=excluded.payload,saved_at=excluded.saved_at;
 delete from softyen.business_snapshots where day<d-6;
end $$;
revoke all on function softyen.snapshot_business() from public,anon,authenticated,service_role;
select softyen.snapshot_business();
select cron.schedule('softyen-snapshots','55 16 * * *','select softyen.snapshot_business()');
