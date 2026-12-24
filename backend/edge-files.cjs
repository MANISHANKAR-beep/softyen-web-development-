const fs=require('fs')
const main=fs.readFileSync('backend/main.ts','utf8')
const pricing=`import {randomUUID,createHash} from 'node:crypto'
import {z} from 'npm:zod@4.6.7'
export class BadRequestException extends Error {}
export class ConflictException extends Error {}
export const site:any={}
const window=site
${fs.readFileSync('data.js','utf8')}
${main.slice(main.indexOf('const line ='),main.indexOf('export async function start'))}`
process.stdout.write(JSON.stringify(['index.ts','push.ts','menu.ts','pricing.ts'].map(name=>({name,content:name==='pricing.ts'?pricing:fs.readFileSync(name==='menu.ts'?'backend/menu.ts':'supabase/functions/pickup/'+name,'utf8')}))))
