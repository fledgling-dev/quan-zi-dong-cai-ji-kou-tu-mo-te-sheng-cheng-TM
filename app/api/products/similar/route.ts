import { NextResponse } from "next/server"
import { findSimilarPrints, type SimilarHit } from "@/lib/similar"

export const dynamic = "force-dynamic"
export const maxDuration = 300

// 上传一张或多张图（印花图或带印花的商品图），返回商品库里相似的商品 id 和相似度，高的在前。
// 多张图的结果合并：每个商品取它和任意一张图的最高分，同时返回每张图各自找到几个。
export async function POST(req: Request) {
  try {
    const form = await req.formData()
    const files = form.getAll("file").filter((f): f is File => f instanceof File && f.size > 0)
    if (!files.length) return NextResponse.json({ error: "请选择图片" }, { status: 400 })

    const best = new Map<number, number>()
    const perFile: { name: string; count: number; error?: string }[] = []
    for (const file of files) {
      try {
        const hits: SimilarHit[] = await findSimilarPrints(Buffer.from(await file.arrayBuffer()))
        for (const h of hits) best.set(h.id, Math.max(best.get(h.id) ?? 0, h.score))
        perFile.push({ name: file.name, count: hits.length })
      } catch (e) {
        perFile.push({ name: file.name, count: 0, error: e instanceof Error ? e.message : "搜索失败" })
      }
    }
    if (perFile.every((f) => f.error)) {
      return NextResponse.json({ error: perFile[0].error ?? "搜索失败" }, { status: 400 })
    }
    const hits = [...best].map(([id, score]) => ({ id, score })).sort((a, b) => b.score - a.score)
    return NextResponse.json({ hits, perFile })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "搜索失败" }, { status: 400 })
  }
}
