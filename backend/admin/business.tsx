import {useState,useEffect} from 'react'
import {Download,Printer,ChevronDown} from 'lucide-react'
import {outlook,purchasing,ledger,OrderRow,methods,range,shift,startMonth,ist} from './report'
import {post} from './live'
import writeExcel from 'write-excel-file/browser'

type Rows=(OrderRow & {receipt:{id:string,orderNumber?:number,name?:string}})[]
const money=(v:number)=>'₹'+(v/100).toLocaleString('en-IN')
const date=(s:string)=>new Date(s).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'})
const code=(s:string)=>'#'+s.slice(0,6).toUpperCase()
const colors:Record<string,string>={cash:'#ffb51b',upi:'#168678',card:'#844733',other:'#888'}
const keys=['cash','upi','card','other']
export function PaymentPie({rows,today,current}:{rows:Rows,today:string,current:ReturnType<typeof ledger>}){
 const [days,set]=useState(1)
 const data=days===1?current:ledger(rows,range(shift(today,1-days),today),[])
 let angle=0
 const parts=keys.filter(k=>k!=='other'||data.byMethod.has(k)).map(k=>{
  const value=data.byMethod.get(k)?.amount||0
  const share=data.revenue?value*100/data.revenue:0
  const from=angle;angle+=share
  return {k,value,share,stop:colors[k]+' '+from+'% '+angle+'%'}
 })
 return <section className="paymentPie"><div className="between"><h2>Payment mix</h2><select aria-label="Payment period" value={days} onChange={e=>set(+e.target.value)}>{[1,7,30].map(n=><option key={n} value={n}>{n===1?'Today':'Last '+n+' days'}</option>)}</select></div>
 <p>{money(data.revenue)} collected · {data.paid} paid {data.paid===1?'order':'orders'}</p>
 <div className="pieBody"><div className="pieDisc" aria-hidden="true" style={{background:data.revenue?'conic-gradient('+parts.map(x=>x.stop).join(',')+')':'#efe8df'}}/>
 <div>{parts.map(x=><div className="pieKey" key={x.k}><i style={{background:colors[x.k]}}/>{methods[x.k]}<span>{data.revenue?x.share.toFixed(1)+'%':'—'}</span><b>{money(x.value)}</b></div>)}</div></div></section>
}
export function Customers({rows}:{rows:Rows}){
 const [q,set]=useState(''),[index,move]=useState(0),[size,resize]=useState(25)
 const groups=new Map<string,Rows>()
 for(const r of rows){
  const o=r.receipt
  if(!o.phone||o.status==='deleted')continue
  if(!groups.has(o.phone))groups.set(o.phone,[])
  groups.get(o.phone)!.push(r)
 }
 const list=[...groups].filter(([phone,orders])=>phone.includes(q.trim())||orders.some(r=>r.receipt.name?.toLowerCase().includes(q.trim().toLowerCase())))
 const page=Math.max(0,Math.min(index,Math.ceil(list.length/size)-1))
 return <section className="biz"><div className="between"><h2>Customer history ({list.length})</h2><input type="search" aria-label="Search customers" placeholder="Name or phone" value={q} onChange={e=>{set(e.target.value);move(0)}}/></div>
 <p>{[...groups.values()].filter(items=>items.filter(({receipt:o})=>o.status==="confirmed"&&o.paymentStatus==="paid").length>1).length} returning customers · Two or more paid orders per phone number.</p>
 {list.length>25&&<div className="pager"><span>{page*size+1}–{Math.min(list.length,(page+1)*size)} of {list.length}</span>
 <select aria-label="Customers per page" value={size} onChange={e=>{resize(+e.target.value);move(0)}}>{[25,50,100].map(n=><option key={n} value={n}>{n} per page</option>)}</select>
 <button disabled={page===0} onClick={()=>move(page-1)}>Previous</button><button disabled={(page+1)*size>=list.length} onClick={()=>move(page+1)}>Next</button></div>}
 {list.slice(page*size,(page+1)*size).map(([phone,orders])=><details key={phone}><summary className="row"><div><b>{orders[0].receipt.name||'Guest'}</b><br/>{phone}</div><span>{orders.length} {orders.length===1?'order':'orders'}</span><b>{money(orders.reduce((v,{receipt:o})=>v+(o.paymentStatus==='paid'&&o.status==='confirmed'?o.totalPaise:0),0))}</b><ChevronDown/></summary>
 {orders.map(({receipt:o,created_at})=><div key={o.id} className="purchase"><b>{o.orderNumber?'#'+o.orderNumber:code(o.id)} · {date(created_at)}</b><div>{o.items.map(i=>i.quantity+' × '+i.id.split('|').at(-1)).join(', ')}</div>{money(o.totalPaise)} · {o.status==='cancelled'?'Cancelled':o.paymentStatus==='paid'?'Paid · '+(methods[o.payment||'']||'Other'):'Awaiting payment'}</div>)}</details>)}
 {!list.length&&<p>No matching customers.</p>}
 </section>
}
export function Reports({rows,today,initial,frequency}:{frequency?:string,rows:Rows,today:string,initial?:string}){
 const [period,set]=useState(frequency==='weekly'?'Weekly':frequency==='monthly'?'Monthly':'Daily'),[day,pick]=useState(initial&&initial<=today&&initial>="2000-01-01"&&Number.isFinite(Date.parse(initial))?initial:today),[error,fail]=useState(false)
 const selected=day||today
 const start=period==='Monthly'?startMonth(selected):period==='Weekly'?shift(selected,-((new Date(selected).getUTCDay()+6)%7)):selected
 const end=period==='Monthly'?shift(startMonth(shift(start,32)),-1):period==='Weekly'?shift(start,6):start
 const days=range(start,end>today?today:end)
 const data=ledger(rows,days,[])
 const names=['Date (IST)','Orders','Paid orders','Collected','Due','Cancelled']
 const values=(d:typeof data.daily[number])=>[d.orders,d.paid,d.revenue/100,d.due/100,d.cancelled/100]
 const lines=[...data.daily.map((d,i)=>[days[i],...values(d)]),['Total',...values(data)]]
 const mix=keys.filter(k=>k!=='other'||data.byMethod.has(k)).map(k=>[methods[k],data.byMethod.get(k)?.n||0,(data.byMethod.get(k)?.amount||0)/100])
 const title='Softyen · '+period+' sales · '+start+(days.length>1?' to '+days.at(-1):'')
 async function download(){
  fail(false)
  try{
   const sheet=[[title],['Amounts in INR'],names,...lines,[],['Method','Paid orders','Collected'],...mix]
   await writeExcel(sheet.map((row,i)=>row.map(value=>({value,fontWeight:i===2||i===0||row[0]==='Total'||row[0]==='Method'?'bold' as const:undefined}))),{columns:names.map(()=>({width:18}))}).toFile('Softyen-'+period+'-'+start+'.xlsx')
  }catch{fail(true)}
 }
 return <section className="biz salesSheet"><div className="tools"><select aria-label="Report period" value={period} onChange={e=>set(e.target.value)}>{['Daily','Weekly','Monthly'].map(k=><option key={k}>{k}</option>)}</select>
 <input aria-label="Report date" type="date" value={day} max={today} min="2000-01-01" onChange={e=>{if(e.target.validity.valid)pick(e.target.value)}}/>
 <button className="primary" onClick={download}><Download/>Excel</button><button onClick={()=>window.print()}><Printer/>Print / Save PDF</button></div>
 <p className="closeInfo">Owner alerts · 10:27 PM IST daily, including weekly reports on Sundays and monthly reports on the last day. Open any period above.</p>
 {error&&<p role="alert">Excel export failed. Please retry.</p>}
 <h2>{title}</h2><p>Amounts in INR. Payments use collection dates. Orders, outstanding amounts and cancellations use order dates. Weeks start Monday.</p>
 {[[names,...lines],[['Payment method','Paid orders','Collected'],...mix]].map((table,i)=><div className="reportScroll" key={i}><table><thead><tr>{table[0].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{table.slice(1).map(row=><tr key={row[0]}>{row.map((x,j)=><td key={j}>{x.toLocaleString('en-IN')}</td>)}</tr>)}</tbody></table></div>)}
 </section>
}
type Entry={order_number?:number,actor:string,action:string,created_at:string,order_id:string,amount:number,method:string}
export function Activity({token}:{token:string}){
 const [items,set]=useState<Entry[]>(),[error,fail]=useState(false),[page,go]=useState(0),[revision,refresh]=useState(0)
 useEffect(()=>{let active=true;fail(false);set(undefined)
 post('/rest/v1/rpc/shop_activity',{page_number:page},token).then(r=>r.json()).then(list=>{if(active)set(list)}).catch(()=>{if(active)fail(true)})
 return ()=>{active=false}},[page,revision,token])
 return <section className="biz"><div className="between"><h2>Order and payment activity</h2><button onClick={()=>{go(0);refresh(n=>n+1)}}>Refresh</button></div>
 <p>Owner and staff actions · Chennai time</p>
 {error?'Activity unavailable. Try refreshing.':!items?'Loading…':!items.length?'No recorded actions.':items.slice(0,25).map((x,i)=><div className="row" key={i}><div><b>{x.actor}</b> · {x.action}<br/>{date(x.created_at)}</div>{x.order_number?'#'+x.order_number:code(x.order_id)}<b>{x.method&&methods[x.method]} {money(x.amount)}</b></div>)}
 <div className="tools"><button disabled={!page} onClick={()=>go(page-1)}>Previous</button>Page {page+1}<button disabled={!items||items.length<26} onClick={()=>go(page+1)}>Next</button></div></section>
}

export function ShopNews({token,preview}:{token:string,preview:boolean}){
 const [message,edit]=useState(''),[busy,wait]=useState(false),[info,say]=useState('')
 async function send(){
  if(busy||!message.trim()||!confirm('Send this update to opted-in customers?\n\n'+message.trim()))return
  if(preview){say('Preview only · No messages sent.');return}
  wait(true)
  try{
   const r=await post('/functions/v1/pickup',{action:'announce',message:message.trim()},token,'customer')
   const {accepted,total}=await r.json()
   say(total?accepted+' of '+total+' notifications accepted by push providers.':'No customers subscribed yet.')
   edit('')
  }catch{say('Delivery unconfirmed. Check before sending again.')}
  finally{wait(false)}
 }
 return <section><h2>Customer updates</h2><p>For customers who opted in. Messages may appear on lock screens. Keep personal details private.</p>
 <label>Shop announcement<input maxLength={140} value={message} disabled={busy} placeholder="Our new mango softy is here!" onChange={e=>{edit(e.target.value);say('')}}/></label>
 <div className="between"><small>{message.length}/140</small><button className="primary" disabled={busy||!message.trim()} onClick={send}>{preview?'Simulate notification':busy?'Sending…':'Send update'}</button></div>
 <p role="status">{info}</p></section>
}

export function Behaviour({rows,days}:{rows:OrderRow[],days:string[]}){
 const stats=purchasing(rows,days[0],days.at(-1)!)
 const favourites=stats.products.map(([id,n])=>[id.split('|').at(-1)!,n])
 const insights=[['Customers',stats.buyers],['New',stats.buyers-stats.returning],['Returning',stats.returning],['Returning sales (INR)',stats.repeatRevenue/100],['Average bill (INR)',stats.average/100]]

 async function download(){
  const sheet=[['Website purchases',days[0],days.at(-1)!],...insights,[],['Top items','Units'],...favourites]
  await writeExcel(sheet.map(row=>row.map(value=>({value}))),{columns:[{width:36},{width:18},{width:18}]}).toFile('Customers-'+days[0]+'.xlsx')
 }
 return <section className="an-panel">
 <div className="an-between"><h2>Customer Behaviour</h2><button className="an-action" onClick={()=>download().catch(()=>alert('Export failed. Please retry.'))}>Excel <Download/></button></div>
 <div className="buyerStats">{insights.map(([name,n],i)=><div key={name}>{String(name).replace(' (INR)','')}<strong>{i>=3?money(Number(n)*100):n}</strong></div>)}</div>
 <p>Based on paid website orders. Returning customers paid before this period. Buyers are grouped by phone number.</p>
 {favourites.length>0&&<p><b>Most ordered</b> · {favourites.map(([name,n])=>name+' × '+n).join(' · ')}</p>}

 {stats.buyers>0&&<><h3>Returning customers · {Math.round(100*stats.returning/stats.buyers)}%</h3>
 <progress aria-label="Returning customer share" value={stats.returning} max={stats.buyers} style={{width:'100%',accentColor:'#168678'}}/></>}
 </section>
}
export function Forecast({rows,today}:{rows:OrderRow[],today:string}){
 const forecast=outlook(rows,today)
 const peak=Math.max(1,...forecast.days.map(d=>d.value))
 return  <section className="projection"><h2>Next 7 days · Website sales</h2>
 {forecast.ready?<><h3>{money(forecast.days.reduce((n,d)=>n+d.value,0))} estimated collections</h3>
 {forecast.days.map(d=><div key={d.date}><span>{new Date(d.date).toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})}</span><meter min={0} max={peak} value={d.value} aria-label={d.date}/><b>{money(d.value)}</b></div>)}
 <p>Based on the last {forecast.weeks} complete weeks, giving recent matching weekdays more weight. Excludes today. Holidays and changes in opening hours can affect actual sales.</p></>:<p>Forecast available after four weeks of paid sales with at least two active dates for each weekday.</p>}
 </section>
}
