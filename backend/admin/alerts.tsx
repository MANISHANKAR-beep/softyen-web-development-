import {useEffect, useRef, useState} from 'react'
import {BellRing} from 'lucide-react'
import {post} from './live'

const supported = () => window.isSecureContext && 'Notification' in window &&
  'serviceWorker' in navigator && 'PushManager' in window

// /admin (without a trailing slash) is outside the worker scope. Wait on
// the actual registration rather than navigator.serviceWorker.ready.
async function register() {
  const reg = await navigator.serviceWorker.register('/admin/alerts-sw.js',{updateViaCache:'none'})
  if (!reg.active) {
    const worker = reg.installing || reg.waiting
    if (!worker) throw Error()
    await new Promise<void>((resolve,reject)=>{
      const timer = setTimeout(()=>finish(false),15000)
      function finish(ok:boolean) {
        clearTimeout(timer)
        worker!.removeEventListener('statechange',changed)
        if(ok)resolve()
        else reject(Error())
      }
      function changed(){
        if(worker!.state==='activated')finish(true)
        if(worker!.state==='redundant')finish(false)
      }
      worker.addEventListener('statechange',changed)
      changed()
    })
  }
  return reg
}

export function refreshWorker(){
  if(supported() && Notification.permission==='granted')void register().catch(()=>{})
}

function bytes(value:string) {
  return Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0))
}
function matches(device:PushSubscription, key:string) {
  const current=device.options?.applicationServerKey
  if(!current)return true
  const stored=new Uint8Array(current), expected=bytes(key)
  return stored.length===expected.length && expected.every((b,i)=>stored[i]===b)
}

export function AlertPreference({token}:{token:string}){
  const available=supported()
  const [on,setOn]=useState(false)
  const [busy,setBusy]=useState(available)
  const [feedback,say]=useState('')
  const [retry,setRetry]=useState(false)
  const [reload,refresh]=useState(0)
  const reg=useRef<ServiceWorkerRegistration | undefined>(undefined)
  const key=useRef('')
  const pending=useRef('')
  const timeout=useRef<number | undefined>(undefined)
  const blocked=available && Notification.permission==='denied'
  const apple=/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1)

  async function call(operation:string,device?:PushSubscription|null,checkId?:string){
    const response=await post('/functions/v1/pickup',{operation,device,checkId},token,'alerts')
    return response.json()
  }
  useEffect(()=>{
    if(!available)return
    let mounted=true
    function receive(event:MessageEvent){
      if(event.source!==reg.current?.active || event.data?.type!=='push-confirmed' ||
        !pending.current || event.data.checkId!==pending.current)return
      pending.current=''
      clearTimeout(timeout.current)
      say('Web Push received. If no banner appeared, allow banners and lock-screen alerts in your device settings.')
    }
    navigator.serviceWorker.addEventListener('message',receive)
    async function load(){
      const registration=await register()
      const device=await registration.pushManager.getSubscription()
      const result=await call('status',device)
      if(!mounted)return
      reg.current=registration
      key.current=result.publicKey
      setOn(!!device && result.active && matches(device,key.current) && Notification.permission==='granted')
      setRetry(false)
      say('')
    }
    load().catch(()=>{if(mounted){setRetry(true);say('Could not check this device.')}})
      .finally(()=>{if(mounted)setBusy(false)})
    return ()=>{
      mounted=false
      pending.current=''
      clearTimeout(timeout.current)
      navigator.serviceWorker.removeEventListener('message',receive)
    }
  },[token,reload])

  async function confirmPush(device:PushSubscription){
    const id=crypto.randomUUID()
    pending.current=id
    clearTimeout(timeout.current)
    say('Waiting for a notification on this device…')
    try{
      const result=await call('test',device,id)
      if(result.expired){
        pending.current=''
        setOn(false)
        await device.unsubscribe().catch(()=>false)
        say('This subscription expired. Turn alerts on again.')
      }else if(pending.current===id){
        timeout.current=window.setTimeout(()=>{
          if(pending.current===id)say('No confirmation yet. Check your notification centre and connection. If needed, switch alerts off and on to reconnect.')
        },20000)
      }
    }catch{
      if(pending.current===id)say('Could not confirm delivery. Check your connection and try again.')
    }
  }

  async function change(verify=false){
    if(!reg.current||busy)return
    setBusy(true)
    say('')
    pending.current=''
    clearTimeout(timeout.current)
    try{
      if(!on && Notification.permission!=='granted' && await Notification.requestPermission()!=='granted'){
        say('Allow notifications for Softyen in site settings, then reopen Settings.')
        return
      }
      let device=await reg.current.pushManager.getSubscription()
      if(on && !verify){
        if(device){
          await call('disable',device)
          await device.unsubscribe().catch(()=>false)
        }
        setOn(false)
        return
      }
      if(device && !matches(device,key.current)){
        await device.unsubscribe()
        device=null
      }
      if(!on || !device){
        device??=await reg.current.pushManager.subscribe({
          userVisibleOnly:true,applicationServerKey:bytes(key.current)
        })
        if(!(await call('enable',device)).active)throw Error()
        setOn(true)
      }
      await confirmPush(device)
    }catch{
      say('Could not update this device. Check site permissions and your connection, then retry.')
    }finally{setBusy(false)}
  }
  return <section className="pushPreference" aria-labelledby="push-heading">
    <div className="pushHeading">
      <BellRing aria-hidden="true"/>
      <h2 id="push-heading">New order alerts</h2>
      {available&&!retry&&<button type="button" role="switch" aria-checked={on} aria-labelledby="push-heading"
        disabled={busy||blocked} onClick={()=>change()}><span/></button>}
    </div>
    <p>{!available ? (apple?'In Safari, tap Share → Add to Home Screen. Open Softyen from that icon to enable notifications.':'Open the dashboard in a browser that supports Web Push, such as Chrome or Edge.')
      :blocked?'Notifications are blocked. Allow notifications for this site in your browser settings, then reload.'
      :on?'On for this device, even after you close the dashboard or sign out. Customer details stay private.'
      :'Get a notification on this device when a pickup order arrives, even with the dashboard closed. Enable separately on your phone and computer.'}</p>
    {retry?<button className="link" disabled={busy} onClick={()=>{setBusy(true);refresh(n=>n+1)}}>Retry</button>
      :on&&!blocked&&<button className="link" disabled={busy} onClick={()=>change(true)}>Check delivery</button>}
    <p role="status">{feedback}</p>
  </section>
}
