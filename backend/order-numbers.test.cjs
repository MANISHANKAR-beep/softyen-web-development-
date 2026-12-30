const {PGlite}=require('@electric-sql/pglite')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
 const db=new PGlite()
 const load=name=>db.exec(fs.readFileSync(name+'.sql','utf8'))
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
 create function auth.uid() returns uuid language sql as $$select '10000000-0000-4000-8000-000000000000'::uuid$$;
 create table auth.users(id uuid primary key,deleted_at timestamptz,email_confirmed_at timestamptz,banned_until timestamptz);
 insert into auth.users values(auth.uid(),null,now(),null);`)
 for(const file of ['schema','dashboard','analytics','menu','edge-pickup','order-push','business','staff','order-numbers'])await load(file)
 await db.exec("insert into softyen.admin_roles values(auth.uid(),'owner')")
 await db.exec("create table softyen.login_ids(user_id uuid,username text)")
 const insert=async stamp=>(await db.query(`insert into softyen.orders values(gen_random_uuid(),gen_random_uuid()::text,'sig','{}',$1) returning receipt`,[stamp])).rows[0].receipt.orderNumber
 assert.equal(await insert('2020-01-01T18:29:58Z'),1)
 assert.equal(await insert('2020-01-01T18:29:59Z'),2)
 assert.equal(await insert('2020-01-01T18:30:00Z'),1)
 const visit=crypto.randomUUID()
 const order=async(key,dry=false)=>(await db.query("select public.edge_pickup($1,'sig',$2,0,$3) r",[key,JSON.stringify({id:crypto.randomUUID(),trackingVisit:visit,status:'confirmed',paymentStatus:'paid',totalPaise:4000,orderNumber:900}),dry])).rows[0].r
 await assert.rejects(order('dry',true),/Rollback verified/)
 await load('pickup-preflight')
 const preflight=async(key,signature='sig')=>(await db.query('select public.pickup_preflight($1,$2) r',[key,signature])).rows[0].r
 await db.exec('set role anon')
 await assert.rejects(preflight('first'),{code:'42501'})
 await db.exec('reset role')
 assert.equal((await preflight('first')).menu.revision,0)
 const first=await order('first')
 assert.deepEqual(await preflight('first'),{saved:first})
 await assert.rejects(preflight('first','different'),{code:'PT409'})
 assert.equal(first.orderNumber,1)
 assert.equal(first.trackingVisit,undefined)
 assert.deepEqual(await order('first'),first)
 assert.equal((await order('second')).orderNumber,2)
 await db.query("select public.record_store_event(gen_random_uuid(),$1,gen_random_uuid(),'view','Menu','Phone','Shop QR')",[visit])
 const stats=async()=>(await db.query("select public.store_insights(d,d)->'shopQR' s from (select (now() at time zone 'Asia/Kolkata')::date d) a")).rows[0].s
 assert.deepEqual(await stats(),{visits:1,visitors:1,ordered:1,paid:1,paidOrders:2,paidPaise:8000})
 await db.query("update softyen.orders set receipt=receipt||'{\"status\":\"cancelled\"}' where id=$1",[first.id])
 assert.equal((await stats()).paidPaise,4000)
 assert.equal((await order('third')).orderNumber,3)
 await db.exec("update softyen.admin_roles set access_role='staff'")
 const staff=(await db.query("select softyen.team_access('orders','')->'orders' as orders")).rows[0].orders
 assert.deepEqual(staff.map(r=>r.receipt.orderNumber).sort(),[2,3])
 await db.close()
 console.log('Daily numbering, retries, rollback, QR attribution and staff projection passed')
})().catch(e=>{console.error(e.message,e.detail,e.where,e.stack.slice(0,350));process.exit(1)})
