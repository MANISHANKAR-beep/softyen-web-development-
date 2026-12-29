import {useEffect,useState} from 'react'
import {url} from './live'
import {Trash2} from 'lucide-react'

type Photo={file:string,title:string,category:string}
const table='/rest/v1/softyen_gallery'
const bucket='/storage/v1/object/softyen-gallery/'
const thumbnail=(file:string)=>file.replace('upload-','upload-thumb-')
const categories:Record<string,string>={classic:'Classics',kids:'Kids’ themes',baby:'Baby & firsts','kids baby':'Kids & baby'}
async function compress(file:File,limit:number){
 if(file.size>20*1024*1024)throw Error('Choose a file under 20 MB.')
 const img=await createImageBitmap(file).catch(()=>{throw Error('Choose a valid JPEG, PNG or WebP photo.')})
 const canvas=document.createElement('canvas')
 const ratio=Math.min(1,limit/Math.max(img.width,img.height))
 canvas.width=Math.round(img.width*ratio)
 canvas.height=Math.round(img.height*ratio)
 try{canvas.getContext('2d')!.drawImage(img,0,0,canvas.width,canvas.height)}finally{img.close()}
 for(const quality of [.86,.72,.55]){
  const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/webp',quality))
  if(blob?.type==='image/webp'&&blob.size<=1048576)return blob
 }
 throw Error('Try a smaller photo or a different browser.')
}
export function Galleria({token}:{token:string}){
 const [photos,set]=useState<Photo[]>([]),[busy,lock]=useState(false),[message,say]=useState('')
 async function request(path:string,method='GET',body?:Blob|object){
  const result=await fetch(url+path,{method,cache:'no-store',headers:{
   apikey:process.env.SOFTYEN_KEY!,Authorization:'Bearer '+token,
   'Content-Type':body instanceof Blob?'image/webp':'application/json',
   ...(path.startsWith(table)&&method!=='GET'?{Prefer:'return=representation'}:{})
  },body:body instanceof Blob?body:JSON.stringify(body)})
  if(!result.ok)throw Error('Could not save or load photos. Refresh and try again.')
  if(path.startsWith(table)){
   const rows:Photo[]=await result.json()
   if(method!=='GET'&&!rows.length)throw Error('Photo unavailable. Refresh the list.')
   return rows
  }
  return []
 }
 async function run(action:()=>Promise<void>){
  lock(true);say('')
  try{await action()}catch(e){say(e instanceof Error?e.message:'Please try again.')}finally{lock(false)}
 }
 const load=()=>run(async()=>set(await request(table+'?order=created_at.desc,file.asc')))
 useEffect(()=>{void load()},[token])
 async function removeFiles(file:string){
  await Promise.all([file,thumbnail(file)].map(name=>request(bucket+name,'DELETE')))
 }
 function upload(form:HTMLFormElement){
  const data=new FormData(form)
  const title=String(data.get('title')).trim()
  if(!title)return say('Enter a photo name.')
  void run(async()=>{
   const file='upload-'+crypto.randomUUID()+'.webp'
   const source=data.get('image') as File
   const blob=await compress(source,1440)
   const thumb=await compress(source,540)
   await request(bucket+file,'POST',blob)
   try{
    await request(bucket+thumbnail(file),'POST',thumb)
    const rows=await request(table,'POST',{file,title,category:data.get('category')})
    set(p=>[...rows,...p]);form.reset();say('Added '+title)
   }catch(error){
    await removeFiles(file).catch(()=>{})
    throw error
   }
  })
 }
 function change(photo:Photo,title?:string){
  if(title===undefined&&!confirm('Delete “'+photo.title+'” from Galleria?'))return
  void run(async()=>{
   const path=table+'?file=eq.'+encodeURIComponent(photo.file)
   if(title){
    await request(path,'PATCH',{title})
    set(p=>p.map(x=>x.file===photo.file?{...x,title}:x))
    say('Name saved.')
   }else{
    await request(path,'DELETE')
    set(p=>p.filter(x=>x.file!==photo.file))
    say('Removed '+photo.title)
    if(photo.file.startsWith('upload-'))await removeFiles(photo.file).catch(()=>say('Removed from Galleria. Storage cleanup failed.'))
   }
  })
 }
 return <div className="photoDesk">
  <section><h2>Add a photo</h2><p>Choose a JPEG, PNG or WebP up to 20 MB. Photos are resized automatically.</p>
   <form onSubmit={e=>{e.preventDefault();upload(e.currentTarget)}}>
    <label>Photo<input required type="file" name="image" accept="image/jpeg,image/png,image/webp"/></label>
    <label>Photo name<input required name="title" maxLength={80} placeholder="e.g. Mango cream cake"/></label>
    <label>Category<select name="category">{Object.entries(categories).map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
    <button disabled={busy}>Add photo</button>
   </form>
  </section>
  <div className="between"><h2>Photos ({photos.length})</h2><button className="link" disabled={busy} onClick={load}>Refresh</button></div>
  <div role="status">{busy?'Working…':message}</div>
  <div className="photoGrid">{photos.map(photo=><PhotoCard key={photo.file+':'+photo.title} {...{photo,busy,change}}/>)}</div>
 </div>
}
function PhotoCard({photo,busy,change}:{photo:Photo,busy:boolean,change:(p:Photo,title?:string)=>void}){
 const [name,edit]=useState(photo.title)
 return <article>
  <img src={photo.file.startsWith('upload-')?url+'/storage/v1/object/public/softyen-gallery/'+thumbnail(photo.file):'/photos/gallery/thumb/'+photo.file} alt={photo.title} loading="lazy"/>
  <small>{categories[photo.category]}</small>
  <label>Photo name<input maxLength={80} value={name} onChange={e=>edit(e.target.value)}/></label>
  <div className="between">
   <button disabled={busy||!name.trim()||name.trim()===photo.title} onClick={()=>change(photo,name.trim())}>Save name</button>
   <button className="remove" disabled={busy} aria-label={'Delete '+photo.title} onClick={()=>change(photo)}><Trash2 size={16}/> Delete</button>
  </div>
 </article>
}
