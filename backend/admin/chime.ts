let audio:AudioContext|undefined
export async function unlock(){
 if(!window.AudioContext)return false
 audio??=new AudioContext()
 await audio.resume()
 return audio.state==='running'
}
export async function ting(count=1){
 if(!await unlock()||!audio)return false
 for(let i=0;i<count;i++){
 const t=Math.max(audio.currentTime,nextTone)
 nextTone=t+.45
 for(const [pitch,level,length] of [[1620,.84,.55],[3630,.09,.065]]){
  const tone=audio.createOscillator(),gain=audio.createGain()
  tone.frequency.value=pitch
  gain.gain.setValueAtTime(0,t)
  gain.gain.linearRampToValueAtTime(level,t+.002)
  gain.gain.exponentialRampToValueAtTime(.0001,t+length)
  tone.connect(gain).connect(audio.destination)
  tone.start(t);tone.stop(t+length)
 }
 }
 return true
}

// Polling and push can report the same order on several windows.
let nextTone=0
export async function ringOrders(ids:string[]){
 if(!ids.length||audio?.state!=='running')return false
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
