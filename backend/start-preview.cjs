const {spawn}=require('node:child_process')
const run=(file,port,live=false)=>spawn(process.execPath,[...(live?['--use-env-proxy','--use-system-ca','--env-file=.env.local']:[]),...(file==='connected.cjs'?['--env-file=.env.pickup']:[]),file],{stdio:'inherit',env:{...process.env,PORT:String(port)}})
const children=[run('live.cjs',3031,true),run('pickup-preview.cjs',3022),run('connected.cjs',3000,true)]
function close(){for(const child of children)child.kill()}
process.on('SIGTERM',close)
process.on('SIGINT',close)
for(const child of children)child.once('exit',close)
