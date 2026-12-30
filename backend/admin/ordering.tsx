import {useState,useEffect} from 'react'
import {Pause,Play,ShieldCheck} from 'lucide-react'
import {post} from './live'

type Policy={paused:boolean,version:number}
export function Ordering({token}:{token:string}){
 const [policy,set]=useState<Policy>()
 const [busy,lock]=useState(false),[message,say]=useState('')
 async function load(){
  lock(true);say('')
  try{set(await (await post('/rest/v1/rpc/ordering_status',{},token)).json())}
  catch{say('Could not load your settings. Try refreshing.')}
  finally{lock(false)}
 }
 useEffect(()=>{void load()},[token])
 async function save(){
  if(!policy||busy)return
  lock(true);say('')
  try{
   const data={expected:policy.version,hold:!policy.paused}
   const p=await (await post('/rest/v1/rpc/save_ordering',data,token)).json()
   set(p);say(p.paused?'Online orders paused.':'Online orders resumed.')
  }catch(e){say(e instanceof Error&&e.message==='conflict'?'Settings changed elsewhere. Refresh to see the latest status.':'Unable to save. Refresh and try again.')}
  finally{lock(false)}
 }
 return <section className="ordering">
  <div className="between"><h2>Online ordering</h2><button className="link" disabled={busy} onClick={load}>Refresh</button></div>
  {policy&&<>
   <div className="orderState"><div><b>{policy.paused?'Orders paused':'Accepting orders'}</b>
   <p>Customers can always browse. Existing orders stay active.</p></div>
   <button className="primary" disabled={busy} onClick={save}>{policy.paused?<Play/>:<Pause/>}{policy.paused?'Resume orders':'Pause orders'}</button></div>
   <div className="orderGuard"><ShieldCheck/>Spam protection · Up to 5 orders per minute and 8 per 10 minutes per phone number.</div>
  </>}
  <div role="status">{message}</div>
 </section>
}
