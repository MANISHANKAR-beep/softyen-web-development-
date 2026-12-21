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
    const {username,password,accountRole='staff'}=await req.json()
    if(accountRole!=='owner' && accountRole!=='staff') return reply(400,'Invalid role.')
    if(typeof username!=='string'||!/^[a-z][a-z0-9_-]{2,29}$/.test(username)||
       typeof password!=='string'||Array.from(password).length<8||Array.from(password).length>12||!/[\p{P}\p{S}]/u.test(password)) return reply(400,'Use a valid username and a password with 8–12 characters including a special symbol such as !, @ or #.')
    const email=username+'@staff.softyen.invalid'
    const result=await fetch(base+'/auth/v1/admin/users',{
      method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:JSON.stringify({email,password,email_confirm:true,app_metadata:{created_by:owner.id,initial_role:accountRole}})
    })
    if(!result.ok) return reply(422,'Username taken or password rejected. Check both and try again.')
    created=true
    const member=await result.json()
    if(member.email===email && member.id && (await (accountRole==='owner'?role('provision_owner',member.id):role('add',email))).ok) return reply(201,'Created')
  }catch{
    if(!created) return reply(503,'Could not confirm creation. Refresh the staff list before retrying.')
  }
  return reply(409,'Login created but access could not be confirmed. Refresh the staff list and contact the administrator if missing.')
})
