import {renderCatalog} from './menu'
import {measure,visitHeader} from './visits'
window.softyenMetrics={measure,visitHeader}
measure('view')
async function start(){
  try {
    const response=await fetch(process.env.SOFTYEN_URL+'/rest/v1/rpc/softyen_menu',{
      method:'POST',headers:{apikey:process.env.SOFTYEN_KEY,'Content-Type':'application/json'},
      body:'{}',cache:'no-store',signal:AbortSignal.timeout(5000)
    })
    if(!response.ok)throw Error()
    const {entries,revision}=await response.json()
    if(entries)Object.assign(window,renderCatalog(window,entries),{revision})
  }catch{
    document.body.prepend('Showing the saved menu. Prices and availability will be checked at checkout.')
  }
  require('../app.js')
}
start()
