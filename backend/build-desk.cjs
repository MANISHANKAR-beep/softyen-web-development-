const fs = require('node:fs')
const out = 'dist/softyen-admin'
const url = 'https://pyusurrakelvdxvzxqye.supabase.co'
async function build() {
  // Reuse only the public checkout configuration, never server credentials.
  const response = await fetch('https://softyen.vercel.app/', {redirect:'error'})
  const html = await response.text()
  const key = html.split('<meta name="pickup-api" content="'+url+'/functions/v1/pickup" data-key="')[1]?.split('"')[0]
  if (!response.ok || !/^sb_publishable_[\w-]+$/.test(key || '')) throw Error('Missing public checkout configuration')
  fs.mkdirSync(out,{recursive:true})
  for(const file of ['style.css','alerts-sw.js','index.html']) fs.copyFileSync('backend/admin/'+file,out+'/'+file)
  fs.copyFileSync('logo.jpg',out+'/logo.jpg')
  require('esbuild').buildSync({
    entryPoints:['backend/admin/app.tsx'],bundle:true,minify:true,outfile:out+'/app.js',
    define:{'process.env.SOFTYEN_URL':JSON.stringify(url),'process.env.SOFTYEN_KEY':JSON.stringify(key)}
  })
  const headers = require('../vercel.json').headers[0].headers
  fs.writeFileSync(out+'/vercel.json', JSON.stringify({framework:null,headers:[{source:'/:path*',headers}]}))
}
build().catch(error=>{console.error(error);process.exitCode=1})
