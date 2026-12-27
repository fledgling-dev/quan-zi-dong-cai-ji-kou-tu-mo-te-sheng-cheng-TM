const path=require('node:path')
module.exports=(name,data)=>{
 const file=path.basename(name)
 const client=['mt-sync-1932x.js','0h-by_nbduwd2.js'].includes(file)
 if(!client&&!file.startsWith('_0cy8rso'))return data
 let s=data.toString()
 function patch(a,b){
  if(!s.includes(a))throw Error('Missing '+file+' hook '+a)
  s=s.replace(a,()=>b)
 }
 if(!client){
  patch('const mtReadImage=u.r;',`const mtReadImage=u.r,mtRequire=process.getBuiltinModule('module').createRequire(process.cwd()+'/server.js'),mtCodes=mtRequire('./mt-codes.cjs');`)
  patch('let A=new Set;for(let e of T.filter',`if(l.legacyCodes!==true){try{
   const db=(0,r.r)(),bridge=mtRequire('./mt-gallery-bridge.cjs')(()=>db,false)
   await mtCodes.prepare(db,T,$,bridge.numbers)
  }catch(err){return t.NextResponse.json({error:'统一编号校验失败 · '+err.message},{status:400})}}
  let A=new Set;for(let e of T.filter`)
  patch('let r=f(e.product,e.garment.id)','let r=e.code||f(e.product,e.garment.id)')
  patch('product:n,garment:a,variants:s,titleOverride:l','code:mtCode,product:n,garment:a,variants:s,titleOverride:l')
  patch('let e=f(n,a.id)','let e=mtCode||f(n,a.id)')
  patch('f[26]=t.sensitive','mtCode&&(f[25]=mtCodes.sku(mtCode,n.color,r)),f[26]=t.sensitive')
  patch('let i=f(r.product,r.garment.id)','let i=r.code||f(r.product,r.garment.id)')
 }else{
  patch('{id:"titles",label:"标题库"},','')
  patch('id:"batchTitle",label:"批量英文标题"','id:"batchTitle",label:"标题管理"')
  patch('"titles"===e&&(0,c.jsx)(ra,{}),','')
  patch('function rN({selectedIds:',`function mtTitleManager(props){
   const [tab,setTab]=(0,u.useState)("batch"),[opened,openBank]=(0,u.useState)(false),job=rg()
   const buttons=[["batch","批量生成"],["bank","关键词与规则"]]
   return (0,c.jsxs)("section",{className:"space-y-4",children:[
    (0,c.jsxs)("div",{className:"flex flex-wrap items-center gap-2",children:[
     ...buttons.map(([key,label])=>(0,c.jsx)(tR,{type:"button",size:"sm",variant:tab===key?"default":"outline","aria-pressed":tab===key,onClick:()=>{if(key==="bank")openBank(true);setTab(key)},children:label},key)),
     (0,c.jsx)("span",{className:"text-xs text-muted-foreground",children:job.running?"正在生成 · "+job.items.filter(x=>!["queued","running"].includes(x.status)).length+" / "+job.items.length:tab==="batch"?"生成、筛选和复核标题":"保存后用于后续生成，已有标题保持不变"})
    ]}),
    (0,c.jsx)("div",{hidden:tab!=="batch",children:(0,c.jsx)(rN,props)}),
    opened&&(0,c.jsx)("div",{hidden:tab!=="bank",children:(0,c.jsx)(ra,{})})
   ]})
  }function rN({selectedIds:`)
  patch('"batchTitle"===e&&(0,c.jsx)(rN,','"batchTitle"===e&&(0,c.jsx)(mtTitleManager,')
  patch('批量英文标题（已选 ','生成标题（已选 ')
  patch('标题是否写颜色可在标题库选择','标题是否写颜色可在标题管理中选择')
  patch('children:"新版模板使用人民币供货价',`children:"新版模板使用人民币供货价`)
  patch('请核实产地和商品属性。"}),',`请核实产地和商品属性。"}),(0,c.jsxs)("label",{className:"flex flex-wrap items-center gap-2 text-sm",children:["商品编号",(0,c.jsxs)("select",{className:"rounded border bg-background p-2",value:o.legacyCodes?"legacy":"gallery",disabled:r,onChange:e=>u("legacyCodes",e.target.value==="legacy"),children:[(0,c.jsx)("option",{value:"gallery",children:"图库统一编号（推荐）"}),(0,c.jsx)("option",{value:"legacy",children:"本机旧编号（仅补传旧商品）"})]}),(0,c.jsx)("span",{className:"text-xs text-muted-foreground",children:o.legacyCodes?"仅限原设备、原商品及原颜色尺码顺序。请核对旧表。":"按图库编号及款式生成，导出前联网核对。临时编号请先同步。"})]}),`)
 }
 return Buffer.from(s)
}
