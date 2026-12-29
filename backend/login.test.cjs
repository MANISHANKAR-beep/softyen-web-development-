const {PGlite}=require('@electric-sql/pglite')
const assert=require('node:assert/strict')
const sql=require('node:fs').readFileSync(__dirname+'/usernames.sql','utf8')
;(async()=>{
 const db=new PGlite()
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create schema softyen;create schema auth;
 create table auth.users(id uuid primary key,email text,deleted_at timestamptz,email_confirmed_at timestamptz,banned_until timestamptz);
 insert into auth.users values(gen_random_uuid(),'example@example.invalid',null,now(),null);
 create table softyen.admin_roles as select id user_id,'staff'::text access_role from auth.users;
 ${sql.slice(0,sql.indexOf(';')+1)}
 insert into softyen.login_ids select id,'TEST' from auth.users;
 ${sql.slice(sql.indexOf('create function public.softyen_login_attempt'),sql.indexOf('create or replace function softyen.team_access'))}`)
 const read=name=>require('node:fs').readFileSync(__dirname+'/'+name+'.sql','utf8')
 await db.exec(`create function auth.uid() returns uuid language sql as $$ select id from auth.users limit 1 $$;
 create table softyen.orders(created_at timestamptz,receipt jsonb);
 insert into softyen.orders values(now(),'{"status":"confirmed","name":"Meera","note":"private","items":[]}');`)
 await db.exec(read('staff'))
 await db.exec(read('staff-shift'))
 const item=(await db.query("select softyen.team_access('orders','')->'orders'->0->'receipt' as item")).rows[0].item
 assert.equal(item.name,'Meera')
 assert.equal(item.note,undefined)
 const attempt=async()=> (await db.query("select public.softyen_login_attempt('test') as result")).rows[0].result
 for(const role of ['anon','authenticated']){
  await db.exec('set role '+role)
  await assert.rejects(attempt(),{code:'42501'})
  await db.exec('reset role')
 }
 await db.exec('set role service_role')
 for(let n=0;n<5;n++) assert.equal((await attempt()).role,'staff')
 assert.equal(await attempt(),null)
 await db.exec("reset role;update softyen.login_ids set window_start=now()-interval '15 minutes';set role service_role")
 assert.ok(await attempt())
 console.log('Login permissions and lockout window passed')
 }finally{await db.close()}
})()
