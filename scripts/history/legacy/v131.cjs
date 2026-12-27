module.exports=(name,data)=>{
 const client=['mt-sync-1932x.js','0h-by_nbduwd2.js'].includes(name)
 if(!client&&!name.startsWith('_0cy8rso'))return data
 let s=data.toString()
 function patch(a,b){
  if(!s.includes(a))throw Error('Missing export hook '+a)
  s=s.replace(a,()=>b)
 }
 if(!client){
  patch('let s,l=await e.json().catch(()=>({})),o=e.headers',`let s,l=await e.json().catch(()=>({}));const mtPub=mtRequire('./mt-export.cjs')
   if(l.mtStep){try{return t.NextResponse.json(await mtPub.step(l.mtStep))}catch(err){return t.NextResponse.json({error:err.message},{status:400})}}
   let o=e.headers`)
  patch("if(l.plan)return t.NextResponse.json({pending:[]});let P=0;try{s=await process.getBuiltinModule('module').createRequire(process.cwd()+'/mt-export.cjs')(process.cwd()+'/mt-export.cjs')(T.flatMap(row=>row.variants.map(v=>v.rel)))}",
  `if(l.plan)return t.NextResponse.json(mtPub.plan(T));let P=0;try{const result=await mtPub.finish(T,l.mtJob,notes);P=result.failed;s=result.get}`)
  patch('成品图发布失败，已取消导出，请检查 MT 图库和公网连接。','成品图发布未完成 · ')
 }else{
  const start=s.indexOf('async function a1(e){let t=await fetch("/api/export/temu"'),end=s.indexOf('function a2(e)',start)
  if(start<0||end<start)throw Error('找不到上传流程')
  patch(s.slice(start,end),`async function a1(e){
   async function call(body){
    const res=await fetch("/api/export/temu",{method:"POST",headers:{"content-type":"application/json"},body})
    const value=await res.json()
    if(!res.ok||value.error)throw Error(value.error||"图库请求失败")
    return value
   }
   aZ({message:"正在核对商品编号和审核结果…"})
   const {id,total}=await call(aY(e,{plan:true}))
   if(!id)throw Error("未取得上传任务，请重启客户端")
   let state={done:0,uploaded:0,reused:0,failed:0}
   while(state.done<total){
    aZ({message:"正在检查并补传成品图 "+state.done+"/"+total+" · 复用 "+state.reused+" · 补传 "+state.uploaded+" · 失败 "+state.failed,progress:{done:state.done,total}})
    state=await call(JSON.stringify({mtStep:id}))
   }
   aZ({mtErrors:state.details||[],mtSummary:"复用 "+state.reused+" 张，补传 "+state.uploaded+" 张"})
   return id
  }`)
  patch('aZ({busy:!0,message:null,progress:null}),window.addEventListener("beforeunload",a2)','aZ({busy:!0,message:null,progress:null,mtErrors:[],mtSummary:""}),window.addEventListener("beforeunload",a2)')
  patch('await a1(e),aZ({message:"正在打包表格和图片…"', 'const mtJob=await a1(e);aZ({message:"正在打包表格和图片…"')
  patch('body:aY(e)});if(!a.ok)','body:aY(e,{mtJob})});if(!a.ok)')
  patch('open:a,busy:r,message:s,progress:l,garments:n','open:a,busy:r,message:s,progress:l,mtErrors:mtErr=[],mtSummary:mtSum,garments:n')
  patch('children:r?"正在导出…":"下载 zip（表格 + 图片）"}),s&&',`children:r?"正在导出…":"下载 zip（表格 + 图片）"}),
   !r&&mtSum&&(0,c.jsx)("span",{className:"text-sm",children:mtSum}),
   !r&&mtErr.length>0&&(0,c.jsxs)("details",{className:"w-full text-sm",children:[
    (0,c.jsx)("summary",{className:"cursor-pointer text-red-500",children:"查看失败明细（"+mtErr.length+" 张）"}),
    (0,c.jsx)("div",{className:"max-h-48 overflow-auto break-all",children:mtErr.map(item=>(0,c.jsx)("p",{children:item.message},item.rel))}),
    (0,c.jsx)(tR,{type:"button",size:"sm",onClick:()=>a3([...new Set(mtErr.flatMap(x=>x.ids))]),children:"重新导出失败商品（包含所选款式）"})
   ]}),s&&`)
 }
 return Buffer.from(s)
}
