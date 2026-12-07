import { NextResponse } from "next/server"
import { db, getProduct, type BlankModel } from "@/lib/db"
import { composeDualOnModels, composeOnModel, pickBlankModel } from "@/lib/compose"
import { readFileRel } from "@/lib/files"
import { garmentOf, modelColor } from "@/lib/garments"

// Try-on preview: composes a product's print onto a model with unsaved position values, without touching the database.
export async function POST(req: Request) {
  const body = (await req.json()) as {
    modelId: number
    productId: number
    px?: number
    py?: number
    pw?: number
    dpx?: number
    dpy?: number
    dpw?: number
  }
  const saved = db().prepare("SELECT * FROM blank_models WHERE id = ?").get(body.modelId) as BlankModel | undefined
  const model = saved && { ...saved, dpx: body.dpx ?? saved.dpx, dpy: body.dpy ?? saved.dpy, dpw: body.dpw ?? saved.dpw }
  const product = getProduct(body.productId)
  if (!model || !product?.print_image) return NextResponse.json({ error: "模特或印花不存在" }, { status: 404 })
  const print = await readFileRel(product.print_image)

  // 双面款按成品排版预览：背面大印花 + 右下角正面小图。另一面没有模特时退回单面预览。
  if (garmentOf(model.garment).dual) {
    const color = modelColor(model)
    const other = pickBlankModel(model.garment, color, model.side === "back" ? "front" : "back")
    const back = model.side === "back" ? model : other
    const front = model.side === "front" ? model : other
    if (back && front) {
      const jpg = await composeDualOnModels(back, front, print)
      return new Response(new Uint8Array(jpg), { headers: { "content-type": "image/jpeg" } })
    }
  }

  const blank = { ...model, px: body.px ?? model.px, py: body.py ?? model.py, pw: body.pw ?? model.pw }
  const jpg = await composeOnModel(blank, print)
  return new Response(new Uint8Array(jpg), { headers: { "content-type": "image/jpeg" } })
}
