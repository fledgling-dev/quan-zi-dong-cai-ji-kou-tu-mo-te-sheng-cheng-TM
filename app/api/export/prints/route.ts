import { zipSync } from "fflate"
import { NextResponse } from "next/server"
import { getProduct, productIds } from "@/lib/db"
import { readFileRel } from "@/lib/files"

export const maxDuration = 300

type Body = { resolution?:string;minWidth?:number; ids?: number[]; q?: string; status?: string; tone?: string; tryon?: string; only?: number[]; printFrom?: string; printUntil?: string }

// 导出抠出的印花原图给货盘印刷：传 ids 导出选中的，否则导出当前搜索条件下全部已抠图的商品。
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body
  const ids =
    Array.isArray(body.ids) && body.ids.length
      ? body.ids.map(Number).filter(Number.isFinite)
      : productIds({ resolution:body.resolution,minWidth:body.minWidth,q: body.q, status: body.status, tone: body.tone, tryon: body.tryon, only: body.only, printFrom: body.printFrom, printUntil: body.printUntil, hasPrint: true })

  const files: Record<string, [Uint8Array, { level: 0 }]> = {}
  for (const id of ids) {
    const rel = getProduct(id)?.print_image
    if (!rel) continue
    try {
      const ext = rel.split(".").pop() || "png"
      files[`印花_${id}.${ext}`] = [new Uint8Array(await readFileRel(rel)), { level: 0 }]
    } catch {
      // 文件丢失的商品直接跳过
    }
  }

  const count = Object.keys(files).length
  if (count === 0) return NextResponse.json({ error: "没有可导出的印花（商品需先抠图完成）" }, { status: 400 })

  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "")
  return new Response(new Uint8Array(zipSync(files)), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="prints-${stamp}.zip"`,
      "x-print-count": String(count),
    },
  })
}
