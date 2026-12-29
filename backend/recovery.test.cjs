// Disposable database only. No live credentials or production rows.
const {PGlite}=require('@electric-sql/pglite')
const {pgcrypto}=require('@electric-sql/pglite/contrib/pgcrypto')
const assert=require('node:assert/strict')
const read=name=>require('node:fs').readFileSync(__dirname+'/'+name+'.sql','utf8')
;(async()=>{
 const db=new PGlite({extensions:{pgcrypto}})
 try{
 await db.exec(`create role anon; create role authenticated; create role service_role;
 create schema extensions; create extension pgcrypto with schema extensions;
 create schema vault; create view vault.decrypted_secrets as
 select 'softyen_snapshot_key' as name,'test-only' as decrypted_secret;`)
 await db.exec(read('schema'))
 for(const file of ['business','menu','ordering']) await db.exec(read(file).match(/create table softyen[^;]+;/i)[0])
 await db.exec(read('order-numbers').split('-- Extend the installed')[0]+'commit;')
 await db.exec(read('gallery').match(/create table public.softyen_gallery[^;]+;/i)[0])
 await db.exec(`insert into public.softyen_gallery(file,title,category) values('cake.webp','Birthday','classic');
 insert into softyen.orders values(gen_random_uuid(),'demo','test','{"totalPaise":4000}');
 insert into softyen.menu_versions values(1,'[]',now(),gen_random_uuid());
 insert into softyen.order_policy(opens,closes) values('11:00','22:00');
 insert into softyen.order_activity(actor,action,order_id,amount,method)
 select 'demo','Payment confirmed',id,4000,'upi' from softyen.orders;`)
 const sql=read('snapshots')
 await db.exec(sql.slice(sql.indexOf('create table'),sql.indexOf('select cron.schedule')))
 await db.exec(`insert into softyen.business_snapshots(day,payload)
 select day-i,payload from softyen.business_snapshots cross join generate_series(1,7) i;
 update softyen.order_policy set paused=true;
 select softyen.snapshot_business();`)
 const rows=async sql=>(await db.query(sql)).rows
 assert.equal((await rows('select day from softyen.business_snapshots')).length,7)
 await db.exec(`create temp table decoded as select extensions.pgp_sym_decrypt(payload,'test-only')::jsonb as doc
 from softyen.business_snapshots order by day desc limit 1`)
 await db.exec('alter table softyen.orders disable trigger assign_order_number')
 for(const name of ['orders','menu_versions','order_policy','order_activity','daily_numbers','softyen_gallery']){
  const table=(name==='softyen_gallery'?'public.':'softyen.')+name
  const expected=await rows('select * from '+table)
  await db.exec(`truncate ${table}; insert into ${table} overriding system value
   select r.* from decoded,jsonb_populate_recordset(null::${table},doc->'${name}') r`)
  assert.deepEqual(await rows('select * from '+table),expected)
 }
 await db.exec(`alter table softyen.orders enable trigger assign_order_number;
 insert into softyen.orders values(gen_random_uuid(),'second','test','{"totalPaise":6000}')`)
 assert.equal((await rows("select receipt from softyen.orders where request_key='second'"))[0].receipt.orderNumber,2)
 console.log('Six tables restored, numbering resumed, same-day update and seven-day retention verified')
 }finally{await db.close()}
})()
