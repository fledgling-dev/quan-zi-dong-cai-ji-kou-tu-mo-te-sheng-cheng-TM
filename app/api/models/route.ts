import { parseModelAttributes } from "@/lib/model-attributes"
import { NextResponse } from "next/server"
import { db, listBlankModels } from "@/lib/db"
import { generateBlankModel } from "@/lib/compose"
import { syncBlankModels } from "@/lib/qualify"
import { parseImageProvider, type ImageProvider } from "@/lib/ai-image"
import { COLOR_NAMES, colorOf, garmentOf, hasGarment } from "@/lib/garments"

export const maxDuration = 300
export async function GET() { const profiles = db().prepare("SELECT garment,name,attributes FROM garment_profiles").all() as {garment:string;name:string;attributes:string}[]; const byGarment = new Map(profiles.map(p=>[p.garment,p])); return NextResponse.json({ models: listBlankModels().map(m=>({...m,profileName:byGarment.get(m.garment)?.name||"",effectiveTitleAttributes:JSON.stringify({...parseModelAttributes(byGarment.get(m.garment)?.attributes),...parseModelAttributes(m.title_attributes)})})) }) }

// Generates one blank (print-free) male model wearing a black or white tee into the shared model library.
export async function POST(req: Request) {
  const body = (await req.json()) as {
    garment?: string
    color?: string
    side?: "front" | "back"
    gender?: "male" | "female"
    provider?: string
  }
  if (!body.color || !COLOR_NAMES.includes(body.color)) {
    return NextResponse.json({ error: "颜色不在可选范围内" }, { status: 400 })
  }
  try {
    const model = await generateBlankModel(
      garmentOf(body.garment).id,
      body.color,
      body.side === "back" ? "back" : "front",
      body.gender === "female" ? "female" : "male",
      undefined,
    )
    await syncBlankModels(true).catch(() => {})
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
    dpx?: number
    dpy?: number
    dpw?: number
    resetDual?: boolean
    name?: string
    note?: string
    enabled?: boolean
    color?: string
    garment?: string
    side?: string
    title_attributes?: unknown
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
  if (typeof body.color === "string" && COLOR_NAMES.includes(body.color)) {
    sets.push("color = ?", "tone = ?")
    args.push(body.color, colorOf(body.color).dark ? "black" : "white")
  }
  if (typeof body.garment === "string" && hasGarment(body.garment)) (sets.push("garment = ?"), args.push(body.garment))
  if (body.resetDual) sets.push("dpx = NULL", "dpy = NULL", "dpw = NULL")
  if (body.dpx !== undefined) (sets.push("dpx = ?"), args.push(clamp(body.dpx, 0.2, 0.8)))
  if (body.dpy !== undefined) (sets.push("dpy = ?"), args.push(clamp(body.dpy, 0.05, 0.7)))
  if (body.dpw !== undefined) (sets.push("dpw = ?"), args.push(clamp(body.dpw, 0.05, 0.7)))
  if (body.side === "front" || body.side === "back") (sets.push("side = ?"), args.push(body.side))
  if (body.title_attributes !== undefined) (sets.push("title_attributes = ?"), args.push(JSON.stringify(parseModelAttributes(body.title_attributes))))
  if (sets.length) db().prepare(`UPDATE blank_models SET ${sets.join(", ")} WHERE id = ?`).run(...args, body.id)
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("id"))
  db().prepare("DELETE FROM blank_models WHERE id = ?").run(id)
  return NextResponse.json({ ok: true })
}
