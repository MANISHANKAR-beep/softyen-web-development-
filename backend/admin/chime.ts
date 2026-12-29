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
 const t=audio.currentTime+i*.4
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
