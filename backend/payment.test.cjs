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
 await db.exec(`create table softyen.admin_roles(user_id uuid,access_role text);
 insert into softyen.admin_roles values(auth.uid(),'staff');
 insert into softyen.orders(id,request_key,fingerprint,receipt) values(auth.uid(),'example','hash','{"status":"confirmed","paymentStatus":"unpaid","payment":"cash"}');`)
 await db.exec(fs.readFileSync('collect-payment.sql','utf8'))
 const pay=m=>db.query('select public.collect_softyen_payment(auth.uid(),$1) as receipt',[m])
 await db.exec("update softyen.admin_roles set access_role='revoked'")
 await assert.rejects(pay('upi'),/Team access required/)
 await db.exec("update softyen.admin_roles set access_role='staff'")
 await assert.rejects(pay('invalid'),{code:'PT400'})
 assert.deepEqual((await pay('cash')).rows[0].receipt,{payment:'cash',paymentStatus:'paid'})
 assert.equal((await db.query("select receipt->>'paidBy'=auth.uid()::text as audited from softyen.orders")).rows[0].audited,true)
 await assert.rejects(pay('card'),{code:'PT409'})
 await db.exec("update softyen.orders set receipt=jsonb_build_object('status','cancelled','paymentStatus','unpaid')")
 await assert.rejects(pay('card'),{code:'PT409'})
 await db.exec("update softyen.orders set receipt=jsonb_build_object('status','confirmed','paymentStatus','unpaid')")
 await db.exec("update softyen.admin_roles set access_role='owner'")
 await assert.rejects(pay('invalid'),{code:'PT400'})
 const {rows:[{receipt}]}=await pay('upi')
 assert.equal(receipt.payment,'upi')
 assert.equal(receipt.paymentStatus,'paid')
 await assert.rejects(pay('card'),{code:'PT409'})
 await db.close()
 console.log('Owner, staff, validation and repeat collection checks passed')
})().catch(e=>{console.error(e.message);process.exit(1)})
