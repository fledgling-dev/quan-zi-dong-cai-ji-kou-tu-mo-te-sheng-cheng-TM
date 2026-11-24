import { after, NextResponse } from "next/server"
import { db, getSettings, now, updateProduct } from "@/lib/db"
import { saveFile } from "@/lib/files"
import { runAfterCut } from "@/lib/pipeline"

// Puts an already-cut print into the product library and starts title + model generation, skipping the cutout queue.
export async function POST(req: Request) {
  const q = new URL(req.url).searchParams
  const buf = Buffer.from(await req.arrayBuffer())
  if (buf.length < 100) return NextResponse.json({ error: "图片为空" }, { status: 400 })
  const title = (q.get("title") || "").slice(0, 300)
  const site = q.get("site") || "other"
  const settings = getSettings()
  const lang = settings.langMode === "fixed" ? settings.fixedLang : q.get("lang") || "英文"
  const ts = now()
  const info = db()
    .prepare(
      `INSERT INTO products (site, lang, original_title, created_by, created_at, updated_at, cut_status)
       VALUES (?, ?, ?, '抠图工具', ?, ?, 'done')`,
    )
    .run(site, lang, title, ts, ts)
  const id = Number(info.lastInsertRowid)
  const rel = await saveFile("print", id, buf, "png")
  updateProduct(id, { print_image: rel, cut_by: "抠图工具" })
  after(() => runAfterCut(id))
  return NextResponse.json({ ok: true, id })
}
