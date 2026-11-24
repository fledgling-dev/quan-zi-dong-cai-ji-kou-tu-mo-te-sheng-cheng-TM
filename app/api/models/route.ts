import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { generateBlankModel } from "@/lib/compose"

export const maxDuration = 300

// Generates one blank (print-free) male model wearing a black or white tee into the shared model library.
export async function POST(req: Request) {
  const body = (await req.json()) as { tone: "black" | "white" }
  if (body.tone !== "black" && body.tone !== "white") {
    return NextResponse.json({ error: "tone 必须是 black 或 white" }, { status: 400 })
  }
  try {
    const model = await generateBlankModel(body.tone)
    return NextResponse.json({ ok: true, model })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "生成失败" }, { status: 500 })
  }
}

// Adjusts where the print lands on this model (center x, top y, width as fractions of the image).
export async function PATCH(req: Request) {
  const body = (await req.json()) as { id: number; px: number; py: number; pw: number }
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, Number(v)))
  db()
    .prepare("UPDATE blank_models SET px = ?, py = ?, pw = ? WHERE id = ?")
    .run(clamp(body.px, 0.2, 0.8), clamp(body.py, 0.1, 0.7), clamp(body.pw, 0.1, 0.7), body.id)
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("id"))
  db().prepare("DELETE FROM blank_models WHERE id = ?").run(id)
  return NextResponse.json({ ok: true })
}
