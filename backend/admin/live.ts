export const url=process.env.SOFTYEN_URL
const apikey=process.env.SOFTYEN_KEY!
async function post(path:string,body:object,token?:string){
 const headers:Record<string,string>={apikey,'Content-Type':'application/json'}
 if(token)headers.Authorization='Bearer '+token
 const response=await fetch(url+path,{method:'POST',headers,body:JSON.stringify(body),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(12000)})
 if(response.status===409)throw Error('conflict');if(!response.ok)throw Error('Request failed')
 return response
}
export async function signInOwner(credentials:object){
 const result=await (await post('/auth/v1/token?grant_type=password',credentials)).json()
 if(!result.access_token)throw Error()
 return result.access_token as string
}
export async function dashboard(token:string){
 return (await post('/rest/v1/rpc/softyen_team',{action:'orders',target:''},token)).json()
}
export async function logout(token:string){
 try{if(url)await post('/auth/v1/logout?scope=local',{},token)}finally{location.reload()}
}

export async function manageOrder(token:string,order_id:string,operation:string){
 return (await post('/rest/v1/rpc/manage_softyen_order',{order_id,operation},token)).json()
}
import type {Entry,Snapshot} from '../menu'
export async function readMenu(token:string):Promise<Snapshot>{
 return (await post('/rest/v1/rpc/softyen_menu',{},token)).json()
}
export async function publishMenu(token:string,expected:number,products:Entry[]):Promise<number>{
 return (await post('/rest/v1/rpc/publish_softyen_menu',{expected,products},token)).json()
}
export async function team(token:string,action:string,target:string):Promise<{id:string,email:string,role:string,self:boolean}[]>{
 if(action==='remove')await post('/rest/v1/rpc/softyen_team',{action,target},token)
 return (await post('/rest/v1/rpc/softyen_team',{action:'directory',target:''},token)).json()
}

export const staffDomain='@staff.softyen.invalid'
export async function createAccount(token:string,username:string,password:string,accountRole:string){
 const response=await fetch(url+'/functions/v1/create-staff',{
  method:'POST',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(20000),
  headers:{apikey,Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({username,password,accountRole})
 })
 if(response.status===201)return ''
 if(response.status===409)return 'Login created but access could not be confirmed. Refresh the staff list.'
 return (await response.json()).message||'Could not confirm creation. Refresh the list.'
}
