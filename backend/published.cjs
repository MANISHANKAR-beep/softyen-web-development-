const {renderCatalog,seed}=require('./dist/menu')
const site={}
require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../data.js'),'utf8'),{window:site})
module.exports=async function published(){
 const response=await fetch(process.env.SUPABASE_URL+'/rest/v1/rpc/softyen_menu',{method:'POST',headers:{apikey:process.env.SUPABASE_PUBLISHABLE_KEY,'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(9000)})
 if(!response.ok)throw Error('Menu unavailable')
 const {entries,revision}=await response.json()
 if(!Number.isInteger(revision)||revision&&!Array.isArray(entries))throw Error('Invalid menu')
 return {...site,...renderCatalog(site,entries??seed(site)),revision}
}
