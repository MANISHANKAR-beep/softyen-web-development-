import {ting,ringOrders,watchAudio} from './chime'
watchAudio()
const label=document.getElementById('status')!
const start=document.getElementById('start')!
let armed=false
start.onclick=async()=>{
 try{
  if(!await ting())throw Error()
  const reg=await navigator.serviceWorker.getRegistration('/admin/')
  if(Notification.permission!=='granted'||!await reg?.pushManager.getSubscription()){
   label.textContent='Enable order notifications in the dashboard, then start again.'
   return
  }
  armed=true
  start.textContent='Test again'
  label.textContent='Listening for orders. You can minimize this window.'
 }catch{label.textContent='Check browser audio and notification permissions, then try again.'}
}
navigator.serviceWorker?.addEventListener('message',async event=>{
 if(!armed||event.origin!==location.origin||event.data?.type!=='orders-changed'||!event.data.id)return
 label.textContent=await ringOrders([event.data.id])?'Last order at '+new Date().toLocaleTimeString():'Press Start again to resume audio.'
})
