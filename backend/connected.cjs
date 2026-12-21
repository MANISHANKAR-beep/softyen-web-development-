const http=require('node:http')
const save=require('./save.cjs')
const attempts=[]
http.createServer(async(req,res)=>{
 const url=req.url.split('?')[0]
 const live=url.startsWith('/pickup/')
 const reply=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data))}
 if(url==='/pickup/data.js'){
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Type','application/javascript')
  try{
   const menu=await require('./published.cjs')()
   return res.end('Object.assign(window,'+JSON.stringify(menu)+')')
  }catch{return res.end('window.MENU=[];window.CAKES=[];window.EXTRAS=[];window.TABS=[];document.body.prepend("Menu temporarily unavailable. Please refresh.")')}
 }
 if(url==='/pickup/orders'&&req.method==='POST'){
  if(req.headers['content-type']!=='application/json'||req.headers['x-softyen-mode']!=='pickup')return reply(403,{})
  while(attempts.length&&attempts[0]<Date.now()-60000)attempts.shift()
  if(attempts.length>=15)return reply(429,{})
  attempts.push(Date.now())
  let body=''
  try{
   req.setEncoding('utf8')
   for await(const chunk of req){body+=chunk;if(body.length>50000)return reply(413,{})}
   const receipt=await save(JSON.parse(body),req.headers['idempotency-key'])
   return reply(201,receipt)
  }catch(e){
   if([400,409].includes(e.status))return reply(e.status,{message:e.message})
   return reply(503,{})
  }
 }
 if(live&&req.method!=='GET')return reply(405,{})
 const upstream=http.request({hostname:'127.0.0.1',port:3022,path:live?req.url.replace(/^\/pickup\//,'/shop/'):req.url,method:req.method,headers:{'content-type':req.headers['content-type']||'','idempotency-key':req.headers['idempotency-key']||''}},r=>{
  if(!live||!r.headers['content-type']?.includes('text/html')){res.writeHead(r.statusCode,r.headers);return r.pipe(res)}
  let html=''
  r.setEncoding('utf8')
  r.on('data',c=>html+=c)
  r.on('end',()=>{
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
   res.end(html.replace('/trial/orders','/pickup/orders').replace(/<div[^>]*>Test checkout · Use sample details only · <a[^>]*>View test orders<\/a><\/div>/,''))
  })
 })
 upstream.on('error',()=>reply(503,{}));req.pipe(upstream)
}).listen(Number(process.env.PORT||3000),'0.0.0.0')
