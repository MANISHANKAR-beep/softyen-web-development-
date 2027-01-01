import {useEffect,useState} from 'react'
import {post,url} from './live'
import {AlertPreference} from './alerts'
import {ist,shift} from './report'
import {Bell,ShieldCheck,Clock3} from 'lucide-react'

type Device={id:string,name:string,role:string,orders:boolean,reports:string}
type Status={devices:Device[],snapshots:string[],accounts:number,runs:{day:string,attempted:number,failed:number}[]}
const format=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'})
function sample():Status{
 const day=ist(Date.now())
 return {accounts:2,devices:['SY-OWNER-01','SY-STAFF-01'].map((name,i)=>({name,id:i?'bc2741':'ae8832',role:i?'staff':'owner',orders:true,reports:'all'})),
 snapshots:Array.from({length:7},(_,i)=>shift(day,-1-i)+'T22:25:00+05:30'),
 runs:Array.from({length:32},(_,i)=>({day:shift(day,-1-i),attempted:1,failed:0}))}
}
const sections=['Ordering','Notifications','Security & backups']
const icons=[Clock3,Bell,ShieldCheck]
export function Preferences({token,children,soundSettings}:{token:string,children:React.ReactNode,soundSettings:React.ReactNode}){
 const [tab,select]=useState(0),[status,set]=useState<Status|undefined>(()=>url?undefined:sample())
 const [busy,lock]=useState(false),[error,fail]=useState('')
 async function update(operation='read',device?:string,setting?:string){
  if(operation==='remove'&&!confirm('Stop sending dashboard notifications to this device?'))return
  fail('')
  if(!url){
   set(s=>s&&({...s,devices:s.devices.filter(d=>operation!=='remove'||d.id!==device).map(d=>d.id!==device?d:operation==='orders'?{...d,orders:setting==='on'}:{...d,reports:setting||d.reports})}))
   return
  }
  lock(true)
  try{set(await (await post('/rest/v1/rpc/desk_status',{operation,device,setting},token)).json())}
  catch{fail('Could not confirm settings. Refresh to check again.')}
  finally{lock(false)}
 }
 useEffect(()=>{if(url&&tab)void update()},[tab])
 const last=status?.snapshots[0]
 const runs=status?.runs||[]
 const latest=runs[0]
 return <>
 <div className="an-tabs prefs" role="group" aria-label="Settings sections">{sections.map((label,i)=>{
 const Icon=icons[i];return <button key={label} disabled={busy} aria-pressed={tab===i} onClick={()=>select(i)}><Icon/>{label}</button>})}</div>
 {tab===0?children:<>
 {tab===1&&soundSettings}
 {tab===1&&url&&<AlertPreference token={token}/>}
 <section className="reliability">
 <div className="between"><h2>{tab===1?'Registered devices':'Database protection'}</h2>
 <button className="link" disabled={busy} onClick={()=>update()}>{busy?'Checking…':'Refresh'}</button></div>
 {!url&&<p className="hint">Sample data · Changes last only in this preview.</p>}
 {error&&<p role="alert">{error}</p>}
 {status&&(tab===1?<><p>Preferences apply to the selected device. Refresh after registering a new device.</p>
 {!status.devices.length&&<p>No registered devices.</p>}
 {status.devices.map(d=><div className="deviceRow" key={d.id}>
 <div><b>{d.name}</b><p>Device · {d.id.slice(0,6)}</p></div>
 <label>Pickup orders<select aria-label={d.name+' pickup orders'} disabled={busy} value={d.orders?'on':'off'} onChange={e=>update('orders',d.id,e.target.value)}><option value="on">On</option><option value="off">Off</option></select></label>
 {d.role==='owner'?<label>Sales reports<select aria-label={d.name+' reports'} disabled={busy} value={d.reports} onChange={e=>update('reports',d.id,e.target.value)}><option value="all">Every evening</option><option value="closing">Week & month end</option><option value="off">Off</option></select></label>:<p>Orders only</p>}
 <button className="link" disabled={busy} onClick={()=>update('remove',d.id)}>Remove</button></div>)}
 <p>Reports go to owners at 10:27 PM IST. Weekly reports close Sunday. Monthly reports close on the last calendar day.</p>
 <h3>Report delivery</h3><p>Provider acceptance does not confirm a lock-screen notification.</p>
 {['Latest','Weekly','Monthly'].map((label,i)=>{
 const run=i===0?latest:runs.find(r=>i===1?new Date(r.day).getUTCDay()===0:shift(r.day,1).endsWith('-01'))
 return <div className="row" key={label}>{label}<b>{run?run.day+' · '+(run.attempted?(run.attempted-run.failed)+' of '+run.attempted+' accepted':'No recipients'):'No recorded attempt'}</b></div>})}
 </>:<>
 <p>Encrypted business snapshots · Daily at 10:25 PM IST · Seven calendar days</p>
 <div className="buyerStats"><div>Latest snapshot<strong>{last?format.format(new Date(last)):'None recorded'}</strong></div><div>Saved snapshots<strong>{status.snapshots.length}</strong></div><div>Owner accounts<strong>{status.accounts}</strong></div></div>
 {(!last||Date.now()-Date.parse(last)>25*3600000)&&<p role="alert">No recent snapshot. Check the backup schedule in Supabase.</p>}
 <details><summary>Snapshot history</summary>{status.snapshots.map(t=><p key={t}>{format.format(new Date(t))} IST</p>)}</details>
 <h3>Recovery</h3><p>New snapshots cover orders, daily counters, activity, menu versions, ordering rules and gallery listings. Uploaded photos need a separate backup. They share the Supabase project with the shop. Independent backup status is unverified.</p>
 <p>Have your database administrator restore a copy in isolation and compare order totals before making live changes.</p>
 <h3>Account protection</h3><p>Five failed attempts trigger a 15-minute login window. This browser stays signed in. Sign out before sharing the device. Another owner can reset passwords under Accounts.</p>
 </>)}
 </section></>}
 </>
}
