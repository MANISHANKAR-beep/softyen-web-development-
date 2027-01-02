(function(){
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var SHOP=window.SHOP,MENU=window.MENU,CAKES=window.CAKES,EXTRAS=window.EXTRAS;
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function rs(n){return "₹"+n}
/* item lookup */
var ITEMS={};
function indexItems(){
Object.keys(ITEMS).forEach(function(id){delete ITEMS[id]});
MENU.forEach(function(g){g.items.forEach(function(it){ITEMS[g.id+"|"+it[0]]={name:it[0],price:it[1],note:it[2]||"",group:g.title}})});
}
indexItems();
/* cart */
var livePickup=!!document.querySelector('meta[name="pickup-api"][content="/pickup/orders"],meta[name="pickup-api"][data-key]');
if(livePickup){
  // Homepage promotions must agree with the orderable products.
  $$('button[data-add][data-id]').forEach(function(button){
    var card=button.closest('.crave-card'), item=ITEMS[button.dataset.id];
    if(!card)return;
    if(!item){card.remove();return}
    var tag=card.querySelector('.pr');if(tag)tag.textContent=rs(item.price);
  });
  var highlights=[
    ['eggless|Vanilla','special|Red Velvet','special|Lotus Biscoff'],
    ['softy|Vanilla Cup','waffle|Mango Mania','falooda|Special Royal Falooda'],
    ['fast|Cheese Burger','pizza|Mix Veg Pizza','combo|Combo 4'],
    ['shakes|Mango Shake','shakes|Oreo Shake','shakes|KitKat Shake']
  ];
  $$('.panel').forEach(function(panel,index){
    if(!highlights[index])return;
    $$('li',panel).forEach(function(li,i){
      var key=highlights[index][i];if(!key)return;
      var item=ITEMS[key],value=item&&item.price;
      if(!index){
        var group=CAKES.find(function(g){return g.id===key.split('|')[0]});
        var cake=group&&group.items.find(function(r){return r[0]===key.split('|')[1]});
        value=cake&&cake[1];
      }
      if(value)li.lastElementChild.textContent=rs(value);else li.remove();
    });
    if(index===3){
      var shakes=MENU.find(function(g){return g.id==='shakes'});
      panel.querySelector('p').textContent=(shakes&&shakes.items.length?'Thick shakes from '+rs(Math.min.apply(null,shakes.items.map(function(r){return r[1]})))+', plus ':'')+'Ice cream sodas and chilled sodas.';
    }
  });
}
var cartStorage=livePickup?"softyen-connected-cart":"softyen-cart";
var cartInMemory=false;
function readCart(){
  if(cartInMemory)return cart;
  try{return JSON.parse(localStorage.getItem(cartStorage)||"{}")||{}}
  catch(e){return cart||{}}
}
var cart=readCart();
function reconcile(){
if(livePickup&&window.revision){
 var changed=false;
 Object.keys(cart).forEach(function(id){
  var c=cart[id],next=ITEMS[id]&&ITEMS[id].price;
  if(c.cake){
   var g=CAKES.find(function(x){return x.id===c.cake.id.split('|')[0]});
   var row=g&&g.items.find(function(r){return g.id+'|'+r[0]===c.cake.id});
   var small=c.cake.grams<=500;
   if(row&&row[small?1:2]){
    next=small?row[1]:Math.round(row[2]*c.cake.grams/1000);
    EXTRAS.forEach(function(extra){if(c.cake.extras.includes(extra[0]))next+=extra[small?1:2]});
   }
  }
  if(c.price!==next){changed=true;if(!next)delete cart[id];else c.price=next}
 });
 if(changed){save();alert('The menu changed. Unavailable items were removed and prices updated. Please review your cart.')}
}
}
reconcile();
function save(){
  try{
    if(count())localStorage.setItem(cartStorage,JSON.stringify(cart));
    else localStorage.removeItem(cartStorage);
    cartInMemory=false;
  }catch(e){cartInMemory=true}
}
// History restores and other tabs can hold a pre-checkout copy.
function refreshCart(){
  if(pending)return false;
  var stored=readCart();
  if(JSON.stringify(stored)===JSON.stringify(cart))return false;
  cart=stored;
  if(!count())$('#cnote').value='';
  if(dr.open)step(1);
  sync();
  return true;
}
function count(){var n=0;for(var k in cart)n+=cart[k].qty;return n}
function total(){var t=0;for(var k in cart)t+=cart[k].qty*cart[k].price;return t}
function addItem(id,obj,d){var c=cart[id];if(!c){if(d<=0)return;c=cart[id]={name:obj.name,price:obj.price,note:obj.note||"",qty:0}}
  if(d>0&&window.softyenMetrics)window.softyenMetrics.measure('cart');
  c.qty+=d;if(c.qty<=0)delete cart[id];save();sync(id)}
function orderText(pay){
  var L=["Hi Softyen, I'd like to order:"];
  for(var k in cart){var c=cart[k];L.push("- "+c.qty+" x "+c.name+(c.note&&k.indexOf("cake|")===0?" ("+c.note+")":"")+" = "+rs(c.qty*c.price))}
  L.push("Total: "+rs(total()));
  var nm=($("#cname")||{value:""}).value.trim(),nt=($("#cnote")||{value:""}).value.trim(),ph=($("#cphone")||{value:""}).value.trim();
  if(nm)L.push("Name: "+nm);if(ph)L.push("Phone: "+ph);if(nt)L.push("Note: "+nt);if(pay)L.push("Payment: "+pay);return L.join("\n")}
var fab=document.createElement("button");fab.className="cartfab";fab.hidden=true;fab.setAttribute("aria-label","Open order cart");document.body.appendChild(fab);
var dr=document.createElement("dialog");dr.className="drawer";dr.setAttribute("aria-label","Your order");
dr.innerHTML='<div class="step" id="step1"><header><h2>Your order</h2><button class="iconbtn" id="cx" aria-label="Close" style="color:var(--fg);border-color:var(--fg)">\u2715</button></header><div class="list" id="clist"></div><div class="tot"><span>Total</span><span id="ctot"></span></div><input id="cname" placeholder="Your name *" aria-label="Your name (required)" aria-required="true" aria-describedby="cnerr" autocomplete="name" maxlength="60"><div id="cnerr" class="muted" style="color:var(--cherry);min-height:1.1em" aria-live="polite"></div><input id="cphone" type="tel" inputmode="tel" placeholder="Phone number *" aria-label="Phone number (required)" aria-required="true" aria-describedby="cperr" autocomplete="tel" maxlength="16"><div id="cperr" class="muted" style="color:var(--cherry);min-height:1.1em" aria-live="polite"></div><textarea id="cnote" rows="3" placeholder="Write a note" aria-label="Write a note"></textarea><div class="acts" style="margin-top:.8rem"><button class="btn ghost" id="cclear" type="button">Clear</button><button class="btn" id="cadd" type="button">Add to cart</button><button class="btn" id="cpay" type="button">Continue to payment</button></div></div>'+
'<div class="step" id="step2" hidden><header><h2>Payment</h2><button class="iconbtn" id="cx2" aria-label="Close" style="color:var(--fg);border-color:var(--fg)">\u2715</button></header><div class="list"><div class="tot" style="padding-top:0"><span>Amount to pay</span><span id="ctot2"></span></div><fieldset class="pickup-options"><legend>Pay at pickup</legend><label class="payopt"><input type="radio" name="pm" value="cash" checked><span>Cash<small>Pay at the counter</small></span></label><label class="payopt"><input type="radio" name="pm" value="upi"><span>UPI<small>Scan the QR code at the shop</small></span></label><label class="payopt"><input type="radio" name="pm" value="card"><span>Card<small>Tap or insert your credit or debit card</small></span></label></fieldset><p class="muted">Placing the order opens WhatsApp with your order ready to send. The shop confirms it with you there.</p></div><div class="acts"><button class="btn ghost" id="cback" type="button">Back</button><a class="btn" id="cwa" target="_blank" rel="noopener">Place order</a></div></div>';
document.body.appendChild(dr);
function step(n){if(pending)return;$("#step1").hidden=n!==1;$("#step2").hidden=n!==2;if(n===2)sync();if(dr.open)$(n===1?"#cx":"#cx2").focus()}
function openCart(o){
  if(pending&&count())return;
  if(!o){dr.close();return}
  if(window.showOrderingStatus)window.showOrderingStatus();
  sync();
  step(1);
  if(!dr.open)dr.showModal();
  $("#cx").focus();
}
dr.addEventListener("cancel",function(e){if(pending)e.preventDefault()});
dr.addEventListener("click",function(e){if(e.target===dr&&e.clientX<dr.getBoundingClientRect().left)openCart(false)});
fab.addEventListener("click",function(){openCart(true)});$("#cx").addEventListener("click",function(){openCart(false)});$("#cx2").addEventListener("click",function(){openCart(false)});

$("#cclear").addEventListener("click",function(){cart={};save();$("#cnote").value="";sync()});
$("#cadd").addEventListener("click",function(){openCart(false);var h=fab.innerHTML;fab.textContent="\u2713 Added to cart";setTimeout(sync,1400)});
function phoneOk(v){var d=v.replace(/[\s\-()]/g,"");return /^(\+?91|0)?[6-9]\d{9}$/.test(d)}
function needInfo(){var f=$("#cname"),p=$("#cphone"),nok=f.value.trim().length>0,pv=p.value.trim(),pok=phoneOk(pv);
  f.setAttribute("aria-invalid",!nok);p.setAttribute("aria-invalid",!pok);f.classList.toggle("invalid",!nok);p.classList.toggle("invalid",!pok);
  $("#cnerr").textContent=nok?"":"Please enter your name to continue.";
  $("#cperr").textContent=pok?"":(pv?"Please enter a valid 10-digit phone number.":"Please enter your phone number to continue.");
  if(!nok)f.focus();else if(!pok)p.focus();return !(nok&&pok)}
$("#cpay").addEventListener("click",function(){if(needInfo())return;if(window.softyenMetrics)window.softyenMetrics.measure('checkout');step(2)});
$("#cwa").addEventListener("click",function(e){if(!$("#cname").value.trim()||!phoneOk($("#cphone").value)){e.preventDefault();step(1);needInfo()}});$("#cback").addEventListener("click",function(){step(1)});
function syncContact(){if(!checkoutEnabled)$("#cwa").href="https://wa.me/"+SHOP.wa+"?text="+encodeURIComponent(orderText(($("input[name=pm]:checked")||{}).value||"Pay at the shop"))}
$("#cname").addEventListener("input" ,function(){if(this.value.trim()){this.classList.remove("invalid");$("#cnerr").textContent=""}syncContact()});$("#cphone").addEventListener("input",function(){if(phoneOk(this.value)){this.classList.remove("invalid");$("#cperr").textContent=""}syncContact()});$("#cnote").addEventListener("input",syncContact);
var checkoutEnabled=document.querySelector('meta[name="pickup-api"]');
function setupShop(){return checkoutEnabled?require("./customer/shop.js").setup({ITEMS,addItem,openCart,esc,checkoutEnabled}):null}
var savedShop=window.menuPending?null:setupShop();
if(checkoutEnabled){
  var submit=document.createElement('button');
  submit.className='btn'; submit.textContent='Place order';
  $('#cwa').replaceWith(submit);
  $('#cnote').maxLength=500;
  var feedback=$('#step2 .muted');
  feedback.setAttribute('role','status');
  var pending=false;
  function resetPayment(){
    feedback.textContent=livePickup?'Takeaway only. Pay at our Sowcarpet shop when you collect your order.':'Pay at pickup. This test order will appear in the preview dashboard only.';
    submit.hidden=false; $('#cback').hidden=false;
  }
  var terms=document.createElement('a');
  terms.href='policies.html#pickup';
  terms.textContent='Pickup, cancellations and privacy';
  terms.target='_blank';
  terms.rel='noopener';
  feedback.after(terms);
  resetPayment();
  $('#cpay').addEventListener('click',resetPayment);
  submit.onclick=async function(){
    if(pending||refreshCart()||!count()||needInfo())return;
    var payload={name:$('#cname').value.trim(),phone:$('#cphone').value.replace(/\D/g,'').slice(-10),
      note:$('#cnote').value.trim(),payment:'at_pickup',pickupMethod:$('input[name=pm]:checked').value,expectedPaise:total()*100,items:[]};
    for(var id in cart){
      var entry=cart[id],line={id:id,quantity:entry.qty};
      if(id.startsWith('cake|')){
        if(!entry.cake){feedback.textContent='Please remove and rebuild this older cake selection.';return}
        if(payload.pickup&&payload.pickup!==entry.pickup){feedback.textContent='Use one pickup time per order. Place separate orders for different times.';return}
        payload.pickup=entry.pickup;
        if(!(Date.parse(payload.pickup)>Date.now())){feedback.textContent='Please rebuild your cake with a future pickup time.';return}
        Object.assign(line,entry.cake);
      }
      payload.items.push(line);
    }
    pending=true; $('.pickup-options').disabled=true; submit.disabled=true; $('#cback').disabled=true;
    feedback.textContent='Checking your order…';
    var snapshot=JSON.stringify(cart);
    try{
      var body=JSON.stringify(payload);
      var digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body)))).join('-');
      var storageKey=cartStorage+'-'+digest;
      var key=sessionStorage.getItem(storageKey)||crypto.randomUUID();
      sessionStorage.setItem(storageKey,key);
      var response=await fetch(checkoutEnabled.content,{method:'POST',headers:{...(checkoutEnabled.dataset.key?{apikey:checkoutEnabled.dataset.key}:{}),'Content-Type':'application/json','Idempotency-Key':key,'X-Softyen-Mode':'pickup',...(window.softyenMetrics?window.softyenMetrics.visitHeader():{})},body:body,signal:AbortSignal.timeout(20000)});
      if([400,403,406,409,423,429].includes(response.status)){
        feedback.textContent=(await response.json()).message||'Check your order details.';return;
      }
      if(!response.ok)throw Error();
      var receipt=await response.json();
      if(!receipt.id||receipt.status!=='confirmed')throw Error();
      // Retain the receipt snapshot, but remove submitted quantities from the shared cart.
      var ordered=JSON.parse(snapshot);
      cart=readCart();
      Object.keys(ordered).forEach(function(id){
        if(!cart[id])return;
        cart[id].qty-=ordered[id].qty;
        if(cart[id].qty<=0)delete cart[id];
      });
      save();
      pending=false;
      $('#cnote').value='';
      sync();
      try{sessionStorage.removeItem(storageKey)}catch(e){}
      try{savedShop?.remember(receipt,ordered)}catch(e){}
      // Keep a plain confirmation if the animated dialog isn't supported.
      if(livePickup && checkoutEnabled.dataset.key){
        try{
          if(require('./receipt.js').showReceipt(receipt,payload,ordered)){
            openCart(false);return;
          }
        }catch(error){console.warn('Using the standard order confirmation.')}
      }
      openCart(true);$('#step1').hidden=true;$('#step2').hidden=false;
      $('#ctot2').textContent=rs(receipt.totalPaise/100);
      feedback.textContent=(livePickup?'Order #':'Test order #')+(receipt.orderNumber ?? receipt.id.slice(0,6).toUpperCase())+' confirmed. Pay at pickup · No payment taken.';
      submit.hidden=true; $('#cback').hidden=true; $('#cx2').focus();
    }catch(e){feedback.textContent='Confirmation unavailable. Retry without changing your order to avoid a duplicate.'}
    finally{pending=false;$('.pickup-options').disabled=false;submit.disabled=false;$('#cback').disabled=false}
  };
}

