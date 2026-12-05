import { NextResponse } from "next/server"
import { publishImages } from "@/lib/public-images"

export const dynamic = "force-dynamic"
export const maxDuration = 300

// 导出 TEMU 表格前，分批把模特图传到图床；前端按批调用，才能显示进度。
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { rels?: unknown }
  const rels = Array.isArray(body.rels) ? body.rels.filter((r): r is string => typeof r === "string" && r.length > 0).slice(0, 24) : []
  const { urls, failed } = await publishImages(rels, { compress: true, concurrency: 8 })
  return NextResponse.json({
    done: urls.size,
    failed: [...failed.entries()].map(([rel, reason]) => ({ rel, reason })),
  })
}
