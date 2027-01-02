export function setupUpdates(button,api,offer=false){
 const info=button.nextElementSibling
 const preview=api.content.startsWith('/mock')
 let subscribed=false
 const label=()=>{
  if(offer){
   button.hidden=subscribed
   if(subscribed&&!preview)info.textContent='Shop updates enabled. Manage them under ♥ → Shop updates.'
   return
  }
  button.textContent=subscribed?'Turn off notifications':'Enable notifications'
 }
 async function post(action,device){
  const r=await fetch(api.content,{method:'POST',headers:{apikey:api.dataset.key,'Content-Type':'application/json','x-softyen-mode':'customer'},body:JSON.stringify({action,device})})
  if(!r.ok)throw Error()
  return r.json()
 }
 const worker=new URL('customer/news.js',location.href)
 const scope=new URL('./',worker).href
 const supported='serviceWorker' in navigator&&'Notification' in window&&'PushManager' in window
 button.onclick=async()=>{
  button.disabled=true
  try{
   if(preview){subscribed=!subscribed;info.textContent='Preview only · No notifications sent.';label();return}
   if(!subscribed&&await Notification.requestPermission()!=='granted'){
    info.textContent='Notifications are off. Check your browser permissions.';return
   }
   const reg=await navigator.serviceWorker.register(worker)
   if(!reg.active)await new Promise((resolve,reject)=>{
    const sw=reg.installing||reg.waiting
    if(!sw)return reject()
    sw.onstatechange=()=>{if(sw.state==='activated')resolve();if(sw.state==='redundant')reject()}
   })
   const old=await reg.pushManager.getSubscription()
   if(subscribed){
    if(old){await old.unsubscribe();await post('remove',old.toJSON())}
    subscribed=false
   }else{
    const {key}=await post('key')
    const device=old||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})
    try{await post('add',device)}catch(e){await device.unsubscribe();throw e}
    subscribed=true
   }
   info.textContent=subscribed?'Shop updates enabled.':'Shop updates disabled.'
  }catch{info.textContent='Could not update notifications. Please retry.'}
  finally{label();button.disabled=false}
 }
 return async()=>{
  if(preview)return true
  if(offer&&(!supported||Notification.permission==='denied'))return false
  if(!supported){button.hidden=true;info.textContent='Notifications are unavailable in this browser.';return}
  button.disabled=true
  try{
   const reg=await navigator.serviceWorker.getRegistration(scope)
   subscribed=reg?.scope===scope&&!!await reg.pushManager.getSubscription()
   label()
   return !subscribed
  }catch{info.textContent='Check your browser settings.'}
  finally{button.disabled=false}
 }
}
