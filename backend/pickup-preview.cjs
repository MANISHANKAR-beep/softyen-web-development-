const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const token=require('node:crypto').randomUUID()
const site=path.resolve(__dirname,'..')
const types={html:'text/html',js:'text/javascript',css:'text/css',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',svg:'image/svg+xml',woff2:'font/woff2'}
function proxy(req,res,port,url,headers={}){
 const r=http.request({hostname:'127.0.0.1',port,path:url,method:req.method,headers},s=>{res.writeHead(s.statusCode,s.headers);s.pipe(res)})
 r.on('error',()=>{res.writeHead(503);res.end()})
 req.pipe(r)
}
async function run(){
 await require('./dist/main').start(3211,undefined,token)
 http.createServer((req,res)=>{
  res.setHeader('Cache-Control','no-store')
  const url=req.url.split('?')[0]
  const stop=()=>{res.writeHead(404);res.end()}
  if(url==='/trial/orders'&&req.method==='POST'&&req.headers['content-type']==='application/json')
   return proxy(req,res,3211,'/api/v1/orders',{'Content-Type':'application/json','Idempotency-Key':req.headers['idempotency-key']||''})
  if(req.method!=='GET')return stop()
  if(url==='/Softyen-Chat.zip'&&fs.existsSync('../../Softyen-Chat.zip')){res.setHeader('Content-Type','application/zip');return fs.createReadStream('../../Softyen-Chat.zip').pipe(res)}
  if(url.startsWith('/shop/')){
   const file=url.slice(6)||'index.html'
   if(!/^(?:(?:photos|vendor)\/)?[\w./-]+$/.test(file)||file.includes('..')||file.startsWith('.')||file.includes('/')&&!/^(photos|vendor)\//.test(file))return stop()
   const ext=file.split('.').pop(),full=path.join(site,file)
   if(!Object.hasOwn(types,ext)||!fs.existsSync(full)||!fs.statSync(full).isFile())return stop()
   res.setHeader('Content-Type',types[ext])
   if(ext!=='html')return fs.createReadStream(full).pipe(res)
   return res.end(fs.readFileSync(full,'utf8').replace('<head>','<head><meta name="pickup-api" content="/trial/orders">').replace(/<body[^>]*>/,'$&<div style="text-align:center;background:#fff2c9;color:#402019;padding:10px">Test checkout · Use sample details only · <a href="/trial/" target="_blank">View test orders</a></div>').replace('Your order goes straight to WhatsApp.','Pay at pickup.').replace(/<script[^>]*src="\/(_vercel|_next)[^>]*><\/script>/g,''))
  }
  if(url==='/trial/'){
   res.setHeader('Content-Type','text/html')
   return res.end(fs.readFileSync('admin/index.html','utf8').replace('href="/style.css"','href="/trial/style.css"').replace('src="/app.js"','src="/trial/app.js"').replace('<div id="root">','<div style="padding:10px;text-align:center;background:#ffdc88">Test orders only · <a href="/shop/menu.html">Return to menu</a></div><div id="root">'))
  }
  if(url==='/trial/app.js'){
   res.setHeader('Content-Type','text/javascript')
   return res.end('location.hash="trial";'+fs.readFileSync('dist/public/app.js','utf8').replaceAll('/api/v1/','/trial/api/'))
  }
  if(url==='/trial/style.css'){res.setHeader('Content-Type','text/css');return res.end(fs.readFileSync('admin/style.css'))}
  if(['/trial/api/orders','/trial/api/summary'].includes(url))return proxy(req,res,3211,url.replace('/trial/api/','/api/v1/'),{authorization:'Bearer '+token})
  return proxy(req,res,3031,req.url)
 }).listen(3022,'127.0.0.1')
}
run()
