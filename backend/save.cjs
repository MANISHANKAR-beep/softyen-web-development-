const {checkout,hash,buildReceipt}=require('./dist/main')
const {randomUUID}=require('node:crypto')
const {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,PICKUP_KEY}=process.env
if(!PICKUP_KEY||PICKUP_KEY.length!==64||!SUPABASE_URL?.endsWith('.supabase.co'))throw Error('Missing checkout settings')
async function save(body,key,dry=false){
 const parsed=checkout.safeParse(body)
 if(!parsed.success||!parsed.data.expectedPaise||!require('zod').z.uuidv4().safeParse(key).success)throw {status:400,message:'Check your contact details and cart.'}
 const data=parsed.data
 async function rpc(payload){
  const res=await fetch(SUPABASE_URL+'/rest/v1/rpc/submit_pickup',{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),
   headers:{apikey:SUPABASE_PUBLISHABLE_KEY,'content-type':'application/json','x-softyen-write':PICKUP_KEY},
   body:JSON.stringify({request_id:hash(key),signature:hash(JSON.stringify(data)),payload,dry_run:dry})})
  if(res.status===409)throw {status:409,message:'Order reference already used.'}
  const result=await res.json()
  if(dry&&res.status===422&&result.message==='Pickup insert rolled back')return {rolledBack:true}
  if(!res.ok)throw Error('Database response '+res.status+' '+result.code)
  return result
 }
 return await rpc(null)||await rpc(buildReceipt(data,await require('./published.cjs')()))
}
module.exports=save
if(require.main===module)save({name:'Preview verification',phone:'9000000000',payment:'at_pickup',expectedPaise:4000,items:[{id:'softy|Vanilla Cup / Cone',quantity:1}]},randomUUID(),true).then(r=>console.log('Rollback verified:',r.rolledBack))
