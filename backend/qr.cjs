const fs = require('node:fs')
const qrcode = require('qrcode-generator')

module.exports = function printCards(origin) {
  function card(file, url, title, description, label) {
    const qr = qrcode(0,'M')
    qr.addData(url)
    qr.make()
    const svg=qr.createSvgTag({cellSize:8,margin:32,scalable:true,alt:title})
    fs.writeFileSync('dist/'+file+'.svg',svg)
    const poster = "menu-poster.jpg"
    if(file==="shop-qr"){
      fs.copyFileSync('backend/'+poster,'dist/'+poster)
      const page=fs.readFileSync('backend/menu-poster.html','utf8')
        .replace('{poster}',poster).replace('{url}',url.replaceAll('&','&amp;'))
        .replace('{overlay}', origin==="https://softyen.vercel.app" ? "" : '<img class="code" src="shop-qr.svg" alt="">')
      fs.writeFileSync('dist/'+file+'.html',page)
      return
    }
    const html=fs.readFileSync('backend/counter.html','utf8')
      .replaceAll('{file}',file).replaceAll('{title}',title).replace('{description}',description)
      .replace('{label}',label).replace('{url}',url.replaceAll('&','&amp;'))
    fs.writeFileSync('dist/'+file+'.html',html)
  }
  card('shop-qr',origin+'/menu.html?utm_source=shop-qr#tabs','Scan for the menu',
    'Order here and pay at the counter.','A swirl, a slice, or both?')
  const link=process.env.GOOGLE_REVIEW_URL?.trim()
  if(link){
    const review=new URL(link)
    if(review.protocol!=='https:' || review.username || review.password ||
      !['g.page','maps.app.goo.gl','search.google.com','www.google.com'].includes(review.hostname))
      throw Error('Use the Google Business Profile review link')
    card('review-qr',review.href,'How was your visit?', 'Scan to leave a review on Google.', 'Share your experience')
  }
}
