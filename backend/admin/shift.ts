import {post,url} from './live'
type Session={access_token:string,refresh_token:string,expires_at:number,loginId:string}
const key='sy-dashboard-session-v2'
let storage=typeof sessionStorage!=='undefined'&&sessionStorage.getItem(key)?sessionStorage:localStorage
function restore():Session|undefined{
 if(!url)return
 try{
  const saved=JSON.parse(storage.getItem(key)||'null')
  if(saved?.loginId&&saved.access_token&&saved.refresh_token&&saved.expires_at)return saved
 }catch{}
}
let shift=restore()
export const resumed=shift?.access_token
export const onShift=()=>!!shift
export function clearShift(){
 const old=shift
 shift=undefined
 try{if(old&&restore()?.loginId===old.loginId)storage.removeItem(key)}catch{}
}
function persist(session:Session){
 storage.setItem(key,JSON.stringify(session))
 shift=session
}
export function beginShift(session:Omit<Session,'loginId'>,remember=true){
 if(!session.refresh_token||!session.expires_at)throw Error('Missing renewable session')
 clearShift()
 storage=remember?localStorage:sessionStorage
 persist({access_token:session.access_token,refresh_token:session.refresh_token,expires_at:session.expires_at,loginId:crypto.randomUUID()})
}
export function watchSession(){
 function changed(event:StorageEvent){
  if((event.key===key||event.key===null)&&restore()?.loginId!==shift?.loginId)location.reload()
 }
 window.addEventListener('storage',changed)
 return ()=>window.removeEventListener('storage',changed)
}
let pending:Promise<string>|undefined
export async function currentToken(token:string){
 if(!shift)return token
 const id=shift.loginId
 async function renew(){
  const saved=restore()
  if(!saved||saved.loginId!==id||shift?.loginId!==id)throw Error('Sign in')
  if(saved.expires_at*1000>Date.now()+90000)return saved.access_token
  const next=await (await post('/auth/v1/token?grant_type=refresh_token',{refresh_token:saved.refresh_token})).json()
  if(restore()?.loginId!==id||shift?.loginId!==id||!next.access_token||!next.refresh_token||!next.expires_at)throw Error('Sign in')
  persist({access_token:next.access_token,refresh_token:next.refresh_token,expires_at:next.expires_at,loginId:id})
  return next.access_token as string
 }
 async function locked(){return navigator.locks?await navigator.locks.request(key,renew):renew()}
 if(!pending)pending=locked().finally(()=>{pending=undefined})
 return pending
}
