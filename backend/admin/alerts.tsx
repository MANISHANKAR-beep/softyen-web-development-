import {useEffect, useRef, useState} from 'react'
import {ArrowRight, BellRing, X} from 'lucide-react'

type Incoming = {
  id:string
  totalPaise:number
  status?:string
  items:{id:string,quantity:number}[]
  pickup?:string
}

import {post} from './live'

export function AlertPreference({token}:{token:string}){
  const supported='Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window
  const [on,setOn]=useState(false)
  const [busy,setBusy]=useState(supported)
  const [message,setMessage]=useState('')
  const [received,setReceived]=useState('')
  useEffect(()=>{
    if(!on||!('caches' in window))return
    let active=true
    async function check(){
      const cache=await caches.open('softyen-push-check')
      const result=await cache.match('/admin/last-test')
      const time=result&&Number(await result.text())
      if(active&&time)setReceived(new Date(time).toLocaleString())
    }
    const update=()=>{void check().catch(()=>{})}
    update()
    const timer=setInterval(update,4000)
    document.addEventListener('visibilitychange',update)
    return ()=>{active=false;clearInterval(timer);document.removeEventListener('visibilitychange',update)}
  },[on])
  const key=useRef('')
  async function call(operation:string,device?:PushSubscription|null){
    const response=await post('/functions/v1/pickup',{operation,device},token,'alerts')
    return response.json()
  }
  useEffect(()=>{
    if(!supported)return
    let mounted=true
    async function load(){
      const registration=await navigator.serviceWorker.register('/admin/alerts-sw.js',{updateViaCache:'none'})
      const device=await registration.pushManager.getSubscription()
      const result=await call('status',device)
      if(!mounted)return
      key.current=result.publicKey
      setOn(!!device&&result.active&&Notification.permission==='granted')
    }
    load().catch(()=>{if(mounted)setMessage('Unable to check alerts. Reopen Settings to retry.')})
      .finally(()=>{if(mounted)setBusy(false)})
    return ()=>{mounted=false}
  },[token])
  async function change(action:'enable'|'disable'|'test'|'local'){
    setBusy(true)
    setMessage('')
    try{
      if(action==='enable'&&await Notification.requestPermission()!=='granted'){
        setMessage('Allow notifications for this site in your browser or phone settings.')
        return
      }
      const registration=await navigator.serviceWorker.getRegistration('/admin/')
      if(!registration?.active)throw Error()
      if(action==='local'){
        await registration.showNotification('Softyen · Device check',{body:'Local notification test',icon:'/admin/icon.png'})
        setMessage('No banner? Allow pop-ups and lock-screen alerts in your phone’s notification settings for this browser or installed app.')
        return
      }
      let device=await registration.pushManager.getSubscription()
      if(action==='enable'){
        device??=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key.current})
        if(!(await call(action,device)).active)throw Error()
        setOn(true)
        setMessage('Push enabled. Send a test to check your phone settings.')
      }else if(action==='disable'){
        if(device){await call(action,device);await device.unsubscribe()}
        setOn(false)
        setMessage('Order notifications are off on this device.')
      }else{
        if(!device)throw Error()
        setMessage('Lock your phone now. The test will arrive in about 10 seconds.')
        await call(action,device)
        setMessage('Push service accepted the test. Check the last received time below.')
      }
    }catch{setMessage('Could not update alerts. Check permissions and reopen Settings to retry.')}
    finally{setBusy(false)}
  }
  return <>
    <div className="row">New order popups <b>On while signed in</b></div>
    <div className="row">Device notifications
      {supported&&<button className="primary" disabled={busy||!key.current} onClick={()=>change(on?'disable':'enable')}>{on?'Turn off':'Enable notifications'}</button>}
    </div>
    <p>{supported?'Receive private order alerts even after closing the dashboard or signing out. Enable only on your own device. Allow lock-screen alerts in device settings.':'On iPhone, use Safari → Share → Add to Home Screen, then open Softyen from its icon. Otherwise use a browser that supports Web Push.'}</p>
    {on&&<button disabled={busy} onClick={()=>change('test')}>Send test in 10 seconds</button>}
    {on&&<button disabled={busy} onClick={()=>change('local')}>Test local banner</button>}
    <p role="status">{message}</p>
    {on&&<p>Last Web Push test received on this device · {received||'None recorded'}</p>}
  </>
}

export function OrderAlerts({rows,view}:{rows:{receipt:Incoming}[],view:(id:string)=>void}){
  // On mount, the very first successful fetch is the baseline, even when empty.
  const seen=useRef<Set<string> | null>(null)
  const [ids,setIds]=useState<string[]>([])
  useEffect(()=>{
    const arrivals:string[]=[]
    const known=seen.current
    const current=new Set<string>()
    for(const {receipt} of rows){
      if(known && !known.has(receipt.id) && !current.has(receipt.id) && receipt.status==='confirmed'){
        arrivals.push(receipt.id)
      }
      current.add(receipt.id)
    }
    seen.current=current
    if(arrivals.length)setIds(previous=>[...arrivals,...previous])
  },[rows])
  const pending=new Set(ids)
  const incoming=rows.filter(({receipt})=>pending.has(receipt.id)&&receipt.status==='confirmed')
  const count=incoming.length
  useEffect(()=>{
    const original=document.title
    if(count)document.title='('+count+') New orders · Softyen'
    return ()=>{document.title=original}
  },[count])
  function dismiss(id:string){setIds(old=>old.filter(key=>key!==id))}
  return <div className="arrivalStack" role="region" aria-label="New order alerts" aria-live="polite" aria-relevant="additions">
    {incoming.map(({receipt:o})=>{
      const code='#'+o.id.slice(0,6).toUpperCase()
      const qty=o.items.reduce((n,item)=>n+item.quantity,0)
      const pickup=o.pickup?new Date(o.pickup).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}):null
      return <div className="arrival" key={o.id}>
        <div className="arrivalBell"><BellRing aria-hidden="true"/></div>
        <div className="arrivalBody">
          <b>New order {code}</b>
          <div>{qty} {qty===1?'item':'items'} <span>·</span> ₹{(o.totalPaise/100).toLocaleString('en-IN')} due at pickup</div>
          {pickup&&<div>Pickup {pickup} IST</div>}
          <button onClick={()=>{dismiss(o.id);view(o.id)}} aria-label={'View order '+code}>View order <ArrowRight/></button>
        </div>
        <button className="arrivalClose" aria-label={'Dismiss alert '+code} onClick={()=>dismiss(o.id)}><X/></button>
      </div>
    })}
  </div>
}
