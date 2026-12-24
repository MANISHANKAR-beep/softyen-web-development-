import {useEffect, useRef, useState} from 'react'
import {ArrowRight, BellRing, X} from 'lucide-react'

type Incoming = {
  id:string
  totalPaise:number
  status?:string
  items:{id:string,quantity:number}[]
  pickup?:string
}

const setting = 'softyen-owner-alerts'
const enabled = () => 'Notification' in window && Notification.permission === 'granted' &&
  localStorage.getItem(setting) === 'on'

// No customer or payment details on a lock screen. This worker only displays
// notifications requested by the open owner dashboard, never handles traffic.
async function alertBackground(id:string) {
  if (!document.hidden || !enabled()) return
  const options = {body:'Open the order desk for details.',icon:'/logo.jpg',tag:'softyen-'+id}
  const title = 'Softyen · New pickup order'
  const worker = await navigator.serviceWorker?.getRegistration('/admin/')
  if (worker?.active) return worker.showNotification(title,options)
  const notification = new Notification(title, options)
  notification.onclick = () => {window.focus(); notification.close()}
}

export function AlertPreference(){
  const [on,setOn]=useState(enabled)
  const [message,setMessage]=useState('')
  async function change(){
    setMessage('')
    if(on){
      localStorage.removeItem(setting)
      setOn(false)
      return
    }
    try{
      if(await Notification.requestPermission()!=='granted'){
        setMessage('Allow notifications in your browser settings to receive alerts in other tabs.')
        return
      }
      if('serviceWorker' in navigator){
        await navigator.serviceWorker.register('/admin/alerts-sw.js')
      }
      localStorage.setItem(setting,'on')
      setOn(true)
    }catch{
      setMessage('This browser could not enable alerts. Dashboard popups are still on.')
    }
  }
  return <>
    <div className="row">New order popups <b>On while signed in</b></div>
    {'Notification' in window && <>
      <div className="row">Browser notifications
        <button className="primary" onClick={change}>{on?'Turn off':'Enable browser alerts'}</button>
      </div>
      <p role="status">{message||'Get a notification when you switch tabs. Keep this dashboard open and signed in.'}</p>
    </>}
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
        void alertBackground(receipt.id).catch(()=>{ /* in-app alert remains available */ })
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
