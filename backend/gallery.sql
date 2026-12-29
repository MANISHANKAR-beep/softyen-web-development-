begin;
create function softyen.gallery_owner() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from softyen.admin_roles r join auth.users u on u.id=r.user_id
 where r.user_id=auth.uid() and r.access_role='owner' and u.email_confirmed_at is not null
 and u.deleted_at is null and (u.banned_until is null or u.banned_until<now()))
$$;
revoke all on function softyen.gallery_owner() from public,anon;
grant execute on function softyen.gallery_owner() to authenticated;

create table public.softyen_gallery(
 file text primary key check(file ~ '^[a-z0-9-]+[.]webp$'),
 title text not null check(length(btrim(title)) between 1 and 80),
 category text not null check(category in ('kids','classic','baby','kids baby')),
 created_at timestamptz not null default now()
);
alter table public.softyen_gallery enable row level security;
revoke all on public.softyen_gallery from public,anon,authenticated;
grant select on public.softyen_gallery to anon,authenticated;
grant insert(file,title,category),update(title),delete on public.softyen_gallery to authenticated;
create policy gallery_read on public.softyen_gallery for select using(true);
create policy gallery_write on public.softyen_gallery for all to authenticated
 using(softyen.gallery_owner()) with check(softyen.gallery_owner());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('softyen-gallery','softyen-gallery',true,1048576,array['image/webp']);
create policy gallery_upload on storage.objects for insert to authenticated
 with check(bucket_id='softyen-gallery' and name ~ '^upload-(thumb-)?[0-9a-f-]+[.]webp$' and softyen.gallery_owner());
create policy gallery_list on storage.objects for select to authenticated
 using(bucket_id='softyen-gallery' and softyen.gallery_owner());
create policy gallery_remove on storage.objects for delete to authenticated
 using(bucket_id='softyen-gallery' and softyen.gallery_owner()
 and not exists(select from public.softyen_gallery g where g.file=replace(objects.name,'upload-thumb-','upload-')));

insert into public.softyen_gallery(file,title,category) values
('01-biscoff-caramel.webp', 'Lotus Biscoff cake', 'classic'),
('02-pikachu.webp', 'Pikachu cake', 'kids'),
('03-unicorn-drip.webp', 'Unicorn drip cake', 'kids'),
('04-avengers.webp', 'Avengers cake', 'kids'),
('05-chocolate-23.webp', 'Chocolate truffle design cake', 'classic'),
('06-dark-chocolate.webp', 'Chocolate truffle cake', 'classic'),
('07-anniversary.webp', 'Rasamalai almond cake', 'classic'),
('08-gender-reveal.webp', 'Twin gender-reveal cake', 'baby'),
('09-cycle.webp', 'Bike-shaped birthday cake', 'kids'),
('10-motu-patlu.webp', 'Motu Patlu cake', 'kids'),
('11-twin-first-birthday.webp', 'Twin first-birthday cakes', 'kids baby'),
('12-half-birthday.webp', 'Half-birthday cake', 'baby'),
('13-kitkat-gems.webp', 'KitKat and Gems cake', 'classic'),
('14-caramel-mirror.webp', 'Cappuccino coffee cake', 'classic'),
('15-its-a-boy.webp', 'It’s a boy baby-shower cake', 'baby'),
('16-two-tier-macarons.webp', 'Two-tier macaron drip cake', 'classic');
commit;
