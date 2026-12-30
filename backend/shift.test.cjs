const assert=require('node:assert/strict')
const {test}=require('node:test')
const vm=require('node:vm')
const source=require('esbuild').buildSync({entryPoints:['admin/shift.ts'],bundle:true,write:false,format:'iife',globalName:'shift',define:{'process.env.SOFTYEN_URL':'"https://example.invalid"','process.env.SOFTYEN_KEY':'"example"'}}).outputFiles[0].text
test('persistent sessions survive reload, outages and IST midnight until sign-out',async()=>{
 let now=Date.parse('2026-12-29T18:27:00Z'),calls=0
 class Clock extends Date{static now(){return now}}
 const data=new Map()
 const load=()=>vm.runInNewContext(source+';shift',{Date:Clock,AbortSignal,crypto,navigator:{},localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},fetch:async()=>{
  if(!calls++)throw Error('offline')
  return Response.json({access_token:'new',refresh_token:'next',expires_at:now/1000+3600})
 }})
 let shift=load()
 assert.throws(()=>shift.beginShift({access_token:'owner'}))
 assert.equal(shift.onShift(),false)
 shift.beginShift({access_token:'staff',refresh_token:'first',expires_at:now/1000+100})
 shift=load()
 assert.equal(shift.resumed,'staff')
 now+=20000
 await assert.rejects(shift.currentToken('staff'),/offline/)
 assert.equal(shift.onShift(),true)
 assert.deepEqual(await Promise.all([shift.currentToken('staff'),shift.currentToken('staff')]),['new','new'])
 assert.equal(calls,2)
 assert.equal(load().resumed,'new')
 now=Date.parse('2026-12-29T18:30:00Z')
 assert.equal(await load().currentToken('new'),'new')
 const other=load()
 shift.clearShift()
 await assert.rejects(other.currentToken('new'),/Sign in/)
 shift.beginShift({access_token:'owner',refresh_token:'second',expires_at:now/1000+3600})
 assert.equal(load().resumed,'owner')
 shift.clearShift()
 assert.equal(load().onShift(),false)
})
test('tab sessions expire on close and trusted sessions survive a new tab',()=>{
 const store=()=>{
  const data=new Map()
  return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}
 }
 const localStorage=store(),tab=store()
 const load=sessionStorage=>vm.runInNewContext(source+';shift',{crypto,localStorage,sessionStorage})
 const session={access_token:'test',refresh_token:'renew',expires_at:1000}
 load(tab).beginShift(session,false)
 assert.equal(load(tab).resumed,'test')
 assert.equal(load(store()).resumed,undefined)
 load(tab).beginShift(session,true)
 assert.equal(load(store()).resumed,'test')
 load(store()).clearShift()
 assert.equal(load(tab).resumed,undefined)
})
