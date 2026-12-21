const fs=require('node:fs'),http=require('node:http')
const url=new URL(process.env.SUPABASE_URL).origin
const key=process.env.SUPABASE_PUBLISHABLE_KEY
if(!key.startsWith('sb_publishable_')||!url.endsWith('.supabase.co'))throw Error('Missing public config')
const js=require('esbuild').buildSync({entryPoints:['admin/app.tsx'],bundle:true,minify:true,write:false,define:{'process.env.SOFTYEN_URL':JSON.stringify(url),'process.env.SOFTYEN_KEY':JSON.stringify(key)}}).outputFiles[0].contents
const assets=new Map([['/',['text/html',fs.readFileSync('admin/index.html')]],['/app.js',['application/javascript',js]],['/style.css',['text/css',fs.readFileSync('admin/style.css')]],['/logo.jpg',['image/jpeg',fs.readFileSync('../logo.jpg')]]])
http.createServer((req,res)=>{
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; connect-src "+url+"; object-src 'none'; base-uri 'none'; form-action 'none'")
 const asset=assets.get(req.url.split('?')[0])
 if(!asset||req.method!=='GET'){res.writeHead(404);return res.end()}
 res.setHeader('Content-Type',asset[0]);res.end(asset[1])
}).listen(Number(process.env.PORT||3000),'0.0.0.0')
