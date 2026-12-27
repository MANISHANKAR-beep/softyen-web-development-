const assert=require('node:assert/strict')
const test=require('node:test')
const {outlook,purchasing,shift}=require('./admin/report.ts')
const today='2026-12-27'
const rows=Array.from({length:28},(_,i)=>({created_at:shift(today,-1-i),receipt:{phone:'123',items:[{id:'cake',quantity:2}],paymentStatus:'paid',status:'confirmed',totalPaise:10000}}))
test('forecast uses completed weeks and excludes today',()=>{
 assert.equal(outlook(rows.slice(0,27),today).ready,false)
 const f=outlook([...rows,{...rows[0],created_at:today}],today)
 assert.ok(f.ready)
 assert.deepEqual(f.days.map(d=>d.value),Array(7).fill(10000))
 assert.equal(f.days[6].date,'2027-01-03')
})
test('returning buyers depend on earlier payments, excluding unpaid and cancelled',()=>{
 const invalid=['cancelled','deleted'].map(status=>({...rows[0],receipt:{...rows[0].receipt,status}}))
 const data=purchasing([...rows,...invalid,{...rows[0],receipt:{...rows[0].receipt,paymentStatus:'unpaid'}}],shift(today,-7),today)
 assert.deepEqual(data,{buyers:1,returning:1,repeatRevenue:70000,average:10000,products:[['cake',14]]})
})
