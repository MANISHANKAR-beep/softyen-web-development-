const assert=require('node:assert/strict')
const {seed,renderCatalog}=require('./dist/menu')
const {buildReceipt}=require('./dist/main')
const site={}
require('node:vm').runInNewContext(require('node:fs').readFileSync('../data.js','utf8'),{window:site})
const menu=seed(site)
const receipt=(id,grams)=>buildReceipt({items:[{id,quantity:1,grams,extras:[]}],pickup:'2099-01-01T08:00:00Z'}, {...site,...renderCatalog(site,menu)})
const vanilla=menu.find(p=>p.groupId==='softy')
vanilla.price=75
assert.equal(receipt('softy|Vanilla Cup').totalPaise,7500)
vanilla.available=false
assert.throws(()=>receipt('softy|Vanilla Cup'))
menu.push({...vanilla,name:'New product',available:true})
assert.equal(receipt('softy|New product').totalPaise,7500)
const kilo=menu.find(p=>p.groupId==='eggless'&&p.size===1000)
kilo.available=false
assert.throws(()=>receipt('eggless|Vanilla',1000))
assert.equal(receipt('eggless|Vanilla',500).totalPaise,45000)
console.log('Dynamic price, removal, new product and size checks passed')
const softies=seed(site).filter(e=>e.groupId==='softy')
assert.equal(softies.length,12)
for(let i=0;i<12;i+=2){
 const cup=softies[i],cone=softies[i+1]
 assert.match(cup.name,/ Cup$/)
 assert.equal(cone.name,cup.name.replace(/ Cup$/,' Cone'))
 assert.equal(cone.price,cup.price)
}
assert.equal(receipt('softy|Vanilla Cone').totalPaise,4000)
assert.throws(()=>receipt('softy|Vanilla Cup / Cone'))
