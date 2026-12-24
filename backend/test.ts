import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {randomUUID} from 'node:crypto'
import {start} from './main'
test('takeaway API',async t=>{
 const staff=randomUUID(),owner=randomUUID()
 const app=await start(0,staff,owner)
 t.after(()=>app.close())
 const base=await app.getUrl()+'/api/v1/'
 const body={name:'Test',phone:'9000000000',payment:'at_pickup',items:[{id:'softy|Vanilla Cup / Cone',quantity:2}]}
 const post=(data:object,key=randomUUID())=>fetch(base+'orders',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify(data)})
 const get=(path:string,key:string)=>fetch(base+path,{headers:{Authorization:'Bearer '+key}})
 await t.test('concurrent retries and conflict',async()=>{
  const key=randomUUID()
  const [a,b]=await Promise.all([post(body,key),post(body,key)])
  assert.equal(a.status,201)
  const receipt=await a.json()
  assert.equal(receipt.totalPaise,8000)
  assert.equal(receipt.status,'confirmed')
  assert.equal(receipt.paymentStatus,'unpaid')
  assert.deepEqual(await b.json(),receipt)
  assert.equal((await post({...body,name:'Test',phone:'9000000001'},key)).status,409)
 })
 await t.test('reject tampering and online payments',async()=>{
  for(const patch of [{pickupMethod:'online'},{totalPaise:1},{payment:'card'},{paymentStatus:'paid'},{items:[]}]){
   assert.equal((await post({...body,...patch})).status,400)
  }
 })
 await t.test('cake pickup and extras',async()=>{
  const cake={...body,items:[{id:'eggless|Vanilla',grams:500,quantity:1,extras:['Drawing']}]}
  assert.equal((await post(cake)).status,400)
  assert.equal((await post({...cake,pickup:'2020-01-01T10:00:00+05:30'})).status,400)
  assert.equal((await (await post({...cake,pickup:new Date(Date.now()+86400000).toISOString()})).json()).totalPaise,70000)
 })
 await t.test('permissions',async()=>{
  assert.equal((await get('orders','invalid')).status,403)
  assert.equal((await (await get('orders',staff)).json()).length,2)
  assert.equal((await get('summary',staff)).status,403)
  assert.deepEqual(await (await get('summary',owner)).json(),{orders:2,unpaid_paise:78000})
 })
 await t.test('counter methods start unpaid',async()=>{
  for(const pickupMethod of ['cash','upi','card']){
   const order=await (await post({...body,pickupMethod})).json()
   assert.equal(order.paymentStatus,'unpaid')
   assert.equal(order.pickupMethod,pickupMethod)
  }
 })
})

import {mkdtempSync,rmSync} from 'node:fs'
import {supabase} from './accounts'
test('restart retains orders and verified identities control access',async t=>{
 const dir=mkdtempSync('/tmp/softyen-db-')
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const first=await start(0,undefined,undefined,dir)
 const response=await fetch(await first.getUrl()+'/api/v1/orders',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':randomUUID()},body:JSON.stringify({name:'Test',phone:'9000000000',payment:'at_pickup',items:[{id:'softy|Vanilla Cup / Cone',quantity:1}]})})
 assert.equal(response.status,201)
 await first.close()
 const owner=randomUUID(),staff=randomUUID()
 const auth=supabase({SUPABASE_URL:'https://example.invalid',SUPABASE_PUBLISHABLE_KEY:'test',OWNER_USER_ID:owner,STAFF_USER_IDS:staff})
 const second=await start(0,undefined,undefined,dir,auth)
 t.after(()=>second.close())
 const base=await second.getUrl()+'/api/v1/'
 const real=global.fetch
 t.mock.method(global,'fetch',async(url:URL,options:any)=>{
  if(String(url).endsWith('/user'))return Response.json({id:options.headers.Authorization.slice(7)})
  return Response.json({access_token:JSON.parse(options.body).password})
 })
 for(const key of [staff,owner,randomUUID()]){
  const result=await real(base+'login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'person@example.com',password:key})})
  assert.equal(result.status,key===owner||key===staff?201:403)
  const headers={Authorization:'Bearer '+key}
  assert.equal((await real(base+'summary',{headers})).status,key===owner?200:403)
  if(key===staff)assert.equal((await (await real(base+'orders',{headers})).json()).length,1)
 }
})
