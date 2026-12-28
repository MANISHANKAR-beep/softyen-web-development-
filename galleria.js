(function(){
var items=[].slice.call(document.querySelectorAll('.gitem'));
var tabs=document.getElementById('gtabs');
var lb=document.getElementById('lb'),img=document.getElementById('lb-img'),cap=document.getElementById('lb-cap'),cnt=document.getElementById('lb-count');
var cur=0,last=null,tx=null;
if(tabs)Array.from(tabs.children).forEach(b=>b.setAttribute("aria-pressed",b.classList.contains("on")));
function vis(){return items.filter(function(i){return !i.hidden});}
if(tabs)tabs.addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b)return;
  [].forEach.call(tabs.children,function(x){x.classList.toggle('on',x===b);x.setAttribute('aria-pressed',x===b)});
  var f=b.getAttribute('data-f');
  items.forEach(function(i){i.hidden=!(f==='all'||(' '+i.getAttribute('data-cat')+' ').indexOf(' '+f+' ')>-1)});
});
function show(n){
  var v=vis();if(!v.length)return;
  cur=(n+v.length)%v.length;
  var it=v[cur];
  img.src=it.getAttribute('data-full');
  img.alt=it.getAttribute('data-title');
  cap.textContent=it.getAttribute('data-title');
  cnt.textContent=(cur+1)+' / '+v.length;
  [1,-1].forEach(function(d){var p=new Image();p.src=v[(cur+d+v.length)%v.length].getAttribute('data-full')});
}
function open(it){
  last=it.querySelector('button');
  show(vis().indexOf(it));
  lb.hidden=false;document.body.style.overflow='hidden';
  document.getElementById('lb-x').focus();
}
function close(){
  lb.hidden=true;document.body.style.overflow='';img.removeAttribute('src');
  if(last)last.focus();
}
document.getElementById('gallery').addEventListener('click',function(e){
  var li=e.target.closest('.gitem');if(li)open(li);
});
document.getElementById('lb-x').addEventListener('click',close);
document.getElementById('lb-prev').addEventListener('click',function(){show(cur-1)});
document.getElementById('lb-next').addEventListener('click',function(){show(cur+1)});
lb.addEventListener('click',function(e){if(e.target===lb)close()});
document.addEventListener('keydown',function(e){
  if(lb.hidden)return;
  if(e.key==='Escape')close();
  else if(e.key==='ArrowLeft')show(cur-1);
  else if(e.key==='ArrowRight')show(cur+1);
  else if(e.key==='Tab'){
    var f=[].slice.call(lb.querySelectorAll('button'));
    var i=f.indexOf(document.activeElement);
    if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus()}
    else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus()}
  }
});
lb.addEventListener('touchstart',function(e){tx=e.touches[0].clientX},{passive:true});
lb.addEventListener('touchend',function(e){
  if(tx===null)return;
  var dx=e.changedTouches[0].clientX-tx;tx=null;
  if(Math.abs(dx)>50)show(cur+(dx<0?1:-1));
});
})();
