import { after, NextResponse } from "next/server"
import { db, getProduct, touchDevice, updateProduct } from "@/lib/db"
import { saveFile } from "@/lib/files"
import { checkKey, corsHeaders } from "@/lib/ingest"
import { runAfterCut } from "@/lib/pipeline"

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders })
}

// Body is the raw cutout PNG. On failure the sub machine posts ?error=... with an empty body.
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!checkKey(req)) return NextResponse.json({ error: "访问密钥不正确" }, { status: 401, headers: corsHeaders })
  const id = Number((await ctx.params).id)
  const product = getProduct(id)
  if (!product) return NextResponse.json({ error: "商品不存在" }, { status: 404, headers: corsHeaders })

  const url = new URL(req.url)
  const device = url.searchParams.get("device") || "分机"
  const error = url.searchParams.get("error")
  const seconds = Number(url.searchParams.get("seconds") || 0) || null

  if (error) {
    updateProduct(id, { cut_status: "failed", cut_error: error.slice(0, 300), cut_by: device })
    touchDevice(device, null, "sub", null)
    return NextResponse.json({ ok: true }, { headers: corsHeaders })
  }

  const buf = Buffer.from(await req.arrayBuffer())
  if (buf.length < 100) return NextResponse.json({ error: "图片为空" }, { status: 400, headers: corsHeaders })

  const rel = await saveFile("print", id, buf, "png")
  updateProduct(id, {
    print_image: rel,
    cut_status: "done",
    cut_error: null,
    cut_by: device,
    cut_seconds: seconds,
    pipeline_error: null,
  })
  touchDevice(device, null, "sub", null)
  db().prepare("UPDATE devices SET done_count = done_count + 1 WHERE name = ?").run(device)

  after(() => runAfterCut(id))
  return NextResponse.json({ ok: true }, { headers: corsHeaders })
}
