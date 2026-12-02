import { NextResponse } from "next/server"
import { dedupeModels, dedupeOriginals } from "@/lib/dedupe"

export const maxDuration = 300

// 清理重复：模特库按模特图内容去重；收集箱和商品库按原主图内容去重。
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { scope?: "models" | "originals" }
  try {
    if (body.scope === "models") {
      return NextResponse.json({ ok: true, models: await dedupeModels() })
    }
    return NextResponse.json({ ok: true, ...(await dedupeOriginals()) })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "去重失败" }, { status: 500 })
  }
}
