import 'reflect-metadata'
import {Accounts,supabase} from './accounts'
import {Pool} from 'pg'
import {Controller, Module, Get, Post, Body, Headers, BadRequestException, ForbiddenException, ConflictException, Header} from '@nestjs/common'
import {NestFactory} from '@nestjs/core'
import {PGlite} from '@electric-sql/pglite'
import {randomUUID,createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {runInNewContext} from 'node:vm'
import {z} from 'zod'

type Price = [string,number,number]
type Group = {id:string,fixed?:boolean,items:Price[]}
const site = {} as {MENU:Group[],CAKES:Group[],EXTRAS:Price[]}
runInNewContext(readFileSync(join(__dirname,'../../data.js'),'utf8'),{window:site})
const line = z.strictObject({
  id:z.string().max(150), quantity:z.int().min(1).max(50),
  message:z.string().max(100).optional(),instructions:z.string().max(200).optional(),
  grams:z.int().positive().max(10000).optional(),
  extras:z.array(z.string().max(50)).max(5).default([])
})
const checkout = z.strictObject({
  name:z.string().trim().min(1).max(60),note:z.string().trim().max(500).optional(),expectedPaise:z.int().positive().optional(),
  phone:z.string().regex(/^[6-9]\d{9}$/),
  payment:z.literal('at_pickup'), pickupMethod:z.enum(['cash','upi','card']).optional(),
  pickup:z.iso.datetime({offset:true}).optional(),
  items:z.array(line).min(1).max(50)
})
function price(item:z.infer<typeof line>,pickup?:string,menu=site){
  const {id,grams,extras,quantity}=item
  let unit=menu.MENU.find(g=>id.startsWith(g.id+'|'))?.items.find(r=>r[0]===id.split('|')[1]&&id.split('|').length===2)?.[1]
  if(unit!==undefined){
    if(grams || extras.length) throw new BadRequestException('Cake options only')
  }else{
    const group=menu.CAKES.find(g=>id.startsWith(g.id+'|'))
    const row=group?.items.find(r=>group.id+'|'+r[0]===id)
    if(!group || !row || !pickup || !grams) throw new BadRequestException('Check item, weight and pickup time')
    if(group.fixed ? grams!==250 : grams%500!==0 || (grams===500 ? !row[1] : !row[2]))
      throw new BadRequestException('Unavailable size')
    unit=grams<=500 ? row[1] : Math.round(grams*row[2]/1000)
    for(const name of new Set(extras)){
      const extra=site.EXTRAS.find(r=>r[0]===name)
      if(!extra || extras.indexOf(name)!==extras.lastIndexOf(name)) throw new BadRequestException('Invalid extra')
      unit+=extra[grams<=500?1:2]
    }
  }
  if(!Number.isSafeInteger(unit)||unit<=0) throw new BadRequestException('Unavailable')
  return {...item,totalPaise:unit*quantity*100}
}
const hash=(s:string)=>createHash('sha256').update(s).digest('hex')

export {checkout,hash}
export function buildReceipt(data:z.infer<typeof checkout>,menu=site){
      if(data.pickup && !(Date.parse(data.pickup)>Date.now())) throw new BadRequestException('Choose a future pickup')
      const items=data.items.map(i=>price(i,data.pickup,menu))
      const receipt={...data,id:randomUUID(),items,totalPaise:items.reduce((sum,i)=>sum+i.totalPaise,0),status:'confirmed',...(data.pickupMethod?{payment:data.pickupMethod,paymentStatus:'paid',paymentBasis:'customer_choice',paidAt:new Date().toISOString()}:{paymentStatus:'unpaid'})}
      if(data.expectedPaise!==undefined && data.expectedPaise!==receipt.totalPaise) throw new ConflictException("Menu prices have changed. Refresh and rebuild your cart.")
      return receipt
}

export async function start(port:number,staff?:string,owner?:string, directory?:string, accounts?:Accounts, postgres?:string){
  if(staff && staff===owner) throw Error('Use distinct credentials')
  const local=postgres?undefined:new PGlite(directory)
  const pool=postgres?new Pool({connectionString:postgres,max:4,ssl:{rejectUnauthorized:true}}):undefined
  const db={
    query<T extends object>(sql:string,args:unknown[]=[]){
      return pool?pool.query<T>(sql,args):local!.query<T>(sql,args)
    },
    close(){return pool?pool.end():local!.close()}
  }
  if(pool)await db.query('SELECT id FROM softyen.orders LIMIT 0')
  else await local!.exec('CREATE TABLE IF NOT EXISTS orders (id uuid PRIMARY KEY, request_key text UNIQUE, fingerprint text, receipt jsonb, created_at timestamptz DEFAULT now())')
  const table=pool?'softyen.orders':'orders'
  async function authorize(auth:string,ownerOnly=false){
    if(accounts){
      const role=await accounts.role(auth?.startsWith('Bearer ')?auth.slice(7):'')
      if(role==='owner'||(!ownerOnly&&role==='staff'))return
      throw new ForbiddenException()
    }
    if(owner && owner.length>=32 && auth==='Bearer '+owner) return
    if(!ownerOnly && staff && staff.length>=32 && auth==='Bearer '+staff) return
    throw new ForbiddenException()
  }
  @Controller('api/v1')
  class Api {
    @Post('login') @Header('Cache-Control','no-store')
    async login(@Body() input:unknown){
      if(!accounts)throw new ForbiddenException()
      return accounts.signIn(input)
    }
    @Get('health') health(){return {ok:true}}
    @Post('orders')
    async order(@Body() body:unknown,@Headers('idempotency-key') key:string){
      const parsed=checkout.safeParse(body)
      if(!parsed.success || !z.uuidv4().safeParse(key).success) throw new BadRequestException('Invalid checkout or request key')
      const data=parsed.data
      const fingerprint=hash(JSON.stringify(data))
      const existing=async()=>{
        const result=await db.query<{receipt:object,fingerprint:string}>('SELECT receipt,fingerprint FROM '+table+' WHERE request_key=$1',[hash(key)])
        const saved=result.rows[0]
        if(saved && saved.fingerprint!==fingerprint) throw new ConflictException()
        return saved?.receipt
      }
      const previous=await existing()
      if(previous) return previous
      const receipt=buildReceipt(data)
      const result=await db.query('INSERT INTO ' +table+'(id,request_key,fingerprint,receipt) VALUES ($1,$2,$3,$4) ON CONFLICT(request_key) DO NOTHING RETURNING id',[receipt.id,hash(key),fingerprint,JSON.stringify(receipt)])
      return result.rows.length ? receipt : existing()
    }
    @Get('orders') @Header('Cache-Control','no-store')
    async history(@Headers('authorization') auth:string){
      await authorize(auth)
      return (await db.query('SELECT created_at,receipt FROM '+table+' ORDER BY created_at DESC')).rows
    }
    @Get('summary') @Header('Cache-Control','no-store')
    async summary(@Headers('authorization') auth:string){
      await authorize(auth,true)
      return (await db.query("SELECT count(*)::int AS orders,coalesce(sum((receipt->>'totalPaise')::int),0)::int AS unpaid_paise FROM "+table+" WHERE receipt->>'status'='confirmed' AND receipt->>'paymentStatus'='unpaid'")).rows[0]
    }
    async onModuleDestroy(){await db.close()}
  }
  @Module({controllers:[Api]}) class App{}
  const app=await NestFactory.create<import('@nestjs/platform-express').NestExpressApplication>(App,{logger:false})
  app.useStaticAssets(join(__dirname,'public'))
  await app.listen(port,'127.0.0.1')
  return app
}
if(require.main===module){
 const env=process.env
 if(env.SUPABASE_URL || env.DATABASE_URL){
   const postgres=z.string().min(1).parse(env.DATABASE_URL)
   if(new URL(postgres).search)throw Error('Use a PostgreSQL URL without query parameters')
   start(3100,undefined,undefined,undefined,supabase(env),postgres)
 }else start(3100,env.STAFF_TOKEN,env.OWNER_TOKEN,env.ORDER_DB)
}
