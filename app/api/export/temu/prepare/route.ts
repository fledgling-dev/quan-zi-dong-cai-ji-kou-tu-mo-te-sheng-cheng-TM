import { NextResponse } from "next/server"
import { COLOR_NAMES, GARMENTS } from "@/lib/garments"
import { colorModelImage } from "@/lib/pipeline"

export const dynamic = "force-dynamic"
export const maxDuration = 300

// 导出前按「商品 × 款式 × 颜色」一张张补齐模特主图，前端循环调用以显示进度。
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { id?: number; garment?: string; color?: string }
  const id = Number(body.id)
  if (!Number.isInteger(id) || !GARMENTS.some((g) => g.id === body.garment) || !COLOR_NAMES.includes(body.color ?? "")) {
    return NextResponse.json({ error: "参数不正确" }, { status: 400 })
  }
  try {
    const rel = await colorModelImage(id, body.garment!, body.color!, true)
    return NextResponse.json({ ok: Boolean(rel) })
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "生成失败" })
  }
}
