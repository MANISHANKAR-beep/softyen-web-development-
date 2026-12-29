import {Behaviour,Forecast} from './business'
import {useEffect,useId,useMemo,useState} from 'react'
import {ArrowUpRight,ArrowDownRight,ArrowRight,CalendarDays,ChevronDown,Users,IndianRupee,ShoppingBag,
  ChartNoAxesCombined,MousePointerClick,Wallet,LayoutGrid,Globe,RefreshCw,
  Clock3,ChartColumn,Percent,ReceiptText,ShoppingCart,HandCoins,CircleX,Eye,UserRoundCheck,IceCreamCone} from 'lucide-react'
import {post,team,readMenu} from './live'
import {Catalog,seed} from '../menu'
import {Counts,Traffic,OrderRow,Ledger,ledger,shift,range,previous,ist,ratio,methods,startMonth,empty} from './report'

const catalog=window as unknown as Catalog
const groupNames=new Map([...catalog.MENU,...catalog.CAKES].map(g=>[g.id,g.title]))
const fmt=(n:number)=>n.toLocaleString('en-IN',{maximumFractionDigits:0})
const cash=(n:number)=>'₹'+fmt(n/100)
const percent=(n:number)=>n.toFixed(1)+'%'
const rate=(n:number|null)=>n===null?'—':percent(n)
const short=(d:string)=>new Date(d+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
const span=(days:string[])=>days.length===1?short(days[0]):short(days[0])+' – '+short(days.at(-1)!)
const axis=(n:number)=>n>=1e5?+(n/1e5).toFixed(1)+'L':n>=1e3?+(n/1e3).toFixed(1)+'k':fmt(n)
const hour=(n:number)=>(n%12||12)+(n<12?' am':' pm')
const palette=['#e99512','#218676','#824534','#7381ba','#bc687e','#6d6058']
const colours:Record<string,string>={upi:'#168678',cash:'#ffb71b',card:'#884c38',other:'#8992ba'}
const tabs=['Summary','Traffic','Conversion','Sales','Payments','Customer Behaviour','Forecast'] as const
type Tab=typeof tabs[number]
const tabIcons=[LayoutGrid,Globe,MousePointerClick,ChartColumn,Wallet,Users,ChartNoAxesCombined]
const presets=['Today','Yesterday','Last 7 days','Last 14 days','Last 30 days','This month','Last month']
function period(today:string,choice:string){
 const end=choice==='Last month'?shift(startMonth(today),-1):choice==='Yesterday'?shift(today,-1):today
 const start=choice.includes('month')?startMonth(end):shift(end,1-(parseInt(choice.split(' ')[1])||1))
 return range(start,end)
}
type Metric={label:string,icon:typeof Users,format:(n:number)=>string,values:(number|null)[],total:number|null,prior:number|null,priorValues:(number|null)[],inverse?:boolean}
function metrics(tab:Tab,a:Ledger,b:Ledger,days:string[],cur?:Traffic,prev?:Traffic):Metric[]{
 function order(label:string,icon:typeof Users,key:'orders'|'revenue'|'paid'|'due'|'cancelled'|'average',format=fmt):Metric{
  const read=(x:Ledger|Ledger['daily'][number])=>key==='average'?(x.paid?x.revenue/x.paid:null):x[key]
  return {label,icon,format,total:read(a),prior:read(b),values:a.daily.map(read),priorValues:b.daily.map(read),inverse:key==='due'||key==='cancelled'}
 }
 function traffic(label:string,icon:typeof Users,read:(v:Counts)=>number|null,format=fmt,inverse=false):Metric{
  const available=(s:Traffic|undefined,day:string)=>s?.firstDay&&day>=s.firstDay
  const series=(s:Traffic|undefined,dates:string[])=>dates.map(d=>s&&available(s,d)?read(s.counts[d]||empty):null)
  return {label,icon,format,total:cur&&available(cur,days.at(-1)!)?read(cur.counts.total):null,
   prior:prev&&available(prev,previous(days)[0])?read(prev.counts.total):null,
   values:series(cur,days),priorValues:series(prev,previous(days)),inverse}
 }
 const revenue=order('Revenue collected',IndianRupee,'revenue',cash),orders=order('Orders',ShoppingBag,'orders')
 const people=traffic('Unique visitors',Users,c=>c.visitors)
 const paid=traffic('Paid conversion',UserRoundCheck,c=>ratio(c.paid,c.visitors),percent)
 const avg=order('Avg. paid order',ReceiptText,'average',cash)
 const due=order('Outstanding',Clock3,'due',cash)
 if(tab==='Traffic')return [people,traffic('Visits',MousePointerClick,c=>c.visits),traffic('Page views',Eye,c=>c.views),traffic('Pages per visit',ChartNoAxesCombined,c=>c.visits?c.views/c.visits:null,n=>n.toFixed(2))]
 if(tab==='Conversion')return [traffic('Order conversion',Percent,c=>ratio(c.buyers,c.visitors),percent),paid,traffic('Cart visits',ShoppingCart,c=>c.cart_sessions),traffic('Abandoned carts',CircleX,c=>c.abandoned,fmt,true)]
 if(tab==='Sales')return [revenue,orders,avg,order('Paid orders',HandCoins,'paid')]
 if(tab==='Payments')return [revenue,order('Paid orders',HandCoins,'paid'),due,order('Cancelled value',CircleX,'cancelled',cash)]
 return [revenue,orders,people,paid]
}
function Delta({m}:{m:Metric}){
 if(m.total===null||m.prior===null||!m.prior)return <span className="an-muted">No comparison</span>
 const change=(m.total-m.prior)*100/m.prior
 if(!change)return <span className="an-muted">Unchanged</span>
 const Icon=change>0?ArrowUpRight:ArrowDownRight
 return <span className={'an-delta '+((change<0)!==!!m.inverse?'negative':'')}><Icon/>{percent(Math.abs(change))}</span>
}
// Horizontal tangents at turning points keep the curve inside each day's range.
function line(values:(number|null)[],top:number){
 const dx=100/Math.max(1,values.length-1)
 let path=''
 values.forEach((v,i)=>{
  if(v===null)return
  const x=dx*i,y=100-100*v/top,p=values[i-1]
  path+=p==null?'M'+x+','+y:' C'+(x-dx*.58)+','+(100-100*p/top)+' '+(x-dx*.42)+','+y+' '+x+','+y
 })
 return path
}
function Spark({values}:{values:Metric['values']}){
 if(values.length<2||values.some(n=>n===null))return null
 const min=Math.min(...values as number[]),max=Math.max(...values as number[])
 if(max===min)return null
 const path=line(values.map(n=>n!-min+(max-min)*.15),(max-min)*1.3)
 return <svg className="an-spark" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
  <path d={path+' L100,100 L0,100 Z'} fill="currentColor" opacity=".11"/>
  <path d={path} stroke="currentColor" strokeWidth="1.8" vectorEffect="non-scaling-stroke" fill="none"/></svg>
}
function Trend({m,dates}:{m:Metric,dates:string[]}){
 const [hover,point]=useState<number|null>(null)
 const single:[string,number|null][]=[[dates[0],m.values[0]],[previous(dates)[0],m.priorValues[0]]]
 const [compare,toggle]=useState(true)
 const id=useId()
 const prev=previous(dates)
 const max=Math.max(0,...[...m.values,...(compare?m.priorValues:[])].map(n=>n??0))
 const unit=m.format===cash?100:m.format===percent?.1:m.format===fmt?1:.1
 const raw=Math.max(unit,max/4),base=10**Math.floor(Math.log10(raw))
 const step=base*([1,1.5,2,2.5,3,4,5,6,8,10].find(f=>f*base>=raw&&f*base>=unit&&(unit!==1||Number.isInteger(f*base)))||10)
 const top=4*step
 const x=(i:number)=>i*100/(dates.length-1)
 const path=line(m.values,top)
 const display=(v:number|null)=>v==null?'—':m.format(v)
 const tick=(n:number)=>m.format===cash?'₹'+axis(n/100):m.format===percent?+n.toFixed(1)+'%':m.format!==fmt?String(+n.toFixed(1)):axis(n)
 const [width,setWidth]=useState(800)
 const [host,attach]=useState<HTMLDivElement|null>(null)
 useEffect(()=>{
  if(!host)return
  const obs=new ResizeObserver(([e])=>setWidth(e.contentRect.width))
  obs.observe(host);return ()=>obs.disconnect()
 },[host])
 const labels=Math.max(2,Math.min(dates.length,Math.floor(width/63)))
 const ticks=new Set(Array.from({length:labels},(_,i)=>Math.round(i*(dates.length-1)/(labels-1))))
 const h=hover!==null&&hover<dates.length?hover:null
 const hasPrev=m.priorValues.some(n=>n!==null)
 return <section className="an-panel an-trend">
  <div className="an-between"><h2>{m.label} trend</h2>
  {hasPrev&&<button className="an-compare" aria-pressed={compare} onClick={()=>toggle(!compare)}><i/>Previous period</button>}</div>
  {dates.length===1?<div className="an-single">
    {single.slice(0,compare&&hasPrev?2:1).map(([d,n])=>
     <div key={d}>
      <div className="an-between">{short(d)}<b>{display(n)}</b></div>
      <div className="an-track"><i style={{width:(Number(n)||0)*100/(max||1)+'%'}}/></div>
     </div>)}
  </div>:<div className="an-plot" ref={attach} role="group" aria-label={m.label+' by day'}>
   {[0,1,2,3,4].map(k=><div key={k} className="an-gridline" style={{bottom:k*25+'%'}}><span>{tick(step*k)}</span></div>)}
   <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#ffb616" stopOpacity=".35"/><stop offset="1" stopColor="#ffbd1d" stopOpacity=".015"/></linearGradient></defs>
    {m.values.every(n=>n!==null)&&<path fill={'url(#'+id+')'} d={path+' L100 100 L0 100 Z'}/>}
    {compare&&<path d={line(m.priorValues,top)} fill="none" stroke="#bdaea4" strokeWidth="2" strokeDasharray="5 5" vectorEffect="non-scaling-stroke"/>}
    <path d={path} stroke="#ed9407" strokeWidth="3" fill="none" vectorEffect="non-scaling-stroke"/>
   </svg>
   {dates.map((d,i)=><div key={d} className="an-marker" style={{left:x(i)+'%'}}>
    {ticks.has(i)&&<span>{short(d)}</span>}
    {m.values[i]!==null&&(dates.length<=14||h===i)&&<i style={{bottom:m.values[i]!*100/top+'%'}}/>}
    <button aria-label={short(d)+' '+display(m.values[i])+' compared with '+display(m.priorValues[i])}
      style={{width:Math.max(6,Math.min(56,width/Math.max(1,dates.length-1)))}} onPointerEnter={()=>point(i)} onPointerLeave={e=>{if(e.pointerType==='mouse')point(null)}} onClick={()=>point(i)} onFocus={()=>point(i)} onBlur={()=>point(null)}/>
   </div>)}
   {h!==null&&<div className="an-tip" style={{left:'clamp(52px,'+x(h)+'%,100% - 76px)'}}>
    <div>{short(dates[h])} <b>{display(m.values[h])}</b></div>
    {compare&&hasPrev&&<div>{short(prev[h])} <b>{display(m.priorValues[h])}</b></div>}
   </div>}
   {m.values.every(v=>v===null)&&<span className="an-noData">No data for this metric</span>}
  </div>}
 </section>
}
type Slice={name:string,n:number,colour:string}
function Ring({title,parts,center,caption,format=fmt}:{title:string,parts:Slice[],center:string,caption:string,format?:(n:number)=>string}){
 const total=parts.reduce((sum,p)=>sum+p.n,0)
 let off=0
 return <section className="an-panel an-ring">
  <h2>{title}</h2>
  <div className="an-wheel">
   <svg viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="60" r="50" stroke="#f2ede5" strokeWidth="16" fill="none"/>
    {parts.map(item=>{
     const start=off,len=total?item.n/total*100:0;off+=len
     const gap=len===100?0:Math.min(.8,len/4)
     return len>0&&<circle key={item.name} cx="60" cy="60" r="50" pathLength="100" stroke={item.colour} fill="none"
       strokeWidth="16" strokeDasharray={len-gap+' '+(100-len+gap)} strokeDashoffset={-start-gap/2} transform="rotate(-90 60 60)"/>
    })}
   </svg>
   <div><b>{center}</b><span>{caption}</span></div>
  </div>
  {parts.map(p=><div className="an-key" key={p.name}><i style={{background:p.colour}}/>{p.name}
    <span>{rate(ratio(p.n,total))}</span><b>{format(p.n)}</b></div>)}
 </section>
}
function Breakdown({data}:{data:Ledger}){
 return <Ring title="Payment mix" parts={Object.keys(methods).filter(k=>k!=='other'||data.byMethod.has(k)).map(k=>({name:methods[k],colour:colours[k],n:data.byMethod.get(k)?.amount||0}))}
   center={fmt(data.paid)} caption="paid orders" format={cash}/>
}
function Journey({data,open}:{data:Counts,open?:()=>void}){
 const rows:[string,number][]=[['Unique visitors',data.visitors],['Viewed menu or cakes',data.browsed],['Added to cart',data.carts],['Started checkout',data.checkouts],['Placed an order',data.buyers],['Paid at pickup',data.paid]]
 return <section className="an-panel"><div className="an-between"><h2>Customer journey</h2>{open&&<button className="an-action" onClick={open}>Details <ArrowRight/></button>}</div>
  {rows.map(([label,n],i)=><div key={label} className="an-stage">
   <div>{label}</div><div className="an-track"><i style={{width:(ratio(n,data.visitors)||0)+'%',background:['#ffc138','#f4a822','#ea8629','#d46b39','#a75031','#158574'][i]}}/></div>
   <b>{fmt(n)}</b><span>{rate(ratio(n,data.visitors))}</span>
  </div>)}
  <p>Each visitor counts once per step. Placed orders include later cancellations.</p>
 </section>
}
const thumbnails:Record<string,string>={waffle:'08_waffle_cone',sundae:'07_rainbow_sundae',shakes:'11_thick_shake',pizza:'13_pizza',falooda:'09_falooda',soda:'12_chilled_soda',jello:'10_double_jellos'}
function Products({data,limit=5}:{data:Ledger,limit?:number}){
 const [sort,change]=useState('Most sold')
 const [page,go]=useState(0)
 const sorted=data.products.filter(p=>p.units>0).sort((a,b)=>sort==='Least sold'?a.units-b.units:sort==='By revenue'?b.value-a.value:b.units-a.units)
 const shown=sort==='Unordered'?data.products.filter(p=>p.units===0):sorted
 const pages=Math.ceil(shown.length/limit)
 const index=Math.max(0,Math.min(pages-1,page))
 return <section className="an-panel"><div className="an-between"><h2>Products</h2>
  <select aria-label="Rank products" value={sort} onChange={e=>{change(e.target.value);go(0)}}>{['Most sold','Least sold','By revenue','Unordered'].map(x=><option key={x}>{x}</option>)}</select></div>
  <div className="an-item an-th"><span>Item</span><span>Units</span><span>Sales</span></div>
  {shown.slice(index*limit,(index+1)*limit).map(p=>{
    const [group,name]=p.id.split('|')
    return <div key={p.id} className="an-item">
     <div>{thumbnails[group]?<img loading="lazy" alt="" src={'/photos/'+thumbnails[group]+'.jpg'}/>:<IceCreamCone/>}
     <div>{name||group}<small>{groupNames.get(group)||group}</small></div></div><span>{fmt(p.units)}</span><b>{cash(p.value)}</b>
    </div>
  })}
  {pages>1&&<div className="an-pagination">
    <button aria-label="Previous products" disabled={index===0} onClick={()=>go(index-1)}><ArrowRight/></button>
    <span aria-live="polite">{index+1} of {pages}</span>
    <button aria-label="Next products" disabled={index+1===pages} onClick={()=>go(index+1)}><ArrowRight/></button>
  </div>}
  {!shown.length&&<p>No matching products in this period.</p>}
  {sort==='Unordered'&&<p>{fmt(shown.length)} active items with no paid sales.</p>}
 </section>
}
function Bars({title,values,label}:{title:string,values:Record<string,number>|null,label:string}){
 const list=Object.entries(values||{}).sort((a,b)=>b[1]-a[1])
 const total=list.reduce((a,b)=>a+b[1],0)
 return <section className="an-panel">
  <div className="an-between"><h2>{title}</h2><span className="an-muted">{label}</span></div>
  {list.map(([name,n],i)=><div key={name} className="an-stage"><div>{name}</div>
   <div className="an-track"><i style={{width:n*100/total+'%',background:palette[i%palette.length]}}/></div>
   <b>{fmt(n)}</b><span>{rate(ratio(n,total))}</span></div>)}
  {!total&&<p>No tracked visits for this period.</p>}
 </section>
}
function Hourly({hours}:{hours:number[]}){
 const max=Math.max(...hours),peak=hours.indexOf(max)
 return <section className="an-panel"><h2>Peak ordering hours</h2>
  <p>{max?hour(peak)+' – '+hour((peak+1)%24)+' IST · '+fmt(max)+' orders':'No orders yet'}</p>
  <div className="an-hour">{hours.map((n,i)=><button key={i} aria-label={hour(i)+' · '+n+' orders'} data-time={hour(i)+' · '+n}>
    <i style={{height:(n?Math.max(2,100*n/max):1)+'%',background:n&&n===max?'#208474':n?'#ffbf38':'#e6d9c9'}}/>
    {i%6===0&&<span>{hour(i)}</span>}</button>)}</div>
 </section>
}
function Growth({rows,today}:{rows:OrderRow[],today:string}){
 const cut=shift(startMonth(today),-1),prior=shift(startMonth(cut),-1)
 const week=shift(today,-((new Date(today).getUTCDay()+6)%7)-1)
 const pairs=[{label:'Week on week',a:range(shift(week,-6),week),b:range(shift(week,-13),shift(week,-7))},
   {label:'Month on month',a:range(startMonth(cut),cut),b:range(startMonth(prior),prior)}]
 return <section className="an-panel"><h2>Revenue growth</h2><p>Last two completed calendar periods · Weeks start Monday</p>
 {pairs.map(({label,a,b})=>{
   const x=ledger(rows,a,[]),y=ledger(rows,b,[])
   return <div className="an-growth" key={label}><div><b>{label}</b><Delta m={metrics('Sales',x,y,a)[0]}/></div>
     <div>{span(a)}<b>{cash(x.revenue)}</b></div><div>{span(b)}<span>{cash(y.revenue)}</span></div></div>
 })}
 </section>
}
function TeamTable({data,names}:{data:Ledger,names:Map<string,string>}){
 return <section className="an-panel"><h2>Collections by account</h2>
  <div className="an-item an-th"><span>Collected by</span><span>Orders</span><span>Amount</span></div>
  {[...data.byStaff].sort((a,b)=>b[1].amount-a[1].amount).map(([key,value])=>
   <div key={key} className="an-item"><span>{names.get(key)||(key==='unknown'?'Unassigned':'Account '+key.slice(0,6))}</span>
   <span>{fmt(value.n)}</span><b>{cash(value.amount)}</b></div>)}
  {!data.paid&&<p>No payments recorded.</p>}
 </section>
}
async function traffic(token:string,dates:string[]):Promise<Traffic>{
 return (await post('/rest/v1/rpc/store_insights',{start_day:dates[0],end_day:dates.at(-1)},token)).json()
}
export function Analytics({rows,token,reload}:{rows:OrderRow[],token:string,reload:()=>void}){
 const [tab,change]=useState<Tab>('Summary')
 const [choice,choose]=useState('Last 7 days')
 const [selected,select]=useState(0)
 const [revision,reset]=useState(0)
 const [reports,setReports]=useState<{key:string,cur?:Traffic,prior?:Traffic}>()
 const [members,setMembers]=useState(new Map<string,string>())
 const [products,setProducts]=useState<string[]>([])
 const today=ist(Date.now())
 const days=useMemo(()=>period(today,choice),[today,choice])
 const prior=useMemo(()=>previous(days),[days])
 const key=days[0]+'_'+days.at(-1)
 const [asOf,time]=useState('')
 useEffect(()=>{
  let done=false
  team(token,'list','').then(list=>{if(!done)setMembers(new Map(list.map(m=>[m.id,m.username]))) }).catch(()=>{})
  readMenu(token).then(snapshot=>{
    if(!done)setProducts([...new Set((snapshot.entries||seed(catalog)).filter(e=>e.available).map(e=>e.groupId+'|'+e.name))])
  }).catch(()=>{})
  return ()=>{done=true}
 },[token,revision])
 useEffect(()=>{
  let done=false,busy=false
  async function load(){
   if(busy||document.hidden)return
   busy=true
   try{
    const [cur,previousData]=await Promise.all([traffic(token,days),traffic(token,prior)])
    if(!done){setReports({key,cur,prior:previousData});time(new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'}))}
   }catch{if(!done)setReports({key})}
   finally{busy=false}
  }
  load()
  const timer=setInterval(load,60000)
  document.addEventListener('visibilitychange',load)
  return ()=>{done=true;clearInterval(timer);document.removeEventListener('visibilitychange',load)}
 },[days,prior,key,token,revision])
 const a=useMemo(()=>ledger(rows,days,products),[days,rows,products])
 const b=useMemo(()=>ledger(rows,prior,products),[prior,rows,products])
 const report=reports?.key===key?reports:undefined
 const current=report?.cur
 const covered=!!current?.firstDay&&current.firstDay<=days.at(-1)!
 const data=current?.counts.total||empty
 const indicators=metrics(tab,a,b,days,current,report?.prior)
 const closed=data.cart_sessions-data.pending
 const navigate=(t:Tab)=>{change(t);select(0);window.scrollTo(0,0)}
 const showTraffic=tab==='Summary'||tab==='Traffic'||tab==='Conversion'
 const parts=['Phone','Desktop','Tablet'].map((name,i)=>({name,n:current?.devices?.[name]||0,colour:[palette[1],'#ffb71b',palette[2]][i]}))
 return <div className="analytics">
  <div className="an-title">
   <div><h1>Analytics</h1><p>{tab==='Forecast'?'Next seven days · IST':span(days)+', '+days.at(-1)!.slice(0,4)+(tab==='Customer Behaviour'?'':' · Compared with '+span(prior))+' · IST'}</p></div>
   <div className="an-controls">
    {tab!=='Forecast'&&<label><CalendarDays/><select aria-label="Analytics period" value={choice} onChange={e=>choose(e.target.value)}>{presets.map(p=><option key={p}>{p}</option>)}</select><ChevronDown/></label>}
    <button aria-label="Refresh analytics" title="Refresh analytics" onClick={()=>{reload();setReports(undefined);reset(n=>n+1)}}><RefreshCw/></button>
   </div>
  </div>
  <div className="an-tabs" role="group" aria-label="Analytics reports">
   {tabs.map((name,i)=>{const Icon=tabIcons[i];return <button key={name} aria-pressed={tab===name} onClick={()=>navigate(name)}><Icon/>{name}</button>})}
  </div>
  {tab==='Customer Behaviour'?<Behaviour rows={rows} days={days}/>:tab==='Forecast'?<Forecast rows={rows} today={today}/>:<>
  {showTraffic&&(!report?<p role="status">Loading traffic…</p>:!current?<p role="alert">Traffic is unavailable. Sales figures still use your order records. <button onClick={()=>reset(n=>n+1)}>Retry</button></p>:
    !current.firstDay||current.firstDay>days.at(-1)!?<p>Visitor tracking has no data for these dates.</p>:current.firstDay>days[0]?<p>Traffic data starts {short(current.firstDay)}. Earlier visits are unknown.</p>:null)}
  <div className="an-kpis">
   {indicators.map((m,i)=><button key={m.label} aria-pressed={selected===i} className={'an-card tone'+i} onClick={()=>select(i)}>
    <span className="an-label"><m.icon/>{m.label}</span>
    <b>{m.total===null?'—':m.format(m.total)}</b>
    <span className="an-bottom"><Delta m={m}/><Spark values={m.values}/></span>
   </button>)}
  </div>
  <div className="an-two">
   <Trend key={key+tab+selected} m={indicators[selected]} dates={days}/>
   {(!covered&&(tab==='Traffic'||tab==='Conversion'))?<section className="an-panel">
    <h2>{tab==='Traffic'?'Devices':'Cart outcomes'}</h2><p>{report?'No tracking data available for this period.':'Loading…'}</p>
   </section>:tab==='Traffic'?<Ring title="Devices" center={fmt(data.visits)} caption="visits" parts={parts}/>:
    tab==='Conversion'?<Ring title="Cart outcomes" center={fmt(data.cart_sessions)} caption="cart visits" parts={[
     {name:'Ordered',n:closed-data.abandoned,colour:palette[1]},{name:'Abandoned',n:data.abandoned,colour:'#ce6444'},{name:'Still active',n:data.pending,colour:'#ffb71b'}]}/>:<Breakdown data={a}/>}
  </div>
  {tab==='Traffic'&&<section className="an-panel">
   <h2>Menu QR code</h2>
   <div className="qr-tools">
    <a href="/shop-qr.html" target="_blank" rel="noopener"><img width="100" height="100" src="/shop-qr.svg" alt="Open menu QR poster"/></a>
    <div><a href="/shop-qr.html" target="_blank" rel="noopener">Open printable poster ↗</a><p>Print at A5 or save as PDF.</p><a href="/shop-qr.svg" download="Softyen-menu.svg">Download QR (SVG)</a></div>
   </div>
   {current?.shopQR?<><h3>Shop QR code</h3>
   <div className="buyerStats">
    <div>Unique browsers<strong>{fmt(current.shopQR.visitors)}</strong></div>
    <div>Tracked visits<strong>{fmt(current.shopQR.visits)}</strong></div>
    <div>Visits with an order<strong>{fmt(current.shopQR.ordered)}</strong></div>
    <div>Paid orders<strong>{fmt(current.shopQR.paidOrders)}</strong></div>
    <div>Paid sales<strong>₹{(current.shopQR.paidPaise/100).toLocaleString('en-IN')}</strong></div>
    <div>Paid conversion<strong>{current.shopQR.visits?(100*current.shopQR.paid/current.shopQR.visits).toFixed(2)+'%':'—'}</strong></div>
   </div>
   <p>{fmt(current.shopQR.paid)} of {fmt(current.shopQR.visits)} tracked QR visits led to a paid pickup. Repeat opens within a session count once. Sessions reset after 30 minutes of inactivity or at midnight IST.</p>
   <p>Based on visits to the tagged menu link during this period. Shared links can count and privacy settings can block tracking. Sales exclude cancelled and deleted orders.</p></>:<p>QR statistics unavailable for this period.</p>}
  </section>}
  <div className="an-two even">
   {tab==='Summary'&&<>{covered?<Journey data={data} open={()=>navigate('Conversion')}/>:<Hourly hours={a.hours}/>}<Products key={key} data={a}/></>}
   {tab==='Traffic'&&current&&<><Bars title="Traffic sources" values={current.sources} label="Visits"/><Bars title="Page views" values={current.pages} label="Views"/></>}
   {tab==='Conversion'&&covered&&<><Journey data={data}/><section className="an-panel"><h2>From browsing to buying</h2>
    <div className="row">Visitors without an order <b>{fmt(data.visitors-data.buyers)}</b></div>
    <div className="row">Visitors with a paid order <b>{fmt(data.paid)}</b></div>
    <div className="row">Cart visitors who started checkout <b>{rate(ratio(data.checkouts,data.carts))}</b></div>
    <div className="row">Order to payment <b>{rate(ratio(data.paid,data.buyers))}</b></div>
    <div className="row">Cart abandonment rate <b>{rate(ratio(data.abandoned,closed))}</b></div>
    <p>A cart is abandoned after 30 minutes without tracked activity or an order. The rate excludes active carts. Each visit counts as one cart at most.</p>
   </section></>}
   {tab==='Sales'&&<><Products key={key} data={a} limit={10}/><div className="an-stack"><Hourly hours={a.hours}/>
    <Growth rows={rows} today={today}/></div></>}
   {tab==='Payments'&&<><TeamTable data={a} names={members}/><section className="an-panel"><h2>Payment summary</h2>
    <div className="row">{fmt(a.paid)} collected <b>{cash(a.revenue)}</b></div>
    <div className="row">{fmt(a.dueCount)} awaiting payment <b>{cash(a.due)}</b></div>
    <div className="row">{fmt(a.cancelCount)} cancelled <b>{cash(a.cancelled)}</b></div>
    <p>Collected totals use payment dates. Outstanding and cancelled totals use order dates. These are website orders only.</p>
   </section></>}
  </div>
  <details className="an-notes"><summary>How these numbers are calculated</summary>
   <p>Figures use Chennai time. Each change compares with the preceding {days.length} {days.length===1?'day':'days'} and includes today when selected. Tap a metric to change the chart.</p>
   <p>Orders exclude cancellations and deletions. Sales, item rankings and payment mix count active orders marked paid at pickup, grouped by collection date. {a.missingDates>0&&a.missingDates+' payments without timestamps use their order date.'}</p>
   <p>Visits restart after 30 minutes of inactivity or at midnight. Unique visitors are estimated using random browser IDs. Blockers, privacy settings and multiple devices affect these figures. Direct includes unknown sources.</p>
   <p>Conversion measures the share of tracked browsers in the period with an order or a paid order linked to their visit. A later payment updates the original visit. Sales include orders without tracking. Cancelled orders still count as placed. {asOf&&'Traffic last checked at '+asOf+' IST.'}</p>
  </details></>}
 </div>
}
