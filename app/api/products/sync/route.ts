import { NextResponse } from "next/server"
import { pullChunk, pullStart, pushChunk, syncStatus } from "@/lib/product-sync"

export const dynamic = "force-dynamic"
export const maxDuration = 90

export async function GET() {
  return NextResponse.json(await syncStatus())
}

// 界面循环调用：push 带 after（上一批最后的商品编号），pull 带 since（上一批最后的版本号）。
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { action?: string; after?: number; since?: number | null; full?: boolean }
  try {
    if (body.action === "push") return NextResponse.json(await pushChunk(Math.max(0, Number(body.after) || 0)))
    if (body.action === "pull") {
      const full = body.full === true
      const since = typeof body.since === "number" ? body.since : pullStart(full)
      return NextResponse.json({ start: since, ...(await pullChunk(since, 16, full)) })
    }
    return NextResponse.json({ error: "参数不正确" }, { status: 400 })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "同步失败" }, { status: 502 })
  }
}
