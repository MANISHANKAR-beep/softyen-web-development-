const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const path=require('node:path')

function setup(){
 const listeners={}, notes=[], messages=[], tabs=[], opened=[]
 const self={
   addEventListener:(type,fn)=>{listeners[type]=fn},
   clients:{matchAll:async()=>tabs,openWindow:url=>opened.push(url)},
   registration:{showNotification:async(title,options)=>{notes.push({title,...options})}}
 }
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'admin/alerts-sw.js'),'utf8'),{self,URL,crypto})
 async function emit(type,event){
   let done
   listeners[type]({...event,waitUntil:task=>{done=task}})
   assert.ok(done)
   await done
 }
 const push=payload=>emit('push',{data:{json:()=>payload}})
 const click=()=>emit('notificationclick',{notification:{...notes.at(-1),close(){}}})
 const tab=pathname=>({url:'https://softyen.vercel.app'+pathname,focus:async()=>{},postMessage:data=>messages.push(data)})
 return {notes,messages,tabs,opened,push,click,tab}
}

test('new order uses private OS notification with no open clients',async()=>{
 const {notes,push,click,opened}=setup()
 await push({id:'test-order',phone:'1234567890',total:12345})
 await push({id:'test-order'})
 await push({id:'another'})
 assert.equal(notes[0].tag,notes[1].tag)
 assert.notEqual(notes[0].tag,notes[2].tag)
 assert.doesNotMatch(JSON.stringify(notes),/12345/)
 assert.equal(notes[0].requireInteraction,true)
 assert.equal(notes[0].silent,false)
 await click()
 assert.deepEqual(opened,['/admin/#orders'])
})

test('only the order desk gets browser delivery receipts and order actions',async()=>{
 const {push,click,tabs,tab,messages,opened}=setup()
 tabs.push(tab('/menu.html'),tab('/admin'))
 await push({id:'test',checkId:'abc'})
 assert.equal(messages.length,1)
 assert.equal(messages[0].checkId,'abc')
 await push({id:'order-id'})
 await click()
 assert.deepEqual(messages.map(m=>m.type),['push-confirmed','orders-changed','open-orders'])
 assert.equal(opened.length,0)
})

test('daily summary links to the report without exposing revenue',async()=>{
 const {notes,push,click,opened}=setup()
 await push({id:'summary-2026-12-26'})
 assert.equal(notes[0].body,'Your report for 2026-12-26 is ready. Tap to review collections.')
 await click()
 assert.deepEqual(opened,['/admin/#report-2026-12-26'])
})

test('Sunday, month end and combined close use one private report link',async()=>{
 for(const [day,period] of [['2026-12-27','weekly'],['2026-12-31','monthly'],['2026-05-31','monthly']]){
  const {notes,push,click,opened}=setup()
  await push({id:'summary-'+day})
  assert.equal(notes.length,1)
  await click()
  assert.deepEqual(opened,['/admin/#report-'+day+'-'+period])
 }
})

test('minimized bell gets each order without dashboard and clicks reopen orders',async()=>{
 const {tabs,tab,push,messages,click,opened}=setup()
 tabs.push(tab('/admin/bell.html'))
 await push({id:'one'})
 await push({id:'two'})
 assert.deepEqual(messages.map(m=>m.id),['one','two'])
 await click()
 assert.deepEqual(opened,['/admin/#orders'])
})
