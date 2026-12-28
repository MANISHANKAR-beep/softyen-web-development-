import {checkout,hash,buildReceipt,site,BadRequestException,ConflictException} from './pricing.ts'
import {seed,renderCatalog} from './menu.ts'
import {ensureKeys,publicKey,broadcast,deliver,send} from './push.ts'
declare const EdgeRuntime:{waitUntil(p:Promise<void>):void}
const headers={'Access-Control-Allow-Origin':'https://softyen.vercel.app','Access-Control-Allow-Headers':'content-type,idempotency-key,x-softyen-mode,apikey,authorization,x-softyen-visit','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'}
const reply=(status:number,data:object)=>Response.json(data,{status,headers})
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const base=Deno.env.get('SUPABASE_URL')!
async function rpc(name:string,data:object){
 const r=await fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify(data)})
 if(!r.ok)throw r.status
 const result=await r.text()
 return result?JSON.parse(result):null
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers})
 if(req.method==='POST'&&req.headers.get('x-softyen-mode')==='customer'){
  try{
   const {action,device,message}=await req.json()
   if(action==='key'){await ensureKeys(rpc);return reply(200,{key:publicKey})}
   if(action==='add'||action==='remove'){
    if(!device?.endpoint||!device.keys)return reply(400,{})
    await rpc('shop_news',{operation:action,subscription:device})
    return reply(200,{ok:true})
   }
   if(action!=='announce'||typeof message!=='string'||!message.trim()||message.length>140)return reply(400,{})
   const authorization=req.headers.get('authorization')
   if(!authorization)return reply(403,{})
   const access=await fetch(base+'/rest/v1/rpc/softyen_team',{method:'POST',
    headers:{apikey:Deno.env.get('SUPABASE_ANON_KEY')!,authorization,'Content-Type':'application/json'},
    body:JSON.stringify({action:'list',target:''})})
   if(!access.ok)return reply(403,{})
   await access.body?.cancel()
   const devices=await rpc('shop_news',{operation:'list',subscription:null})
   await ensureKeys(rpc)
   let accepted=0
   async function publish(device:Parameters<typeof send>[0]){
    const status=await send(device,'shop-news',message.trim())
    if(status<300)accepted++
    if(status===404||status===410)await rpc('shop_news',{operation:'remove',subscription:device})
   }
   for(let i=0;i<devices.length;i+=10)await Promise.allSettled(devices.slice(i,i+10).map(publish))
   return reply(200,{accepted,total:devices.length})
  }catch{return reply(400,{})}
 }
 if(req.method==='POST'&&req.headers.get('x-softyen-mode')==='daily'){
  const candidate=req.headers.get('authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1]
  if(!candidate||await rpc('check_daily_token',{candidate})!==true)return reply(403,{})
  const devices=await rpc('daily_owner_targets',{})
  if(devices.length)await ensureKeys(rpc)
  if(req.headers.get("x-dry-run")==="1")return reply(200,{targets:devices.length})
  const day=new Date(Date.now()+19800000).toISOString().slice(0,10)
  const results=await Promise.allSettled(devices.map((device:Parameters<typeof deliver>[0])=>deliver(device,'summary-'+day,rpc)))
  const failed=results.filter(r=>r.status==='rejected'||r.value>=300).length
  await rpc("record_dispatch",{sent_day:day,targets:devices.length,failures:failed}).catch(()=>console.warn("Report log unavailable"))
  return reply(failed?502:200,{failed})
 }
 const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i
 if(req.method==='POST'&&req.headers.get('x-softyen-mode')==='measure'){
  if(req.headers.get('origin')!==headers['Access-Control-Allow-Origin']||Number(req.headers.get('content-length'))>1024)return reply(400,{})
  try{
   const {event_id,visit_id,browser_id,event_kind,page_name,device_type,source_name}=await req.json()
   if(![event_id,visit_id,browser_id].every(v=>typeof v==='string'&&uuid.test(v))||
     !['view','cart','checkout'].includes(event_kind)||!['Home','Menu','Cakes','Galleria','About','Contact'].includes(page_name)||
     !['Phone','Tablet','Desktop'].includes(device_type)||!['Direct','Search','Referral','WhatsApp','Facebook','Instagram','Shop QR'].includes(source_name))return reply(400,{})
   await rpc('record_store_event',{event_id,visit_id,browser_id,event_kind,page_name,device_type,source_name})
   return reply(200,{})
  }catch{return reply(400,{})}
 }
 if(req.method==='POST'&&req.headers.get('x-softyen-mode')==='alerts'){
  const authorization=req.headers.get('authorization')
  if(!authorization?.startsWith('Bearer '))return reply(401,{})
  try{
   const {operation,device,checkId}=await req.json()
   if(!['key','status','enable','disable','test'].includes(operation))return reply(400,{})
   const result=await fetch(base+'/rest/v1/rpc/order_push_device',{method:'POST',
    headers:{apikey:Deno.env.get('SUPABASE_ANON_KEY')!,authorization,'Content-Type':'application/json'},
    body:JSON.stringify({operation,device_data:device||{}})})
   if(!result.ok)return reply(403,{})
   const active=await result.json()
   if(operation!=='disable')await ensureKeys(rpc)
   if(operation==='test'){
    if(!active)return reply(403,{})
    // Echo an opaque receipt token only to this owner's registered browser.
    if(checkId!==undefined && (typeof checkId!=='string'||!/^[0-9a-f-]{36}$/i.test(checkId)))return reply(400,{})
    const status=await deliver(device,'test',rpc,checkId)
    if(status===404||status===410)return reply(200,{active:false,expired:true})
    if(status>=300)return reply(502,{})
   }
   return reply(200,{active,publicKey})
  }catch{return reply(400,{})}
 }
 const key=req.headers.get('idempotency-key')||''
 if(req.method!=='POST'||!/^([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})$/i.test(key)||req.headers.get('x-softyen-mode')!=='pickup'||Number(req.headers.get('content-length'))>50000)return reply(400,{message:'Invalid checkout request.'})
 try{
  const parsed=checkout.safeParse(await req.json())
  if(!parsed.success||!parsed.data.expectedPaise)return reply(400,{message:'Check your phone, cart and pickup details.'})
  const data=parsed.data
  const args={request_id:hash(key),signature:hash(JSON.stringify(data)),dry_run:req.headers.get('x-rollback')==='yes'}
  let saved=await rpc('edge_pickup',{...args,payload:null,revision:null})
  if(!saved){
   const {revision,entries}=await rpc('softyen_menu',{})
   const menu={...site,...renderCatalog(site,entries??seed(site))}
   const payload=buildReceipt(data,menu)
   if(data.pickupMethod) Object.assign(payload,{payment:data.pickupMethod})
   saved=await rpc('edge_pickup',{...args,revision,payload})
   // A concurrent replay receives the winner's UUID, never its own.
   if(!args.dry_run&&saved.id===payload.id){
    const visit_id=req.headers.get('x-softyen-visit')
    if(visit_id&&uuid.test(visit_id)){
     const track=rpc('attribute_store_order',{order_key:saved.id,visit_id}).catch(()=>console.warn('Visit attribution unavailable'))
     if(typeof EdgeRuntime!=='undefined')EdgeRuntime.waitUntil(track)
    }
    const task=broadcast(saved.id,rpc).catch(()=>console.warn('Order alerts unavailable'))
    if(typeof EdgeRuntime!=='undefined')EdgeRuntime.waitUntil(task)
   }
  }
  const {id,status,totalPaise}=saved
  return reply(200,{id,status,totalPaise})
 }catch(e){
  if(e instanceof ConflictException||e===409)return reply(409,{message:'Order or prices changed. Refresh and check your cart.'})
  if(e instanceof BadRequestException)return reply(400,{message:e.message})
  if(e===423)return reply(423,{message:'Online orders are paused. Please try again later.'})
  if(e===403)return reply(403,{message:'Online ordering is closed. Please order during shop hours.'})
  if(e===406)return reply(406,{message:'Choose a pickup time during shop hours.'})
  if(e===429)return reply(429,{message:'Several orders were placed recently. Please wait before trying again.'})
  if(e===422)return reply(422,{})
  return reply(503,{})
 }
})
