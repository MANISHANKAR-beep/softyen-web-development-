import {checkout,hash,buildReceipt,site,BadRequestException,ConflictException} from './pricing.ts'
import {seed,renderCatalog} from './menu.ts'
const headers={'Access-Control-Allow-Origin':'https://softyen.vercel.app','Access-Control-Allow-Headers':'content-type,idempotency-key,x-softyen-mode,apikey','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'}
const reply=(status:number,data:object)=>Response.json(data,{status,headers})
const secret=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const base=Deno.env.get('SUPABASE_URL')!
async function rpc(name:string,data:object){
 const r=await fetch(base+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:JSON.stringify(data)})
 const result=await r.json()
 if(!r.ok)throw r.status
 return result
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers})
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
  }
  const {id,status,totalPaise}=saved
  return reply(200,{id,status,totalPaise})
 }catch(e){
  if(e instanceof ConflictException||e===409)return reply(409,{message:'Order or prices changed. Refresh and check your cart.'})
  if(e instanceof BadRequestException)return reply(400,{message:e.message})
  if(e===422||e===429)return reply(e,{})
  return reply(503,{})
 }
})
