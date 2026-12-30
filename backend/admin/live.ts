export const url=process.env.SOFTYEN_URL
const apikey=process.env.SOFTYEN_KEY!
export async function post(path:string,body:object,token?:string,mode?:string){
 const headers:Record<string,string>={apikey,'Content-Type':'application/json'}
 if(token)headers.Authorization='Bearer '+token
 if(mode)headers['x-softyen-mode']=mode
 const response=await fetch(url+path,{method:'POST',headers,body:JSON.stringify(body),cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(mode==='alerts'?30000:12000)})
 if(response.status===401||response.status===403||(path.startsWith('/auth/v1/token')&&response.status===400))throw Error('Sign in')
 if(response.status===409)throw Error('conflict');if(!response.ok)throw Error('Request failed')
 return response
}
export async function signInAccount(credentials:object){
 const result=await (await post('/functions/v1/dashboard-login',credentials)).json()
 if(!result.access_token)throw Error()
 return result
}
export async function dashboard(token:string,cursor?:{revision:number,role:string}){
 return (await post('/rest/v1/rpc/desk_updates',{since:cursor?.revision??null,previous_role:cursor?.role??null},token)).json()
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
export async function team(token:string,action:string,target:string):Promise<{id:string,username:string,role:string,self:boolean}[]>{
 if(action==='remove')await post('/rest/v1/rpc/softyen_team',{action,target},token)
 return (await post('/rest/v1/rpc/softyen_team',{action:'directory',target:''},token)).json()
}


export async function createAccount(token:string,ownerPassword:string,password:string,accountRole:string,resetId?:string){
 const response=await fetch(url+'/functions/v1/create-staff',{
  method:'POST',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(20000),
  headers:{apikey,Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({ownerPassword,password,accountRole,resetId})
 })
 if(response.ok)return (await response.json()).id as string|undefined

 throw Error((await response.json()).message||'Could not confirm the change.')
}

export async function collectPayment(token:string,order_id:string,method:string){
 return (await post('/rest/v1/rpc/collect_softyen_payment',{order_id,method},token)).json()
}

export async function correctPayment(token:string,order_id:string,previous_method:string,method:string){
 return (await post('/rest/v1/rpc/correct_softyen_payment',{order_id,previous_method,method},token)).json()
}
