const fs=require('node:fs')
module.exports=function(name,data){
 const file=require('node:path').basename(name)
 let s
 function patch(a,b){
  s??=data.toString()
  if(!s.includes(a))throw Error('Missing quality hook '+file+' '+a)
  s=s.replace(a,()=>b)
 }
 if(name==='server.js')patch("process.chdir(__dirname)","process.chdir(__dirname)\nglobalThis.mtQuality=require('./mt-quality.cjs')")
 if(file.startsWith('lib_compose_ts_')&&file.endsWith('.js')){
  patch('.sharpen({sigma:.7,m1:.8,m2:1.4}),{data:k', '.toColourspace("srgb"),{data:k')
  const original=data.toString(),start=original.indexOf('z=Buffer.from(v);for('),end=original.indexOf('let $=await (0,f.f)(z',start)
  if(start<0||end<start)throw Error(file)
  patch(original.slice(start,end),'z=Buffer.from(v);globalThis.mtQuality.blend(e.id,t,v,k,y.width,E,B,z);')
 }
 if(file.startsWith('lib_pipeline_ts_')&&file.endsWith('.js')){
  patch('用中文一句话描述印花图案的内容、主题、风格，例如：狼头剪影 + 复古字母，哥特摇滚风','必须以 [PASS] 加印花描述、[BLOCK] 加具体原因或 [REVIEW] 加复核原因开头')
  patch('design（中文印花描述）','design（审核标记和中文描述或原因）')
  patch('let c=await (0,a.r)(u.print_image)','let c=globalThis.mtQuality.bindPrint((0,t.r)(),e,await (0,a.r)(u.print_image))')
  patch('T=!l&&O?', 'qualityBytes=O?await (0,a.r)(O):null,T=O?')
  patch('.update(await (0,a.r)(O))','.update(qualityBytes)')
  patch('async function E(e){let i=await (0,a.r)(e);','async function E(e){let i=Buffer.isBuffer(e)?e:await (0,a.r)(e);')
  patch('j=q?null:e.print_image?await E(e.print_image):e.original_image?await E(e.original_image):null','j=qualityBytes?await E(qualityBytes):null')
  patch('q=l?.cachedDesign||I?.design','q=void 0')
  patch('l?.cachedDesign?', 'q?')
  patch('),L=`原标题', ')+globalThis.mtQuality.prompt+globalThis.mtQuality.reviewNote((0,t.r)(),e.id,T),L=`原标题')
  patch('if("relay"===(u=', 'globalThis.mtQuality.begin((0,t.r)(),e.id,T);if(!j||!T)throw Error("审核缺少图片");if("relay"===(u=')
  patch('T&&!I&&c.design.trim()', 'false&&T&&!I&&c.design.trim()')
  patch('return{...c,keywords:J,title:(0,w.S)(c.title,N.banned)}','return globalThis.mtQuality.audit((0,t.r)(),e,T,{...c,keywords:J,title:(0,w.S)(c.title,N.banned)})')
 }
 if(file.startsWith('_1m7l9935')&&file.endsWith('.js')){
  patch('async function c(e){','const readQuality=n.r;async function c(e){')
  for(const fn of ['c','p'])patch('async function '+fn+'(e){','async function '+fn+'(e){if(new URL(e.url).searchParams.has("quality"))return globalThis.mtQuality.api(e,(0,i.r)(),i.q,readQuality);')
  s=s.replaceAll('d?.design||R.design','R.design').replace('reusedDesign:!!d','reusedDesign:false')
 }
 if(file.startsWith('_0cy8rso')&&file.endsWith('.js')){
  patch('async function y(e){','const mtReadImage=u.r;async function y(e){')
  patch('"x-exported":String(k)','"x-mt-skips":encodeURIComponent(notes.slice(0,8).join("、")),"x-exported":String(k)')
  patch('SELECT title,title_zh FROM product_variant_titles','SELECT title,title_zh,keywords FROM product_variant_titles')
  patch('variantRequired:c})}}let A=new Set','variantRequired:c,kw:u?.keywords})}}const notes=[],denied=await globalThis.mtQuality.filter((0,r.r)(),T,mtReadImage,notes);if(denied&&!T.some(row=>row.variants.length))return t.NextResponse.json({error:denied+" 个款式未导出 · "+notes.slice(0,12).join("、")},{status:400});let A=new Set')
 }
 if(['mt-sync-1932x.js','0h-by_nbduwd2.js'].includes(file)){
  patch('个款式没有对应颜色的模特图已跳过','个款式已跳过 ${decodeURIComponent(a.headers.get("x-mt-skips")||"")||"缺少对应模特图"}')
  patch('e.error&&(0,c.jsx)("p",{className:"text-red-600"', '"review"===e.status&&(0,c.jsx)("mt-quality",{item:"p"+e.id,batch:"yes"}),e.error&&(0,c.jsx)("p",{className:"text-red-600"')
  patch('function rh(e,t){','window.addEventListener("mt-decision",({detail:d})=>{if(ru.items.some(x=>x.id===d.id&&x.status==="review"))rh(d.id,{status:d.status==="BLOCK"?"blocked":d.status==="PASS"?"done":"invalid",error:d.reason})});function rh(e,t){')
  patch('[["水平位置",s,l', '(0,c.jsx)("mt-quality",{item:"m"+e.id}),[["水平位置",s,l')
  patch('null!==y&&A[y]&&(0,c.jsx)(az', '(0,c.jsx)("mt-quality",{item:"p"+e.id,revision:e.updated_at}),null!==y&&A[y]&&(0,c.jsx)(az')
  const start=s.indexOf('catch(t){rh(e.id,{status:"failed"'),end=s.indexOf('async function ry(',start)
  if(start<0||end<0)throw Error('queue hook missing')
  patch(s.slice(start,end),`catch(t){
    const msg=t instanceof Error?t.message:"生成失败",status=msg.startsWith("已拦截 ·")?"blocked":msg.startsWith("需复核 ·")?"review":msg.startsWith("审核结果不完整 ·")?"invalid":"failed"
    rh(e.id,{status,error:msg})
  }}}finally{
   window.removeEventListener("beforeunload",e)
   const pending=ru.items.some(x=>x.status==="queued"),count=k=>ru.items.filter(x=>x.status===k).length
   rp({running:false,paused:pending,message:pending?"已暂停，可以继续剩余商品。":"处理完成 · 已拦截 "+count("blocked")+" · 需复核 "+count("review")+" · 审核不完整 "+count("invalid")+" · 请求失败 "+count("failed")+"。请按状态筛选查看明细。"})
  }}`)
  patch('rk={queued:', 'rk={blocked:"已拦截",review:"需复核",invalid:"审核不完整",queued:')
  patch('" · 失败 ",H("failed")','" · 已拦截 ",H("blocked")," · 需复核 ",H("review")," · 审核不完整 ",H("invalid")," · 请求失败 ",H("failed")')
  patch('value:H("done")+H("failed")','value:H("done")+H("blocked")+H("review")+H("invalid")+H("failed")')
  patch('value:"failed",children:"失败"','value:"blocked",children:"已拦截"}),(0,c.jsx)("option",{value:"review",children:"需复核"}),(0,c.jsx)("option",{value:"invalid",children:"审核不完整"}),(0,c.jsx)("option",{value:"failed",children:"请求失败"')
  patch('e.error&&(0,c.jsx)("p",{className:"text-red-600",children:e.error})','e.error&&(0,c.jsxs)("details",{children:[(0,c.jsx)("summary",{className:"cursor-pointer text-red-600",children:e.error.split("\\n")[0]+" · 查看明细"}),(0,c.jsx)("div",{style:{whiteSpace:"pre-wrap",overflowWrap:"anywhere"},children:e.error})]})')
  patch('["failed"===e.status&&(0,c.jsx)(tR','[["failed","invalid","review","blocked"].includes(e.status)&&(0,c.jsx)(tR')
  patch('C.message&&(0,c.jsx)("p",{role:"status",children:C.message})','C.message&&(0,c.jsx)("p",{role:"status",children:C.message}),!C.running&&(H("invalid")+H("failed")>0)&&(0,c.jsx)(tR,{variant:"outline",onClick:()=>rp({items:ru.items.map(x=>["failed","invalid"].includes(x.status)?{...x,status:"queued",error:void 0}:x),paused:true,message:"已将异常项加入队列，点击继续生成。"}),children:"将请求失败和审核不完整项加入重试"})')
  s+='\n'+fs.readFileSync(__dirname+'/quality-ui.js','utf8')
 }
 return s===undefined?data:Buffer.from(s)
}
