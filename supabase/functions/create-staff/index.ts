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
  const auth=req.headers.get('authorization')
  if(!auth?.startsWith('Bearer ')) return reply(401,'Sign in again.')
  const base=Deno.env.get('SUPABASE_URL')!
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const caller={apikey:Deno.env.get('SUPABASE_ANON_KEY')!,Authorization:auth,'Content-Type':'application/json'}
  const role=(action:string,target:string)=>fetch(base+'/rest/v1/rpc/softyen_team',{
    method:'POST',headers:caller,body:JSON.stringify({action,target})})
  let created=false
  try{
    const user=await fetch(base+'/auth/v1/user',{headers:caller})
    if(!user.ok) return reply(401,'Sign in again.')
    const owner=await user.json()
    if(!(await role('list','')).ok) return reply(403,'Owner access required.')
    const {password,accountRole='staff',ownerPassword,resetId}=await req.json()
    if(accountRole!=='owner' && accountRole!=='staff') return reply(400,'Invalid role.')
    if(
       typeof password!=='string'||Array.from(password).length<8||Array.from(password).length>12||!/[\p{P}\p{S}]/u.test(password)) return reply(400,'Use a password with 8–12 characters including a special symbol such as !, @ or #.')
    if(typeof ownerPassword!=='string'||!ownerPassword||!owner.email)return reply(403,'Enter your current owner password.')
    const check=await fetch(base+'/auth/v1/token?grant_type=password',{
      method:'POST',headers:{apikey:caller.apikey,'Content-Type':'application/json'},
      body:JSON.stringify({email:owner.email,password:ownerPassword})})
    if(!check.ok)return reply(403,'Owner verification failed.')
    const verified=await check.json()
    if(verified.user?.id!==owner.id)return reply(403,'Owner verification failed.')
    await fetch(base+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:caller.apikey,Authorization:'Bearer '+verified.access_token}})
    if(resetId){
      const directory=await role('directory','')
      if(!directory.ok||!(await directory.json()).some((m:{id:string,role:string})=>m.id===resetId&&(m.role==='staff'||m.role==='owner')))return reply(403,'Select an active owner or staff account.')
      const update=await fetch(base+'/auth/v1/admin/users/'+encodeURIComponent(resetId),{
        method:'PUT',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
        body:JSON.stringify({password})})
      return update.ok?reply(200,'Updated'):reply(422,'Password update failed.')
    }
    const email=crypto.randomUUID()+'@staff.softyen.invalid'
    const result=await fetch(base+'/auth/v1/admin/users',{
      method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({email,password,email_confirm:true,app_metadata:{created_by:owner.id,initial_role:accountRole}})
    })
    if(!result.ok) return reply(422,'Could not create the login. Check the password.')
    created=true
    const member=await result.json()
    if(member.email===email && member.id && (await (accountRole==='owner'?role('provision_owner',member.id):role('add',email))).ok) return Response.json({id:member.id},{status:201,headers})
  }catch{
    if(!created) return reply(503,'Could not confirm creation. Refresh the staff list before retrying.')
  }
  return reply(409,'Login created but access could not be confirmed. Refresh the staff list and contact the administrator if missing.')
})
