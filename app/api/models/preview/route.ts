import { NextResponse } from "next/server"
import { db, getProduct, type BlankModel } from "@/lib/db"
import { composeOnModel } from "@/lib/compose"
import { readFileRel } from "@/lib/files"

// Try-on preview: composes a product's print onto a model with unsaved position values, without touching the database.
export async function POST(req: Request) {
  const body = (await req.json()) as { modelId: number; productId: number; px?: number; py?: number; pw?: number }
  const model = db().prepare("SELECT * FROM blank_models WHERE id = ?").get(body.modelId) as BlankModel | undefined
  const product = getProduct(body.productId)
  if (!model || !product?.print_image) return NextResponse.json({ error: "模特或印花不存在" }, { status: 404 })
  const blank = { ...model, px: body.px ?? model.px, py: body.py ?? model.py, pw: body.pw ?? model.pw }
  const jpg = await composeOnModel(blank, await readFileRel(product.print_image))
  return new Response(new Uint8Array(jpg), { headers: { "content-type": "image/jpeg" } })
}
