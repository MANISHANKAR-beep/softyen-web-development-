import {useState,useEffect} from 'react'
import {Clock3,Pause,Play,ShieldCheck} from 'lucide-react'
import {post} from './live'

type Policy={paused:boolean,open:boolean,opens:string,closes:string,version:number}
export function Ordering({token}:{token:string}){
 const [policy,set]=useState<Policy>()
 const [opens,start]=useState(''),[closes,end]=useState('')
 const [busy,lock]=useState(false),[message,say]=useState('')
 function display(p:Policy){set(p);start(p.opens);end(p.closes)}
 async function load(){
  lock(true);say('')
  try{display(await (await post('/rest/v1/rpc/ordering_status',{},token)).json())}
  catch{say('Could not load your settings. Try refreshing.')}
  finally{lock(false)}
 }
 useEffect(()=>{void load()},[token])
 async function save(toggle:boolean){
  if(!policy||busy)return
  lock(true);say('')
  try{
   const data={expected:policy.version,hold:toggle?!policy.paused:policy.paused,
    opening:toggle?policy.opens:opens,closing:toggle?policy.closes:closes}
   const p=await (await post('/rest/v1/rpc/save_ordering',data,token)).json()
   set(p);say(toggle?(p.paused?'Online orders paused.':'Ordering follows shop hours again.'):'Hours saved.')
  }catch(e){say(e instanceof Error&&e.message==='conflict'?'Settings changed elsewhere. Refresh to see the latest hours.':'Unable to save. Refresh and try again.')}
  finally{lock(false)}
 }
 return <section className="ordering">
  <div className="between"><h2>Online ordering</h2><button className="link" disabled={busy} onClick={load}>Refresh</button></div>
  {policy&&<>
   <div className="orderState"><div><b>{policy.paused?'Orders paused':policy.open?'Accepting orders':'Outside shop hours'}</b>
   <p>Customers can always browse. Existing orders stay active.</p></div>
   <button className="primary" disabled={busy} onClick={()=>save(true)}>{policy.paused?<Play/>:<Pause/>}{policy.paused?'Resume schedule':'Pause orders'}</button></div>
   <h3><Clock3/> Daily hours · Chennai</h3>
   <div className="orderHours">
    <label>Opens<input type="time" value={opens} onChange={e=>start(e.target.value)}/></label>
    <label>Closes<input type="time" value={closes} onChange={e=>end(e.target.value)}/></label>
    <button disabled={busy||!opens||!closes||opens===closes||(opens===policy.opens&&closes===policy.closes)} onClick={()=>save(false)}>Save hours</button>
   </div>
   <p>Orders and pickup times must fall within these hours. {opens===closes?'Choose different times.':opens>closes?'Closing time is the following day.':''}</p>
   <div className="orderGuard"><ShieldCheck/>Spam protection · Up to 5 orders per minute and 8 per 10 minutes per phone number.</div>
  </>}
  <div role="status">{message}</div>
 </section>
}
