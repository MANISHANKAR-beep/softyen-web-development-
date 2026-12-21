import {ForbiddenException} from '@nestjs/common'
import {z} from 'zod'

export type Accounts = {
 signIn:(input:unknown)=>Promise<{token:string}>,
 role:(token:string)=>Promise<'owner'|'staff'|undefined>
}
export function supabase(env:NodeJS.ProcessEnv):Accounts {
 const url=z.url({protocol:/^https$/}).parse(env.SUPABASE_URL)
 const apikey=z.string().min(1).parse(env.SUPABASE_PUBLISHABLE_KEY)
 const owner=z.uuid().parse(env.OWNER_USER_ID)
 const staff=new Set((env.STAFF_USER_IDS||'').split(',').filter(Boolean).map(id=>z.uuid().parse(id.trim())))
 if(staff.has(owner)) throw Error('Owner cannot also be staff')
 async function role(token:string){
  if(!token)return
  const result=await fetch(new URL('/auth/v1/user',url),{headers:{apikey,Authorization:'Bearer '+token},signal:AbortSignal.timeout(6000)})
  if(!result.ok)return
  const {id}=await result.json()
  return id===owner?'owner' as const:staff.has(id)?'staff' as const:undefined
 }
 return {role,async signIn(input){
  const data=z.strictObject({email:z.email(),password:z.string().min(1).max(256)}).safeParse(input)
  if(!data.success)throw new ForbiddenException()
  const result=await fetch(new URL('/auth/v1/token?grant_type=password',url),{
   method:'POST',headers:{apikey,'Content-Type':'application/json'},body:JSON.stringify(data.data),signal:AbortSignal.timeout(8000)})
  if(!result.ok)throw new ForbiddenException()
  const {access_token:token}=await result.json()
  if(!await role(token))throw new ForbiddenException()
  return {token}
 }}
}
