const {PGlite}=require('@electric-sql/pglite')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
 const db=new PGlite()
 await db.exec(`create role anon;create role authenticated;create schema auth;
 create function auth.uid() returns uuid language sql as $$select '10000000-0000-4000-8000-000000000000'::uuid$$;
 create table auth.users(id uuid,deleted_at timestamptz,email_confirmed_at timestamptz,banned_until timestamptz);
 insert into auth.users values(auth.uid(),null,now(),null);`)
 await db.exec(fs.readFileSync('schema.sql','utf8'))
 await db.exec(`create role service_role;
 create table softyen.login_ids(user_id uuid,username text);
 create table softyen.push_devices(owner_id uuid,device jsonb);
 create table softyen.admin_roles(user_id uuid,access_role text);
 insert into softyen.admin_roles values(auth.uid(),'staff');
 insert into softyen.push_devices values(auth.uid(),'{}');
 insert into softyen.login_ids values(auth.uid(),'SY-STAFF-01');
 insert into softyen.orders values(auth.uid(),'test','hash','{"status":"confirmed","paymentStatus":"unpaid","totalPaise":9000}',now());`)
 for(const f of ['collect-payment','business'])await db.exec(fs.readFileSync(f+'.sql','utf8'))
 const read=()=>db.query('select public.shop_activity(0) log')
 const pay=()=>db.query("select public.collect_softyen_payment(auth.uid(),'upi')")
 const devices=async()=> (await db.query('select public.daily_owner_targets()')).rows.length
 assert.equal(await devices(),0)
 await pay()
 await assert.rejects(pay(),{code:'PT409'})
 await assert.rejects(read(),{code:'42501'})
 await db.exec("update softyen.admin_roles set access_role='owner';update softyen.orders set receipt=receipt||'{\"status\":\"cancelled\"}'::jsonb")
 assert.equal(await devices(),1)
 const log=(await read()).rows[0].log
 assert.equal(log.length,2)
 assert.equal(log[0].action,'Order cancelled')
 assert.equal(log[1].actor,'SY-STAFF-01')
 assert.equal(log[1].method,'upi')
 assert.equal(log[1].amount,9000)
 await db.exec('set role anon')
 await assert.rejects(read(),{code:'42501'})
 await assert.rejects(devices(),{code:'42501'})
 await db.close()
 console.log('Audit and notification permissions passed')
})().catch(e=>{console.error(e.message);process.exit(1)})