var cartRows=new Map();
function sync(changedId){
  var n=count();fab.hidden=n===0;fab.innerHTML='<span>\uD83D\uDED2 '+n+(n===1?" item":" items")+'</span><span>'+rs(total())+'</span>';
  if(!changedId||dr.open){
  var h="";for(var k in cart){var c=cart[k];h+='<div class="line"><div class="t"><b>'+esc(c.name)+'</b><small>'+rs(c.price)+' each'+(c.note?' \u00B7 '+esc(c.note):'')+'</small></div><div class="qty" style="display:flex"><button data-cart="-1" data-id="'+esc(k)+'" aria-label="Remove one">\u2212</button><span class="n" style="display:inline-block">'+c.qty+'</span><button data-cart="1" data-id="'+esc(k)+'" aria-label="Add one">+</button></div></div>'}
  $("#clist").innerHTML=h||'<p class="empty">Your cart is empty.</p>';$("#ctot").textContent=rs(total());$("#ctot2").textContent=rs(total());
  if(!checkoutEnabled){var pm=($("input[name=pm]:checked")||{}).value||"Pay at the shop";$("#cwa").href="https://wa.me/"+SHOP.wa+"?text="+encodeURIComponent(orderText(pm));}
  }
  var affected=changedId?cartRows.get(changedId):null;
  (changedId?(affected?[affected]:[]):Array.from(cartRows.values())).forEach(function(r){var c=cart[r.dataset.id];r.classList.toggle("in",!!c);var nn=$(".n",r);var amount=String(c?c.qty:0);if(nn&&nn.textContent!==amount)nn.textContent=amount});
  if(n===0)openCart(false)}
