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
  const body = (await req.json()) as { name?: string; wear?: string; sides?: string[] }
  const name = String(body.name ?? "").trim().slice(0, 20)
  if (!name) return NextResponse.json({ error: "请填写类型名称" }, { status: 400 })
  const sides: CustomGarmentSpec["sides"] = []
  if (body.sides?.includes("front")) sides.push("front")
  if (body.sides?.includes("back")) sides.push("back")
  if (!sides.length) return NextResponse.json({ error: "请至少选一个可印的面" }, { status: 400 })
  db()
  const list = customGarmentSpecs()
  if (list.some((g) => g.name === name)) return NextResponse.json({ error: "已有同名类型" }, { status: 400 })
  const spec: CustomGarmentSpec = {
    id: `c${Date.now().toString(36)}`,
    name,
    wear: String(body.wear ?? "").trim().slice(0, 400),
    sides,
  }
  save([...list, spec])
  return NextResponse.json({ ok: true, garment: spec })
}

export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id") ?? ""
  db()
  const list = customGarmentSpecs()
  if (!list.some((g) => g.id === id)) return NextResponse.json({ error: "类型不存在" }, { status: 404 })
  const { n } = db().prepare("SELECT COUNT(*) AS n FROM blank_models WHERE garment = ?").get(id) as { n: number }
  if (n > 0) return NextResponse.json({ error: `还有 ${n} 个模特在用这个类型，请先删除或改成别的类型` }, { status: 400 })
  save(list.filter((g) => g.id !== id))
  return NextResponse.json({ ok: true })
}
