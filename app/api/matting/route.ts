import { NextResponse } from "next/server"
import { DEFAULT_MATTING_PREFS, getMattingConfig, type MattingPrefs } from "@/lib/engine"
import { matteImage } from "@/lib/matte"

export const maxDuration = 300
export const dynamic = "force-dynamic"

// Body is the raw image. Options travel in the query string; unspecified ones fall back to the saved preferences.
export async function POST(req: Request) {
  const q = new URL(req.url).searchParams
  const saved = getMattingConfig().prefs
  const num = (k: string, d: number) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Number(q.get(k)) : d)
  const flag = (k: string, d: boolean) => (q.has(k) ? q.get(k) === "1" : d)
  const prefs: MattingPrefs = {
    ...DEFAULT_MATTING_PREFS,
    ...saved,
    mode: (q.get("mode") as MattingPrefs["mode"]) || saved.mode,
    shirt: (q.get("shirt") as MattingPrefs["shirt"]) || saved.shirt,
    sensitivity: num("sensitivity", saved.sensitivity),
    feather: num("feather", saved.feather),
    keepAll: flag("keepAll", saved.keepAll),
    keepSmall: flag("keepSmall", saved.keepSmall),
    knockout: flag("knockout", saved.knockout),
    complete: flag("complete", saved.complete),
    threshold: num("threshold", saved.threshold),
    size: (q.get("size") as MattingPrefs["size"]) || saved.size,
    longSide: num("longSide", saved.longSide),
    canvas: q.get("canvas") || saved.canvas,
    align: (q.get("align") as MattingPrefs["align"]) || saved.align,
    padding: num("padding", saved.padding),
    fill: q.get("fill") === "transparent" ? "transparent" : q.get("fill") === "shirt" ? "shirt" : saved.fill,
  }
  const image = Buffer.from(await req.arrayBuffer())
  if (image.length < 100) return NextResponse.json({ error: "图片为空" }, { status: 400 })
  try {
    const r = await matteImage(image, prefs)
    return new Response(new Uint8Array(r.png), {
      headers: {
        "content-type": "image/png",
        "x-method": encodeURIComponent(r.method),
        "x-confidence": String(r.confidence),
        "x-shirt": r.shirt,
        "x-message": encodeURIComponent(r.message),
        "x-seconds": String(r.seconds),
        "x-cost": String(r.cost),
        "access-control-expose-headers": "x-method,x-confidence,x-shirt,x-message,x-seconds,x-cost",
      },
    })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "抠图失败" }, { status: 502 })
  }
}
