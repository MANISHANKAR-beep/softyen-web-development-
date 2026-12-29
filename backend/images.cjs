// Keep full-size originals for the lightbox. Only the build output has variants.
const fs = require('node:fs')
const sharp = require('sharp')
module.exports = async function responsiveImages(){
  // One shared asset for the badge and its preload. Keep the original in source.
  await sharp('photos/softyen-swirl.webp').resize({width:960,withoutEnlargement:true})
    .webp({quality:85}).toFile('dist/photos/softyen-swirl.webp')
  const gallery = 'photos/gallery/thumb'
  const sizes = '(max-width: 900px) 46vw, (max-width: 1200px) 31vw, 380px'
  fs.mkdirSync('dist/photos/small',{recursive:true})
  for(const file of fs.readdirSync(gallery).filter(f=>f.endsWith('.webp'))){
    await sharp(gallery+'/'+file).resize({width:360,withoutEnlargement:true})
      .webp({quality:80}).toFile('dist/photos/small/'+file)
  }
  const path='dist/galleria.html'
  const html=fs.readFileSync(path,'utf8').replace(/src="photos\/gallery\/thumb\/([^"]+\.webp)"/g,
    (src,file)=>src+' srcset="photos/small/'+file+' 360w, '+gallery+'/'+file+' 720w" sizes="'+sizes+'"')
  // Keep static photos inert until the current list (including removals) arrives.
  const optimized=html.includes('name="pickup-api"')?html
    .replace('<script src="galleria.js"></script>','')
    .replace('</head>','<script async src="galleria.js"></script></head>')
    .replace(/(<ul class="gallery" id="gallery">)([\s\S]*?)<\/ul>/,
      '<template id="gallery-source">$2</template>$1</ul>'):html
  fs.writeFileSync(path,optimized.replace('loading="lazy"','fetchpriority="high"'))
  for (const file of fs.readdirSync('photos').filter(f=>f.endsWith('.jpg'))){
    const source=sharp('photos/'+file).autoOrient()
    // Thumbnails use the same aspect ratio and object position as the original.
    for (const width of [160,560]){
      await source.clone().resize({width,withoutEnlargement:true}).webp({quality:80})
        .toFile('dist/photos/small/'+width+'-'+file.slice(0,-4)+'.webp')
    }
  }
  for(const page of ['index','about','menu']){
    const path='dist/'+page+'.html'
    const html=fs.readFileSync(path,'utf8').replace(/src="photos\/([^"/]+)\.jpg"/g,
      (src,file)=>src+' srcset="photos/small/560-'+file+'.webp 1x, photos/'+file+'.jpg 2x"')
    fs.writeFileSync(path,html.replace('id="menu-spot"', 'id="menu-spot" data-thumbs="photos/small/"'))
  }
}
