(function(){
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var SHOP=window.SHOP,MENU=window.MENU,CAKES=window.CAKES,EXTRAS=window.EXTRAS;
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function rs(n){return "₹"+n}
function sget(k){try{return localStorage.getItem(k)}catch(e){return null}}
function sset(k,v){try{localStorage.setItem(k,v)}catch(e){}}
/* theme + nav */
var root=document.documentElement,th=sget("softyen-theme");if(th)root.setAttribute("data-theme",th);
var tb=$("#themebtn");if(tb)tb.addEventListener("click",function(){
  var d=root.getAttribute("data-theme")==="dark"||(!root.getAttribute("data-theme")&&matchMedia("(prefers-color-scheme: dark)").matches);
  var n=d?"light":"dark";root.setAttribute("data-theme",n);sset("softyen-theme",n)});
var nb=$("#navbtn"),nav=$("#nav");if(nb)nb.addEventListener("click",function(){nb.setAttribute("aria-expanded",nav.classList.toggle("open"))});
/* item lookup */
var ITEMS={};MENU.forEach(function(g){g.items.forEach(function(it){ITEMS[g.id+"|"+it[0]]={name:it[0],price:it[1],note:it[2]||"",group:g.title}})});
/* cart */
var cart={};try{cart=JSON.parse(sget("softyen-cart")||"{}")||{}}catch(e){cart={}}
function save(){sset("softyen-cart",JSON.stringify(cart))}
function count(){var n=0;for(var k in cart)n+=cart[k].qty;return n}
function total(){var t=0;for(var k in cart)t+=cart[k].qty*cart[k].price;return t}
function addItem(id,obj,d){var c=cart[id];if(!c){if(d<=0)return;c=cart[id]={name:obj.name,price:obj.price,note:obj.note||"",qty:0}}
  c.qty+=d;if(c.qty<=0)delete cart[id];save();sync()}
function orderText(pay){
  var L=["Hi Softyen, I'd like to order:"];
  for(var k in cart){var c=cart[k];L.push("- "+c.qty+" x "+c.name+(c.note&&k.indexOf("cake|")===0?" ("+c.note+")":"")+" = "+rs(c.qty*c.price))}
  L.push("Total: "+rs(total()));
  var nm=($("#cname")||{value:""}).value.trim(),nt=($("#cnote")||{value:""}).value.trim();
  if(nm)L.push("Name: "+nm);if(nt)L.push("Note: "+nt);if(pay)L.push("Payment: "+pay);return L.join("\n")}
var fab=document.createElement("button");fab.className="cartfab";fab.hidden=true;fab.setAttribute("aria-label","Open order cart");document.body.appendChild(fab);
var veil=document.createElement("div");veil.className="veil";veil.hidden=true;document.body.appendChild(veil);
var dr=document.createElement("aside");dr.className="drawer";dr.setAttribute("aria-label","Your order");dr.setAttribute("aria-hidden","true");
dr.innerHTML='<div class="step" id="step1"><header><h2>Your order</h2><button class="iconbtn" id="cx" aria-label="Close" style="color:var(--fg);border-color:var(--fg)">\u2715</button></header><div class="list" id="clist"></div><div class="tot"><span>Total</span><span id="ctot"></span></div><input id="cname" placeholder="Your name (optional)" aria-label="Your name"><textarea id="cnote" rows="3" placeholder="Write a note" aria-label="Write a note"></textarea><div class="acts" style="margin-top:.8rem"><button class="btn ghost" id="cclear" type="button">Clear</button><button class="btn" id="cadd" type="button">Add to cart</button><button class="btn" id="cpay" type="button">Continue to payment</button></div></div>'+
'<div class="step" id="step2" hidden><header><h2>Payment</h2><button class="iconbtn" id="cx2" aria-label="Close" style="color:var(--fg);border-color:var(--fg)">\u2715</button></header><div class="list"><div class="tot" style="padding-top:0"><span>Amount to pay</span><span id="ctot2"></span></div><label class="payopt"><input type="radio" name="pm" value="Pay at the shop" checked><span>Pay at the shop<small>Pay when you pick up</small></span></label><label class="payopt off"><input type="radio" name="pm" value="Online" disabled><span>Pay online (UPI or card)<small>Coming soon</small></span></label><p class="muted">Placing the order opens WhatsApp with your order ready to send. The shop confirms it with you there.</p></div><div class="acts"><button class="btn ghost" id="cback" type="button">Back</button><a class="btn" id="cwa" target="_blank" rel="noopener">Place order</a></div></div>';
document.body.appendChild(dr);
function step(n){$("#step1").hidden=n!==1;$("#step2").hidden=n!==2;if(n===2)sync()}
function openCart(o){dr.classList.toggle("open",o);veil.hidden=!o;dr.setAttribute("aria-hidden",!o);if(o){step(1);$("#cx").focus()}}
fab.addEventListener("click",function(){openCart(true)});veil.addEventListener("click",function(){openCart(false)});$("#cx").addEventListener("click",function(){openCart(false)});$("#cx2").addEventListener("click",function(){openCart(false)});
document.addEventListener("keydown",function(e){if(e.key==="Escape")openCart(false)});
$("#cclear").addEventListener("click",function(){cart={};save();$("#cnote").value="";sync()});
$("#cadd").addEventListener("click",function(){openCart(false);var h=fab.innerHTML;fab.textContent="\u2713 Added to cart";setTimeout(sync,1400)});
$("#cpay").addEventListener("click",function(){step(2)});$("#cback").addEventListener("click",function(){step(1)});
$("#cname").addEventListener("input",sync);$("#cnote").addEventListener("input",sync);
function sync(){
  var n=count();fab.hidden=n===0;fab.innerHTML='<span>\uD83D\uDED2 '+n+(n===1?" item":" items")+'</span><span>'+rs(total())+'</span>';
  var h="";for(var k in cart){var c=cart[k];h+='<div class="line"><div class="t"><b>'+esc(c.name)+'</b><small>'+rs(c.price)+' each'+(c.note?' \u00B7 '+esc(c.note):'')+'</small></div><div class="qty" style="display:flex"><button data-cart="-1" data-id="'+esc(k)+'" aria-label="Remove one">\u2212</button><span class="n" style="display:inline-block">'+c.qty+'</span><button data-cart="1" data-id="'+esc(k)+'" aria-label="Add one">+</button></div></div>'}
  $("#clist").innerHTML=h||'<p class="empty">Your cart is empty.</p>';$("#ctot").textContent=rs(total());$("#ctot2").textContent=rs(total());
  var pm=($("input[name=pm]:checked")||{}).value||"Pay at the shop";$("#cwa").href="https://wa.me/"+SHOP.wa+"?text="+encodeURIComponent(orderText(pm));
  $$(".row[data-id]").forEach(function(r){var c=cart[r.dataset.id];r.classList.toggle("in",!!c);var nn=$(".n",r);if(nn)nn.textContent=c?c.qty:0});
  if(n===0)openCart(false)}
dr.addEventListener("click",function(e){var b=e.target.closest("[data-cart]");if(b){var c=cart[b.dataset.id];if(c)addItem(b.dataset.id,c,+b.dataset.cart)}});
document.addEventListener("click",function(e){var b=e.target.closest("[data-add]");if(!b)return;var id=b.dataset.id;addItem(id,ITEMS[id],+b.dataset.add)});
/* menu page */
var mroot=$("#menu");
if(mroot){
  var tab="all",q="";
  var tabsEl=$("#tabs");tabsEl.innerHTML=window.TABS.map(function(t){return '<button data-t="'+t[0]+'"'+(t[0]==="all"?' class="on"':'')+'>'+t[1]+'</button>'}).join("");
  function draw(){
    var h="";MENU.forEach(function(g){
      if(tab!=="all"&&g.tab!==tab)return;
      var rows=g.items.filter(function(it){return !q||(it[0]+" "+g.title+" "+(it[2]||"")).toLowerCase().indexOf(q)>-1});
      if(!rows.length)return;
      h+='<section class="group" id="g-'+g.id+'"><h2>'+esc(g.title)+'</h2><div class="rows">'+rows.map(function(it){var id=g.id+"|"+it[0];
        return '<div class="row" data-id="'+esc(id)+'"><div class="nm">'+esc(it[0])+(it[2]?'<small>'+esc(it[2])+'</small>':'')+'</div><span class="pr">'+rs(it[1])+'</span><div class="qty"><button class="minus" data-add="-1" data-id="'+esc(id)+'" aria-label="Remove one '+esc(it[0])+'">−</button><span class="n">0</span><button data-add="1" data-id="'+esc(id)+'" aria-label="Add '+esc(it[0])+'">+</button></div></div>'}).join("")+'</div></section>'});
    mroot.innerHTML=h||'<p class="empty">No items match "'+esc(q)+'".</p>';sync()}
  tabsEl.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;tab=b.dataset.t;$$("button",tabsEl).forEach(function(x){x.classList.toggle("on",x===b)});draw()});
  $("#search").addEventListener("input",function(e){q=e.target.value.trim().toLowerCase();draw()});
  draw();
}
/* home: marquee, sprinkles, picker */
var mq=$("#marq");
if(mq){var all=[];MENU.forEach(function(g){g.items.forEach(function(it){all.push([it[0],it[1],g.id])})});
  var pick=all.filter(function(_,i){return i%4===0}).slice(0,24);
  var s=pick.map(function(p){return '<span>'+esc(p[0])+'<b>'+rs(p[1])+'</b></span>'}).join("");mq.innerHTML='<div class="marq-t">'+s+s+'</div>'}
