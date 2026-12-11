import { NextResponse } from "next/server"
import { db, getProduct } from "@/lib/db"
import { garmentOf } from "@/lib/garments"
export const dynamic="force-dynamic"
export async function GET(req:Request) {
  const id=Number(new URL(req.url).searchParams.get("id"))
  if(!Number.isInteger(id)||!getProduct(id))return NextResponse.json({error:"商品不存在"},{status:404})
  const profiles=db().prepare("SELECT garment,name FROM garment_profiles").all() as {garment:string;name:string}[]
  const names=new Map(profiles.map(p=>[p.garment,p.name]))
  const name=(g:string)=>g==="__general__"?"通用标题":names.get(g)||garmentOf(g).name
  const current=db().prepare("SELECT garment,color_scope,title,title_zh,keywords,updated_at FROM product_variant_titles WHERE product_id=? ORDER BY updated_at DESC").all(id) as {garment:string}[]
  const history=db().prepare("SELECT garment,color_scope,title,title_zh,keywords,saved_at FROM title_history WHERE product_id=? ORDER BY id DESC LIMIT 100").all(id) as {garment:string}[]
  return NextResponse.json({current:current.map(x=>({...x,garmentName:name(x.garment)})),history:history.map(x=>({...x,garmentName:name(x.garment)}))})
}
