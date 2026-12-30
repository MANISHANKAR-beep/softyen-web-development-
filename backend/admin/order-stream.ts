import {RealtimeClient} from '@supabase/realtime-js'
import {url} from './live'

// Push wakes sleeping browsers. This socket invalidates the dashboard while connected.
export function orderStream(token:string,refresh:()=>void,connected:(ok:boolean)=>void){
 if(!url||!window.WebSocket)return
 const client=new RealtimeClient(url.replace(/^https:/,'wss:')+'/realtime/v1',{
  params:{apikey:process.env.SOFTYEN_KEY!},accessToken:async()=>token
 })
 client.channel('order-desk',{config:{private:true}})
  .on('broadcast',{event:'changed'},refresh)
  .subscribe(status=>{
   connected(status==='SUBSCRIBED')
   if(status==='SUBSCRIBED'){
    refresh()
   }
  })
 return ()=>{client.disconnect()}
}
