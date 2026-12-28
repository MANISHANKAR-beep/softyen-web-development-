const assert=require('node:assert/strict')
const test=require('node:test')
const {readFileSync,existsSync}=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const site=path.join(__dirname,'../dist')
const read=name=>readFileSync(path.join(site,name),'utf8')
test('Public pages have unique search details, valid metadata and no admin links', {skip:!existsSync(path.join(site,'sitemap.xml'))},()=>{
  const origin=process.env.SITE_ORIGIN?.replace(/\/$/,'')||'https://softyen.vercel.app'
  const xml=read('sitemap.xml')
  assert.ok(read('robots.txt').includes(origin+'/sitemap.xml'))
  const pages=['index','menu','cakes','about','galleria','contact','policies']
  const titles=new Set(),descriptions=new Set()
  assert.equal(xml.match(/<loc>/g).length,pages.length)
  for(const page of pages){
    const html=read(page+'.html')
    const url=origin+'/'+(page==='index'?'':page+'.html')
    assert.ok(xml.includes('<loc>'+url+'</loc>'))
    assert.ok(html.includes('rel="canonical" href="'+url+'"'))
    assert.ok(html.includes('property="og:url" content="'+url+'"'))
    const image=html.match(/property="og:image" content="([^"]+)"/)[1]
    assert.ok(existsSync(path.join(site,new URL(image).pathname)))
    const graph=JSON.parse(html.match(/type="application\/ld\+json">(.+?)<\/script>/)[1])
    assert.equal(graph['@graph'][0].url,url)
    assert.doesNotMatch(html,/href="\/?admin/)
    assert.match(html,/policies.html#privacy/)
    titles.add(html.match(/<title>([^<]+)<\/title>/)[1])
    descriptions.add(html.match(/name="description" content="([^"]+)"/)[1])
  }
  assert.equal(titles.size,pages.length)
  assert.equal(descriptions.size,pages.length)
  assert.match(read('admin/index.html'),/noindex/)
  assert.match(read('shop-qr.html'),/menu.html\?utm_source=shop-qr#tabs/)
})
test('QR attribution follows the visit through checkout and respects privacy flags',()=>{
 const hits=[],location=new URL('https://softyen.vercel.app/menu.html')
 const saved=new Map()
 const navigator={userAgent:'mobile'}
 const context={location,navigator,crypto,URL,URLSearchParams,document:{querySelector:()=>({dataset:{}})},
   localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},
   fetch:async (_,options)=>{hits.push(JSON.parse(options.body))}}
 const source=readFileSync(path.join(__dirname,'visits.js'),'utf8')
 vm.runInNewContext(require('esbuild').transformSync(source,{format:'iife',globalName:'visits'}).code,context)
 const direct=context.visits.measure('view')
 location.search='?utm_source=shop-qr'
 const qr=context.visits.measure('view')
 assert.notEqual(qr,direct)
 assert.equal(hits[1].source_name,'Shop QR')
 assert.equal(context.visits.measure('view'),qr)
 location.search=''
 assert.equal(context.visits.visitHeader()['X-Softyen-Visit'],qr)
 navigator.globalPrivacyControl=true
 assert.equal(context.visits.measure('view'),undefined)
 assert.equal(hits.length,3)
})
