import { NextResponse } from "next/server"
import { db, now } from "@/lib/db"
import { saveFile } from "@/lib/files"

export const maxDuration = 120

import { COLOR_NAMES, garmentOf } from "@/lib/garments"

type Item = { tone: string; garment?: string; color?: string; side?: string; name?: string; note?: string; enabled?: number; source?: string; px?: number; py?: number; pw?: number; image: string }

export async function POST(req: Request) {
  const body = (await req.json()) as { kind?: string; models?: Item[] }
  if (body.kind !== "pod-models" || !Array.isArray(body.models)) {
    return NextResponse.json({ error: "不是模特库导出文件" }, { status: 400 })
  }
  let count = 0
  for (const m of body.models) {
    if ((m.tone !== "black" && m.tone !== "white") || !m.image) continue
    const info = db()
      .prepare(
        "INSERT INTO blank_models (tone, side, garment, color, image, name, note, enabled, source, px, py, pw, created_at) VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .run(m.tone, m.side === "back" ? "back" : "front", garmentOf(m.garment).id, COLOR_NAMES.includes(m.color ?? "") ? m.color! : "", m.name ?? "", m.note ?? "", m.enabled === 0 ? 0 : 1, m.source === "upload" ? "upload" : "ai", m.px ?? 0.5, m.py ?? 0.36, m.pw ?? 0.34, now())
    const id = Number(info.lastInsertRowid)
    db().prepare("UPDATE blank_models SET image = ? WHERE id = ?").run(await saveFile("blank", id, Buffer.from(m.image, "base64"), "jpg"), id)
    count++
  }
  return NextResponse.json({ ok: true, count })
}
