const fs = require('node:fs')
const path = require('node:path')
process.chdir(path.resolve(__dirname, '..'))
const out = 'dist/admin'
fs.rmSync('dist', {recursive: true, force: true})
fs.mkdirSync(out, {recursive: true})
for (const name of [
  'index.html', 'menu.html', 'cakes.html', 'galleria.html', 'about.html', 'contact.html',
  'style.css', 'navigation.js', 'cones.js', 'data.js', 'cake-flourish.js', 'galleria.js', 'photos', 'vendor', 'customer',
  'logo.jpg', 'burger.jpg', 'pizza.jpg', 'sundae.jpg'
]) fs.cpSync(name, 'dist/' + name, {recursive: true})

const url = process.env.SUPABASE_URL?.trim().replace(/\/$/, '')
const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim()
require('esbuild').buildSync({entryPoints:['backend/admin/bell.ts'],bundle:true,minify:true,outfile:out+'/bell.js'})
let html = fs.readFileSync('backend/admin/index.html', 'utf8')
  .replace('"/style.css"', '"/admin/style.css"').replace('"/app.js"', '"/admin/app.js"')
for(const file of ['manifest.webmanifest','icon.png','softyen-ting.wav','bell.html']) fs.copyFileSync('backend/admin/'+file,out+'/'+file)
fs.copyFileSync('backend/admin/alerts-sw.js', out + '/alerts-sw.js')
fs.copyFileSync('backend/admin/style.css', out + '/style.css')
fs.appendFileSync(out+'/style.css', '\n'+fs.readFileSync('backend/admin/analytics.css','utf8'))
if (!url || !key) {
  fs.copyFileSync('app.js','dist/app.js')
  console.warn('Dashboard configuration pending')
  html = html.replace(/<div id="root">.*<\/script>/,
    '<main class="auth"><section><h1>Softyen</h1><p>Dashboard setup is in progress. Please check back soon.</p></section></main>')
} else {
  if (url !== 'https://pyusurrakelvdxvzxqye.supabase.co' || !/^sb_publishable_[\w-]+$/.test(key))
    throw Error('Invalid public dashboard configuration')
  require('esbuild').buildSync({
    entryPoints: ['backend/admin/app.tsx'], bundle: true, minify: true,
    outfile: out + '/app.js',
    define: {'process.env.SOFTYEN_URL': JSON.stringify(url), 'process.env.SOFTYEN_KEY': JSON.stringify(key)}
  })
}
fs.writeFileSync(out + '/index.html', html)
if(url && key){
  fs.appendFileSync('dist/style.css', '\n' + fs.readFileSync('receipt.css','utf8'))
  require('esbuild').buildSync({
    entryPoints:['backend/storefront.js'],bundle:true,minify:true,outfile:'dist/storefront.js',
    define:{'process.env.SOFTYEN_URL':JSON.stringify(url),'process.env.SOFTYEN_KEY':JSON.stringify(key)}
  })
  for(const name of fs.readdirSync('dist').filter(name=>name.endsWith('.html'))){
    const file='dist/'+name
    fs.writeFileSync(file,fs.readFileSync(file,'utf8')
      .replace('<head>','<head><meta name="pickup-api" content="'+url+'/functions/v1/pickup" data-key="'+key+'">')
      .replace('src="app.js"','src="storefront.js"')
      .replace('Your order goes straight to WhatsApp.','Place your order online and pay at pickup.'))
  }
}
require('./discovery.cjs')
for (const file of ['dist/style.css','dist/admin/style.css']) {
  const css=fs.readFileSync(file,'utf8')
  fs.writeFileSync(file,require('esbuild').transformSync(css,{loader:'css',minify:true}).code)
}
require('./images.cjs')().catch(error=>{ console.error(error); process.exitCode=1 })
