import {post} from './live'
import {orderStream} from './order-stream'
import {useRef} from 'react'
import {beginShift,clearShift,watchSession,resumed,currentToken} from './shift'
import {unlock,ting,ringOrders,watchAudio} from './chime'
import {Galleria} from './gallery'
import {Images} from 'lucide-react'
import {Preferences} from './reliability'
import {ledger,ist as day,shift} from './report'
import {PaymentPie,Customers,Reports,Activity,ShopNews} from './business'
import {ContactRound,FileSpreadsheet,History} from 'lucide-react'
import {Ordering} from "./ordering"
import "../../data.js"
import {Analytics} from "./analytics"
import {refreshWorker, AlertPreference} from './alerts'
import {createAccount,team,url,dashboard,correctPayment,collectPayment,manageOrder,signInAccount,logout} from './live'
import {useState,useEffect,useMemo} from 'react'
import {createRoot} from 'react-dom/client'
import {Eye,EyeOff,Search,LogOut,CakeSlice,ShoppingBag,Wallet,ChevronDown,Store,LayoutDashboard,ChartColumn,Users,Settings,BookOpen,ChevronLeft,ChevronRight,CalendarDays,IndianRupee,Menu,X,ArrowRight,Clock,ShieldCheck,Download} from "lucide-react"
type Order={staffPaymentCorrected?:boolean,orderNumber?:number,pickupMethod?:string,paidAt?:string,status?:string,beforeDelete?:string,paymentStatus?:string,payment?:string,name?:string,note?:string,id:string,phone:string,totalPaise:number,pickup?:string,items:{id:string,quantity:number,grams?:number,message?:string,instructions?:string,extras:string[]}[]}
type Row={created_at:string,receipt:Order}
const money=(v:number)=>'₹'+(v/100).toLocaleString('en-IN')
const date=(s:string)=>new Date(s).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})
const cake=(o:Order)=>o.items.some(i=>i.grams)
const reportLink=location.hash.match(/^#report-(\d{4}-\d{2}-\d{2})(?:-(weekly|monthly))?$/)
const reportDate=reportLink?.[1]
const openedFromOrder=url && location.hash==='#orders'
const initial=url?(resumed||''):location.hash.slice(1)
history.replaceState(null,'',location.pathname)
// Only offer credentials belonging to the person using this browser.
function offerPasswordSave(id:string,password:string){
 const CredentialType=(window as Window & {PasswordCredential?:new(data:{id:string,password:string})=>Credential}).PasswordCredential
 if(!window.isSecureContext||window.top!==window||!CredentialType||!navigator.credentials?.store)return
 try{
  void navigator.credentials.store(new CredentialType({id,password})).catch(()=>{})
 }catch{
  // Browser policy or user preferences can disable credential storage.
 }
}

function mergeOrders(rows:Row[],updates:(Row|{removed:string})[]){
 const changes=new Map<string,Row|null>()
 for(const update of updates){
  if('removed' in update)changes.set(update.removed,null)
  else changes.set(update.receipt.id,update)
 }
 const merged=rows.filter(row=>!changes.has(row.receipt.id))
 for(const row of changes.values())if(row)merged.push(row)
 return merged.sort((a,b)=>b.created_at.localeCompare(a.created_at))
}

function App(){
 const cursor=useRef<{revision:number,role:string}|undefined>(undefined)
 const [remember,trust]=useState(false)
 const [streaming,connected]=useState(false)
 const [offline,disconnected]=useState(false)
 const [revision,refreshOrders]=useState(0)
 const [refresh,setRefresh]=useState(Number(localStorage.getItem("deskRefresh"))||15000)
 const [token,login]=useState(initial),[error,fail]=useState('')
 const [rows,set]=useState<Row[]>([]),[total,sum]=useState<number>()
 const [term,search]=useState(''),[cakes,filter]=useState(false),[ready,show]=useState(false)
 useEffect(()=>{
  if(!token){cursor.current=undefined;return}
  let active=true, loading=false,queued=false
  async function load(){
   if(!active)return
   if(loading){queued=true;return}
   loading=true
   try{
    if(url){
     const current=await currentToken(token)
     if(!active)return
     if(current!==token){login(current);return}
     const data=await dashboard(token,cursor.current)
     if(!active)return
     disconnected(false)
     cursor.current={revision:data.revision,role:data.role}
     if(data.full){
      set(data.orders);sum(data.role==='owner'?data.unpaid_paise??0:undefined);show(true)
     }else if(data.orders.length)set(rows=>mergeOrders(rows,data.orders))
     return
    }
    const [a,b]=await Promise.all(['orders','summary'].map(path=>fetch('/api/v1/'+path,{headers:{Authorization:'Bearer '+token}})))
    if(!a.ok || (!b.ok && b.status!==403))throw Error()
    const data=await a.json(),value=b.ok?(await b.json()).unpaid_paise:undefined
    if(active){set(data);sum(value);show(true)}
   }catch(err){
    if(!active)return
    if(url && (err as Error).message!=='Sign in'){
     disconnected(true);fail('Connection interrupted. Retrying…')
    }else{clearShift();set([]);show(false);login('');fail('Session unavailable. Please sign in again.')}
   }
   finally{loading=false;if(queued){queued=false;void load()}}
  }
  function lost(){disconnected(true)}
  window.addEventListener('offline',lost)
  function resume(){if(!document.hidden)void load()}
  function push(event:MessageEvent){
   if(event.origin===location.origin && ['orders-changed','open-orders'].includes(event.data?.type))void load()
  }
  navigator.serviceWorker?.addEventListener('message',push)
  load()
  connected(false)
  const stop=orderStream(token,()=>{void load()},ok=>{if(active)connected(ok)})
  window.addEventListener('pageshow',resume)
  window.addEventListener('online',resume)
  const timer=setInterval(load,refresh)
  document.addEventListener('visibilitychange',resume)
  return ()=>{active=false;window.removeEventListener('offline',lost);stop?.();window.removeEventListener('pageshow',resume);window.removeEventListener('online',resume);clearInterval(timer);document.removeEventListener('visibilitychange',resume);navigator.serviceWorker?.removeEventListener('message',push)}
 },[token,refresh,revision])
 useEffect(watchSession,[])
 const [busy,wait]=useState(false)
 const demo=document.querySelector('meta[name="demo"]')
 async function signIn(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault()
  const form=new FormData(e.currentTarget)
  if(form.get('key')){login(String(form.get('key')));return}
  void unlock().catch(()=>{});wait(true);fail('')
  try{
   if(url){
    const username=String(form.get('username')).trim().toUpperCase()
    const password=String(form.get('password'))
    const session=await signInAccount({username,password})
    let persistent=false
    if(remember){
     try{
      const response=await post('/rest/v1/rpc/shop_devices',{operation:'register',device_label:String(form.get('device')||'').trim()},session.access_token)
      persistent=await response.json()===true
     }catch{
      fail('Could not remember this device. Check the connection or sign in without remembering it.')
      return
     }
    }
    trust(false);beginShift(session,persistent);login(session.access_token)
    offerPasswordSave(username,password)
    return
   }
   const response=await fetch('/api/v1/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:form.get('email'),password:form.get('password')})})
   if(!response.ok)throw Error()
   login((await response.json()).token)
  }catch{fail(url?'Check your username and password. After five attempts, wait 15 minutes.':'Check your email and password.')}
  finally{wait(false)}
 }
 if(!ready)return <div className="auth"><form id="dashboard-login" method="post" autoComplete="on" onSubmit={signIn}>
 <img src="/logo.jpg" width="84" alt="Softyen"/><h1>Welcome back</h1>
 {url&&<p>Owner sign-ins last for this tab. Staff can stay signed in on a shop device.</p>}{demo&&<div className="hint">Sample accounts · Choose a role below</div>}
 <label>{url?'Username':'Email'}<input type={url?'text':'email'} autoCapitalize="none" name={url?"username":"email"} placeholder={url?"SY-STAFF-01":undefined} autoComplete="username" required/></label>
 <Secret label="Password" current/>
 {url&&<><label className="remember"><input type="checkbox" checked={remember} onChange={e=>trust(e.target.checked)}/>Remember this device for staff</label>
 {remember&&<label>Shop device name<input name="device" required pattern=".*\S.*" maxLength={40} placeholder="Counter tablet" autoComplete="off"/></label>}</>}
 {error&&<p role="alert">{error}</p>}
 <button disabled={busy||!!token}>{busy||token?'Signing in…':'Sign in'}</button>
 {url&&<details className="recovery"><summary>Need help signing in?</summary><p>Ask another owner to open Accounts and choose Reset password next to your username. If all owners are locked out, contact your Supabase project administrator. Never share your current password.</p></details>}
 {demo&&<div className="choices">{['Owner','Staff'].map(role=><button type="button" key={role} onClick={e=>{
  const form=e.currentTarget.form!
  form.querySelector<HTMLInputElement>('[name=email]')!.value=role.toLowerCase()+'@demo.invalid'
  form.querySelector<HTMLInputElement>('[name=password]')!.value='SampleOnly'
  form.requestSubmit()
 }}>{role} demo</button>)}</div>}
 </form></div>
 return <>{offline&&<div role="alert" className="offline">{navigator.onLine?'Reconnecting':'Offline'} · Orders may be out of date</div>}<Desk connection={offline?navigator.onLine?'Reconnecting':'Offline':streaming?'Live':'Reconnecting'} reload={()=>refreshOrders(i=>i+1)} token={token} replace={receipt=>set(prev=>prev.map(r=>r.receipt.id===receipt.id?{...r,receipt}:r))} refresh={refresh} setRefresh={setRefresh} rows={rows} owner={total!==undefined} leave={()=>{clearShift();show(false);login('');void logout(token).catch(()=>{})}}/></>
}
const pages=['Overview','Orders','Cake bookings','Payments','Analytics','Menu','Accounts','Settings','Customers','Reports','Activity','Galleria']
const icons=[LayoutDashboard,ShoppingBag,CakeSlice,Wallet,ChartColumn,BookOpen,Users,Settings,ContactRound,FileSpreadsheet,History,Images]
const shortDate=new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',timeZone:'UTC'})
const format=(key:string,options?:Intl.DateTimeFormatOptions)=>{
 const stamp=new Date(key+'T12:00Z')
 return options?stamp.toLocaleDateString('en-IN',{...options,timeZone:'UTC'}):shortDate.format(stamp)
}
const paid=(o:Order)=>o.paymentStatus==='paid'
const methods:Record<string,string>={cash:'Cash',upi:'UPI',card:'Card'}
const choice=(o:Order)=>methods[o.pickupMethod||'']||(!paid(o)&&methods[o.payment||''])||'Not recorded'
function PaymentControls({order:o,saving,submit,owner}:{owner:boolean,order:Order,saving:boolean,submit:(o:Order,value:string)=>void}){
 const settled=paid(o)
 const [editing,edit]=useState(false)
 const [value,setValue]=useState(settled?o.payment||'':o.pickupMethod||o.payment||'')
 if(settled&&!owner&&o.staffPaymentCorrected)return <b className="paymentLocked">Staff correction used · Ask an owner for further changes</b>
 if(settled&&!editing)return <button disabled={saving} onClick={()=>edit(true)}>Correct payment method</button>
 return <div className="collection">
 <label>Method used at counter<select aria-label={'Payment method '+code(o)} value={methods[value]?value:''} disabled={saving} onChange={e=>setValue(e.target.value)}>
 <option value="" disabled>Choose method</option>
 {Object.entries(methods).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
 <button className="primary" disabled={saving||!methods[value]||(settled&&value===o.payment)} onClick={()=>submit(o,value)}>{settled?'Save correction':'Confirm payment'}</button>
 {settled&&<button disabled={saving} onClick={()=>{setValue(o.payment||'');edit(false)}}>Cancel edit</button>}
 </div>
}
const amount=(rows:Row[])=>money(rows.reduce((n,r)=>n+r.receipt.totalPaise,0))
const itemName=(i:Order['items'][number])=>i.id.split('|')[1]||i.id
const code=(o:Order)=>'#'+(o.orderNumber??o.id.slice(0,6).toUpperCase())
function Desk({connection,rows:source,token,replace,owner,leave,refresh,setRefresh,reload}:{connection:string,reload:()=>void,token:string,replace:(o:Order)=>void,refresh:number,setRefresh:(n:number)=>void,rows:Row[],owner:boolean,leave:()=>void}){
 const [soundResult,feedback]=useState('')
 const openedKey='orders-opened-'+day(Date.now())
 function opened(){
  try{return new Set<string>(JSON.parse(localStorage.getItem(openedKey)||'[]'))}
  catch{return new Set<string>()}
 }
 const seen=useMemo(opened,[openedKey])
 useEffect(()=>{
  for(const key of Object.keys(localStorage)){
   if(key.startsWith('orders-opened-')&&key!==openedKey)localStorage.removeItem(key)
  }
 },[openedKey])
 const [unread,mark]=useState(()=>new Set(source.filter(r=>!seen.has(r.receipt.id)&&day(r.created_at)===day(Date.now())&&r.receipt.paymentStatus==='unpaid'&&r.receipt.status!=='cancelled'&&r.receipt.status!=='deleted').map(r=>r.receipt.id)))
 const known=useRef(new Set(source.map(r=>r.receipt.id)))
 useEffect(()=>{
  const incoming=source.filter(({receipt:o})=>!known.current.has(o.id)&&!seen.has(o.id)&&o.status!=='cancelled'&&o.status!=='deleted'&&!paid(o))
  for(const row of source)known.current.add(row.receipt.id)
  const active=new Set(source.filter(r=>!paid(r.receipt)&&r.receipt.status!=='cancelled'&&r.receipt.status!=='deleted').map(r=>r.receipt.id))
  mark(prev=>new Set([...prev,...incoming.map(r=>r.receipt.id)].filter(id=>active.has(id))))
  if(incoming.length){
   void ringOrders(incoming.map(r=>r.receipt.id)).then(ok=>{if(!ok)feedback('Tap Test sound to enable audio')}).catch(()=>feedback('Tap Test sound to enable audio'))
  }
 },[source])
 useEffect(()=>{
  const stop=watchAudio()
  // Ring immediately on push. The order refresh also covers missed pushes.
  function pushed(event:MessageEvent){
   if(event.origin===location.origin&&event.data?.type==='orders-changed'&&typeof event.data.id==='string'){
    void ringOrders([event.data.id]).catch(()=>feedback('Tap Test sound to enable audio'))
   }
  }
  navigator.serviceWorker?.addEventListener('message',pushed)
  return ()=>{stop();navigator.serviceWorker?.removeEventListener('message',pushed)}
 },[])
 function testTone(){
  feedback('Starting…')
  void ting().then(ok=>feedback(ok?'Ting played':'Sound unavailable')).catch(()=>feedback('Check device audio'))
 }
 const [page,change]=useState(owner&&reportDate?9:owner&&!openedFromOrder?0:1),[open,toggle]=useState(false)
 const [q,search]=useState(''),[filter,select]=useState('All'),[when,pick]=useState('')
 const [period,setPeriod]=useState(7)
 const today=day(Date.now())
 const [chosen,choose]=useState(today)
 function go(i:number){notify("");change(i);toggle(false);search('');select('All');pick('');window.scrollTo(0,0)}
 useEffect(()=>{
  if(!url)return
  refreshWorker()
  function openOrders(event:MessageEvent){
   if(event.origin===location.origin && event.data?.type==='open-orders')go(1)
  }
  navigator.serviceWorker?.addEventListener('message',openOrders)
  return ()=>navigator.serviceWorker?.removeEventListener('message',openOrders)
 },[owner])
 const [notice,notify]=useState('')
 const [saving,lock]=useState(false)
 const [sample,setSample]=useState<Record<string,Order>>({})
 const historyRows=useMemo(()=>url?source:source.map(r=>({...r,receipt:sample[r.receipt.id]||r.receipt})),[source,sample])
 const todayPayments=useMemo(()=>owner&&page===0?ledger(historyRows,[today],[]):null,[owner,page,historyRows,today])
 const rows=useMemo(()=>historyRows.filter(r=>r.receipt.status!=='deleted'&&r.receipt.status!=='cancelled'),[historyRows])
 async function act(o:Order,operation:'cancel'|'delete'|'restore'){
  const verb={cancel:'Cancel',delete:'Delete',restore:'Restore'}[operation]
  const explanation={
   cancel:'This stops the order and keeps it in Cancelled. Cancellation cannot be undone.',
   delete:'This moves the order to Deleted. You can restore it later.',
   restore:'This restores the order as '+o.beforeDelete+'.'
  }[operation]
  if(!owner||saving||!window.confirm(verb+' order '+code(o)+' ('+money(o.totalPaise)+')?\n\n'+explanation+' No refund or customer notification will be sent.'))return
  lock(true)
  try{
   const updated:Order=url?await manageOrder(token,o.id,operation):{...o,status:operation==='restore'?o.beforeDelete:operation==='cancel'?'cancelled':'deleted',beforeDelete:operation==='delete'?o.status:undefined}
   if(url)replace(updated)
   else setSample(old=>({...old,[o.id]:updated}))
   notify(code(o)+' is now '+updated.status+'.'+(url?'':' Demo changes reset on reload.'))
  }catch{notify('Could not confirm the change. Check the order before trying again.')}
  finally{lock(false)}
 }
 async function collect(o:Order,value:string){
  const correction=paid(o)
  if(saving||!methods[value]||!confirm(correction?
    'Change '+code(o)+' from '+methods[o.payment||'']+' to '+methods[value]+'? '+(owner?'':'Staff can correct this order only once. ')+'The amount and payment time will stay the same.':
    'Have you received '+money(o.totalPaise)+' by '+methods[value]+' for '+code(o)+'? This records the payment as paid.'))return
  lock(true)
  try{
   const updated=correction
    ? url?await correctPayment(token,o.id,o.payment!,value):{...o,payment:value,staffPaymentCorrected:!owner||o.staffPaymentCorrected}
    : url?await collectPayment(token,o.id,value):{...o,pickupMethod:o.pickupMethod||(methods[o.payment||'']?o.payment:undefined),payment:value,paymentStatus:'paid',paidAt:new Date().toISOString()}
   if(url)replace({...o,...updated})
   else setSample(old=>({...old,[o.id]:updated}))
   notify(code(o)+(correction?' corrected to ':' paid by ')+methods[value]+'.')
  }catch{notify('Payment update could not be verified. Refresh and check the order before retrying.')}
  finally{lock(false)}
 }
 const now=useMemo(()=>rows.filter(r=>day(r.created_at)===today),[rows,today])
 const bookings=useMemo(()=>rows.filter(r=>cake(r.receipt)&&r.receipt.pickup).sort((a,b)=>Date.parse(a.receipt.pickup!)-Date.parse(b.receipt.pickup!)),[rows])
 const next=bookings.filter(r=>Date.parse(r.receipt.pickup!)>=Date.now())
 const archive=owner&&page===1&&(filter==='Cancelled'||filter==='Deleted')
 const filtered=useMemo(()=>{
  if(page!==1&&page!==3)return []
  const term=q.trim().toLowerCase(),number=/^#\d+$/.test(term)
  if(!term&&!when&&filter==='All')return rows
  const needle=term.replace(/^#/,'')
  return (archive?historyRows:rows).filter(({receipt:o,created_at})=>{
   if(when&&day(created_at)!==when)return false
   if(archive?o.status!==filter.toLowerCase():filter==='Cakes'?!cake(o):filter==='Paid'?!paid(o):filter==='Unpaid'&&o.paymentStatus!=='unpaid')return false
   if(!term)return true
   if(number)return String(o.orderNumber)===needle
   return [o.phone,o.name,o.id,...o.items.map(itemName)].join(' ').toLowerCase().includes(needle)
  })
 },[page,archive,rows,historyRows,when,filter,q])
 const range=Array.from({length:period},(_,i)=>shift(today,i+1-period))
 const dailyCounts=new Map(range.map(d=>[d,0]))
 let recentCount=0,recentValue=0
 if(owner&&page===0)for(const r of rows){
  const d=day(r.created_at)
  if(!dailyCounts.has(d))continue
  dailyCounts.set(d,dailyCounts.get(d)!+1)
  recentCount++
  recentValue+=r.receipt.totalPaise
 }
 const counts=Array.from(dailyCounts.values())
 const max=Math.max(4,...counts)
 const chart=<section><div className="between"><h2>Order activity</h2><select aria-label="Chart period" value={period} onChange={e=>setPeriod(+e.target.value)}>{[7,14,30].map(n=><option key={n} value={n}>Last {n} days</option>)}</select></div>
 <p>{recentCount} orders · {money(recentValue)} order value</p>
 <div className="bars">{range.map((d,i)=><button key={d} onClick={()=>{go(1);pick(d)}} title={format(d)+' · '+counts[i]+' orders'} aria-label={format(d)+' '+counts[i]+' orders'}>
 <svg viewBox="0 0 32 120" preserveAspectRatio="none"><rect x="1" width="30" y={117-110*counts[i]/max} height={counts[i]?3+110*counts[i]/max:0} rx="3" fill={d===today?'#763a28':'#ffba25'}/></svg>
 <small>{period===7?format(d,{weekday:'short'}):i%Math.ceil(period/7)===0?d.slice(-2):' '}</small></button>)}</div></section>
 const metrics=(list:Row[])=><div className="metrics">{[
 {label:'Orders',value:list.length,icon:ShoppingBag},{label:'Paid revenue',value:todayPayments?money(todayPayments.revenue):amount(list.filter(r=>paid(r.receipt))),icon:IndianRupee},
 {label:'Payment due',value:amount(list.filter(r=>r.receipt.paymentStatus==='unpaid')),icon:Wallet},
 {label:'Cake orders',value:list.filter(r=>cake(r.receipt)).length,icon:CakeSlice}
 ].map(({label,value,icon:Icon})=><article key={label}><Icon/><span>{label}</span><strong>{value}</strong></article>)}</div>
 const table=(list:Row[])=><div className="table"><div className="grid labels"><span>Order</span><span>Items</span><span>Pickup · IST</span><span>Payment</span><span>Amount</span></div>
 {list.map(({receipt:o,created_at})=><details key={o.id} id={'order-'+o.id} className={unread.has(o.id)?'fresh':''} onToggle={e=>{
  if(e.currentTarget.open){
   mark(prev=>{const next=new Set(prev);next.delete(o.id);return next})
   if(unread.has(o.id))localStorage.setItem(openedKey,JSON.stringify([...opened().add(o.id)]))
  }
 }}><summary className="grid">
 <b>{unread.has(o.id)&&<i className="newDot" role="img" aria-label="New order"/>}{code(o)}<small style={{display:'block'}}>{format(day(created_at))}</small></b><span>{o.name&&<strong className="pickupName">{o.name}</strong>}{itemName(o.items[0])} × {o.items[0].quantity}{o.items.length>1?' + '+(o.items.length-1)+' more':''}</span><span>{o.pickup?date(o.pickup):'Unscheduled'}</span>
 <span><em className={paid(o)?'paid':''}>{o.status==='cancelled'?'Cancelled':o.status==='deleted'?'Deleted':paid(o)?'Paid':o.paymentStatus==='unpaid'?'Unpaid':'Unverified'}</em> <span className="payMethod">{paid(o)?methods[o.payment||'']:'Chose '+choice(o)}</span></span><b>{money(o.totalPaise)}</b><ChevronDown/></summary>
 <aside>{o.name&&<b>{o.name} · </b>}+91 {o.phone} · Ordered {date(created_at)} IST
 <p className="paymentFacts">Customer chose <strong>{choice(o)}</strong>{paid(o)&&<> · Collected by <strong>{methods[o.payment||'']||'Not recorded'}</strong></>}</p>
 {o.items.map((i,k)=><p key={k}>{i.quantity} × {itemName(i)} {i.grams&&i.grams+' g'} {i.extras.join(', ')} {i.message&&' · Cake text: '+i.message} {i.instructions}</p>)}{o.note&&<p>{o.note}</p>}
 {owner&&o.paidAt&&<p>Collected {date(o.paidAt)} IST</p>}
 {(o.status==='confirmed'||(!owner&&!o.status))&&(o.paymentStatus==='unpaid'||(paid(o)&&methods[o.payment||'']))&&
 <PaymentControls owner={owner} key={[o.id,o.paymentStatus,o.payment].join(':')} order={o} saving={saving} submit={collect}/>}
 {owner&&page===1&&<div className="orderActions">
 {o.status==='deleted'?<button disabled={saving} onClick={()=>act(o,'restore')}>Restore order</button>:<>
 {o.status==='confirmed'&&<button disabled={saving} onClick={()=>act(o,'cancel')}>Cancel order</button>}
 <button disabled={saving} onClick={()=>act(o,'delete')}>Delete order</button></>}
 </div>}</aside></details>)}
 {!list.length&&<div className="empty">No matching orders</div>}</div>
 return <div className={page===1?'shell ordersPage':'shell'}>

 {open&&<button className="shade" aria-label="Close menu" onClick={()=>toggle(false)}/>}
 <nav className={open?'open':''}><div className="brand"><img width="55" src="/logo.jpg" alt=""/>Softyen</div>
 <small>WORKSPACE</small>
 {pages.map((p,i)=>{const Icon=icons[i];return (owner||i===1)&&<button className={page===i?'active':''} key={p} onClick={()=>go(i)}><Icon/>{p}</button>})}
 <div className="bottom"><span><Store/> Sowcarpet</span>{(url||initial!=="trial")&&<button onClick={leave}><LogOut/> Sign out</button>}</div></nav>
 <main><header><button className="mobile" aria-label="Open menu" onClick={()=>toggle(true)}><Menu/></button><span className="status" role="status" data-state={connection}>{url?connection:'Test orders'}</span><span className="role"><ShieldCheck/>{owner?'Owner':'Staff'}</span></header>
 {page!==4&&<div className="between title"><h1>{pages[page]}</h1><span><CalendarDays/>{format(today,{weekday:'short',month:'short',day:'numeric',year:'numeric'})}</span></div>}
 <div className="ringBar">
 <button className="ringCount" onClick={()=>go(1)} aria-live="polite">{unread.size>0&&<i className="newDot"/>}{unread.size} new {unread.size===1?'order':'orders'}</button>
 <span role="status">{soundResult}</span>
 <button onClick={()=>window.open(url?"/admin/bell.html":"./bell.html","_blank","noopener,popup,width=430,height=360")}>Open PC bell</button>
 <button onClick={testTone}>Test sound</button>
 </div>
 {page===1&&<details className="soundHelp"><summary>Sound while using POSItEasy</summary>
 <p>Enable order alerts on this tablet. In Android, allow Chrome notifications and choose Alerting for Softyen. Check notification volume and Do Not Disturb.</p>
 <p>Android controls the background sound. If your tablet supports custom notification tones, <a download="softyen-ting.wav" href={url?'/admin/softyen-ting.wav':'./softyen-ting.wav'}>download the ting</a> and select it in the notification settings.</p></details>}
 {notice&&<p role="status">{notice}</p>}
 {owner&&page===0&&<>
 <h3>Today in Chennai</h3>{metrics(now)}
 <div className="pair">{chart}{todayPayments&&<PaymentPie rows={historyRows} today={today} current={todayPayments}/>}</div><section><div className="between"><h2>Upcoming cakes</h2><button className="link" aria-label="Cake calendar" onClick={()=>go(2)}><ArrowRight/></button></div>
 {next.slice(0,3).map(({receipt:o})=><button className="booking" key={o.id} onClick={()=>{choose(day(o.pickup!));go(2)}}><CakeSlice/><div><b>{itemName(o.items.find(i=>i.grams)!)}</b><p>{date(o.pickup!)} · {code(o)}</p></div></button>)}
 {!next.length&&<div className="empty"><CakeSlice/>No upcoming pickups</div>}</section>
 <section><div className="between"><h2>Recent orders</h2><button className="link" onClick={()=>go(1)}>View all <ArrowRight/></button></div>{table(rows.slice(0,5))}</section></>}
 {(page===1||owner&&page===3)&&<>
 {page===3&&<><h3>All orders · Pay at pickup</h3>{metrics(rows)}<p>Open an order and mark it paid only after collecting payment at the counter.</p></>}
 <section><div className="filters"><label><Search/><input aria-label="Search orders" placeholder="Search ID, name, phone or item" value={q} onChange={e=>search(e.target.value)}/></label>
 <input type="date" aria-label="Order date" value={when} onChange={e=>pick(e.target.value)}/>
 <select aria-label="Filter orders" value={filter} onChange={e=>select(e.target.value)}>{['All','Cakes','Unpaid','Paid',...(owner&&page===1?['Cancelled','Deleted']:[])].map(v=><option key={v}>{v}</option>)}</select>
 <button className="link" onClick={()=>go(page)}>Reset</button></div><OrderPages key={JSON.stringify([page,q,when,filter])} rows={filtered} render={table}/></section></>}
 {owner&&page===2&&<><section><Calendar chosen={chosen} choose={choose} bookings={bookings}/></section><section><h2>Pickups · {format(chosen)}</h2>{table(bookings.filter(r=>day(r.receipt.pickup!)===chosen))}</section></>}
 {owner&&page===4&&<Analytics rows={historyRows} token={token} reload={reload}/>}
 {owner&&page===8&&<CustomerDesk rows={historyRows} token={token}/>}
 {owner&&page===9&&<Reports frequency={reportLink?.[2]} initial={reportDate} rows={historyRows} today={today}/>}
 {owner&&page===10&&<Activity token={token}/>}
 {owner&&page===11&&<Galleria token={token}/>}
 {owner&&page===5&&<Catalogue token={token}/>}
 {owner&&page===6&&<Staff token={token}/>}
 {owner&&page===7&&<Preferences token={token}><Ordering token={token}/>

 <section><h2>Sowcarpet · Chennai</h2><p>82, Amman Koil Street, Kondithope · +91 96770 25238</p><div className="row">Service <b>Takeaway only</b></div><div className="row">Time zone <b>Asia/Kolkata</b></div><div className="row">Backup refresh<select value={refresh} onChange={e=>{localStorage.setItem('deskRefresh',e.target.value);setRefresh(+e.target.value)}}>{[15,30,60].map(n=><option key={n} value={1000*n}>{n} seconds</option>)}</select></div></section></Preferences>}
 {url&&!owner&&page===1&&<AlertPreference token={token}/>}
 <footer>Softyen · Sowcarpet · Backup refresh every {refresh/1000} seconds{page===4&&" · Traffic refreshes every minute"}</footer></main></div>
}
function Calendar({chosen,choose,bookings}:{chosen:string,choose:(d:string)=>void,bookings:Row[]}){
 const counts=useMemo(()=>{
  const byDay=new Map<string,number>()
  for(const row of bookings){
   const date=day(row.receipt.pickup!)
   byDay.set(date,(byDay.get(date)||0)+1)
  }
  return byDay
 },[bookings])
 const month=chosen.slice(0,7)
 const start=new Date(month+'-01T00:00Z')
 function shift(n:number){const d=new Date(start);d.setUTCMonth(d.getUTCMonth()+n);choose(day(d.getTime()))}
 return <><div className="between"><h2>{format(chosen,{month:'long',year:'numeric'})}</h2><div className="controls"><button aria-label="Previous month" onClick={()=>shift(-1)}><ChevronLeft/></button><button onClick={()=>choose(day(Date.now()))}>Today</button><button aria-label="Next month" onClick={()=>shift(1)}><ChevronRight/></button></div></div>
 <div className="calendar">{'Su Mo Tu We Th Fr Sa'.split(' ').map(d=><small key={d}>{d}</small>)}
 {Array.from({length:start.getUTCDay()},(_,i)=><div key={i}/>)}
 {Array.from({length:31},(_,i)=>{
 const key=day(start.getTime()+i*86400000)
 if(!key.startsWith(month))return null
 const n=counts.get(key)||0
 return <button key={key} aria-label={key+' · '+n+' pickups'} className={key===chosen?'selected':''} onClick={()=>choose(key)}>{i+1}{n>0&&<em>{n}</em>}</button>
 })}</div></>
}
import {Catalog,Entry,seed,Snapshot} from '../menu'
import {readMenu,publishMenu} from './live'
const catalog=window as unknown as Catalog
const groups=[...catalog.MENU,...catalog.CAKES]
const groupOf=(id:string)=>groups.find(g=>g.id===id)!
const sizeLabel=(n:number)=>n===1000?'1 kg':n?n+' g':''
const keyOf=(p:Entry)=>[p.groupId,p.name.trim().toLowerCase(),p.size].join('|')
const labelOf=(p:Entry)=>[groupOf(p.groupId).title+' · '+p.name,sizeLabel(p.size)].filter(Boolean).join(' ')
const description=(p:Entry)=>money(p.price*100)+(p.available?'':' · unavailable')
function Catalogue({token}:{token:string}){
 const [q,set]=useState(''),[category,setCategory]=useState('all'),[sub,setSub]=useState('')
 const [snap,load]=useState<Snapshot>(),[items,edit]=useState<Entry[]>([])
 const [msg,feedback]=useState(''),[review,preview]=useState(false),[busy,wait]=useState(false)
 const [form,open]=useState<{index:number,item:Entry}>()
 const storage=url?'softyenMenuV2':'trialMenuV2'
 const [stale,block]=useState(false)
 useEffect(()=>{
  let active=true
  async function init(){
   const data:Snapshot=url?await readMenu(token):JSON.parse(sessionStorage.getItem('samplePublished')||'{"revision":0}')
   if(!active)return
   const entries=data.entries??seed(catalog)
   const draft=JSON.parse(localStorage.getItem(storage)||'null')
   load({...data,entries})
   if(draft?.revision===data.revision){edit(draft.entries);feedback('Saved draft loaded')}
   else if(draft){edit(draft.entries);block(true)}
   else if(url&&data.revision===0&&localStorage.getItem('softyenDraft')){
    const old=JSON.parse(localStorage.getItem('softyenDraft')!)
    edit(entries.map(p=>({...p,...old[labelOf(p)]})))
    feedback('Previous local draft loaded. Review before publishing.')
   }else edit(entries)
  }
  init().catch(()=>feedback('Menu unavailable. Reopen Menu to retry.'))
  return ()=>{active=false}
 },[token])
 if(!snap)return <section>{msg||'Loading menu…'}</section>
 const original=snap.entries!
 const revision=snap.revision
 const byKey=new Map(original.map(p=>[keyOf(p),p]))
 const diff:string[]=[]
 for(const item of items){
  const old=byKey.get(keyOf(item))
  if(!old||old.name!==item.name||old.price!==item.price||old.available!==item.available)
   diff.push(labelOf(item)+' · '+(old?description(old)+' → ':'New · ')+description(item))
  byKey.delete(keyOf(item))
 }
 byKey.forEach(p=>diff.push('Remove · '+labelOf(p)))
 const visibleGroups=groups.filter(g=>category==='all'||(g.tab??'cakes')===category)
 const results=items.filter(p=>visibleGroups.some(g=>g.id===p.groupId)&&(!sub||p.groupId===sub)&&q.trim().toLowerCase().split(/\s+/).every(t=>labelOf(p).toLowerCase().includes(t)))
 const invalid=!items.length||items.some(p=>!Number.isInteger(p.price)||p.price<1||p.price>99999)
 function update(list:Entry[]){edit(list);preview(false);feedback('Unsaved changes')}
 function clear(){localStorage.removeItem(storage);if(url)localStorage.removeItem('softyenDraft')}
 function save(){localStorage.setItem(storage,JSON.stringify({revision,entries:items}));feedback('Draft saved on this device')}
 async function publish(){
  if(invalid||busy||stale||!review||!diff.length)return
  save();wait(true)
  try{
   const next=url?await publishMenu(token,revision,items):revision+1
   if(!Number.isInteger(next))throw Error()
   const data={entries:items,revision:next}
   if(!url)sessionStorage.setItem('samplePublished',JSON.stringify(data))
   load(data);clear();preview(false);feedback(url?'Published. Refresh the connected storefront to see the menu.':'Simulation saved in this tab only.')
  }catch(e){if(e instanceof Error&&e.message==='conflict')block(true);feedback('Publication unconfirmed. Your draft is saved. Reopen Menu to check the latest version.')}
  finally{wait(false)}
 }
 const title=url?'Publish to connected storefront':'Simulate publish'
 return <section><div className="between"><h2>Menu editor</h2><small>Version {revision}</small></div>
 <p>{url?'Publishes to the connected checkout preview only. The public Vercel site is unchanged.':'Sample menu · Changes stay in this browser tab.'}</p>
 <fieldset disabled={busy}>
 <div className="menuFilters">
 <label><Search/><input type="search" aria-label="Search menu" placeholder="Find a product" value={q} onChange={e=>set(e.target.value)}/></label>
 <select aria-label="Menu category" value={category} onChange={e=>{setCategory(e.target.value);setSub('')}}>{[...catalog.TABS,['cakes','Cakes']].map(([id,name])=><option key={id} value={id}>{id==='all'?'All categories':name}</option>)}</select>
 <select aria-label="Subcategory" value={sub} onChange={e=>setSub(e.target.value)}><option value="">All subcategories</option>{visibleGroups.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</select>
 </div>
 <div className="between menuActions"><div className="controls">{results.length} items
 <button className="link" onClick={()=>{set('');setCategory('all');setSub('')}}>Clear filters</button></div>
 <button onClick={()=>{const g=groupOf(sub||visibleGroups[0].id);open({index:-1,item:{groupId:g.id,name:'',price:0,size:g.tab?0:g.fixed?250:1000,available:true}})}}>+ Add product</button></div>
 <div className="menuTools"><button disabled={!diff.length||stale} className="primary" onClick={()=>preview(!review)}>Review changes ({diff.length})</button>
 <button disabled={stale} onClick={save}>Save draft</button>
 <button onClick={()=>{if(confirm('Discard this draft and reload published products?')){clear();location.reload()}}}>Discard draft</button></div>
 {msg&&<p role="status">{msg}</p>}
 {stale&&<p role="alert">Another version was published. Copy your edits before discarding this draft and reloading.</p>}
 {review&&<aside><h2>Review all changes</h2>{diff.map((d,i)=><p key={i}>{d}</p>)}
 {invalid?<p role="alert">Keep at least one product and use whole rupees from 1 to 99,999.</p>:<button className="primary" onClick={publish}>{busy?'Publishing…':title}</button>}</aside>}
 {form&&<ProductEditor initial={form.item} adding={form.index===-1} close={()=>open(undefined)} apply={p=>{
 if(items.some((v,i)=>i!==form.index&&keyOf(v)===keyOf(p)))return false
 const list=items.slice()
 if(form.index<0)list.unshift(p);else list[form.index]=p
 update(list);open(undefined);set('');setSub(p.groupId);setCategory(groupOf(p.groupId).tab??'cakes');return true
 }}/>}
 {!results.length&&<div className="empty">No products match these filters.</div>}
 {results.map(p=>{
 const label=labelOf(p)
 function patch(changes:Partial<Entry>){update(items.map(item=>item===p?{...p,...changes}:item))}
 return <div className="row" key={keyOf(p)}>{label}<div className="controls product">₹<input type="number" min="1" max="99999" aria-label={label+' price'} value={p.price||''} onChange={e=>patch({price:Number(e.target.value)})}/>
 <label><input type="checkbox" checked={p.available} onChange={e=>patch({available:e.target.checked})}/>Available</label>
 <button onClick={()=>open({index:items.indexOf(p),item:p})}>Edit</button>
 <button className="danger" onClick={()=>{if(confirm('Remove '+label+' from this draft?'))update(items.filter(v=>v!==p))}}>Remove</button></div></div>
 })}
 </fieldset></section>
}
function ProductEditor({initial,adding,apply,close}:{initial:Entry,adding:boolean,apply:(p:Entry)=>boolean,close:()=>void}){
 const [item,change]=useState(initial),[error,fail]=useState('')
 const group=groupOf(item.groupId)
 useEffect(()=>{const el=document.querySelector('dialog')!;el.showModal();return ()=>el.close()},[])
 return <dialog onCancel={close}><form onSubmit={e=>{e.preventDefault();const name=item.name.trim()
 if(!name||/[|<>]/.test(name))return fail('Enter a product name without |, < or >.')
 if(!apply({...item,name}))fail('This name and size already exist in the group.')
 }}>
 <h2>{adding?'Add product':'Edit product'}</h2>
 <label>Product name<input autoFocus required maxLength={90} value={item.name} onChange={e=>change({...item,name:e.target.value})}/></label>
 <label>Product group<select value={item.groupId} onChange={e=>{const g=groupOf(e.target.value);change({...item,groupId:g.id,size:g.tab?0:g.fixed?250:1000})}}>{groups.map(g=><option value={g.id} key={g.id}>{g.title}</option>)}</select></label>
 {!group.tab&&<label>Size<select value={item.size} onChange={e=>change({...item,size:Number(e.target.value)})}>{(group.fixed?[250]:[500,1000]).map(n=><option key={n} value={n}>{sizeLabel(n)}</option>)}</select></label>}
 <label>Price in rupees<input required min="1" max="99999" type="number" value={item.price||''} onChange={e=>change({...item,price:Number(e.target.value)})}/></label>
 {error&&<p role="alert">{error}</p>}
 <button>Apply to draft</button><button type="button" onClick={close}>Cancel</button></form></dialog>
}
createRoot(document.getElementById('root')!).render(<App/>)

function passwordFeedback(value:string){
 const length=Array.from(value).length
 const missing=!/[\p{P}\p{S}]/u.test(value)
 const reason=length>12?'Maximum 12 characters.':length<8?'Minimum 8 characters.':missing?'Include a symbol such as !, @ or #.':''
 return {length,reason,text:length+' / 12 · '+(reason||'Password meets the requirements.')}
}

function Secret({label,current=false,name='password',invalid=false}:{invalid?:boolean,label:string,current?:boolean,name?:string}){
 const [visible,toggle]=useState(false)
 const [feedback,update]=useState<ReturnType<typeof passwordFeedback>>()
 const check=!current&&name==='password'
 return <div className="secret">
 <label htmlFor={name}>{label}</label>
 <div><input id={name} name={name} onInput={check?e=>update(passwordFeedback(e.currentTarget.value)):undefined} aria-invalid={invalid||(feedback?.length??0)>12} aria-describedby={current?undefined:name+"-hint"} type={visible?'text':'password'} required autoComplete={current?'current-password':'new-password'}/>
 <button type="button" aria-label={(visible?'Hide ':'Show ')+label.toLowerCase()} onClick={()=>toggle(!visible)}>{visible?<EyeOff/>:<Eye/>}</button></div>
 {check&&!invalid&&<p id="password-hint" aria-live="polite" className={feedback&&feedback.length>12?'overLimit':''}>{feedback?.length?feedback.text:'8–12 characters with at least one symbol such as !, @ or #.'}</p>}
 </div>
}

function Staff({token}:{token:string}){
 const [members,setMembers]=useState<Awaited<ReturnType<typeof team>>>([])
 const [role,setRole]=useState('staff')
 const [target,selectTarget]=useState<{id:string,username:string,role:string,self:boolean}>()
 function switchMode(member?:{id:string,username:string,role:string,self:boolean}){
  selectTarget(member);setRole('staff');reset(n=>n+1);setIssue(undefined);say('')
  document.querySelector('.staff')?.scrollIntoView({block:'center'})
 }
 const [busy,setBusy]=useState(true),[message,say]=useState(''), [attempt,reset]=useState(0)
 const [issue,setIssue]=useState<{field:string,text:string}>()
 function hint(field:string,help=''){
  const error=issue?.field===field
  return <p id={field+'-hint'} role={error?'alert':undefined}>{error?issue.text:help}</p>
 }
 async function create(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault()
  const form=e.currentTarget,data=new FormData(form)
  if(busy||!loaded)return
  setIssue(undefined);say('')
  function invalid(field:string,text:string){
   setIssue({field,text})
   form.querySelector<HTMLInputElement>('input[name="'+field+'"]')?.focus()
  }
  const password=String(data.get('password'))
  const feedback=passwordFeedback(password)
  if(feedback.reason)return invalid('password',feedback.text)
  if(password!==data.get('repeat'))return invalid('repeat','Passwords do not match. Enter the same password twice.')
  if(!data.get('ownerPassword'))return invalid('ownerPassword','Enter your current owner password.')
  if(target?.role==='owner'&&!target.self&&!confirm('Reset the password for fellow owner '+target.username+'? Their old password will stop working.'))return
  if(role==='owner'&&!confirm('Create a new owner? This grants full dashboard access, including the ability to create other owners.'))return
  setBusy(true);say('')
  try{
   const id=await createAccount(token,String(data.get('ownerPassword')),password,role,target?.id)
   if(target?.self)offerPasswordSave(target.username,password)
   selectTarget(undefined)
   setRole("staff");form.reset();reset(n=>n+1)
   const list=await team(token,'list','')
   setMembers(list)
   const account=list.find(m=>m.id===id)
   say(target?'Password updated for '+target.username:account?'Created '+account.username+'. Share the login privately.':'Check the account list before retrying.')
  }catch(err){say(err instanceof Error?err.message:'Refresh the account list before retrying.')}
  finally{setBusy(false)}
 }
 const [loaded,ready]=useState(false)
 async function update(action:'list'|'remove',target='',label=''){
  if(!url){
   setMembers([{id:'1',username:'SY-OWNER-01',role:'owner',self:true},{id:'2',username:'SY-STAFF-01',role:'staff',self:false}])
   setBusy(false);return
  }
  if(action==='remove'&&!confirm('Revoke dashboard access for '+label+'? The username will remain reserved.'))return
  setBusy(true);say('')
  try{
   setMembers(await team(token,action,target));ready(true)
   if(action==='remove')say('Access revoked.')
  }catch{say('Could not confirm the account list. Refresh to try again.')}
  finally{setBusy(false)}
 }
 useEffect(()=>{void update('list')},[])
 return <div className="team">
 <section className="staff">
 <h2>{target?'Reset password for '+target.username:'Create account'}</h2>
 <div role="status">{message}</div>
 <p>{target?'Verify your own password to change the password for '+target.username+'.':role==='owner'?'Owners have full access, including creating other owners.':'Staff can view orders, phone numbers and payment details and confirm payments at pickup.'}</p>
 {!url&&<p className="hint">Preview only · Sign-in details and account changes are disabled.</p>}
 <form key={attempt} method="post" autoComplete={target?.self?'on':'off'} onSubmit={create} noValidate onInput={e=>{
  const field=(e.target as HTMLInputElement).name
  if(field===issue?.field||(field==='password'&&issue?.field==='repeat'))setIssue(undefined)
  say('')
 }}>
 {target?.self&&<input type="hidden" name="username" autoComplete="username" value={target.username}/>}
 {!target&&<label>Account role<select value={role} disabled={busy} onChange={e=>setRole(e.target.value)}><option value="staff">Staff · Orders and payment confirmation</option><option value="owner">Owner · Full access</option></select></label>}
 {!target&&<p>Username assigned automatically · SY-{role.toUpperCase()}-…</p>}
 <fieldset style={{border:0,padding:0,margin:0,minWidth:0,display:"contents"}} disabled={!url}>
 <Secret label={target?'New password':'Password'} invalid={issue?.field==='password'}/>
 {issue?.field==='password'&&hint('password')}
 <Secret label="Confirm password" name="repeat" invalid={issue?.field==='repeat'}/>
 {hint('repeat')}
 <Secret label="Your current owner password" current name="ownerPassword" invalid={issue?.field==='ownerPassword'}/>
 {hint('ownerPassword')}
 </fieldset>
 {target&&<button type="button" disabled={busy} onClick={()=>switchMode()}>Cancel reset</button>}
 <button className="primary" disabled={busy||!loaded}>{target?'Reset password':'Create account'}</button>
 </form></section>
 <section className="directory">
 <div className="between"><h2>Account logins{loaded?' ('+members.length+')':''}</h2>
 <button className="link" disabled={busy} onClick={()=>update('list')}>Refresh</button></div>
 <p>Sign in with the username shown below. Passwords stay private.</p>
 {loaded&&members.filter(m=>m.role==='owner').length===1&&<p className="hint">Only one owner has access. A second trusted owner can reset your password if you get locked out.</p>}
 {loaded&&!members.length&&<div className="empty"><Users/><p>No accounts yet</p></div>}
 {members.map(m=>{
 const name=m.username
 return <div className="row" key={m.id}><div><b>{name}</b><p>{m.role==='owner'?'Owner · Full access':'Staff · Orders and payment confirmation'}{m.self?' · You':''}</p></div><button disabled={busy} onClick={()=>switchMode(m)}>Reset password</button>{m.role==='staff'&&<button disabled={busy||!url} className="link" onClick={()=>update('remove',m.id,name)}>Revoke access</button>}</div>
 })}
 {url&&loaded&&<Sessions token={token} members={members}/>}
 </section></div>
}

function CustomerDesk({rows,token}:{rows:Row[],token:string}){
 const [updates,set]=useState(false)
 return <><div className="an-tabs" role="group" aria-label="Customer tools">
 <button aria-pressed={!updates} onClick={()=>set(false)}>Order history</button>
 <button aria-pressed={updates} onClick={()=>set(true)}>Customer updates</button></div>
 {updates?<ShopNews token={token} preview={!url}/>:<Customers rows={rows}/>}</>
}

function OrderPages({rows,render}:{rows:Row[],render:(list:Row[])=>React.ReactNode}){
 const [size,resize]=useState(25),[index,move]=useState(0)
 const pages=Math.max(1,Math.ceil(rows.length/size)),current=Math.min(index,pages-1)
 const start=current*size
 function jump(next:number){move(next);window.scrollTo(0,0)}
 const controls=<div className="pager"><span>{start+1}–{Math.min(rows.length,start+size)} of {rows.length}</span>
 <select aria-label="Orders per page" value={size} onChange={e=>{resize(+e.target.value);jump(0)}}>{[25,50,100].map(n=><option key={n} value={n}>{n} per page</option>)}</select>
 <button disabled={!current} onClick={()=>jump(current-1)}>Previous</button>
 <button disabled={current>=pages-1} onClick={()=>jump(current+1)}>Next</button></div>
 return <>{rows.length>25&&controls}{render(rows.slice(start,start+size))}{rows.length>size&&controls}</>
}

function Sessions({token,members}:{token:string,members:Awaited<ReturnType<typeof team>>}){
 type Device={id:string,user:string,label:string|null,started:string}
 const [devices,setDevices]=useState<Device[]>([])
 const [busy,setBusy]=useState(false),[message,say]=useState('')
 async function update(target?:string){
  if(target&&!confirm('End this staff session? They will need to sign in again.'))return
  setBusy(true);say('')
  try{
   const response=await post('/rest/v1/rpc/shop_devices',{operation:target?'revoke':'list',target},token)
   setDevices(await response.json())
   if(target)say('Session ended. Other devices stay signed in.')
  }catch{say('Could not update sessions. Please refresh and try again.')}
  finally{setBusy(false)}
 }
 useEffect(()=>{void update()},[token,members])
 return <div className="sessions">
 <div className="between"><h2>Staff sessions</h2><button disabled={busy} className="link" onClick={()=>update()}>Refresh</button></div>
 <p role="status">{message||(busy?'Updating…':!devices.length?'No staff sessions.':'')}</p>
 {devices.map(d=><div className="row" key={d.id}><div>
 <b>{d.label||'Unnamed session'}</b>
 <p>{members.find(m=>m.id===d.user)?.username||'Staff'} · {new Date(d.started).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</p>
 </div><button className="link" disabled={busy} onClick={()=>update(d.id)}>Sign out</button></div>)}
 </div>
}
