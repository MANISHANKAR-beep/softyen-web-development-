(function(){
var config=document.querySelector('meta[name="pickup-api"]');
if(config){
  var base=config.content.split('/functions/')[0];
  var pending=fetch(base+'/rest/v1/softyen_gallery?order=created_at.desc,file.asc',{
    headers:{apikey:config.dataset.key},cache:'no-store',signal:AbortSignal.timeout(10000)
  }).then(function(response){
    if(!response.ok)throw Error();
    return response.json();
  }).catch(function(){return null});
}
function setup(){
var source=document.getElementById('gallery-source');
var items=Array.from((source?source.content:document).querySelectorAll('.gitem'));
var tabs=document.getElementById('gtabs');
var lb=document.getElementById('lb'),img=document.getElementById('lb-img'),cap=document.getElementById('lb-cap'),cnt=document.getElementById('lb-count');
var cur=0,last=null,tx=null;
var grid=document.getElementById('gallery');
if(config){
  var originals=new Map(items.map(function(item){return [item.dataset.full.split('/').pop(),item]}));
  var template=items[0];
  grid.replaceChildren();
  grid.setAttribute('aria-busy','true');
  pending.then(function(rows){
    if(!rows)throw Error();
    items=rows.map(function(row,index){
      var li=(originals.get(row.file)||template).cloneNode(true),picture=li.querySelector('img');
      var uploaded=row.file.startsWith('upload-');
      var full=uploaded?base+'/storage/v1/object/public/softyen-gallery/'+row.file:'photos/gallery/'+row.file;
      li.dataset.full=full;
      li.dataset.cat=row.category;
      li.dataset.title=row.title;
      li.querySelector('button').setAttribute('aria-label','Open '+row.title);
      if(uploaded){
        picture.removeAttribute('srcset');
        picture.removeAttribute('sizes');
        picture.classList.add('uploaded-photo');
      }
      picture.loading=index===0?'eager':'lazy';
      picture.fetchPriority=index===0?'high':'auto';
      picture.src=uploaded?full.replace('/upload-','/upload-thumb-'):'photos/gallery/thumb/'+row.file;
      picture.alt=row.title;
      var label=document.createElement('span');
      label.textContent=row.title;
      li.querySelector('button').append(label);
      return li;
    });
    grid.replaceChildren(...items);
    if(!items.length)grid.textContent='No photos yet.';
    tabs.querySelector('.on').click();
  }).catch(function(){
    grid.textContent='Photos could not load. Please refresh to try again.';
  }).finally(function(){grid.removeAttribute('aria-busy')});
}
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
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);
else setup();
})();
