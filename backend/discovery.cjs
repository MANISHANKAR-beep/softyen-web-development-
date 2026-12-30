// One origin for the search results, share cards and sitemap.
const fs = require('node:fs')
const origin = process.env.SITE_ORIGIN?.trim().replace(/\/$/, '') || 'https://softyen.vercel.app'
if (!/^https:\/\/[a-z0-9.-]+$/.test(origin) || new URL(origin).origin !== origin) throw Error('Use an HTTPS site origin without a path')
const verification = process.env.GOOGLE_SITE_VERIFICATION?.trim() || 'E8-gNW9LFbypGpCH3q3CDcDiXeI51CrGTDYqusxFlo0'
if (verification && !/^[a-zA-Z0-9_-]+$/.test(verification)) throw Error('Expected a Google site verification token')
const licence = process.env.SOFTYEN_FSSAI?.trim()
if (licence && !/^\d{14}$/.test(licence)) throw Error('Check the FSSAI number')
const pages = {
  index: ['Softyen | Eggless Cakes & Softy Ice Cream in Sowcarpet, Chennai',
    'Order eggless celebration cakes, Italian softy, shakes and vegetarian snacks from Softyen. Pick up at 82 Amman Koil Street, Sowcarpet, Chennai.', 'logo.jpg'],
  menu: ['Ice Cream, Shakes & Vegetarian Snacks Menu | Softyen Chennai',
    'Choose softy cups, waffle cones, falooda, thick shakes, pizza and more. Order for takeaway in Sowcarpet and pay at the counter.', 'photos/08_waffle_cone.jpg'],
  cakes: ['Eggless Birthday & Custom Cakes in Sowcarpet | Softyen',
    'See cake prices, choose a flavour and size, add a message and select a pickup date and time at our Chennai bakery.', 'photos/03_chocolate_birthday_cake.jpg'],
  galleria: ['Celebration Cake Gallery | Softyen Sowcarpet',
    'Browse cakes made at Softyen for birthdays, anniversaries and other celebrations. Find a design to discuss with our Chennai team.', 'photos/01_yellow_birthday_cake.jpg'],
  about: ['About Softyen | Vegetarian Bakery & Ice Cream Shop in Chennai',
    'Meet the Sowcarpet shop behind Softyen’s eggless cakes, Italian-style softy, vegetarian snacks and shakes.', 'photos/05_rainbow_birthday_cake.jpg'],
  contact: ['Visit Softyen | Amman Koil Street, Sowcarpet, Chennai',
    'Get directions to Softyen at 82 Amman Koil Street, Kondithope, Sowcarpet, Chennai 600001. Call +91 96770 25238 about your takeaway order.', 'logo.jpg'],
  policies: ['Pickup, Payment, Terms & Privacy | Softyen Chennai',
    'Check takeaway, cancellation and payment terms and learn how Softyen uses your order details.', 'logo.jpg']
}
const shop = {
  '@type': ['Bakery','IceCreamShop'], '@id': origin+'/#shop', name: 'Softyen',
  url: origin+'/', logo: origin+'/logo.jpg', image: [origin+'/logo.jpg',origin+'/photos/03_chocolate_birthday_cake.jpg'],
  telephone: '+919677025238', email: 'softyenkondithope@gmail.com',
  address: {'@type':'PostalAddress',streetAddress:'82 Amman Koil Street, Kondithope, Sowcarpet',
    addressLocality:'Chennai',addressRegion:'Tamil Nadu',postalCode:'600001',addressCountry:'IN'},
  servesCuisine:['Vegetarian','Desserts'], sameAs:['https://www.instagram.com/Softyen01'],
  hasMenu: {'@type':'Menu',url:origin+'/menu.html',name:'Softyen takeaway menu',
    hasMenuSection:['Softy ice cream','Shakes and sodas','Vegetarian fast food','Eggless cakes'].map((name,i)=>({
      '@type':'MenuSection',name,url:origin+(i===3?'/cakes.html':'/menu.html')
    }))}
}
const escape = s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;')
const urls=[]
const links = '<div class="wrap policy-links">'+(licence ? '<strong>FSSAI '+licence+'</strong>' : '')+'<a href="policies.html#privacy">Privacy Policy</a><a href="policies.html#pickup">Pickup Policy</a><a href="policies.html#terms">Terms &amp; Conditions</a></div>'
const year = new Date().toLocaleDateString('en-IN',{year:'numeric',timeZone:'Asia/Kolkata'})
const copyright = '<small class="copyright">© <span data-year>'+year+'</span> Softyen. All rights reserved.</small>'
const contact=fs.readFileSync('dist/contact.html','utf8')
const policy=contact.slice(0,contact.indexOf('<main'))+fs.readFileSync('backend/policies.html','utf8')+contact.slice(contact.indexOf('<footer'),contact.indexOf('</footer>'))+'</footer></body></html>'
fs.writeFileSync('dist/policies.html',policy.replace(' aria-current="page"',''))
for (const [name,[title,description,image]] of Object.entries(pages)) {
  const file='dist/'+name+'.html'
  const url=origin+(name==='index'?'/':'/'+name+'.html')
  urls.push(url)
  const graph=[{'@type':'WebPage',url,name:title,description,about:{'@id':shop['@id']}}]
  if (['index','contact','menu','cakes'].includes(name)) graph.push(shop)
  const metadata=[
    '<title>'+escape(title)+'</title>',
    '<link rel="canonical" href="'+url+'">',
    '<link rel="icon" href="logo.jpg">',
    '<link rel="preload" as="font" type="font/woff2" href="vendor/fonts/nunito-latin-wght-normal.woff2" crossorigin>',
    ...Object.entries({description,'twitter:card':'summary','twitter:title':title,'twitter:description':description,'twitter:image':origin+'/'+image})
      .map(([key,value])=>'<meta name="'+key+'" content="'+escape(value)+'">'),
    ...Object.entries({type:'website',site_name:'Softyen',locale:'en_IN',title,description,url,image:origin+'/'+image})
      .map(([key,value])=>'<meta property="og:'+key+'" content="'+escape(value)+'">'),
    '<script type="application/ld+json">'+JSON.stringify({'@context':'https://schema.org','@graph':graph})+'</script>'
  ]
  if(name==='index' && verification) metadata.push('<meta name="google-site-verification" content="'+verification+'">')
  let html=fs.readFileSync(file,'utf8').replace(/<title>.*?<\/title>/,metadata.join('\n')).replace('</footer>',links+copyright+'</footer>')
  // Reserve space while the live catalogue loads.
  if(name==='menu'){
    const catalog={}
    require('node:vm').runInNewContext(fs.readFileSync('data.js','utf8'),{window:catalog})
    const {TABS}=catalog
    const buttons=[['pick',"Can't decide?"],...TABS.filter(([id])=>id!=='all')].map(([,label])=>'<button disabled>'+escape(label)+'</button>').join('')
    html=html.replace('<head>', '<head><link rel="preconnect" href="https://pyusurrakelvdxvzxqye.supabase.co" crossorigin><link rel="preload" href="data.js" as="script">'+(process.env.SUPABASE_URL?'<link rel="preload" href="storefront.js" as="script">':'')+'')
    html=html.replace('id="tabs"></div>', 'id="tabs">'+buttons+'</div>')
  }
  fs.writeFileSync(file,html)
}
fs.writeFileSync('dist/robots.txt','User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n')
fs.writeFileSync('dist/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+urls.map(url=>'  <url><loc>'+url+'</loc></url>').join('\n')+'\n</urlset>\n')
require('./qr.cjs')(origin)
