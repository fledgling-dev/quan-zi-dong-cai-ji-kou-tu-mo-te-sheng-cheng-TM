import sharp from "./sharp-lazy"
import { detectOriginalShirtTone } from "./compose"
import type { Tone } from "./db"
import { engineMatte, type MattingPrefs } from "./engine"
import { getPrices, recordUsage } from "./ai-usage"
import { aiPrint } from "./print-ai"
import { volcMatting } from "./providers/cloud"
import type { ImageProvider } from "./ai-image"

export type MatteResult = {
  png: Buffer
  method: string
  confidence: number
  shirt: string
  message: string
  seconds: number
  cost: number
}

type CloudMode = "qwen" | "relay" | "seedream" | "volc"

const isCloud = (m: string): m is CloudMode => m === "qwen" || m === "relay" || m === "seedream" || m === "volc"

// Local engine modes go to the Python engine; qwen / seedream / volc are cloud APIs that bill per call.
export async function matteImage(image: Buffer, prefs: MattingPrefs): Promise<MatteResult> {
  if (!isCloud(prefs.mode)) return { ...(await engineMatte(image, { ...prefs, fill: "transparent" })), cost: 0 }
  const started = Date.now()
  const done = (png: Buffer, method: string, shirt: string, message: string, cost: number): MatteResult => ({
    png,
    method,
    confidence: 0.8,
    shirt,
    message,
    seconds: Math.round((Date.now() - started) / 100) / 10,
    cost,
  })

  if (prefs.mode === "volc") {
    let cutout: Buffer
    try {
      cutout = await volcMatting(image)
    } catch (e) {
      recordUsage({ provider: "volc", model: "saliency_seg", kind: "抠图", cost: 0, ok: false, note: e instanceof Error ? e.message : String(e) })
      throw e
    }
    const cost = recordUsage({ provider: "volc", model: "saliency_seg", kind: "抠图", cost: getPrices().volc })
    return done(
      await finishPrint(cutout, prefs),
      "火山显著性分割",
      prefs.shirt === "auto" ? "" : prefs.shirt,
      "火山抠图会把画面里的主体整个抠出来：穿在身上的商品图会连衣服一起保留，更适合已经是平铺印花的图片。",
      cost,
    )
  }

  const tone = await shirtTone(image, prefs.shirt)
  // Give the redraw model isolated artwork, never a photo of the whole garment.
  const local = await engineMatte(image, { ...prefs, mode: "local", shirt: tone, size: "crop", padding: 20, fill: "transparent" })
  const reference = await sharp(local.png).flatten({ background: "#808080" }).png().toBuffer()
  const meter = { cost: 0 }
  const print = await aiPrint({
    mode: "extract", tone, print: null, original: reference, provider: prefs.mode as ImageProvider, meter,
  })
  const label = prefs.mode === "relay" ? "中转站重绘提取" : prefs.mode === "qwen" ? "千问 Qwen-Image 重绘提取" : "豆包 Seedream 重绘提取"
  return done(await finishPrint(print, prefs), label, tone, "云端 AI 提取的细小文字和花纹可能与原图略有差异，请核对后再用。", meter.cost)
}

// The colour of the tee in the photo, judged from the centre where the shirt dominates the frame.
async function shirtTone(original: Buffer, pref: MattingPrefs["shirt"]): Promise<Tone> {
  if (pref === "black" || pref === "white") return pref
  return (await detectOriginalShirtTone(original)) ?? "white"
}

// Applies the output size and padding while preserving transparency.
async function finishPrint(print: Buffer, p: MattingPrefs): Promise<Buffer> {
  const clear = { r: 0, g: 0, b: 0, alpha: 0 }
  const pad = Math.max(0, Math.round(p.padding || 0))

  if (p.size === "canvas") {
    const m = /^(\d{2,5})\s*[x*×]\s*(\d{2,5})$/i.exec((p.canvas || "").trim())
    if (m) {
      const cw = Number(m[1])
      const ch = Number(m[2])
      const inner = await sharp(print)
        .resize({ width: Math.max(1, cw - pad * 2), height: Math.max(1, ch - pad * 2), fit: "inside" })
        .png()
        .toBuffer()
      const meta = await sharp(inner).metadata()
      const left = Math.round((cw - (meta.width ?? cw)) / 2)
      const top = p.align === "top" ? pad : Math.round((ch - (meta.height ?? ch)) / 2)
      const base = await sharp(Buffer.alloc(cw * ch * 4), { raw: { width: cw, height: ch, channels: 4 } })
        .png()
        .toBuffer()
      return sharp(base)
        .composite([{ input: inner, left, top }])
        .png()
        .toBuffer()
    }
  }

  let img = sharp(print)
  if (p.size === "long" && p.longSide > 0) {
    const meta = await sharp(print).metadata()
    const landscape = (meta.width ?? 0) >= (meta.height ?? 0)
    img = img.resize(landscape ? { width: p.longSide } : { height: p.longSide })
  }
  img = img.extend({ top: pad, bottom: pad, left: pad, right: pad, background: clear })
  return img.png().toBuffer()
}
