'use strict'
const fs=require('node:fs'),path=require('node:path')
const dir=path.join(__dirname,'../../release/host/next-host/server/chunks')
const chunk=prefix=>fs.readFileSync(path.join(dir,fs.readdirSync(dir).find(x=>x.startsWith(prefix)&&x.endsWith('.js'))),'utf8')
function between(s,a,b){
 const start=s.indexOf(a),end=s.indexOf(b,start+a.length)
 if(start<0||end<0)throw Error('Missing template '+a)
 return s.slice(start+a.length,end)
}
const print=chunk('lib_print-ai_ts_'),compose=chunk('lib_compose_ts_'),pipeline=chunk('lib_pipeline_ts_')
const output='Output ONLY the complete, uncropped flat artwork as a transparent PNG with real alpha. Preserve white and black ink, edges and transparency. No background, checkerboard, shirt, fabric, shadows, frame or watermark.'
const prompts={
 'print-extract':between(print,'let n=`','5、优先返回真正透明').trim(),
 'print-repair':'Restore the print '+between(print,'"Restore the print ','",l].join')+'\n'+output,
 'print-remix':'Create a fresh'+between(print,'"Create a fresh','","Any text')+' Any text in the artwork must be short, correctly spelled and cleanly drawn.\n'+output,
 'model-blank':'Professional fashion e-commerce photo of {{人物}}.\n{{服装}}\n{{拉链要求}}\nThe garment must look exactly'+between(compose,'"The garment must look exactly','",v,')+'\n{{姿势}}\nPremium high-end studio lighting,'+between(compose,'"Premium high-end studio lighting,','"].join(" ")'),
 'model-tryon':between(compose,'b=`Image 1','`,{image:k}').replace(/^/,'Image 1').replace(/\$\{n.wear.*?o.en\)\}/,'{{服装}}').replace('${c}','{{位置}}').replace('${B(h)}','{{水平}}').replace('${B(l)}','{{顶部}}').replace('${B(s)}','{{宽度}}'),
 title:between(pipeline,'R=`你是跨境','`,A=(0,h.n)').replace(/^/,'你是跨境').replace('${y(N)}','{{关键词库}}').replace('${r}','{{语种}}').replace(/\$\{l\?.*?\}。不要从/,'{{商品属性}}。不要从')
}
for(const v of Object.values(prompts))if(v.includes('${'))throw Error(v)
module.exports=(file,data)=>{
 if(!file.endsWith('.js'))return data
 let s=data.toString()
 function patch(a,b){if(!s.includes(a))throw Error(file+' missing '+a);s=s.replace(a,()=>b)}
 if(file.startsWith('lib_print-ai_ts_')){
  patch('s(t.print,!0)','s(t.print,!1)')
  const body=between(s,'prompt:(0,e.n)(`print-${t.mode}`,', '),images:d')
  patch(body,'globalThis.mtQuality.defaults["print-"+t.mode],"" )+[t.instruction,t.original&&t.print?"Image 1: product photo. Image 2: print.":t.original?"Input: product photo.":"Input: print artwork."].filter(Boolean).map(v=>"\\n"+v).join(""')
  patch('if("extract"!==t.mode)return(0,o.L)(await u.png().toBuffer());','')
  patch('if(!w||w.min>16){'+between(s,'if(!w||w.min>16){','}if(w.max')+'}', 'if(!w||w.min>16)throw Error("AI 未返回透明背景，已保留原文件。请换用支持透明 PNG 的模型。");')
  patch('return await h(f.image),u.png()', 'return "extract"===t.mode&&await h(f.image),u.png()')
 }
 if(file.startsWith('lib_compose_ts_')){
  patch('await g(r)).resize','await g(r,true)).resize')
  const list=between(s,',[\x60Professional fashion e-commerce photo','].join(" "))')
  patch(',[`Professional fashion e-commerce photo'+list+'].join(" "))',',globalThis.mtQuality.render("model-blank",(0,t.o)("model-blank"),{人物:(g?"a very handsome, tall, athletic Western male model in his late 20s":"a stylish, elegant Western female model in her mid 20s")+b,服装:`${w} wears ${c.wear.replaceAll("{color}",p.en)}, with absolutely NO print, NO logo, NO text and NO graphic on the garment - ${"back"===i?"a completely blank flat upper back":"a completely blank flat chest area"}.`,拉链要求:E,姿势:v}))')
  patch('(0,t.n)("model-blank",','(')
  patch(',B.wear.replaceAll("{color}",O.en)+" "+i+" "+n),aspect', '),aspect')
  patch('(0,t.n)("model-tryon",b,b.split("Reproduce")[0])','globalThis.mtQuality.render("model-tryon",(0,t.o)("model-tryon"),{服装:n.wear.replaceAll("{color}",o.en),位置:c,水平:B(h),顶部:B(l),宽度:B(s)})')
 }
 if(file.startsWith('lib_pipeline_ts_')){
  const old=between(s,'A=(0,h.n)("title",',',Q=q?')
  patch('A=(0,h.n)("title",'+old,'A=globalThis.mtQuality.render("title",(0,h.o)("title"),{语种:r,关键词库:y(N),商品属性:l?S:k.attributes||`男士印花T恤，默认参考色为${b}；未确认的面料、款式和工艺不可编造`}),x=""')
 }
 if(file.startsWith('_1r7s2bb')){
  patch('||"string"!=typeof n.model||!n.model.trim()', '||null!=n.model&&"string"!=typeof n.model')
  patch('请填写服务名称、基础地址和生图模型名称','请填写服务名称和基础地址')
  patch('n.model.trim().slice(0,200)','(n.model||"").trim().slice(0,200)')
 }
 if(s.includes('r.set("model",i.model)')&&s.includes('imageRelayModel')){
  patch('!i.baseUrl||!i.model||!i.key','!i.baseUrl||!i.key')
  patch('填写生图服务名称、地址、模型和 API Key','填写生图服务名称、地址和 API Key')
  patch('r.set("model",i.model)','i.model&&r.set("model",i.model)')
  patch('JSON.stringify({model:i.model,prompt:e.prompt','JSON.stringify({model:i.model||void 0,prompt:e.prompt')
 }
 if(file.startsWith('_1lavan-')){
  patch('var t=e.i(62294)','var readPrint=e.i(80885).r,t=e.i(62294)')
  patch('if(i?.action==="trash")','if(i?.action==="auditTrash"){if(!Array.isArray(i.ids)||!i.ids.every(Number.isSafeInteger)||!e.headers.get("content-type")?.includes("application/json"))return n();const ids=await globalThis.mtQuality.blockedIds((0,t.r)(),i.ids,t.q,readPrint);const count=ids.length?await (0,r.J)({ids}):0;return Response.json({ids,count})}if(i?.action==="trash")')
 }
 if(['mt-sync-1932x.js','0h-by_nbduwd2.js'].includes(file)){
  patch(',(0,c.jsx)(rS,{})','')
  patch('function rS(){'+between(s,'function rS(){','let rC=[','') ,'')
  patch('compatible:"OpenAI 兼容视觉接口"','compatible:"旧版独立视觉（沿用已保存配置）"')
  patch('生图模型名称",','生图模型名称（选填）",')
  patch('例如 gpt-image-2；以服务商提供的模型名为准','留空使用服务端默认模型，或填写服务商提供的模型名')
  patch('function r$(){','const mtDefaults='+JSON.stringify(prompts)+';function r$(){')
  patch('l(e.prompts[rC[0][0]]||"")','l(e.prompts[rC[0][0]]||mtDefaults[rC[0][0]])')
  patch('l(e[t.target.value]||"")','l(e[t.target.value]||mtDefaults[t.target.value])')
  patch('l(r),i(r.trim()?','l(r.trim()?r:mtDefaults[a]),i(r.trim()?')
  patch('void m(s),children:"保存提示词"','void m(s.trim()===mtDefaults[a].trim()?"":s.trim()),children:"保存提示词"')
  patch('rows:8,value:s,onChange:e=>l(e.target.value),placeholder:"输入你想要的完整提示词；留空使用默认"','rows:16,value:s,disabled:o,onChange:e=>l(e.target.value),placeholder:"留空保存可恢复默认"')
  patch('切换功能前请先保存；原有默认提示词保留在程序内，恢复默认不会修改图片或商品。','当前显示生效的基础提示词。{{字段}} 由任务自动填写，审核和任务参数另行附加。切换前请保存。')
  patch('rk={blocked:', 'rk={trashed:"已移入垃圾箱",blocked:')
  patch('value:H("done")+H("blocked")','value:H("done")+H("trashed")+H("blocked")')
  patch('" · 已拦截 ",H("blocked")','" · 已移入垃圾箱 ",H("trashed")," · 已拦截 ",H("blocked")')
  patch('C.message&&(0,c.jsx)("p",{role:"status"', 'H("blocked")>0&&(0,c.jsx)(tR,{variant:"destructive",disabled:C.running||C.preparing,onClick:async()=>{const ids=C.items.filter(x=>x.status==="blocked").map(x=>x.id);if(!confirm("将本批次全部 "+ids.length+" 件仍被拦截的商品移入垃圾箱？包括所有款式，可恢复。"))return;rp({preparing:true});try{const result=await ro({action:"auditTrash",ids}),moved=new Set(result.ids);rp({items:ru.items.map(x=>moved.has(x.id)?{...x,status:"trashed"}:x),message:"已移入垃圾箱 "+result.count+" 件，跳过 "+(ids.length-result.count)+" 件（状态变化或图片不可读）。"})}catch(err){rp({message:err.message})}finally{rp({preparing:false})}},children:"本批拦截商品移入垃圾箱"}),C.message&&(0,c.jsx)("p",{role:"status"')
 }
 return Buffer.from(s)
}
module.exports.prompts=prompts
