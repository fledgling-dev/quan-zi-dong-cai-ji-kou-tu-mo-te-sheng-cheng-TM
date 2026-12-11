import { NextResponse } from "next/server"
import { db, setSetting } from "@/lib/db"
import { customGarmentSpecs, setCustomGarments, type CustomGarmentSpec } from "@/lib/garments"

export async function GET() {
  db()
  return NextResponse.json({ custom: customGarmentSpecs() })
}

function save(list: CustomGarmentSpec[]) {
  setSetting("customGarments", JSON.stringify(list))
  setCustomGarments(list)
}

// 添加自定义类型：名称必填，wear 是给 AI 看的衣服描述（建议英文，可用 {color} 代表颜色），sides 是可印的面。
export async function POST(req: Request) {
  const body = (await req.json()) as { name?: string; wear?: string; sides?: string[]; dual?: boolean }
  const name = String(body.name ?? "").trim().slice(0, 20)
  if (!name) return NextResponse.json({ error: "请填写类型名称" }, { status: 400 })
  const sides: CustomGarmentSpec["sides"] = []
  if (body.sides?.includes("front")) sides.push("front")
  if (body.sides?.includes("back")) sides.push("back")
  if (body.dual && sides.length !== 2) return NextResponse.json({error:"双面印花需要正面和背面"},{status:400})
  if (!sides.length) return NextResponse.json({ error: "请至少选一个可印的面" }, { status: 400 })
  db()
  const list = customGarmentSpecs()
  if (list.some((g) => g.name === name)) return NextResponse.json({ error: "已有同名类型" }, { status: 400 })
  const spec: CustomGarmentSpec = {
    id: `c${Date.now().toString(36)}`,
    name,
    wear: String(body.wear ?? "").trim().slice(0, 400),
    sides,
    dual: body.dual === true,
  }
  const used = new Set((db().prepare("SELECT code FROM garment_export_codes").all() as {code:number}[]).map(x=>x.code))
  const code = Array.from({length:90},(_,i)=>i+10).find(n=>!used.has(n))
  if (!code) return NextResponse.json({error:"自定义款式编码已用完"},{status:400})
  db().prepare("INSERT INTO garment_export_codes(garment,code) VALUES(?,?)").run(spec.id,code)
  save([...list, spec])
  return NextResponse.json({ ok: true, garment: spec })
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? ""
  db()
  const list = customGarmentSpecs()
  if (!list.some((g) => g.id === id)) return NextResponse.json({ error: "类型不存在" }, { status: 404 })
  const { n } = db().prepare("SELECT COUNT(*) AS n FROM blank_models WHERE garment = ?").get(id) as { n: number }
  const {used} = db().prepare("SELECT COUNT(*) AS used FROM products WHERE model_images LIKE ? OR target_models LIKE ?").get(`%${id}:%`, `%${id}%`) as {used:number}
  const {titles} = db().prepare("SELECT COUNT(*) AS titles FROM product_variant_titles WHERE garment=?").get(id) as {titles:number}
  if (used || titles) return NextResponse.json({error:`仍有 ${used} 条商品图记录及 ${titles} 条款式标题使用此款式，不能直接删除。`},{status:400})
  if (n > 0) return NextResponse.json({ error: `还有 ${n} 个模特在用这个类型，请先删除或改成别的类型` }, { status: 400 })
  save(list.filter((g) => g.id !== id))
  return NextResponse.json({ ok: true })
}
