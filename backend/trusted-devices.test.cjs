const {PGlite}=require('@electric-sql/pglite')
const assert=require('node:assert/strict')
const fs=require('node:fs')
require('node:test')('staff isolation, revocation and active JWT denial',async()=>{
 const db=new PGlite()
 const id=n=>'10000000-0000-4000-8000-00000000000'+n
 const login=n=>db.exec("set role authenticated;set test.sid='"+id(n)+"';set test.actor='"+id(n===1?1:2)+"'")
 await db.exec(`create role anon;create role authenticated;create schema auth;create schema softyen;
 create function auth.uid() returns uuid language sql as $$select current_setting('test.actor')::uuid$$;
 create function auth.jwt() returns jsonb language sql as $$select jsonb_build_object('session_id',current_setting('test.sid'))$$;
 create table auth.users(id uuid,deleted_at timestamptz,email_confirmed_at timestamptz default now(),banned_until timestamptz);
 create table auth.sessions(id uuid primary key,user_id uuid,created_at timestamptz default now(),not_after timestamptz);
 create table softyen.admin_roles(user_id uuid,access_role text);
 create table softyen.push_devices(owner_id uuid);
 insert into auth.users(id) values('${id(1)}'),('${id(2)}');
 insert into softyen.admin_roles values('${id(1)}','owner'),('${id(2)}','staff');
 insert into auth.sessions(id,user_id) values('${id(1)}','${id(1)}'),('${id(2)}','${id(2)}'),('${id(3)}','${id(2)}');
 create function public.desk_updates() returns uuid language sql security definer as $$select auth.uid()$$;`)
 await db.exec(fs.readFileSync('trusted-devices.sql','utf8'))
 const query=async sql=>(await db.query('select '+sql+' as value')).rows[0].value
 await login(2)
 assert.equal(await query("shop_devices('register',null,'Counter')"),true)
 await assert.rejects(query("shop_devices('list')"),{code:'42501'})
 await assert.rejects(query("shop_devices('revoke','"+id(3)+"')"),{code:'42501'})
 await login(1)
 assert.equal(await query("shop_devices('register',null,'Owner')"),false)
 assert.equal((await query("shop_devices('list')")).length,2)
 assert.equal((await query("shop_devices('revoke','"+id(2)+"')")).length,1)
 await login(2)
 await assert.rejects(query('desk_updates()'),{code:'42501'})
 await assert.rejects(query("shop_devices('register',null,'Bypass')"),{code:'42501'})
 await login(3)
 assert.equal(await query('desk_updates()'),id(2))
 await db.close()
})
