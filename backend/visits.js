// First-party, coarse reporting. No raw URLs, query strings, item names,
// cart contents, account details or browser fingerprints are sent.
const labels={index:'Home',menu:'Menu',cakes:'Cakes',galleria:'Galleria',about:'About',contact:'Contact'}
const page=labels[location.pathname.split('/').pop().split('.')[0]||'index']
const api=document.querySelector('meta[name="pickup-api"][data-key]')
const storage='softyen-insights-v1'

function channel(){
  const tag=new URLSearchParams(location.search).get('utm_source')?.toLowerCase()
  if(tag==='shop-qr' && page==='Menu')return 'Shop QR'
  if(['instagram','ig','facebook','fb','whatsapp','wa','google','bing'].includes(tag)){
    return ({instagram:'Instagram',ig:'Instagram',facebook:'Facebook',fb:'Facebook',wa:'WhatsApp',whatsapp:'WhatsApp'})[tag]||'Search'
  }
  if(!document.referrer)return 'Direct'
  const host=new URL(document.referrer).hostname
  if(host===location.hostname)return 'Direct'
  if(/(^|\.)instagram\.com$/.test(host))return 'Instagram'
  if(/(^|\.)facebook\.com$/.test(host))return 'Facebook'
  if(/(^|\.)(whatsapp\.com|wa\.me)$/.test(host))return 'WhatsApp'
  return /(^|\.)(google\.[a-z.]+|bing\.com|duckduckgo\.com|yahoo\.com)$/.test(host)?'Search':'Referral'
}
function session(){
  if(!api||!page||navigator.globalPrivacyControl||navigator.doNotTrack==='1'||navigator.webdriver)return
  const now=Date.now(),day=Math.floor((now+19800000)/86400000)
  let state
  try{state=JSON.parse(localStorage.getItem(storage))}catch{}
  if(!state?.browser || !(state.expires>now))state={browser:crypto.randomUUID(),expires:now+90*86400000}
  const source=channel()
  const qrEntry = source==='Shop QR' && state.source!=='Shop QR'
  if(qrEntry||!state.visit||state.day!==day||now-state.last>=1800000){
    const ua=navigator.userAgent
    const tablet=/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
    Object.assign(state,{visit:crypto.randomUUID(),day,source,device:tablet?'Tablet':/Mobi|iPhone/i.test(ua)?'Phone':'Desktop'})
  }
  state.last=now
  localStorage.setItem(storage,JSON.stringify(state))
  return state
}
export function measure(kind){
  try{
    const s=session()
    if(!s)return
    const body=JSON.stringify({event_id:crypto.randomUUID(),visit_id:s.visit,browser_id:s.browser,
      event_kind:kind,page_name:page,device_type:s.device,source_name:s.source})
    void fetch(api.content,{method:'POST',body,credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,
      headers:{'Content-Type':'application/json',apikey:api.dataset.key,'X-Softyen-Mode':'measure'}}).catch(()=>{})
    return s.visit
  }catch{ /* Analytics must never prevent an order. */ }
}
export function visitHeader(){
  try{
    const last=JSON.parse(localStorage.getItem(storage)||'null')
    const s=session()
    if(!s)return {}
    if(last?.visit!==s.visit)measure('checkout')
    return {'X-Softyen-Visit':s.visit}
  }catch{return {}}
}
