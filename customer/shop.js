import {setupUpdates} from './updates'
export function setup({ITEMS,addItem,openCart,esc,checkoutEnabled}){
 const key='softyen.saved.v1'
 let saved={likes:[],orders:[]}
 try{
  const data=JSON.parse(localStorage.getItem(key))
  if(Array.isArray(data?.likes)&&Array.isArray(data.orders))saved=data
 }catch{}
 const modal=document.createElement('dialog')
 modal.className='myShop'
 modal.setAttribute('aria-labelledby','myTitle')
 modal.innerHTML=`<header><h2 id="myTitle">My Softyen</h2><button aria-label="Close">×</button></header>
 <p>Saved on this browser only. Anyone using this device can see these details.</p>
 <div id="savedList"></div>
 <details><summary>Date of birth <small>Optional</small></summary>
 <p>Enter your day, month and year. Saved only in this browser.</p>
 <form><input aria-label="Day" type="number" min="1" max="31" placeholder="Day" required><select aria-label="Month" required><option value="">Month</option>${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ').map((m,i)=>'<option value="'+(i+1)+'">'+m+'</option>').join('')}</select>
 <input aria-label="Year" placeholder="YYYY" inputmode="numeric" type="text" pattern="[0-9]{4}" maxlength="4" required><button>Save</button><button type="button">Remove</button></form></details>
 <details><summary>Shop updates</summary><p>Get occasional notifications about new flavours and cakes. Turn them off here anytime.</p><button id="news">Enable notifications</button><p role="status"></p></details>
 <button id="clearSaved">Clear saved details</button><p role="status" id="savedStatus"></p>`
 document.body.append(modal)
 const get=s=>modal.querySelector(s),status=get('#savedStatus')
 const trigger=document.createElement('button')
 trigger.className='iconbtn savedTrigger'
 trigger.setAttribute('aria-label','My Softyen · Favourites and orders')
 trigger.title='My Softyen'
 trigger.textContent='♥'
 document.querySelector('#themebtn').before(trigger)
 const form=get('form'),month=get('select'),day=get('input'),year=get('[aria-label=Year]')
 function write(){
  try{localStorage.setItem(key,JSON.stringify(saved));return true}
  catch{status.textContent='Device storage unavailable. Changes last only on this page.';return false}
 }
 function birthday(){
  month.value=saved.month||''
  day.value=saved.day||''
  year.value=saved.year||''
  day.setCustomValidity('')
  get('summary small').textContent=saved.day?saved.day+' '+month.selectedOptions[0].text+' '+(saved.year||''):'Optional'
 }
 form.onsubmit=e=>{
  e.preventDefault()
  const dob=new Date(0)
  dob.setHours(0,0,0,0)
  dob.setFullYear(+year.value,+month.value-1,+day.value)
  if(!+year.value||dob.getMonth()!==+month.value-1||dob>new Date()){
   day.setCustomValidity('Enter a valid date of birth, no later than today.')
   day.reportValidity()
   return
  }
  saved.year=year.value
  saved.month=month.value;saved.day=day.value;birthday()
  if(write())status.textContent='Date of birth saved.'
 }
 form.oninput=()=>day.setCustomValidity('')
 get('form button[type=button]').onclick=()=>{delete saved.year;delete saved.month;delete saved.day;birthday();day.setCustomValidity('');if(write())status.textContent='Date of birth removed.'}
 const cakes=new Map()
 for(const c of window.CAKES)for(const [name] of c.items)cakes.set(c.id+'|'+name,name)
 const cakeLink=id=>'<a href="cakes.html?flavour='+encodeURIComponent(id)+'#b-cat">Choose cake & pickup</a>'
 const rupees=n=>'₹'+n.toLocaleString('en-IN')
 function paint(){
  get('#savedList').innerHTML='<h3>Favourites</h3>'+ (saved.likes.map((id,i)=>{
   const it=ITEMS[id]
   return `<div class="savedRow"><b>${esc(it?.name||cakes.get(id)||id.split('|')[1])}</b>${it?'<button data-buy="'+i+'">Add · '+rupees(it.price)+'</button>':cakes.has(id)?cakeLink(id):'Unavailable'}<button data-remove="${i}" aria-label="Remove favourite">×</button></div>`
  }).join('')||'<p>Tap a heart on the <a href="menu.html">menu</a> or in the <a href="cakes.html">cake builder</a>.</p>')+
  '<h3>Recent orders</h3>'+(saved.orders.map((o,i)=>{
   const unavailable=o.lines.some(l=>!ITEMS[l.id])
   return `<details><summary>${esc(o.date)} · ${rupees(o.total)}</summary><small>Order #${esc(o.ref)} · At pickup · ${esc(o.method)}</small>
   ${o.lines.map(l=>'<div class="savedRow"><span>'+l.qty+' × '+esc(l.name)+'</span><b>'+rupees(l.price*l.qty)+'</b></div>'+(l.cake?cakeLink(l.cake):!ITEMS[l.id]?'Unavailable':'')).join('')}
   ${unavailable?'<p>Review cakes and unavailable items separately.</p>':''}
   ${o.lines.some(l=>ITEMS[l.id])?'<button data-repeat="'+i+'">'+(unavailable?'Add available menu items':'Reorder')+' · current prices</button>':''}</details>`
  }).join('')||'<p>Your last 20 orders placed here will appear after checkout.</p>')
  birthday()
 }
 function refresh(){
  document.querySelectorAll('[data-like]').forEach(b=>{
   const on=saved.likes.includes(b.dataset.like)
   b.setAttribute('aria-pressed',String(on));b.textContent=on?'♥':'♡'
  })
 }
 function toggle(id){
  if(saved.likes.includes(id))saved.likes=saved.likes.filter(x=>x!==id)
  else saved.likes.push(id)
  write();refresh()
 }
 function heart(parent,id,name){
  const b=document.createElement('button')
  b.type='button';b.className='saveHeart';b.dataset.like=id;b.setAttribute('aria-label','Favourite '+name)
  b.onclick=()=>toggle(id)
  parent.append(b)
 }
 get('#savedList').onclick=e=>{
  const {buy,repeat,remove}=e.target.dataset
  if(remove!==undefined){toggle(saved.likes[+remove]);paint();return}
  if(buy===undefined&&repeat===undefined)return
  const lines=buy!==undefined?[{id:saved.likes[+buy],qty:1}]:saved.orders[+repeat].lines
  for(const l of lines)if(ITEMS[l.id])addItem(l.id,ITEMS[l.id],l.qty)
  modal.close();openCart(true)
 }
 get('#clearSaved').onclick=()=>{
  if(!confirm('Clear favourites, birthday and order history on this browser?'))return
  saved={likes:[],orders:[]};refresh();paint();day.setCustomValidity('')
  if(write())status.textContent='Saved details cleared.'
 }
 get('header button').onclick=()=>modal.close()
 const updates=setupUpdates(get('#news'),checkoutEnabled)
 trigger.onclick=()=>{status.textContent='';paint();modal.showModal();updates()}
 return {
  hearts(root){
   for(const row of root.querySelectorAll('.row[data-id]'))heart(row.querySelector('.nm'),row.dataset.id,ITEMS[row.dataset.id].name)
   refresh()
  },
  cake(parent,id,name){parent.querySelector('.saveHeart')?.remove();heart(parent,id,name);refresh()},
  remember(o,cart){
   try{
    const lines=Object.entries(cart).map(([id,c])=>({id:c.cake?'':id,cake:c.cake?.id,name:c.name,price:c.price,qty:c.qty}))
    saved.orders=[{ref:String(o.orderNumber ?? o.id.slice(0,6).toUpperCase()),date:new Date(o.placedAt||Date.now()).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric'}),total:o.totalPaise/100,method:String(o.pickupMethod||o.payment||"At pickup").toUpperCase(),lines},...saved.orders].slice(0,20)
    write()
   }catch{}
  }
 }
}
