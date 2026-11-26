import sharp from "sharp"
import { NextResponse } from "next/server"
import { db, now } from "@/lib/db"
import { detectShirtTone } from "@/lib/compose"
import { saveFile } from "@/lib/files"

export const maxDuration = 120

// Adds the user's own blank-tee model photos. tone=auto reads the chest area to guess black or white.
export async function POST(req: Request) {
  const form = await req.formData()
  const toneField = String(form.get("tone") || "auto")
  const side = form.get("side") === "back" ? "back" : "front"
  const files = form.getAll("files").filter((f): f is File => f instanceof File)
  if (!files.length) return NextResponse.json({ error: "没有选择图片" }, { status: 400 })
  const added: number[] = []
  for (const file of files) {
    try {
      const jpeg = await sharp(Buffer.from(await file.arrayBuffer()))
        .rotate()
        .resize({ width: 1800, height: 2400, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: 92 })
        .toBuffer()
      const tone = toneField === "black" || toneField === "white" ? toneField : await detectShirtTone(jpeg)
      const info = db()
        .prepare("INSERT INTO blank_models (tone, side, image, name, source, py, pw, created_at) VALUES (?, ?, '', ?, 'upload', ?, ?, ?)")
        .run(tone, side, file.name.replace(/\.[^.]+$/, "").slice(0, 40), side === "back" ? 0.25 : 0.36, side === "back" ? 0.42 : 0.34, now())
      const id = Number(info.lastInsertRowid)
      db().prepare("UPDATE blank_models SET image = ? WHERE id = ?").run(await saveFile("blank", id, jpeg, "jpg"), id)
      added.push(id)
    } catch {
      // skip files that are not images
    }
  }
  if (!added.length) return NextResponse.json({ error: "图片无法读取" }, { status: 400 })
  return NextResponse.json({ ok: true, added })
}
