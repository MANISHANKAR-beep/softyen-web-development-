const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store'
}
const reply = (status:number, message:string) => Response.json({message},{status,headers})
Deno.serve(async (req:Request)=>{
  if(req.method==='OPTIONS') return new Response(null,{headers})
  if(req.method!=='POST') return reply(405,'POST required')
  const base=Deno.env.get('SUPABASE_URL')!
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const denied=()=>reply(401,'Sign-in failed')
  try{
    const {username,password}=await req.json()
    if(typeof username!=='string'||!/^SY-(OWNER|STAFF)-[0-9]{2,18}$/i.test(username)||typeof password!=='string'||!password||password.length>1024)return denied()
    const attempt=async(success_id?:string)=>{
      const res=await fetch(base+'/rest/v1/rpc/softyen_login_attempt',{
        method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
        body:JSON.stringify({login:username,success_id})})
      if(!res.ok) throw Error()
      return res.json()
    }
    const account=await attempt()
    if(!account?.email)return denied()
    const res=await fetch(base+'/auth/v1/token?grant_type=password',{
      method:'POST',headers:{apikey:Deno.env.get('SUPABASE_ANON_KEY')!,'Content-Type':'application/json'},
      body:JSON.stringify({email:account.email,password})})
    if(!res.ok)return denied()
    const session=await res.json()
    if(!session.access_token||session.user?.id!==account.id||await attempt(account.id)!==true)return denied()
    return Response.json({access_token:session.access_token,...(account.role==='staff'?{refresh_token:session.refresh_token,expires_at:session.expires_at}:{})},{headers})
  }catch{return reply(503,'Login unavailable')}
})
