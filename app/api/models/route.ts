import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { generateBlankModel } from "@/lib/compose"

export const maxDuration = 300

// Generates one blank (print-free) male model wearing a black or white tee into the shared model library.
export async function POST(req: Request) {
  const body = (await req.json()) as { tone: "black" | "white"; side?: "front" | "back" }
  if (body.tone !== "black" && body.tone !== "white") {
    return NextResponse.json({ error: "tone 必须是 black 或 white" }, { status: 400 })
  }
  try {
    const model = await generateBlankModel(body.tone, body.side === "back" ? "back" : "front")
    return NextResponse.json({ ok: true, model })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "生成失败" }, { status: 500 })
  }
}

// Edits a model: print position, name, note, enabled flag, or tee tone (every field is optional).
export async function PATCH(req: Request) {
  const body = (await req.json()) as {
    id: number
    px?: number
    py?: number
    pw?: number
    name?: string
    note?: string
    enabled?: boolean
    tone?: string
    side?: string
  }
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, Number(v)))
  const sets: string[] = []
  const args: (string | number)[] = []
  if (body.px !== undefined) (sets.push("px = ?"), args.push(clamp(body.px, 0.2, 0.8)))
  if (body.py !== undefined) (sets.push("py = ?"), args.push(clamp(body.py, 0.1, 0.7)))
  if (body.pw !== undefined) (sets.push("pw = ?"), args.push(clamp(body.pw, 0.1, 0.7)))
  if (typeof body.name === "string") (sets.push("name = ?"), args.push(body.name.slice(0, 40)))
  if (typeof body.note === "string") (sets.push("note = ?"), args.push(body.note.slice(0, 200)))
  if (typeof body.enabled === "boolean") (sets.push("enabled = ?"), args.push(body.enabled ? 1 : 0))
  if (body.tone === "black" || body.tone === "white") (sets.push("tone = ?"), args.push(body.tone))
  if (body.side === "front" || body.side === "back") (sets.push("side = ?"), args.push(body.side))
  if (sets.length) db().prepare(`UPDATE blank_models SET ${sets.join(", ")} WHERE id = ?`).run(...args, body.id)
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("id"))
  db().prepare("DELETE FROM blank_models WHERE id = ?").run(id)
  return NextResponse.json({ ok: true })
}
