let storefrontReady=false;
// One automatic scroll per storefront page in this tab.
(function(){
  var motion=matchMedia("(prefers-reduced-motion: reduce)");
  var key="softyen:auto-scroll-v3:"+ (location.pathname.split("/").pop()||"index.html");
  if(motion.matches || location.hash || scrollY || document.activeElement!==document.body)return;
  try{if(sessionStorage.getItem(key))return}catch(e){}
  var events=["wheel","touchstart","pointerdown","keydown","focusin","pagehide","hashchange"];
  var frame,started=false;
  var pause=document.createElement('button');
  pause.className='stop-scroll';
  pause.textContent='Stop scroll';
  pause.setAttribute('aria-label','Stop scrolling');
  pause.onclick=stop;
  function stop(e){
    if(e && e.target===pause && e.type!=="click")return;
    pause.remove();
    cancelAnimationFrame(frame);
    events.forEach(function(type){removeEventListener(type,stop,true)});
    document.removeEventListener("visibilitychange",visibility);
  }
  function visibility(){
    if(started)return stop();
    if(!document.hidden)begin();
  }
  function begin(){
    if(scrollY || location.hash || motion.matches || document.hidden)return stop();
    started=true;
    document.body.appendChild(pause);
    try{sessionStorage.setItem(key,"1")}catch(e){}
    var previous=performance.now(),position=0;
    function move(now){
      if(motion.matches || location.hash)return stop();
      // Menu and cake content can expand the document after the first paint.
      var bottom=Math.max(0,document.documentElement.scrollHeight-innerHeight);
      var speed=Math.min(160,Math.max(95,innerHeight*.16));
      var elapsed=Math.max(0,Math.min(100,now-previous));
      previous=now;
      position=Math.min(bottom,position+elapsed*speed/1000);
      window.scrollTo({top:position,behavior:"instant"});
      if(storefrontReady && position>=bottom)return stop();
      frame=requestAnimationFrame(move);
    }
    frame=requestAnimationFrame(move);
  }
  events.forEach(function(type){addEventListener(type,stop,{capture:true,passive:true})});
  document.addEventListener("visibilitychange",visibility);
  visibility();
})();
import {renderCatalog} from './menu'
import {measure,visitHeader} from './visits'
window.softyenMetrics={measure,visitHeader}
measure('view')
async function start(){
  const fastMenu=!!document.getElementById("menu")
  try {
    const request=fetch(process.env.SOFTYEN_URL+'/rest/v1/rpc/softyen_menu',{
      method:'POST',headers:{apikey:process.env.SOFTYEN_KEY,'Content-Type':'application/json'},
      body:'{}',cache:'no-store',signal:AbortSignal.timeout(5000)
    })
    if(fastMenu){
      window.menuPending=true
      require('../app.js')
    }
    const response=await request
    if(!response.ok)throw Error()
    const {entries,revision}=await response.json()
    if(entries)Object.assign(window,renderCatalog(window,entries),{revision})
  }catch{
    const notice=document.createElement('p')
    notice.className='wrap'
    notice.setAttribute('role','status')
    notice.textContent='Showing the saved menu. Prices and availability will be checked at checkout.'
    document.querySelector('main').prepend(notice)
  }
  if(fastMenu&&window.finishMenu){
    window.menuPending=false
    window.finishMenu()
  }else require('../app.js')
  storefrontReady=true;
}
start()

// Display current policy when the cart opens. The database checks it again on insert.
window.showOrderingStatus=async function(){
  const proceed=document.querySelector('#cpay')
  let note=document.querySelector('#order-status')
  if(!note){
    note=document.createElement('p')
    note.id='order-status'
    note.setAttribute('role','status')
    document.querySelector('#step1 header').after(note)
  }
  try{
    const res=await fetch(process.env.SOFTYEN_URL+'/rest/v1/rpc/ordering_status',{
      method:'POST',headers:{apikey:process.env.SOFTYEN_KEY,'Content-Type':'application/json'},
      body:'{}',cache:'no-store',signal:AbortSignal.timeout(4500)})
    if(!res.ok)throw Error()
    const policy=await res.json()
    note.textContent=policy.paused?'Online orders are paused. You can still browse the menu.':''
    note.hidden=!policy.paused
    proceed.disabled=policy.paused
  }catch{
    note.hidden=false
    note.textContent='Availability will be checked when you place your order.'
    proceed.disabled=false
  }
}
