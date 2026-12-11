import { db, getProduct, listProducts } from "@/lib/db"
import { deleteProducts } from "@/lib/library"
import {variantsOf} from "@/lib/review"

export const dynamic = "force-dynamic"

export function GET() {
  const rows = db().prepare("SELECT product_id, status FROM product_reviews").all()
  const marks = new Map(rows.map(r => [r.product_id, r.status]))
  const images=new Map(db().prepare("SELECT product_id,variant,image,status FROM image_reviews").all().map(r=>[JSON.stringify([r.product_id,r.variant,r.image]),r.status]))
  return Response.json({ items: listProducts().filter(p => p.print_image).map(p => ({
    id: p.id, status: marks.get(p.id) ?? "pending", print: p.print_image,
    title: p.new_title || p.original_title, original: p.original_image,
    models: Object.entries(variantsOf(p)).map(([variant,image])=>({variant,image,status:images.get(JSON.stringify([p.id,variant,image]))||"inherit"})),
  })) })
}

export async function POST(req: Request) {
  const data = await req.json().catch(() => null)
  const invalid = () => Response.json({error:"商品或标记无效，请刷新后重试"}, {status:400})
  if(data?.action==="image"){
    const p=Number.isSafeInteger(data.id)?getProduct(data.id):undefined
    if(!p||!data.image||variantsOf(p)[data.variant]!==data.image||!["keep","reject","inherit"].includes(data.status))return invalid()
    if(data.status==="inherit")db().prepare("DELETE FROM image_reviews WHERE product_id=? AND variant=?").run(p.id,data.variant)
    else db().prepare("INSERT OR REPLACE INTO image_reviews(product_id,variant,image,status,updated_at) VALUES(?,?,?,?,datetime('now'))").run(p.id,data.variant,data.image,data.status)
    return Response.json({ok:true})
  }
  if (data?.action === "trash") {
    if (!Array.isArray(data.ids) || !data.ids.every(Number.isSafeInteger)) return invalid()
    const requested = new Set(data.ids)
    const ids = db().prepare("SELECT product_id FROM product_reviews WHERE status='reject'").all()
      .map(r => Number(r.product_id)).filter(id => requested.has(id) && getProduct(id)?.print_image)
    return Response.json({count: ids.length ? await deleteProducts({ids}) : 0})
  }
  if (!Number.isSafeInteger(data?.id) || !["pending","keep","later","reject","ai"].includes(data.status)
      || !getProduct(data.id)?.print_image) return invalid()
  db().prepare("INSERT OR REPLACE INTO product_reviews(product_id,status) VALUES (?,?)").run(data.id,data.status)
  return Response.json({ok:true})
}
