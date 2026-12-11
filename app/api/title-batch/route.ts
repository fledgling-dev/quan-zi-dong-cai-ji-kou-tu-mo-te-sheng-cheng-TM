import { NextResponse } from "next/server"
import { createHash } from "node:crypto"
import { db, getProduct, listProducts, listBlankModels, now } from "@/lib/db"
import { readFileRel } from "@/lib/files"
import { modelColor } from "@/lib/garments"
import { parseModelAttributes } from "@/lib/model-attributes"
import { choice } from "@/lib/project-settings"
import { validChoice } from "@/lib/api-projects"
import { runTitle } from "@/lib/pipeline"
import { generateTitle } from "@/lib/titles"
export const dynamic="force-dynamic"
export const maxDuration=300
function selected(url: URL) {
 const model = listBlankModels().find(m=>m.id===Number(url.searchParams.get("modelId")))
 return model ? {model, scope:url.searchParams.get("includeColor")==="true" ? modelColor(model) : "*"} : null
}
export async function GET(req:Request){
 const sel=selected(new URL(req.url)); const variants=sel ? db().prepare("SELECT product_id,title,title_zh,keywords,design_desc FROM product_variant_titles WHERE garment=? AND color_scope=?").all(sel.model.garment,sel.scope) as {product_id:number;title:string;title_zh:string;keywords:string|null;design_desc:string|null}[] : []
 const map=new Map(variants.map(v=>[v.product_id,v]))
 return NextResponse.json({items:listProducts().map(p=>{const v=sel?map.get(p.id):{title:p.new_title,title_zh:p.new_title_zh,keywords:p.keywords,design_desc:p.design_desc};return {id:p.id,print:p.print_image||p.original_image,title:v?.title||"",newTitle:v?.title||"",titleZh:v?.title_zh||"",titleLang:p.title_lang||"",designDesc:v?.design_desc||p.design_desc||"",keywords:v?.keywords||""}})})
}
export async function POST(req:Request){
 const b=await req.json().catch(()=>({})) as {id?:number;mode?:string;modelId?:number;includeColor?:boolean;campaign?:string;titleProvider?:string}
 const p=Number.isInteger(b.id)?getProduct(b.id!):undefined; if(!p)return NextResponse.json({error:"商品不存在"},{status:404})
 if(!b.modelId) {
   if(!p.print_image&&!p.original_image)return NextResponse.json({error:"缺少印花或主图"},{status:400})
   if(p.new_title?.trim()&&b.mode!=="overwrite")return NextResponse.json({skipped:true,title:p.new_title,titleZh:p.new_title_zh})
   try {
     await runTitle(p.id,"英文",undefined,b.campaign)
     const updated=getProduct(p.id)
     return NextResponse.json({ok:true,title:updated?.new_title,titleZh:updated?.new_title_zh,designDesc:updated?.design_desc,keywords:updated?.keywords})
   } catch(e){return NextResponse.json({error:e instanceof Error?e.message:"生成失败"},{status:500})}
 }
 const model=listBlankModels().find(m=>m.id===b.modelId);if(!model)return NextResponse.json({error:"所选模特不存在，请重新选择"},{status:400})
 const rel=p.print_image||p.original_image;if(!rel)return NextResponse.json({error:"缺少印花图和原商品图，无法识别标题"},{status:400})
 const scope=b.includeColor ? modelColor(model) : "*";const old=db().prepare("SELECT title,title_zh,keywords FROM product_variant_titles WHERE product_id=? AND garment=? AND color_scope=?").get(p.id,model.garment,scope) as {title:string;title_zh:string;keywords:string|null}|undefined
 if(b.mode!=="overwrite"&&old?.title)return NextResponse.json({ok:true,skipped:true,title:old.title,titleZh:old.title_zh})
 try {
  const hash=createHash("sha256").update(await readFileRel(rel)).digest("hex")
  const cached=db().prepare("SELECT design FROM title_design_cache WHERE image_hash=?").get(hash) as {design:string}|undefined
  const shared=db().prepare("SELECT attributes FROM garment_profiles WHERE garment=?").get(model.garment) as {attributes:string}|undefined
  const titleProvider=validChoice("title",b.titleProvider)?b.titleProvider:choice("title")
  const context={titleProvider,attributes:{...parseModelAttributes(shared?.attributes),...parseModelAttributes(model.title_attributes)},color:modelColor(model),includeColor:b.includeColor===true,campaign:typeof b.campaign==="string"?b.campaign.slice(0,300):"",cachedDesign:cached?.design}
  const r=await generateTitle(p,"英文",p.print_tone||"black",context)
  const time=now(); if(old && b.mode==="overwrite") db().prepare("INSERT INTO title_history(product_id,garment,color_scope,title,title_zh,keywords,saved_at) VALUES(?,?,?,?,?,?,?)").run(p.id,model.garment,scope,old.title,old.title_zh,old.keywords,time)
  const query=b.mode==="overwrite" ? "INSERT INTO product_variant_titles(product_id,garment,color_scope,title,title_zh,updated_at,keywords,design_desc) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(product_id,garment,color_scope) DO UPDATE SET title=excluded.title,title_zh=excluded.title_zh,updated_at=excluded.updated_at,keywords=excluded.keywords,design_desc=excluded.design_desc" : "INSERT OR IGNORE INTO product_variant_titles(product_id,garment,color_scope,title,title_zh,updated_at,keywords,design_desc) VALUES(?,?,?,?,?,?,?,?)"
  const saved=db().prepare(query).run(p.id,model.garment,scope,r.title.trim(),r.titleZh.trim(),time,r.keywords.join("\n"),cached?.design||r.design)
  db().prepare("INSERT OR IGNORE INTO title_design_cache(image_hash,design,updated_at) VALUES(?,?,?)").run(hash,r.design,time)
  db().prepare("UPDATE products SET new_title=?,new_title_zh=?,title_lang='英文',design_desc=?,keywords=?,updated_at=? WHERE id=? AND COALESCE(TRIM(new_title),'')=''").run(r.title.trim(),r.titleZh.trim(),r.design,r.keywords.join("\n"),time,p.id)
  const final=db().prepare("SELECT title,title_zh FROM product_variant_titles WHERE product_id=? AND garment=? AND color_scope=?").get(p.id,model.garment,scope) as {title:string;title_zh:string}
  return NextResponse.json({ok:true,skipped:Number(saved.changes)===0,title:final.title,titleZh:final.title_zh,designDesc:cached?.design||r.design,keywords:r.keywords.join("\n"),reusedDesign:!!cached})
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:"生成失败"},{status:500})}
}
export async function PATCH(req:Request){
 const b=await req.json().catch(()=>({})) as {id?:number;modelId?:number;includeColor?:boolean;title?:string};const m=listBlankModels().find(x=>x.id===b.modelId)
 if(!b.modelId&&Number.isInteger(b.id)&&typeof b.title==="string"&&b.title.trim()&&getProduct(b.id!)){
   db().prepare("UPDATE products SET new_title=?,updated_at=? WHERE id=?").run(b.title.trim(),now(),b.id!)
   return NextResponse.json({ok:true})
 }
 if(!m||!Number.isInteger(b.id)||typeof b.title!=="string"||!b.title.trim())return NextResponse.json({error:"标题或模特无效"},{status:400})
 const scope=b.includeColor?modelColor(m):"*"
 const old=db().prepare("SELECT title,title_zh,keywords FROM product_variant_titles WHERE product_id=? AND garment=? AND color_scope=?").get(b.id!,m.garment,scope) as {title:string;title_zh:string;keywords:string|null}|undefined
 if(old)db().prepare("INSERT INTO title_history(product_id,garment,color_scope,title,title_zh,keywords,saved_at) VALUES(?,?,?,?,?,?,?)").run(b.id!,m.garment,scope,old.title,old.title_zh,old.keywords,now())
 const result=db().prepare("UPDATE product_variant_titles SET title=?,updated_at=? WHERE product_id=? AND garment=? AND color_scope=?").run(b.title.trim(),now(),b.id!,m.garment,b.includeColor?modelColor(m):"*")
 if(!Number(result.changes))return NextResponse.json({error:"对应款式标题不存在，请重新生成"},{status:404})
 return NextResponse.json({ok:true})
}
