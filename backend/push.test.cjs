const {PGlite}=require('@electric-sql/pglite')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
 const db=new PGlite()
 await db.exec(`create role service_role;create role anon;create role authenticated;create schema auth;
 create function auth.uid() returns uuid language sql as $$select '10000000-0000-4000-8000-000000000000'::uuid$$;
 create table auth.users(id uuid primary key,deleted_at timestamptz,email_confirmed_at timestamptz,banned_until timestamptz);
 insert into auth.users values(auth.uid(),null,now(),null);`)
 await db.exec(fs.readFileSync('schema.sql','utf8'))
 await db.exec(`create table softyen.admin_roles(user_id uuid,access_role text);
 insert into softyen.admin_roles values(auth.uid(),'staff');
 insert into softyen.orders(id,request_key,fingerprint,receipt) values(auth.uid(),'example','hash','{"status":"confirmed","paymentStatus":"unpaid","payment":"cash"}');`)
 await db.exec(fs.readFileSync('order-push.sql','utf8'))
 await db.exec(fs.readFileSync('staff-push.sql','utf8'))
 const device={endpoint:'https://fcm.googleapis.com/fake',keys:{auth:'a'.repeat(22),p256dh:'b'.repeat(87)}}
 const save=async(op,d=device)=>(await db.query('select public.order_push_device($1,$2) as ok',[op,JSON.stringify(d)])).rows[0].ok
 const targets=async()=> (await db.query('select public.order_push_targets()')).rows.length
 assert.equal(await save('enable'),true)
 assert.equal(await save('test'),true)
 assert.equal(await targets(),1)
 await save('disable')
 assert.equal(await targets(),0)
 await db.exec("update softyen.admin_roles set access_role='owner'")
 await assert.rejects(save('enable',{...device,endpoint:'https://example.com/fake'}))
 assert.equal(await save('enable'),true)
 await save('enable')
 assert.equal(await targets(),1)
 await db.exec("update softyen.admin_roles set access_role='staff'")
 assert.equal(await targets(),1)
 await db.exec('delete from softyen.admin_roles')
 await assert.rejects(save('enable'),/Team access required/)
 await db.exec("insert into softyen.admin_roles values(auth.uid(),'staff')")
 assert.equal(await targets(),0)
 await db.exec("update softyen.admin_roles set access_role='owner'")
 await save('disable')
 assert.equal(await targets(),0)
 await db.close()
 console.log('Owner and staff registration, validation, duplicate, revocation and disable checks passed')
})().catch(e=>{console.error(e.message);process.exit(1)})
