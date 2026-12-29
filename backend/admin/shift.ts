import {ist} from './report'
import {post,url} from './live'
type Session={access_token:string,refresh_token:string,expires_at:number}
const key='sy-staff-shift'
function restore(){
 if(!url)return
 try{
  const saved=JSON.parse(sessionStorage.getItem(key)||'null')
  if(saved?.day===ist(Date.now())&&saved?.refresh_token)return saved as Session & {day:string}
  sessionStorage.removeItem(key)
 }catch{}
}
let shift=restore()
export const resumed=shift?.access_token
export const onShift=()=>!!shift
export const expired=()=>!!shift&&shift.day!==ist(Date.now())
export function clearShift(){
 shift=undefined
 try{sessionStorage.removeItem(key)}catch{}
}
export function beginShift(session:Session){
 clearShift()
 if(!session.refresh_token)return
 shift={...session,day:ist(Date.now())}
 persist()
}
function persist(){
 try{sessionStorage.setItem(key,JSON.stringify(shift))}catch{}
}
let pending:Promise<string>|undefined
export async function currentToken(token:string){
 const previous=shift
 if(!previous)return token
 if(expired())throw Error('Sign in')
 if(previous.expires_at*1000>Date.now()+90000)return previous.access_token
 if(!pending)pending=(async()=>{
  const next=await (await post('/auth/v1/token?grant_type=refresh_token',{refresh_token:previous.refresh_token})).json()
  if(previous!==shift||expired()||!next.access_token||!next.refresh_token||!next.expires_at)throw Error('Sign in')
  shift={access_token:next.access_token,refresh_token:next.refresh_token,expires_at:next.expires_at,day:previous.day}
  persist()
  return next.access_token as string
 })().finally(()=>{pending=undefined})
 return pending
}
