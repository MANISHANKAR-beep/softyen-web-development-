import webpush from 'npm:web-push@3.6.7'
type Device={endpoint:string,keys:{auth:string,p256dh:string}}
export let publicKey=Deno.env.get('VAPID_PUBLIC_KEY')
let privateKey=Deno.env.get('VAPID_PRIVATE_KEY')
export async function ensureKeys(rpc:(name:string,args:object)=>Promise<any>){
 if(publicKey&&privateKey)return
 const keys=await rpc('order_push_key',{candidate:null}) ??
   await rpc('order_push_key',{candidate:webpush.generateVAPIDKeys()})
 if(!keys?.publicKey||!keys.privateKey)throw Error('Push unavailable')
 publicKey=keys.publicKey
 privateKey=keys.privateKey
}
export async function send(device:Device,id:string,checkId?:string){
 const url=new URL(device.endpoint)
 if(url.protocol!=='https:'||url.port||url.username||url.password||
 !/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/.test(url.hostname)) throw Error('Unknown provider')
 const request=webpush.generateRequestDetails(device,JSON.stringify({id,checkId}),{
  TTL:id==='test'?60:600,urgency:'high',contentEncoding:'aes128gcm',
  vapidDetails:{subject:'https://softyen.vercel.app/admin',publicKey,privateKey}
 })
 const response=await fetch(url,{method:'POST',headers:request.headers,body:request.body,redirect:'error',signal:AbortSignal.timeout(8000)})
 await response.body?.cancel().catch(()=>{})
 return response.status
}
type Rpc=(name:string,args:object)=>Promise<any>
export async function deliver(device:Device,id:string,rpc:Rpc,checkId?:string){
 let status=await send(device,id,checkId)
 // Retry explicit transient provider failures once. Never retry ambiguous timeouts.
 if(status>=500 && status<=599){
  await new Promise(resolve=>setTimeout(resolve,1200))
  status=await send(device,id,checkId)
 }
 if(status===410||status===404)await rpc('order_push_targets',{expired:device.endpoint})
 if(status>=300)console.warn('Push rejected',status)
 return status
}
export async function broadcast(id:string,rpc:Rpc){
 const devices:Device[]=await rpc('order_push_targets',{expired:null})
 if(devices.length)await ensureKeys(rpc)
 await Promise.all(devices.map(async device=>{
  try{await deliver(device,id,rpc)}
  catch{console.warn('Device notification failed')}
 }))
}
