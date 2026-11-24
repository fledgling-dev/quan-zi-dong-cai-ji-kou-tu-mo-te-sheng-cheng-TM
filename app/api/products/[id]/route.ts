import { NextResponse } from "next/server"
import { getProduct, updateProduct } from "@/lib/db"
import { deleteProducts } from "@/lib/library"

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id)
  if (!getProduct(id)) return NextResponse.json({ error: "商品不存在" }, { status: 404 })
  const body = (await req.json()) as {
    new_title?: string
    print_tone?: "black" | "white"
    lang?: string
    model_id?: number | null
  }
  const patch: Parameters<typeof updateProduct>[1] = {}
  if (typeof body.new_title === "string") patch.new_title = body.new_title
  if (body.print_tone === "black" || body.print_tone === "white") patch.print_tone = body.print_tone
  if (typeof body.lang === "string") patch.lang = body.lang
  if (body.model_id !== undefined) patch.model_id = body.model_id
  updateProduct(id, patch)
  return NextResponse.json({ ok: true })
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id)
  await deleteProducts({ ids: [id] })
  return NextResponse.json({ ok: true })
}
