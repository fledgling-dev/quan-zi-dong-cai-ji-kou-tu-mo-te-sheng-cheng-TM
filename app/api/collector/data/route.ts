import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { ingestProduct } from "@/lib/ingest"

export const dynamic = "force-dynamic"

type Row = {
  id: number
  site: string
  source_url: string | null
  original_title: string
  original_image: string | null
  new_title: string | null
  cut_status: string
  created_by: string | null
  created_at: string
}

const HEADERS = ["站点", "商品链接", "原标题", "主图链接", "新标题", "抠图状态", "采集设备", "入库时间"]

function csvCell(v: unknown) {
  const s = String(v ?? "")
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === ",") {
      row.push(cell)
      cell = ""
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++
      row.push(cell)
      cell = ""
      if (row.some((x) => x !== "")) rows.push(row)
      row = []
    } else cell += c
  }
  row.push(cell)
  if (row.some((x) => x !== "")) rows.push(row)
  return rows
}

export function GET(req: Request) {
  const url = new URL(req.url)
  const format = url.searchParams.get("format") === "json" ? "json" : "csv"
  const origin = url.origin
  const rows = db().prepare("SELECT * FROM products ORDER BY id").all() as Row[]
  const day = new Date().toISOString().slice(0, 10)
  const items = rows.map((r) => ({
    site: r.site,
    sourceUrl: r.source_url ?? "",
    title: r.original_title,
    imageUrl: r.original_image ? `${origin}/api/files/${r.original_image}` : "",
    newTitle: r.new_title ?? "",
    status: r.cut_status,
    device: r.created_by ?? "",
    createdAt: r.created_at,
  }))
  if (format === "json") {
    return new Response(JSON.stringify({ v: 1, exportedAt: new Date().toISOString(), items }), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="pod-products-${day}.json"`,
      },
    })
  }
  const lines = [
    HEADERS.join(","),
    ...items.map((i) =>
      [i.site, i.sourceUrl, i.title, i.imageUrl, i.newTitle, i.status, i.device, i.createdAt].map(csvCell).join(","),
    ),
  ]
  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="pod-products-${day}.csv"`,
    },
  })
}

type ImportItem = { site?: string; sourceUrl?: string; title?: string; imageUrl?: string }

// Accepts a JSON backup from GET ?format=json, or a CSV with the same columns as the export. Existing source links are skipped.
export async function POST(req: Request) {
  const text = await req.text()
  let items: ImportItem[]
  try {
    if (text.trimStart().startsWith("{") || text.trimStart().startsWith("[")) {
      const parsed = JSON.parse(text) as { items?: ImportItem[] } | ImportItem[]
      items = Array.isArray(parsed) ? parsed : (parsed.items ?? [])
    } else {
      const [head, ...body] = parseCsv(text.replace(/^\uFEFF/, ""))
      const col = (name: string) => head.indexOf(name)
      const [cs, cu, ct, ci] = [col("站点"), col("商品链接"), col("原标题"), col("主图链接")]
      if (cu < 0 || ci < 0) return NextResponse.json({ error: "CSV 缺少「商品链接」或「主图链接」列" }, { status: 400 })
      items = body.map((r) => ({ site: cs >= 0 ? r[cs] : "", sourceUrl: r[cu], title: ct >= 0 ? r[ct] : "", imageUrl: r[ci] }))
    }
  } catch {
    return NextResponse.json({ error: "文件格式不正确" }, { status: 400 })
  }

  let added = 0
  let skipped = 0
  const errors: string[] = []
  for (const it of items.slice(0, 5000)) {
    if (it.sourceUrl && db().prepare("SELECT 1 AS x FROM products WHERE source_url = ?").get(it.sourceUrl)) {
      skipped++
      continue
    }
    try {
      await ingestProduct({ ...it, device: "导入" })
      added++
    } catch (e) {
      if (errors.length < 5) errors.push(`${it.sourceUrl || it.title}: ${e instanceof Error ? e.message : "失败"}`)
    }
  }
  return NextResponse.json({ ok: true, added, skipped, failed: items.length - added - skipped, errors })
}
