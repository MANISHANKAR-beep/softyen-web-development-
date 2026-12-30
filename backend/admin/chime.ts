let audio:AudioContext|undefined
const isRunning=()=>audio?.state==='running'
export async function unlock(){
 if(!window.AudioContext)return false
 if(!audio||audio.state==='closed'){
  audio=new AudioContext({latencyHint:'interactive'})
  nextTone=0
 }
 if(isRunning())return true
 // Autoplay policies may leave resume pending until the next gesture.
 await Promise.race([audio.resume(),new Promise(resolve=>setTimeout(resolve,800))])
 return audio.state==='running'
}
export async function ting(count=1){
 if(!await unlock()||!audio)return false
 for(let i=0;i<count;i++){
 const t=Math.max(audio.currentTime+.015,nextTone)
 nextTone=t+.45
 for(const [pitch,level,length] of [[1620,.87,.55],[3630,.075,.065]]){
  const tone=audio.createOscillator(),gain=audio.createGain()
  tone.frequency.value=pitch
  gain.gain.setValueAtTime(0,t)
  gain.gain.linearRampToValueAtTime(level,t+.002)
  if(pitch===1620)gain.gain.exponentialRampToValueAtTime(.39,t+.095)
  gain.gain.exponentialRampToValueAtTime(.0001,t+length)
  tone.connect(gain).connect(audio.destination)
  tone.start(t);tone.stop(t+length)
 }
 }
 return true
}

// Polling and push can report the same order on several windows.
let nextTone=0

export function watchAudio(){
 const resume=()=>{if(audio?.state!=='running')void unlock().catch(()=>{})}
 const visible=()=>{if(!document.hidden&&audio)resume()}
 const gestures=['pointerup','keydown','click']
 gestures.forEach(type=>window.addEventListener(type,resume))
 document.addEventListener('visibilitychange',visible)
 window.addEventListener('pageshow',visible)
 return ()=>{
  gestures.forEach(type=>window.removeEventListener(type,resume))
  document.removeEventListener('visibilitychange',visible)
  window.removeEventListener('pageshow',visible)
 }
}
export async function ringOrders(ids:string[]){
 if(!ids.length||!await unlock())return false
 const play=async()=>{
  const key='softyen-rung-orders'
  let recent:string[]=[]
  try{recent=JSON.parse(localStorage.getItem(key)||'[]')}catch{}
  const fresh=[...new Set(ids)].filter(id=>!recent.includes(id))
  if(!fresh.length)return true
  if(audio?.state!=='running'||!await ting(fresh.length))return false
  try{localStorage.setItem(key,JSON.stringify([...recent,...fresh].slice(-256)))}catch{}
  return true
 }
 return navigator.locks?navigator.locks.request('softyen-order-tone',play):play()
}
