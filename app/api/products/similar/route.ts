import { NextResponse } from "next/server"
import { findSimilarPrints } from "@/lib/similar"

export const dynamic = "force-dynamic"
export const maxDuration = 300

// 上传一张图（印花图或带印花的商品图），返回商品库里相似的商品 id 和相似度，高的在前。
export async function POST(req: Request) {
  try {
    const form = await req.formData()
    const file = form.get("file")
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "请选择一张图片" }, { status: 400 })
    }
    const hits = await findSimilarPrints(Buffer.from(await file.arrayBuffer()))
    return NextResponse.json({ hits })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "搜索失败" }, { status: 400 })
  }
}