var pb=$("#pickbtn");
if(pb){var all2=[];MENU.forEach(function(g){if(g.id==="extras")return;g.items.forEach(function(it){all2.push({id:g.id+"|"+it[0],name:it[0],price:it[1],g:g.title})})});
  var out=$("#pickout"),cur=null,busy=false;
  function show(it,final){cur=it;out.innerHTML='<div class="muted">'+esc(it.g)+'</div><div class="nm">'+esc(it.name)+'</div><div class="pr">'+rs(it.price)+'</div>'+(final?'<div><button class="btn sm" data-add="1" data-id="'+esc(it.id)+'">Add to order</button></div>':'')}
  pb.addEventListener("click",function(){if(busy)return;busy=true;var n=0;var t=setInterval(function(){show(all2[Math.floor(Math.random()*all2.length)],false);if(++n>=12){clearInterval(t);show(all2[Math.floor(Math.random()*all2.length)],true);busy=false}},70)})}
/* cakes page */
var cb=$("#builder");
if(cb){
  var catSel=$("#b-cat"),flSel=$("#b-fl"),sizeBox=$("#b-size"),exBox=$("#b-ex");
  catSel.innerHTML=CAKES.map(function(c,i){return '<option value="'+i+'">'+esc(c.title)+'</option>'}).join("");
  exBox.innerHTML=EXTRAS.map(function(x,i){return '<label><input type="checkbox" value="'+i+'"> '+esc(x[0])+'</label>'}).join("");
  function cat(){return CAKES[+catSel.value]}
  function fillFl(){flSel.innerHTML=cat().items.map(function(it,i){return '<option value="'+i+'">'+esc(it[0])+'</option>'}).join("");fillSize()}
  function fillSize(){var it=cat().items[+flSel.value]||cat().items[0];var o=[];
    if(cat().fixed)o.push(["0.25","250 gm"]);else{if(it[1])o.push(["0.5","\u00BD kg"]);o.push(["1","1 kg"],["1.5","1.5 kg"],["2","2 kg"],["custom","Custom"])}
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
  function extras(){return $$("input[type=checkbox]",exBox).filter(function(c){return c.checked}).map(function(c){return +c.value})}
  function price(){var it=cat().items[+flSel.value];if(!it)return 0;var k=kgv(),half=it[1],full=it[2]||half*2,base;
    if(cat().fixed)base=half;else if(k<=0.5&&half)base=half;else if(k===1)base=full;else base=Math.round(k*full);
    var col=(k<=0.5||cat().fixed)?1:2;var ex=extras().reduce(function(s,i){return s+EXTRAS[i][col]},0);return base+ex}
  function draw(){
    var it=cat().items[+flSel.value];if(!it)return;var c=colors(it[0]),ex=extras().map(function(i){return EXTRAS[i][0]});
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
    var it=cat().items[+flSel.value],szl=szLabel(),ex=extras().map(function(i){return EXTRAS[i][0]});
    var note=szl+(msgOf()?", message: \""+msgOf()+"\"":"")+(ex.length?", extras: "+ex.join(", "):"")+($("#b-date").value?", pick-up: "+$("#b-date").value+(timeV()?" at "+timeV():""):(timeV()?", pick-up time: "+timeV():""));
    var id="cake|"+it[0]+"|"+note;addItem(id,{name:it[0]+" cake",price:price(),note:note},1);openCart(true)});
  fillFl();
  $("#tables").innerHTML=CAKES.map(function(c){return '<div class="ptable"><h2>'+esc(c.title)+'</h2><table><thead><tr><th>Flavour</th>'+(c.fixed?'<th>250 gm</th>':'<th>½ kg</th><th>1 kg</th>')+'</tr></thead><tbody>'+c.items.map(function(it){return '<tr><td>'+esc(it[0])+'</td>'+(c.fixed?'<td>'+rs(it[1])+'</td>':'<td>'+(it[1]?rs(it[1]):"–")+'</td><td>'+(it[2]?rs(it[2]):"–")+'</td>')+'</tr>'}).join("")+'</tbody></table></div>'}).join("")+'<div class="ptable"><h2>Extra charges</h2><table><thead><tr><th>Design</th><th>½ kg</th><th>1 kg</th></tr></thead><tbody>'+EXTRAS.map(function(x){return '<tr><td>'+esc(x[0])+'</td><td>'+rs(x[1])+'</td><td>'+rs(x[2])+'</td></tr>'}).join("")+'</tbody></table></div>';
}
/* contact */
var cf=$("#contactform");
if(cf){function cw(){var n=$("#c-name").value.trim(),m=$("#c-msg").value.trim();
  var t="Hi Softyen"+(n?", this is "+n:"")+"."+(m?"\n"+m:"");$("#c-wa").href="https://wa.me/"+SHOP.wa+"?text="+encodeURIComponent(t)}
  cf.addEventListener("input",cw);cf.addEventListener("submit",function(e){e.preventDefault()});cw()}
sync();
})();
