const {PGlite}=require('@electric-sql/pglite')
const assert=require('node:assert/strict')
;(async()=>{
 const db=new PGlite()
 try{
  await db.exec('create role anon;create role authenticated;create role service_role;create schema softyen;')
  await db.exec(require('fs').readFileSync(__dirname+'/customer-news.sql','utf8'))
  const call=async(operation,sub=null)=>(await db.query('select public.shop_news($1,$2::jsonb) as result',[operation,JSON.stringify(sub)])).rows[0].result
  for(const role of ['anon','authenticated']){
   await db.exec('set role '+role)
   await assert.rejects(call('list'),{code:'42501'})
   await db.exec('reset role')
  }
  await db.exec('set role service_role')
  const sub={endpoint:'https://fcm.googleapis.com/example',keys:{auth:'a'.repeat(22),p256dh:'b'.repeat(87)}}
  await assert.rejects(call('add',{}),{code:'PT400'})
  await call('add',sub)
  await call('add',sub)
  assert.deepEqual(await call('list'),[sub])
  await call('remove',sub)
  assert.deepEqual(await call('list'),[])
  console.log('Customer update permissions, validation and unsubscribe passed')
 }finally{await db.close()}
})()
