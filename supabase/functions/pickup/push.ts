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
export async function send(device:Device,id:string){
 const url=new URL(device.endpoint)
 if(url.protocol!=='https:'||url.port||url.username||url.password||
 !/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/.test(url.hostname)) throw Error('Unknown provider')
 const request=webpush.generateRequestDetails(device,JSON.stringify({id}),{
  TTL:600,urgency:'high',contentEncoding:'aes128gcm',
  vapidDetails:{subject:'https://softyen.vercel.app/admin',publicKey,privateKey}
 })
 const response=await fetch(url,{method:'POST',headers:request.headers,body:request.body,redirect:'error',signal:AbortSignal.timeout(8000)})
 await response.body?.cancel()
 return response.status
}
export async function broadcast(id:string,rpc:(name:string,args:object)=>Promise<any>){
 const devices:Device[]=await rpc('order_push_targets',{expired:null})
 if(devices.length)await ensureKeys(rpc)
 await Promise.all(devices.map(async device=>{
  try{
   const status=await send(device,id)
   if(status===410||status===404)await rpc('order_push_targets',{expired:device.endpoint})
   else if(status>=300)console.warn('Push rejected',status)
  }catch{console.warn('Device notification failed')}
 }))
}