dr.addEventListener("click",function(e){
  var b=e.target.closest("[data-cart]");if(!b)return;
  var controls=$$("[data-cart]",dr),index=controls.indexOf(b),c=cart[b.dataset.id];
  if(c)addItem(b.dataset.id,c,+b.dataset.cart);
  if(dr.open)($$("[data-cart]",dr)[index]||$("#cx")).focus()
});
document.addEventListener("click",function(e){var b=e.target.closest("[data-add]");if(!b)return;var id=b.dataset.id;addItem(id,ITEMS[id],+b.dataset.add);if(+b.dataset.add>0&&b.classList.contains("btn")){var orig=b.textContent;b.textContent="\u2713 Added!";setTimeout(function(){b.textContent=orig},900)}});
/* menu page */
var mroot=$("#menu"),mspot=$("#menu-spot");
if(mroot){
  function thumbnail(source,width){
    if(!mspot?.dataset.thumbs||!source.endsWith('.jpg'))return source;
    return mspot.dataset.thumbs+width+'-'+source.split('/').pop().slice(0,-4)+'.webp'
  }
  var GROUP_IMG={
    softy:["photos/06_nutty_mania.jpg","50% 35%"],
    passion:["photos/06_nutty_mania.jpg","50% 35%"],
    waffle:["photos/08_waffle_cone.jpg","50% 20%"],
    falooda:["photos/09_falooda.jpg","50% 25%"],
    bowl:["photos/06_nutty_mania.jpg","50% 38%"],
    sundae:["photos/07_rainbow_sundae.jpg","50% 42%"],
    fantasy:["photos/07_rainbow_sundae.jpg","50% 42%"],
    jello:["photos/10_double_jellos.jpg","50% 45%"],
    shakes:["photos/11_thick_shake.jpg","50% 28%"],
    softysoda:["photos/12_chilled_soda.jpg","50% 38%"],
    soda:["photos/12_chilled_soda.jpg","50% 38%"],
    sandwich:["photos/14_veg_burger.jpg","50% 48%"],
    fast:["photos/14_veg_burger.jpg","50% 50%"],
    pizza:["photos/13_pizza.jpg","50% 50%"],
    combo:["photos/14_veg_burger.jpg","50% 50%"],
    extras:["photos/07_rainbow_sundae.jpg","50% 40%"]
  };
  var categories=window.TABS.filter(function(t){return t[0]!=="all"});
  var requested=new URLSearchParams(location.search).get("category");
  var linked=MENU.find(function(g){return location.hash==="#g-"+g.id});
  var tab=linked?linked.tab:categories.some(function(t){return t[0]===requested})?requested:"ice",q="";
  var tabsEl=$("#tabs");
  tabsEl.innerHTML=categories.concat([["pick","Can't decide?"]]).map(function(t){
    return '<button type="button" data-t="'+esc(t[0])+'"'+(t[0]===tab?' class="on"':'')+'>'+esc(t[1])+'</button>'
  }).join("");
  function draw(){
    var picking=tab==="pick"&&!q;
    mspot.hidden=!picking;
    mroot.hidden=picking;
    $$("button",tabsEl).forEach(function(button){
      var active=!q&&button.dataset.t===tab;
      button.classList.toggle("on",active);
      button.setAttribute("aria-pressed",active);
    });
    cartRows.clear();
    if(picking){mroot.replaceChildren();return}
    var h="";MENU.forEach(function(g){
      if(!q&&g.tab!==tab)return;
      var rows=g.items.filter(function(it){return !q||(it[0]+" "+g.title+" "+(it[2]||"")).toLowerCase().indexOf(q)>-1});
      if(!rows.length)return;
      var gi=GROUP_IMG[g.id]||["photos/06_nutty_mania.jpg","50% 40%"];
      h+='<section class="group" id="g-'+g.id+'"><div class="group-head"><img class="group-thumb" src="'+thumbnail(gi[0],160)+'" alt="'+esc(g.title)+'" style="object-position:'+gi[1]+'" loading="lazy"><h2>'+esc(g.title)+'</h2><span class="group-cnt">'+rows.length+(rows.length===1?" item":" items")+'</span></div><div class="rows">'+rows.map(function(it){var id=g.id+"|"+it[0];
        return '<div class="row" data-id="'+esc(id)+'"><div class="nm">'+esc(it[0])+(it[2]?'<small>'+esc(it[2])+'</small>':'')+'</div><span class="pr">'+rs(it[1])+'</span><div class="qty"><button class="minus" data-add="-1" data-id="'+esc(id)+'" aria-label="Remove one '+esc(it[0])+'">−</button><span class="n">0</span><button data-add="1" data-id="'+esc(id)+'" aria-label="Add '+esc(it[0])+'">+</button></div></div>'}).join("")+'</div></section>'});
    mroot.innerHTML=h||'<p class="empty">No items match "'+esc(q)+'".</p>';
    $$('.row[data-id]',mroot).forEach(function(row){cartRows.set(row.dataset.id,row)});
    if(window.menuPending){
      $$('.row .pr',mroot).forEach(function(price){price.textContent='…'});
      $$('button',mroot).forEach(function(button){button.disabled=true});
    }else savedShop?.hearts(mroot);
    sync()}
  tabsEl.addEventListener("click",function(e){
    var b=e.target.closest("button");if(!b)return;
    tab=b.dataset.t;
    q="";$("#search").value="";
    cancelAnimationFrame(searchFrame);
    draw();
  });
  var searchFrame;
  $("#search").addEventListener("input",function(e){
    var next=e.target.value.trim().toLowerCase();
    if(q===next)return;
    q=next;
    cancelAnimationFrame(searchFrame);
    searchFrame=requestAnimationFrame(draw);
  });
  if(window.menuPending){
    var status=document.createElement('p');
    status.setAttribute('role','status');
    status.textContent='Checking live prices and availability…';
    mroot.before(status);
    window.finishMenu=function(){
      MENU=window.MENU;CAKES=window.CAKES;
      indexItems();reconcile();savedShop=setupShop();
      if(pb)preparePicker();
      status.remove();draw();
      fab.disabled=false;
    };
    fab.disabled=true;
  }
  draw();
}
/* site-wide creative food backdrop and confetti */
var mq=$("#marq"),hero=$(".hero"),banner=hero||$(".pagehead");
if(banner){
  var ART={
    softy:'<svg viewBox="0 0 100 120" aria-hidden="true"><path d="M30 58 L50 112 L70 58 Z" fill="#E69F45" stroke="#5C2E22" stroke-width="3" stroke-linejoin="round"/><path d="M36 72 L62 66 M41 86 L58 82 M46 99 L54 97 M39 62 L54 100 M52 59 L62 84" stroke="#B86F24" stroke-width="2" stroke-linecap="round"/><rect x="24" y="45" width="52" height="16" rx="8" fill="#FFF8E7" stroke="#5C2E22" stroke-width="3"/><rect x="29" y="32" width="42" height="15" rx="7.5" fill="#F4A3B8" stroke="#5C2E22" stroke-width="3"/><path d="M35 34 C35 20 50 14 53 10 C55 18 65 22 65 34 Z" fill="#FFF8E7" stroke="#5C2E22" stroke-width="3" stroke-linejoin="round"/><circle cx="52" cy="11" r="6" fill="#D62839" stroke="#5C2E22" stroke-width="2.5"/><rect x="37" y="49" width="6" height="2.5" rx="1.2" transform="rotate(-20 37 49)" fill="#D62839"/><rect x="57" y="38" width="6" height="2.5" rx="1.2" transform="rotate(25 57 38)" fill="#2F8F4E"/><rect x="55" y="51" width="6" height="2.5" rx="1.2" transform="rotate(15 55 51)" fill="#FFB400"/></svg>',
    cake:'<svg viewBox="0 0 120 120" aria-hidden="true"><ellipse cx="60" cy="99" rx="46" ry="8" fill="#FFF8E7" stroke="#5C2E22" stroke-width="3"/><rect x="24" y="52" width="72" height="44" rx="10" fill="#F4A3B8" stroke="#5C2E22" stroke-width="3"/><rect x="25.5" y="72" width="69" height="8" fill="#FFF8E7"/><path d="M24 56 Q24 46 34 46 H86 Q96 46 96 56 V62 Q90 70 84 61 Q78 74 72 60 Q65 69 59 59 Q53 75 46 60 Q39 70 33 60 Q28 68 24 61 Z" fill="#5C2E22"/><rect x="57" y="25" width="6" height="21" rx="2" fill="#FFF8E7" stroke="#5C2E22" stroke-width="2.5"/><path d="M60 11 C64 17 65 22 60 24 C55 22 56 17 60 11 Z" fill="#FFB400" stroke="#D62839" stroke-width="2"/><circle cx="38" cy="43" r="5.5" fill="#D62839" stroke="#5C2E22" stroke-width="2"/><circle cx="82" cy="43" r="5.5" fill="#D62839" stroke="#5C2E22" stroke-width="2"/></svg>',
    pizza:'<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M18 32 Q60 18 102 32 L60 104 Z" fill="#FFD54F" stroke="#5C2E22" stroke-width="3" stroke-linejoin="round"/><path d="M15 32 Q60 13 105 32 Q108 40 99 42 Q60 27 21 42 Q12 40 15 32 Z" fill="#E69F45" stroke="#5C2E22" stroke-width="3" stroke-linejoin="round"/><path d="M40 50 Q44 62 48 52 M72 58 Q75 69 79 56" stroke="#FFB400" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="48" cy="46" r="7" fill="#D62839" stroke="#5C2E22" stroke-width="2"/><circle cx="71" cy="49" r="6.5" fill="#D62839" stroke="#5C2E22" stroke-width="2"/><circle cx="59" cy="72" r="6.5" fill="#D62839" stroke="#5C2E22" stroke-width="2"/><ellipse cx="60" cy="54" rx="5" ry="3" transform="rotate(-25 60 54)" fill="#2F8F4E"/><circle cx="49" cy="63" r="3" fill="none" stroke="#5C2E22" stroke-width="2.5"/></svg>',
    shake:'<svg viewBox="0 0 100 120" aria-hidden="true"><path d="M62 12 L52 44" stroke="#D62839" stroke-width="6" stroke-linecap="round"/><path d="M62 12 L52 44" stroke="#FFF8E7" stroke-width="6" stroke-dasharray="5 5" stroke-linecap="round"/><path d="M28 45 C26 32 38 24 50 24 C62 24 74 32 72 45 Z" fill="#FFF8E7" stroke="#5C2E22" stroke-width="3"/><path d="M26 45 H74 L65 104 Q64 110 50 110 Q36 110 35 104 Z" fill="#F4A3B8" stroke="#5C2E22" stroke-width="3" stroke-linejoin="round"/><path d="M34 54 L39 98" stroke="#FFF8E7" stroke-width="3.5" stroke-linecap="round" opacity=".75"/><path d="M29 46 Q40 56 48 48 Q56 58 70 47" stroke="#5C2E22" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="50" cy="21" r="6" fill="#D62839" stroke="#5C2E22" stroke-width="2.5"/></svg>',
    burger:'<svg viewBox="0 0 120 110" aria-hidden="true"><path d="M20 50 C20 26 100 26 100 50 Z" fill="#E69F45" stroke="#5C2E22" stroke-width="3"/><ellipse cx="44" cy="36" rx="3" ry="1.8" transform="rotate(-15 44 36)" fill="#FFF8E7"/><ellipse cx="62" cy="33" rx="3" ry="1.8" fill="#FFF8E7"/><ellipse cx="77" cy="38" rx="3" ry="1.8" transform="rotate(20 77 38)" fill="#FFF8E7"/><path d="M16 55 Q27 47 38 55 T60 55 T82 55 T104 55" stroke="#2F8F4E" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M22 59 H98 L82 70 L64 60 L44 71 Z" fill="#FFB400" stroke="#5C2E22" stroke-width="2.5" stroke-linejoin="round"/><rect x="19" y="64" width="82" height="14" rx="7" fill="#5C2E22"/><path d="M22 78 H98 V85 Q98 95 86 95 H34 Q22 95 22 85 Z" fill="#E69F45" stroke="#5C2E22" stroke-width="3"/></svg>',
    donut:'<svg viewBox="0 0 110 110" aria-hidden="true"><path fill-rule="evenodd" d="M55 17 A38 38 0 1 0 55 93 A38 38 0 1 0 55 17 Z M55 42 A13 13 0 1 1 55 68 A13 13 0 1 1 55 42 Z" fill="#E69F45" stroke="#5C2E22" stroke-width="3"/><path fill-rule="evenodd" d="M19 52 C19 28 36 17 55 17 C74 17 91 28 91 52 Q84 64 76 56 Q68 67 60 58 Q50 68 42 57 Q31 66 19 52 Z M55 42 A13 13 0 1 1 55 68 A13 13 0 1 1 55 42 Z" fill="#F4A3B8" stroke="#5C2E22" stroke-width="2.5"/><circle cx="55" cy="55" r="13" fill="none" stroke="#5C2E22" stroke-width="3"/><rect x="33" y="34" width="8" height="3" rx="1.5" transform="rotate(-25 33 34)" fill="#FFB400"/><rect x="57" y="25" width="8" height="3" rx="1.5" transform="rotate(20 57 25)" fill="#2F8F4E"/><rect x="72" y="38" width="8" height="3" rx="1.5" transform="rotate(-35 72 38)" fill="#D62839"/><rect x="43" y="26" width="7" height="3" rx="1.5" transform="rotate(15 43 26)" fill="#FFF8E7"/></svg>',
    waffle:'<svg viewBox="0 0 110 110" aria-hidden="true"><path d="M22 44 L55 98 L88 44 Q55 24 22 44 Z" fill="#E69F45" stroke="#5C2E22" stroke-width="3" stroke-linejoin="round"/><path d="M36 42 L64 82 M50 37 L74 68 M32 56 L76 48 M42 73 L68 68" stroke="#B86F24" stroke-width="2.5" stroke-linecap="round"/><circle cx="55" cy="34" r="15" fill="#F4A3B8" stroke="#5C2E22" stroke-width="3"/><circle cx="43" cy="40" r="10" fill="#FFF8E7" stroke="#5C2E22" stroke-width="3"/><circle cx="67" cy="40" r="10" fill="#FFD54F" stroke="#5C2E22" stroke-width="3"/><circle cx="55" cy="18" r="5" fill="#D62839" stroke="#5C2E22" stroke-width="2.5"/></svg>',
    sparkle:'<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M40 6 L47 33 L74 40 L47 47 L40 74 L33 47 L6 40 L33 33 Z" fill="#FFF8E7" stroke="#5C2E22" stroke-width="3" stroke-linejoin="round"/><circle cx="64" cy="16" r="5" fill="#D62839" stroke="#5C2E22" stroke-width="2"/><circle cx="16" cy="64" r="4" fill="#F4A3B8" stroke="#5C2E22" stroke-width="2"/></svg>'
  };
  function mkTreat(cfg){
    return '<div class="treat-wrap" style="left:'+cfg[1]+'%;top:'+cfg[2]+'%;--sz:'+cfg[3]+'px;--sp:'+cfg[7]+'"><div class="treat" style="--dur:'+cfg[4]+'s;--del:'+cfg[5]+'s;--rot:'+cfg[6]+'deg">'+ART[cfg[0]]+'</div></div>';
  }
  var heroSpots=hero?[
    ["softy",2,6,78,9.5,-1.5,-12,0.03],["pizza",47,3,74,11,-4,18,0.04],
    ["cake",88,5,78,10.5,-2.5,10,0.03],["donut",20,76,66,12,-6,-16,0.05],
    ["shake",52,72,72,9.8,-3,8,0.04],["burger",90,74,74,11.5,-5,-10,0.03],
    ["waffle",93,38,66,13,-7,14,0.04],["pizza",1,52,62,10.2,-2,-20,0.04],
    ["sparkle",36,12,42,7.5,-2,8,0.05],["sparkle",74,80,44,8.5,-4,-12,0.04]
  ]:[
    ["softy",68,14,68,9.5,-1.5,-10,0.03],["cake",82,12,72,11,-4,12,0.04],
    ["pizza",91,42,64,10.5,-2.5,-16,0.03],["shake",74,46,60,12,-5,8,0.04],
    ["sparkle",58,18,38,7.5,-2,10,0.04],["donut",4,56,56,11.5,-3,-14,0.03]
  ];
  var sprCols=["#D62839","#FFF8E7","#5C2E22","#2F8F4E","#F4A3B8"];
  var sprHTML="";
  var sprCount=hero?16:10;
  for(var si=0;si<sprCount;si++){
    sprHTML+='<span class="spr" style="left:'+(4+si*(92/sprCount))+'%;top:-24px;background:'+sprCols[si%sprCols.length]+';animation-duration:'+(6.2+(si%5)*1.3)+'s;animation-delay:'+(-si*0.8)+'s"></span>';
  }
  var hb=document.createElement("div");hb.className="hero-bg";hb.setAttribute("aria-hidden","true");
  hb.innerHTML=heroSpots.map(mkTreat).join("")+sprHTML;
  banner.insertBefore(hb,banner.firstChild);

  var pageSpots=[
    ["softy",3,14,98,15,-2,-10,-0.08],["pizza",90,18,100,17,-6,16,-0.1],
    ["cake",5,44,106,18,-4,8,-0.06],["shake",90,48,94,14.5,-8,-12,-0.12],
    ["burger",4,74,100,16.5,-3,10,-0.07],["donut",89,78,96,15.5,-9,-15,-0.09],
    ["waffle",46,24,78,19,-5,-18,-0.05],["softy",52,62,80,16,-11,12,-0.08],
    ["cake",47,86,86,17.5,-7,-8,-0.06],["sparkle",16,28,50,12,-3,14,-0.09],
    ["sparkle",80,62,52,13,-5,-10,-0.11]
  ];
  var bg=document.createElement("div");bg.className="home-bg"+(hero?"":" subtle");bg.setAttribute("aria-hidden","true");
  bg.innerHTML=pageSpots.map(mkTreat).join("");
  document.body.insertBefore(bg,document.body.firstChild);

  function burst(x,y){
    if(matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    var cols=["#FFB400","#D62839","#F4A3B8","#2F8F4E","#FFF8E7","#5C2E22"];
    for(var i=0;i<12;i++){
      var p=document.createElement("span");
      var ang=(Math.PI*2/12)*i+(Math.random()*0.4-0.2),dist=38+Math.random()*44;
      p.className="pop-confetti";
      p.style.left=x+"px";p.style.top=y+"px";
      p.style.background=cols[i%cols.length];
      p.style.setProperty("--dx",Math.round(Math.cos(ang)*dist)+"px");
      p.style.setProperty("--dy",Math.round(Math.sin(ang)*dist)+"px");
      p.style.setProperty("--dr",Math.round(Math.random()*280-140)+"deg");
      document.body.appendChild(p);
      setTimeout(function(el){if(el.parentNode)el.parentNode.removeChild(el)},720,p);
    }
  }
  document.addEventListener("click",function(e){
    var trg=e.target.closest(".btn, .logo-card, .tabs button");
    if(trg)burst(e.clientX,e.clientY);
  });

  if(!matchMedia("(prefers-reduced-motion: reduce)").matches){
    var lcard=hero?$(".logo-card",hero):null;
    if(matchMedia("(pointer: fine)").matches){
      banner.addEventListener("mousemove",function(e){
        var r=banner.getBoundingClientRect();
        var nx=(e.clientX-r.left)/r.width-0.5,ny=(e.clientY-r.top)/r.height-0.5;
        if(lcard){
          lcard.style.setProperty("--rx",(-ny*10).toFixed(2)+"deg");
          lcard.style.setProperty("--ry",(nx*12).toFixed(2)+"deg");
        }
        hb.style.setProperty("--mx",(nx*-18).toFixed(1)+"px");
        hb.style.setProperty("--my",(ny*-14).toFixed(1)+"px");
      });
      banner.addEventListener("mouseleave",function(){
        if(lcard){
          lcard.style.setProperty("--rx","0deg");
          lcard.style.setProperty("--ry","0deg");
        }
        hb.style.setProperty("--mx","0px");
        hb.style.setProperty("--my","0px");
      });
    }


  }
}
if(mq){var all=[];MENU.forEach(function(g){g.items.forEach(function(it){all.push([it[0],it[1],g.id])})});
  var pick=all.filter(function(_,i){return i%4===0}).slice(0,24);
  var s=pick.map(function(p){return '<span>'+esc(p[0])+'<b>'+rs(p[1])+'</b></span>'}).join("");mq.innerHTML='<div class="marq-t">'+s+s+'</div>'}
var pb=$("#pickbtn");
var all2=[];
function preparePicker(){all2=[];MENU.forEach(function(g){if(g.id==="extras")return;g.items.forEach(function(it){all2.push({id:g.id+"|"+it[0],name:it[0],price:it[1],g:g.title})})});
  pb.disabled=!!window.menuPending||!all2.length;
}
if(pb){preparePicker();
  var out=$("#pickout"),cur=null,busy=false;
  function show(it,final){cur=it;out.innerHTML='<div class="muted">'+esc(it.g)+'</div><div class="nm">'+esc(it.name)+'</div><div class="pr">'+rs(it.price)+'</div>'+(final?'<div><button class="btn sm" data-add="1" data-id="'+esc(it.id)+'">Add to order</button></div>':'');if(final){out.classList.remove("pop");void out.offsetWidth;out.classList.add("pop")}}

  pb.addEventListener("click",function(){if(busy)return;busy=true;var n=0;var t=setInterval(function(){show(all2[Math.floor(Math.random()*all2.length)],false);if(++n>=12){clearInterval(t);show(all2[Math.floor(Math.random()*all2.length)],true);busy=false}},70)})}
/* cakes page */
var cb=$("#builder");
if(cb&&!CAKES.length){cb.replaceChildren(document.createTextNode("Cakes are currently unavailable."))}
if(cb&&CAKES.length){
  var catSel=$("#b-cat"),flSel=$("#b-fl"),sizeBox=$("#b-size"),exBox=$("#b-ex");
  catSel.innerHTML=CAKES.map(function(c,i){return '<option value="'+i+'">'+esc(c.title)+'</option>'}).join("");
  exBox.innerHTML=EXTRAS.map(function(x,i){return '<label><input type="checkbox" value="'+i+'"> '+esc(x[0])+'</label>'}).join("");
  function cat(){return CAKES[+catSel.value]}
  function fillFl(){flSel.innerHTML=cat().items.map(function(it,i){return '<option value="'+i+'">'+esc(it[0])+'</option>'}).join("");fillSize()}
  function fillSize(){var it=cat().items[+flSel.value]||cat().items[0];var o=[];
    if(cat().fixed)o.push(["0.25","250 gm"]);else{if(it[1])o.push(["0.5","\u00BD kg"]);if(it[2])o.push(["1","1 kg"],["1.5","1.5 kg"],["2","2 kg"],["custom","Custom"])}
    var prev=($("input[name=sz]:checked")||{}).value;if(prev&&!o.some(function(x){return x[0]===prev}))prev=null;sizeBox.innerHTML=o.map(function(x,i){return '<label><input type="radio" name="sz" value="'+x[0]+'" '+((prev?prev===x[0]:i===0)?"checked":"")+'> '+x[1]+'</label>'}).join("")+'<span id="b-kgwrap" hidden><input id="b-kg" type="number" min="0.5" step="0.5" value="3" aria-label="Custom weight in kg" style="width:90px"> kg</span>';
    if(!$("input[name=sz]:checked")&&o.length)$("input[name=sz]").checked=true;draw()}
  function kgv(){var v=($("input[name=sz]:checked")||{}).value;if(v==="custom"){var k=parseFloat(($("#b-kg")||{}).value);return k>0?k:0.5}return parseFloat(v)||1}
  function szLabel(){var k=kgv();return cat().fixed?"250 gm":(k===0.5?"\u00BD kg":k+" kg")}
  function colors(n){n=n.toLowerCase();
    if(/red velvet/.test(n))return["#B3212E","#FFF6EA"];
    if(/black ?forest|german|white forest/.test(n))return[/white/.test(n)?"#F7E7C4":"#4A2518","#F9F1E6"];
    if(/choco|death|truffle|brownie|benz|rock|scotch|oreo|biscoff|coffee/.test(n))return[/biscoff|coffee/.test(n)?"#B57A45":"#5A2E1E",/oreo|scotch/.test(n)?"#F4E6CF":"#8A5436"];
    if(/blue|currant|berry berry|triple/.test(n))return["#6B3FA0","#C9A7E8"];
    if(/strawberry|raspberry|rose|lichi|litchi/.test(n))return["#F29AB1","#FFD0DC"];
    if(/pista|kiwi|lemon/.test(n))return["#8DC26F","#DDEEBF"];
    if(/mango|orange|butterscotch|pineapple|rasamalai/.test(n))return["#F6B93B","#FFE69A"];
    if(/rainbow/.test(n))return["#E94F7B","#FFF3C9"];
    return["#EBD4A4","#FFF6E0"]}
  function timeV(){var t=$("#b-th").value.trim(),er=$("#b-terr");if(!t){er.textContent="";return ""}
    var m=/^(\d{1,2})(?:[:.]?(\d{2}))?$/.exec(t);var h=m?+m[1]:0,mi=m&&m[2]?+m[2]:0;
    if(!m||h<1||h>12||mi>59){er.textContent="Enter a time like 5 or 5:30, then pick AM or PM.";return ""}
    er.textContent="";return h+":"+(mi<10?"0":"")+mi+" "+$("#b-tp").value}
  function msgOf(){return $("#b-msg").value.trim()}
  function noteOf(){var n=$("#b-note");return n?n.value.replace(/\s+/g," ").trim().slice(0,200):""}
  function extras(){return $$("input[type=checkbox]",exBox).filter(function(c){return c.checked}).map(function(c){return +c.value})}
  function price(){var it=cat().items[+flSel.value];if(!it)return 0;var k=kgv(),half=it[1],full=it[2]||half*2,base;
    if(cat().fixed)base=half;else if(k<=0.5&&half)base=half;else if(k===1)base=full;else base=Math.round(k*full);
    var col=(k<=0.5||cat().fixed)?1:2;var ex=extras().reduce(function(s,i){return s+EXTRAS[i][col]},0);return base+ex}
  function draw(){
    var it=cat().items[+flSel.value];if(!it)return;var c=colors(it[0]),ex=extras().map(function(i){return EXTRAS[i][0]});
    savedShop?.cake($("label[for=b-fl]"),cat().id+"|"+it[0],it[0]);
    var kw=$("#b-kgwrap");if(kw)kw.hidden=($("input[name=sz]:checked")||{}).value!=="custom";
    var w=cat().fixed?160:Math.min(260,Math.round(150+kgv()*50)),x=150-w/2,has=function(k){return ex.indexOf(k)>-1},m=msgOf().slice(0,22),rainbow=/rainbow/i.test(it[0]);
    var s='<svg viewBox="0 0 300 270" role="img" aria-label="Preview of your cake"><defs><linearGradient id="rg" x1="0" x2="1"><stop offset="0" stop-color="#E94F7B"/><stop offset=".33" stop-color="#FFB400"/><stop offset=".66" stop-color="#4FB36B"/><stop offset="1" stop-color="#4D7CE0"/></linearGradient></defs>';
    s+='<ellipse cx="150" cy="240" rx="'+(w/2+22)+'" ry="14" fill="#F4A3B8"/>';
    var fill=rainbow?'url(#rg)':c[0];
    s+='<rect x="'+x+'" y="150" width="'+w+'" height="88" rx="10" fill="'+fill+'"/>';
    s+='<rect x="'+x+'" y="188" width="'+w+'" height="8" fill="'+c[1]+'"/>';
    var top=150;
    if(has("Step cake")){var w2=w*.62,x2=150-w2/2;s+='<rect x="'+x2+'" y="98" width="'+w2+'" height="54" rx="8" fill="'+fill+'"/><rect x="'+x2+'" y="98" width="'+w2+'" height="12" rx="6" fill="'+c[1]+'"/>';top=98}
    s+='<path d="M'+x+' 150 q'+(w/14)+' 26 '+(w/7)+' 0 q'+(w/14)+' 34 '+(w/7)+' 0 q'+(w/14)+' 20 '+(w/7)+' 0 q'+(w/14)+' 30 '+(w/7)+' 0 q'+(w/14)+' 24 '+(w/7)+' 0 q'+(w/14)+' 32 '+(w/7)+' 0 q'+(w/14)+' 22 '+(w/7)+' 0 V140 H'+x+'z" fill="'+c[1]+'"/>';
    if(!has("Step cake"))s+='<rect x="'+x+'" y="132" width="'+w+'" height="20" rx="10" fill="'+c[1]+'"/>';
    else s+='<rect x="'+(150-w*.31)+'" y="90" width="'+(w*.62)+'" height="14" rx="7" fill="'+c[1]+'"/>';
    s+='<circle cx="150" cy="'+(top-18)+'" r="9" fill="#D62839"/><path d="M150 '+(top-27)+' q6 -12 14 -14" stroke="#2F8F4E" stroke-width="3" fill="none"/>';
    if(has("Heart shape"))s+='<path transform="translate('+(150-w/2+24)+','+(top-34)+')" d="M0 8 C-14 -6 -4 -16 0 -6 C4 -16 14 -6 0 8z" fill="#D62839"/>';
    if(has("Cartoon shaping"))s+='<g transform="translate('+(150+w/2-30)+','+(top-26)+')"><circle r="16" fill="#FFD24D" stroke="#5C2E22" stroke-width="2"/><circle cx="-5" cy="-3" r="2" fill="#5C2E22"/><circle cx="5" cy="-3" r="2" fill="#5C2E22"/><path d="M-6 5q6 6 12 0" stroke="#5C2E22" stroke-width="2" fill="none"/></g>';
    if(has("Drawing"))s+='<path d="M'+(x+12)+' 222 q10 -14 20 0 t20 0 t20 0 t20 0" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round" opacity=".9"/>';
    if(has("Photo sheet"))s+='<rect x="'+(150-w/2+8)+'" y="'+(top+44)+'" width="38" height="38" rx="4" fill="#fff" stroke="#5C2E22" stroke-width="2"/><path d="M'+(150-w/2+14)+' '+(top+76)+' l10 -14 8 9 6 -6 6 11z" fill="#8DC26F"/>';
    if(m){s+='<rect x="'+(150-Math.min(w/2-6,m.length*5.4+14))+'" y="'+(has("Step cake")?168:top+20)+'" width="'+(Math.min(w-12,m.length*10.8+28))+'" height="30" rx="15" fill="#fff" opacity=".92"/><text x="150" y="'+((has("Step cake")?168:top+20)+21)+'" text-anchor="middle" font-family="Lilita One,Trebuchet MS,sans-serif" font-size="'+(m.length>16?15:18)+'" fill="#5C2E22">'+esc(m)+'</text>'}
    s+='</svg>';$("#b-svg").innerHTML=s;$("#b-total").textContent=rs(price());
    var n=ex.length?ex.join(", "):"";$("#b-sum").textContent=it[0]+" · "+($("input[name=sz]:checked")?$("input[name=sz]:checked").parentNode.textContent.trim():"")+(n?" · "+n:"")}
  catSel.addEventListener("change",fillFl);flSel.addEventListener("change",fillSize);
  cb.addEventListener("input",draw);$("#b-th").addEventListener("blur",timeV);cb.addEventListener("change",draw);
  cb.addEventListener("submit",function(e){e.preventDefault();
    var pickupTime=timeV();
    if(!pickupTime){
      $("#b-th").focus();
      return;
    }
    var it=cat().items[+flSel.value],szl=szLabel(),ex=extras().map(function(i){return EXTRAS[i][0]});
    var note=szl+(msgOf()?", message: \""+msgOf()+"\"":"")+(ex.length?", extras: "+ex.join(", "):"")+(noteOf()?", note for shop: \""+noteOf()+"\"":"")+", pick-up: "+$("#b-date").value+" at "+pickupTime;
    var id="cake|"+cat().id+"|"+it[0]+"|"+note;
    var parts=pickupTime.split(/[: ]/);
    var hour=Number(parts[0])%12+(parts[2]==="PM"?12:0);
    addItem(id,{name:it[0]+" cake",price:price(),note:note},1);
    cart[id].pickup=$("#b-date").value+"T"+String(hour).padStart(2,"0")+":"+parts[1]+":00+05:30";
    cart[id].cake={id:cat().id+"|"+it[0],grams:cat().fixed?250:Math.round(kgv()*1000),extras:ex,message:msgOf(),instructions:noteOf()};
    save();openCart(true)});
  fillFl();
  var favourite=new URLSearchParams(location.search).get("flavour");
  if(favourite)CAKES.forEach(function(group,i){var j=group.items.findIndex(function(it){return group.id+"|"+it[0]===favourite});if(j>=0){catSel.value=i;fillFl();flSel.value=j;fillSize();draw()}});
  $("#tables").innerHTML=CAKES.map(function(c){return '<div class="ptable"><h2>'+esc(c.title)+'</h2><table><thead><tr><th>Flavour</th>'+(c.fixed?'<th>250 gm</th>':'<th>½ kg</th><th>1 kg</th>')+'</tr></thead><tbody>'+c.items.map(function(it){return '<tr><td>'+esc(it[0])+'</td>'+(c.fixed?'<td>'+rs(it[1])+'</td>':'<td>'+(it[1]?rs(it[1]):"–")+'</td><td>'+(it[2]?rs(it[2]):"–")+'</td>')+'</tr>'}).join("")+'</tbody></table></div>'}).join("")+'<div class="ptable"><h2>Extra charges</h2><table><thead><tr><th>Design</th><th>½ kg</th><th>1 kg</th></tr></thead><tbody>'+EXTRAS.map(function(x){return '<tr><td>'+esc(x[0])+'</td><td>'+rs(x[1])+'</td><td>'+rs(x[2])+'</td></tr>'}).join("")+'</tbody></table></div>';
  // Keep each column independent so short price lists close up naturally.
  var tables=$("#tables");
  var cards=Array.from(tables.children);
  function arrangePrices(){
    var count=Math.min(3, Math.max(1,Math.floor((tables.clientWidth+24)/344)));
    if(tables.childElementCount===count && tables.firstElementChild.classList.contains("price-column")) return;
    var columns=Array.from({length:count},function(){
      var column=document.createElement("div");
      column.className="price-column";
      return column;
    });
    cards.slice(0,-1).forEach(function(card,index){
      var column=columns[index%count];
      column.appendChild(card);
      if(CAKES[index].id==="icecake"||index===CAKES.length-1&&!CAKES.some(function(c){return c.id==="icecake"})) column.appendChild(cards[cards.length-1]);
    });
    tables.replaceChildren(...columns);
  }
  arrangePrices();
  new ResizeObserver(arrangePrices).observe(tables);

}
/* contact */
var cf=$("#contactform");
if(cf){function cw(){var n=$("#c-name").value.trim(),m=$("#c-msg").value.trim();
  var t="Hi Softyen"+(n?", this is "+n:"")+"."+(m?"\n"+m:"");$("#c-wa").href="https://wa.me/"+SHOP.wa+"?text="+encodeURIComponent(t)}
  cf.addEventListener("input",cw);cf.addEventListener("submit",function(e){e.preventDefault()});cw()}
window.addEventListener('pageshow',refreshCart);
window.addEventListener('storage',function(e){
  if(e.key===cartStorage||e.key===null)refreshCart();
});
document.addEventListener('visibilitychange',function(){if(!document.hidden)refreshCart()});
sync();
})();
