import { parseModelAttributes } from "@/lib/model-attributes"
import { NextResponse } from "next/server"
import { db, now } from "@/lib/db"
import { hashBuffer, saveFile } from "@/lib/files"
import { syncBlankModels } from "@/lib/qualify"

export const maxDuration = 120

import { COLOR_NAMES, garmentOf } from "@/lib/garments"

type Item = { title_attributes?: unknown; tone: string; garment?: string; color?: string; side?: string; name?: string; note?: string; enabled?: number; source?: string; px?: number; py?: number; pw?: number; image: string }

export async function POST(req: Request) {
  const body = (await req.json()) as { kind?: string; models?: Item[] }
  if (body.kind !== "pod-models" || !Array.isArray(body.models)) {
    return NextResponse.json({ error: "不是模特库导出文件" }, { status: 400 })
  }
  let count = 0
  for (const m of body.models) {
    if ((m.tone !== "black" && m.tone !== "white") || !m.image) continue
    const buf = Buffer.from(m.image, "base64")
    const hash = hashBuffer(buf)
    if (db().prepare("SELECT 1 FROM blank_models WHERE hash = ?").get(hash)) continue
    const info = db()
      .prepare(
        "INSERT INTO blank_models (tone, side, garment, color, image, name, note, enabled, source, px, py, pw, created_at, title_attributes) VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(m.tone, m.side === "back" ? "back" : "front", garmentOf(m.garment).id, COLOR_NAMES.includes(m.color ?? "") ? m.color! : "", m.name ?? "", m.note ?? "", m.enabled === 0 ? 0 : 1, m.source === "upload" ? "upload" : "ai", m.px ?? 0.5, m.py ?? 0.36, m.pw ?? 0.34, now(), JSON.stringify(parseModelAttributes(m.title_attributes)))
    const id = Number(info.lastInsertRowid)
    db().prepare("UPDATE blank_models SET image = ?, hash = ? WHERE id = ?").run(await saveFile("blank", id, buf, "jpg"), hash, id)
    count++
  }
  await syncBlankModels(true).catch(() => {})
  return NextResponse.json({ ok: true, count })
}
