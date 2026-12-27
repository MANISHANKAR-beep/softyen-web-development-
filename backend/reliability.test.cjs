const {PGlite}=require('@electric-sql/pglite')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
 const db=new PGlite()
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role;
 create schema softyen;create schema auth;
 create function auth.uid() returns uuid language sql as $$select '10000000-0000-4000-8000-000000000000'::uuid$$;
 create table auth.users(id uuid,deleted_at timestamptz,email_confirmed_at timestamptz,banned_until timestamptz);
 insert into auth.users values(auth.uid(),null,now(),null);
 create table softyen.login_ids(user_id uuid,username text);
 insert into softyen.login_ids values(auth.uid(),'TEST');
 create table softyen.push_devices(endpoint text primary key,owner_id uuid,device jsonb);
 insert into softyen.push_devices values('private',auth.uid(),'{"secret":"private"}');
 create table softyen.business_snapshots(saved_at timestamptz);
 create table softyen.admin_roles(user_id uuid,access_role text);
 insert into softyen.admin_roles values(auth.uid(),'staff');`)
 await db.exec(fs.readFileSync(__dirname+'/reliability.sql','utf8'))
 const read=async()=> (await db.query("select public.desk_status('read') as result")).rows[0].result
 await assert.rejects(read(),{code:'42501'})
 await db.exec("update softyen.admin_roles set access_role='owner';select public.record_dispatch(current_date,2,1)")
 const info=await read()
 assert.equal(info.runs[0].failed,1)
 assert(!JSON.stringify(info).includes('private'))
 const id=info.devices[0].id
 await db.query("select public.desk_status('orders',$1,'off')",[id])
 await db.query("select public.desk_status('reports',$1,'off')",[id])
 for(const name of ['order_push_targets','daily_owner_targets'])assert.equal((await db.query('select * from public.'+name+'()')).rows.length,0)
 await db.query("select public.desk_status('remove',$1)",[id])
 assert.equal((await read()).devices.length,0)
 console.log('Permissions, redaction, delivery counts and device controls passed')
 }finally{await db.close()}
})()
