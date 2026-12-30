const {PGlite}=require('@electric-sql/pglite')
const assert=require('node:assert/strict')
const fs=require('node:fs')
;(async()=>{
 const db=new PGlite()
 await db.exec(`create role anon;create role authenticated;create schema auth;create schema softyen;create schema realtime;
 create function auth.uid() returns uuid language sql as $$select '10000000-0000-4000-8000-000000000000'::uuid$$;
 create table auth.users(id uuid,deleted_at timestamptz,email_confirmed_at timestamptz,banned_until timestamptz);
 insert into auth.users values(auth.uid(),null,now(),null);
 create table softyen.admin_roles(user_id uuid,access_role text);
 create table softyen.orders(receipt jsonb,id uuid primary key default gen_random_uuid(),created_at timestamptz default now());
 create function softyen.team_access(text,text) returns jsonb language sql as $$select '{"orders":[]}'::jsonb$$;
 create table realtime.messages(extension text,payload jsonb);
 create function realtime.topic() returns text language sql as $$select 'order-desk'::text$$;
 create function realtime.send(jsonb,text,text,boolean) returns void language sql as $$
 insert into realtime.messages select 'broadcast',$1 where $2='changed' and $3='order-desk' and $4;
 $$;`)
 await db.exec(fs.readFileSync('order-stream.sql','utf8'))
 const allowed=async()=> (await db.query('select public.can_watch_softyen_orders() as ok')).rows[0].ok
 assert.equal(await allowed(),false)
 await db.exec("insert into softyen.admin_roles values(auth.uid(),'staff')")
 assert.equal(await allowed(),true)
 await db.exec("update softyen.admin_roles set access_role='owner'")
 assert.equal(await allowed(),true)
 await db.exec("update auth.users set banned_until=now()+interval '1 hour'")
 assert.equal(await allowed(),false)
 await db.exec(`insert into softyen.orders values('{"name":"Sample"}');update softyen.orders set receipt='{}';delete from softyen.orders;`)
 assert.deepEqual((await db.query('select payload from realtime.messages')).rows.map(x=>x.payload),[{},{},{}])
 const read=async(since,role='staff')=>(await db.query('select public.desk_updates($1,$2) as data',[since,role])).rows[0].data
 await assert.rejects(read(null),{code:'42501'})
 await db.exec("update auth.users set banned_until=null;update softyen.admin_roles set access_role='staff'")
 const initial=await read(null)
 assert.equal(initial.full,true)
 assert.equal(initial.revision,3)
 await db.exec(`insert into softyen.orders(receipt) select jsonb_build_object('status','confirmed','items','[]'::jsonb,'note','private','name','Sample') from generate_series(1,1000)`)
 const batch=await read(initial.revision)
 assert.equal(batch.orders.length,1000)
 assert.equal(batch.orders[0].receipt.note,undefined)
 assert.equal((await read(batch.revision)).orders.length,0)
 await db.exec("update softyen.orders set receipt=receipt||'{\"payment\":\"upi\"}' where id=(select id from softyen.orders limit 1)")
 const edit=await read(batch.revision)
 assert.equal(edit.orders.length,1)
 assert.equal(edit.orders[0].receipt.payment,'upi')
 await db.query("delete from softyen.orders where id=$1",[edit.orders[0].receipt.id])
 assert.equal((await read(edit.revision)).orders[0].removed,edit.orders[0].receipt.id)
 assert.equal((await read(edit.revision,'owner')).full,true)
 console.log('1000 order batch bytes',JSON.stringify(batch).length,'one edit bytes',JSON.stringify(edit).length)
 await db.exec("drop function realtime.send(jsonb,text,text,boolean);insert into softyen.orders values('{}')")
 await db.close()
 console.log('Order signals, access checks and outage fallback passed')
})().catch(e=>{console.error(e.message);process.exit(1)})
