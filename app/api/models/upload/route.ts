import { parseModelAttributes } from "@/lib/model-attributes"
import sharp from "@/lib/sharp-lazy"
import { NextResponse } from "next/server"
import { db, now } from "@/lib/db"
import { detectShirtTone } from "@/lib/compose"
import { hashBuffer, saveFile } from "@/lib/files"
import { syncBlankModels } from "@/lib/qualify"
import { COLOR_NAMES, DEFAULT_GARMENT, colorOf, garmentOf, toneColor } from "@/lib/garments"

export const maxDuration = 120

// Adds the user's own blank-tee model photos. tone=auto reads the chest area to guess black or white.
export async function POST(req: Request) {
  const form = await req.formData()
  const colorField = String(form.get("color") || "auto")
  const garment = garmentOf(String(form.get("garment") || DEFAULT_GARMENT))
  const attributes = JSON.stringify(parseModelAttributes(form.get("title_attributes")))
  const side = form.get("side") === "back" ? "back" : "front"
  const spot = side === "back" ? garment.back : garment.front
  const files = form.getAll("files").filter((f): f is File => f instanceof File)
  if (!files.length) return NextResponse.json({ error: "没有选择图片" }, { status: 400 })
  const added: number[] = []
  let skipped = 0
  for (const file of files) {
    try {
      const jpeg = await sharp(Buffer.from(await file.arrayBuffer()))
        .rotate()
        .resize({ width: 1800, height: 2400, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: 92 })
        .toBuffer()
      const hash = hashBuffer(jpeg)
      if (db().prepare("SELECT 1 FROM blank_models WHERE hash = ?").get(hash)) {
        skipped++
        continue
      }
      const picked = COLOR_NAMES.includes(colorField) ? colorOf(colorField) : null
      const tone = picked ? (picked.dark ? "black" : "white") : await detectShirtTone(jpeg)
      const color = picked ? picked.name : toneColor(tone)
      const info = db()
        .prepare("INSERT INTO blank_models (tone, side, garment, color, image, name, source, py, pw, created_at, title_attributes) VALUES (?, ?, ?, ?, '', ?, 'upload', ?, ?, ?, ?)")
        .run(tone, side, garment.id, color, file.name.replace(/\.[^.]+$/, "").slice(0, 40), spot.py, spot.pw, now(), attributes)
      const id = Number(info.lastInsertRowid)
      db().prepare("UPDATE blank_models SET image = ?, hash = ? WHERE id = ?").run(await saveFile("blank", id, jpeg, "jpg"), hash, id)
      added.push(id)
    } catch {
      // skip files that are not images
    }
  }
  if (!added.length && !skipped) return NextResponse.json({ error: "图片无法读取" }, { status: 400 })
  await syncBlankModels(true).catch(() => {})
  return NextResponse.json({ ok: true, added, skipped })
}
