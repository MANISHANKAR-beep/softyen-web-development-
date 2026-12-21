export type Entry={groupId:string,name:string,size:number,price:number,available:boolean}
export type Snapshot={revision:number,entries?:Entry[]}
export type Group={id:string,title:string,tab?:string,fixed?:boolean,items:[string,number,(number|string)?][]}
export type Catalog={MENU:Group[],CAKES:Group[],TABS:[string,string][]}
export function seed(c:Catalog):Entry[]{
 const list:Entry[]=[]
 for(const g of [...c.MENU,...c.CAKES])for(const [name,a,b] of g.items){
  function add(size:number,price:number){if(price)list.push({groupId:g.id,name,size,price,available:true})}
  if(g.tab)add(0,a)
  else if(g.fixed)add(250,a)
  else {add(500,a);add(1000,Number(b))}
 }
 return list
}
export function renderCatalog(c:Catalog,entries:Entry[]){
 function render(g:Group):Group{
  const items:Group['items']=[]
  for(const e of entries){
   if(!e.available||e.groupId!==g.id)continue
   if(g.tab){
    const note=g.items.find(i=>i[0]===e.name)?.[2]
    items.push(note?[e.name,e.price,note]:[e.name,e.price])
   }else{
    let row=items.find(i=>i[0]===e.name)
    if(!row){row=[e.name,0,0];items.push(row)}
    row[e.size===1000?2:1]=e.price
   }
  }
  return {...g,items}
 }
 return {MENU:c.MENU.map(render),CAKES:c.CAKES.map(render).filter(g=>g.items.length)}
}
