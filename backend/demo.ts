import {start} from './main'
import {randomUUID} from 'node:crypto'

async function demo(){
 const owner=randomUUID(),staff=randomUUID()
 const app=await start(3200,staff,owner)
 const products=['eggless|Vanilla','shakes|Vanilla Shake','fast|Chilli Burger','special|Red Velvet','waffle|Vanilla Waffle Cone','softy|Vanilla Cup / Cone','icecake|Strawberry Ice Cream Cake']
 for(const [i,id] of products.entries()){
  const cake=i%3===0
  const res=await fetch(await app.getUrl()+'/api/v1/orders',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':randomUUID()},body:JSON.stringify({
   name:'Test',phone:'900000000'+i,payment:'at_pickup',pickup:new Date(Date.now()+(8-i)*1800000).toISOString(),
   items:[{id,quantity:cake?1:i%3+1,grams:cake?1000:undefined}]
  })})
  if(!res.ok) throw Error(await res.text())
 }
 console.log('Sample orders only. Open http://127.0.0.1:3200/#'+owner+' or http://127.0.0.1:3200/#'+staff)
}
demo()
