export type OrderRow={created_at:string,receipt:{
  status?:string,totalPaise:number,payment?:string,paymentStatus?:string,paidAt?:string,
  paidBy?:string,phone:string,items:{id:string,quantity:number,totalPaise?:number}[]
}}
export type Counts={visits:number,visitors:number,views:number,browsed:number,carts:number,
  checkouts:number,buyers:number,paid:number,cart_sessions:number,pending:number,abandoned:number}
export type Traffic={shopQR?:{visits:number,visitors:number,ordered:number,paid:number,paidOrders:number,paidPaise:number},counts:Record<string,Counts>,pages:Record<string,number>|null,
  sources:Record<string,number>|null,devices:Record<string,number>|null,firstDay:string|null}
export type Product={id:string,units:number,value:number}
export const ist=(time:number|string)=>new Date((typeof time==='number'?time:Date.parse(time))+19800000).toISOString().slice(0,10)
export const shift=(day:string,offset:number)=>new Date(Date.parse(day)+offset*86400000).toISOString().slice(0,10)
export const range=(from:string,to:string)=>Array.from({length:1+(Date.parse(to)-Date.parse(from))/86400000},(_,i)=>shift(from,i))
export const previous=(dates:string[])=>dates.map(d=>shift(d,-dates.length))
export const ratio=(a:number,b:number)=>b?100*a/b:null
export const startMonth=(day:string)=>day.slice(0,7)+'-01'
export const empty:Counts={visits:0,visitors:0,views:0,browsed:0,carts:0,checkouts:0,buyers:0,paid:0,cart_sessions:0,abandoned:0,pending:0}
export const methods:Record<string,string>={upi:'UPI',cash:'Cash',card:'Card',other:'Other'}
type Split={amount:number,n:number}
function split(map:Map<string,Split>,key:string,amount:number){
  const part=map.get(key)||{amount:0,n:0}
  part.amount+=amount;part.n++
  map.set(key,part)
}
export function ledger(rows:OrderRow[],dates:string[],catalog:string[]){
  const byDay=new Map(dates.map(d=>[d,{orders:0,revenue:0,paid:0,due:0,cancelled:0}]))
  const byMethod=new Map<string,Split>(),byStaff=new Map<string,Split>()
  const products=new Map<string,Product>(catalog.map(id=>[id,{id,units:0,value:0}]))
  const hours:number[]=Array(24).fill(0)
  const seenBefore=new Set<string>(),customers=new Set<string>()
  let dueCount=0,cancelCount=0,missingDates=0
  for(const {receipt:o,created_at} of rows){
    if(o.status==='deleted')continue
    const date=ist(created_at), d=byDay.get(date)
    if(o.status==='cancelled'){
      if(d){d.cancelled+=o.totalPaise;cancelCount++}
      continue
    }
    if(o.status!=='confirmed')continue
    if(d){
      d.orders++
      hours[new Date(Date.parse(created_at)+19800000).getUTCHours()]++
      if(o.paymentStatus==='unpaid'){d.due+=o.totalPaise;dueCount++}
    }
    if(o.paymentStatus!=='paid')continue
    const collected=ist(o.paidAt||created_at)
    if(collected<dates[0]&&o.phone)seenBefore.add(o.phone)
    const c=byDay.get(collected)
    if(!c)continue
    if(!o.paidAt)missingDates++
    if(o.phone)customers.add(o.phone)
    c.paid++;c.revenue+=o.totalPaise
    split(byMethod,['upi','cash','card'].includes(o.payment||'')?o.payment!:'other',o.totalPaise)
    split(byStaff,o.paidBy||'unknown',o.totalPaise)
    for(const i of o.items){
      const product=products.get(i.id)||{id:i.id,units:0,value:0}
      product.units+=i.quantity
      product.value+=i.totalPaise||0
      products.set(i.id,product)
    }
  }
  const daily=[...byDay.values()]
  const sum=(k:keyof typeof daily[number])=>daily.reduce((n,d)=>n+d[k],0)
  const returning=[...customers].filter(phone=>seenBefore.has(phone)).length
  return {daily,orders:sum('orders'),revenue:sum('revenue'),paid:sum('paid'),due:sum('due'),
    cancelled:sum('cancelled'),byMethod,byStaff,products:[...products.values()],hours,dueCount,
    cancelCount,missingDates,returning,fresh:customers.size-returning}
}
export type Ledger=ReturnType<typeof ledger>

// Use full days only. Weight the most recent matching weekdays more heavily.
export function outlook(rows:OrderRow[],today:string){
 const totals=new Map<string,number>()
 let first=today
 for(const {receipt:o,created_at} of rows){
  if(o.status!=='confirmed'||o.paymentStatus!=='paid')continue
  const d=ist(o.paidAt||created_at)
  if(d>=today)continue
  if(d<first)first=d
  totals.set(d,(totals.get(d)||0)+o.totalPaise)
 }
 const weeks=Math.min(8,Math.floor((Date.parse(today)-Date.parse(first))/604800000))
 const days=Array.from({length:7},(_,i)=>{
  const date=shift(today,i+1)
  let sum=0,weight=0,active=0
  for(let w=1;w<=weeks;w++){
   const value=totals.get(shift(date,-7*(i===6?w+1:w)))||0
   sum+=value*(weeks+1-w)
   weight+=weeks+1-w
   if(value)active++
  }
  return {date,value:weight?Math.round(sum/weight):0,active}
 })
 return {weeks,days,ready:weeks>=4&&days.every(d=>d.active>=2)}
}

export function purchasing(rows:OrderRow[],start:string,end:string){
 const priorBuyers=new Set<string>(),buyers=new Set<string>(),units=new Map<string,number>()
 let collected=0,orders=0,repeatRevenue=0
 const paid=rows.filter(({receipt:o})=>o.status==='confirmed'&&o.paymentStatus==='paid')
 for(const {receipt:o,created_at} of paid){
  const d=ist(o.paidAt||created_at)
  if(o.phone&&d<start)priorBuyers.add(o.phone)
 }
 for(const {receipt:o,created_at} of paid){
  const d=ist(o.paidAt||created_at)
  if(d<start||d>end)continue
  orders++
  collected+=o.totalPaise
  if(o.phone)buyers.add(o.phone)
  if(priorBuyers.has(o.phone))repeatRevenue+=o.totalPaise
  for(const item of o.items)units.set(item.id,(units.get(item.id)||0)+item.quantity)
 }
 const returning=[...buyers].filter(phone=>priorBuyers.has(phone)).length
 return {buyers:buyers.size,returning,repeatRevenue,average:orders?Math.round(collected/orders):0,
  products:[...units].sort((a,b)=>b[1]-a[1]).slice(0,3)}
}
