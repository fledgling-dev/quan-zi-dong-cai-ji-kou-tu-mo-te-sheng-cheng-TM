import {configuredPrompt} from "./prompt-settings"
import { choice } from "./project-settings"
import { cloudTitle } from "./providers/cloud"
import { compatibleTitle, titleConfig } from "./title-provider"
import { recordUsage } from "./ai-usage"
import { getSetting } from "./db"
import { generateText, Output } from "ai"
import { z } from "zod"
import sharp from "./sharp-lazy"
import { generateImageBuffer, type ImageProvider } from "./ai-image"
import { textModel } from "./ai-model"
import { db, listBlankModels, now, type BlankModel, type Side, type Tone } from "./db"
import { hashBuffer, readFileRel, saveFile } from "./files"
import { colorOf, garmentOf, modelColor, type Spot } from "./garments"

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)

// A cutout often keeps the original tee colour around the artwork as an opaque block. When the edge of the
// artwork is a flat white or black field, that field is the cloth, not the print: turn it transparent so only
// the ink stays. The result is cropped tight to the ink.
export async function extractInk(png: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const w = info.width
  const h = info.height
  let x0 = w
  let y0 = h
  let x1 = -1
  let y1 = -1
  let opaque = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] <= 16) continue
      opaque++
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
    }
  }
  if (!opaque) return png

  const bw = x1 - x0 + 1
  const bh = y1 - y0 + 1
  let paper: Tone | null = null
  if (opaque / (bw * bh) > 0.7) {
    const ring = Math.max(2, Math.round(Math.min(bw, bh) * 0.03))
    let n = 0
    let white = 0
    let black = 0
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (x - x0 >= ring && x1 - x >= ring && y - y0 >= ring && y1 - y >= ring) continue
        const i = (y * w + x) * 4
        if (data[i + 3] <= 16) continue
        n++
        const mx = Math.max(data[i], data[i + 1], data[i + 2])
        const mn = Math.min(data[i], data[i + 1], data[i + 2])
        if (mn >= 225) white++
        else if (mx <= 35) black++
      }
    }
    if (n > 0) paper = white / n > 0.6 ? "white" : black / n > 0.6 ? "black" : null
  }

  const out = Buffer.from(data)
  if (paper) {
    for (let i = 0; i < out.length; i += 4) {
      if (data[i + 3] <= 16) {
        out[i + 3] = 0
        continue
      }
      const r = data[i]
      const g = data[i + 1]
      const b = data[i + 2]
      // Colour is un-blended with the very same alpha it is written with, so laying the ink back over a pure
      // white/black tee reproduces the original pixel instead of boosting its brightness.
      if (paper === "white") {
        const d = (255 - Math.min(r, g, b)) / 255
        const a = clamp01((d - 0.06) / 0.22)
        const k = Math.max(a, 0.08)
        out[i] = Math.round(Math.max(0, Math.min(255, 255 - (255 - r) / k)))
        out[i + 1] = Math.round(Math.max(0, Math.min(255, 255 - (255 - g) / k)))
        out[i + 2] = Math.round(Math.max(0, Math.min(255, 255 - (255 - b) / k)))
        out[i + 3] = Math.round(a * (data[i + 3] / 255) * 255)
      } else {
        const v = Math.max(r, g, b) / 255
        const a = clamp01((v - 0.06) / 0.22)
        const k = Math.max(a, 0.08)
        out[i] = Math.round(Math.min(255, r / k))
        out[i + 1] = Math.round(Math.min(255, g / k))
        out[i + 2] = Math.round(Math.min(255, b / k))
        out[i + 3] = Math.round(a * (data[i + 3] / 255) * 255)
      }
    }
  }

  let ix0 = w
  let iy0 = h
  let ix1 = -1
  let iy1 = -1
  let ink = 0
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (out[(y * w + x) * 4 + 3] <= 24) continue
      ink++
      if (x < ix0) ix0 = x
      if (x > ix1) ix1 = x
      if (y < iy0) iy0 = y
      if (y > iy1) iy1 = y
    }
  }
  // Keying removed (almost) everything: the "paper" guess was wrong, keep the cutout as it came.
  if (paper && ink < opaque * 0.015) return sharp(png).extract({ left: x0, top: y0, width: bw, height: bh }).png().toBuffer()
  if (!ink) return png
  return sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left: ix0, top: iy0, width: ix1 - ix0 + 1, height: iy1 - iy0 + 1 })
    .png()
    .toBuffer()
}

// Detect the original garment from the torso below the typical chest print.
export async function detectOriginalShirtTone(image: Buffer): Promise<Tone | undefined> {
  const { data, info } = await sharp(image).rotate().resize(96, 96, { fit: "fill" })
    .toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  let dark = 0
  let light = 0
  let samples = 0
  for (let y = 53; y < 74; y++) {
    for (let x = 32; x < 64; x++) {
      const i = (y * info.width + x) * info.channels
      const [r, g, b, a] = data.subarray(i, i + 4)
      if (a < 230) continue
      samples++
      if (Math.max(r, g, b) - Math.min(r, g, b) > 36) continue
      const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b
      if (lum < 85) dark++
      if (lum > 160) light++
    }
  }
  if (samples < 100) return undefined
  if (dark >= samples * 0.65) return "black"
  if (light >= samples * 0.65) return "white"
  return undefined
}

// With just a standalone print, select a tee colour based on the ink contrast.
export async function detectTone(printPng: Buffer): Promise<Tone> {
  const { data, info } = await sharp(await extractInk(printPng))
    .resize({ width: 400, height: 400, fit: "inside" })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  let weight = 0
  let lum = 0
  let light = 0
  for (let i = 0; i < data.length; i += info.channels) {
    const a = data[i + 3] / 255
    if (a < 0.5) continue
    const l = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255
    weight += 1
    lum += l
    if (l > 0.5) light += 1
  }
  if (!weight) return "black"
  const mean = lum / weight
  const lightRatio = light / weight
  return mean > 0.5 || lightRatio > 0.55 ? "black" : "white"
}

const LOOKS = [
  "Caucasian, short dark hair, light stubble, strong jawline",
  "Northern European, short blond hair, clean shaven, athletic build",
  "Southern European, dark wavy hair, short beard, tanned skin",
  "American, short brown hair with side part, well-groomed beard",
  "Scandinavian, light brown hair swept back, defined cheekbones",
  "Mixed European, buzz cut, trimmed stubble, broad shoulders",
]

export type Gender = "male" | "female"

const FEMALE_LOOKS = [
  "Caucasian, long wavy blonde hair, natural makeup",
  "Northern European, shoulder-length light brown hair, fresh clean look",
  "Southern European, long dark hair, soft makeup",
  "American, sleek ponytail, minimal makeup",
  "Scandinavian, straight light blonde hair with side part",
  "Mixed European, wavy auburn hair, natural look",
]

const UPPER_BODY =
  "framed as an upper-body shot from the top of the head down to the hips (just below the hem of the garment); legs, trousers and shoes must NOT be visible, and the garment fills most of the frame"

function modelPrompt(garmentId: string, colorName: string, side: Side, index: number, gender: Gender): string {
  const g = garmentOf(garmentId)
  const color = colorOf(colorName)
  const male = gender === "male"
  const pronoun = male ? "He" : "She"
  const person = male
    ? "very handsome, tall, athletic Western male model in his late 20s"
    : "stylish, elegant Western female model in her mid 20s"
  const look = ` (${(male ? LOOKS : FEMALE_LOOKS)[index % LOOKS.length]})`
  const blankArea = side === "back" ? "a completely blank flat upper back" : "a completely blank flat chest area"
  const pose =
    side === "back"
      ? `Back view: ${pronoun.toLowerCase()} stands with the back to the camera, the full back of the garment facing the viewer, head facing forward so only the back of the head and hair are visible, arms relaxed at the sides, ${UPPER_BODY}, with the back centered.`
      : g.zipped
        ? `Front view, facing the camera, standing straight and symmetrical, confident calm expression, ${UPPER_BODY}, with the torso centered. Both arms hang naturally down at the sides: hands, hair, scarves, bag straps and jewelry must NOT touch, hold or cover the zipper, the collar or the chest.`
        : `Front view, facing the camera, arms relaxed at the sides, confident calm expression, ${UPPER_BODY}, with the torso centered.`
  const zipRule = g.zipped
    ? "The garment is ZIPPED UP COMPLETELY: the zipper is fully closed from the hem to the top of the collar, with no gap, no open front and no inner layer showing down the center, so the whole chest forms one smooth, flat, evenly quilted area ready for a chest print."
    : ""
  return [
    `Professional fashion e-commerce photo of a ${person}${look}.`,
    `${pronoun} wears ${g.wear.replaceAll("{color}", color.en)}, with absolutely NO print, NO logo, NO text and NO graphic on the garment - ${blankArea}.`,
    zipRule,
    "The garment must look exactly like the real commercial product described: accurate cut, length, collar, hem, seams, stitching and fabric texture, with no invented decorations.",
    pose,
    "Premium high-end studio lighting, soft light-grey seamless backdrop, sharp focus, realistic skin and fabric texture, magazine quality, 3:4 portrait.",
  ].join(" ")
}

export async function generateBlankModel(
  garmentId: string,
  colorName: string,
  side: Side = "front",
  gender: Gender = "male",
  provider?: ImageProvider,
): Promise<BlankModel> {
  const g = garmentOf(garmentId)
  const color = colorOf(colorName)
  const tone: Tone = color.dark ? "black" : "white"
  const spot = side === "back" ? g.back : g.front
  const count = listBlankModels().filter((m) => m.garment === g.id && modelColor(m) === color.name && m.side === side).length
  const { image } = await generateImageBuffer({
    prompt: configuredPrompt("model-blank",modelPrompt(g.id,color.name,side,count,gender),g.wear.replaceAll("{color}",color.en)+" "+side+" "+gender),
    aspect: "3:4",
    kind: "空白模特",
    provider: provider ?? choice("blank"),
  })
  const buffer = await sharp(image).jpeg({ quality: 92 }).toBuffer()
  const info = db()
    .prepare("INSERT INTO blank_models (tone, side, garment, color, image, px, py, pw, created_at) VALUES (?, ?, ?, ?, '', ?, ?, ?, ?)")
    .run(tone, side, g.id, color.name, side === "front" ? (g.px ?? 0.5) : 0.5, spot.py, spot.pw, now())
  const id = Number(info.lastInsertRowid)
  const rel = await saveFile("blank", id, buffer, "jpg")
  db().prepare("UPDATE blank_models SET image = ?, hash = ? WHERE id = ?").run(rel, hashBuffer(buffer), id)
  return db().prepare("SELECT * FROM blank_models WHERE id = ?").get(id) as BlankModel
}

// Reads the original photo to tell whether the print sits on the front or the back of the tee.
export async function detectSide(original: Buffer): Promise<Side> {
  const selected = choice("side")
  if (selected === "front") return "front"
  const kind = "印花正反面识别"
  const model = selected==="relay" ? getSetting("relayVisionModel") : selected==="compatible" ? titleConfig().model : process.env.POD_GOOGLE_TEXT_MODEL || "gemini-3.6-flash"
  const ledger = {provider:selected==="google" ? "google" as const : "relay" as const, model, kind, cost:0}
  try {
    const image = await sharp(original)
      .resize({ width: 768, height: 768, fit: "inside" })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 82 })
      .toBuffer()
    if(selected !== "google"){
      const system = '判断商品图中印花在衣服正面还是背面。只返回 JSON，字段 side 取值 front 或 back。'
      const native = selected==="qwen" || selected==="seedream"
      const result = native
        ? JSON.parse((await cloudTitle(selected,system,"判断印花位置",image,kind)).trim().replace(/^```(?:json)?\s*|\s*```$/gi,""))
        : await compatibleTitle(system,"判断印花位置",image,selected,true)
      const side = z.object({side:z.enum(["front","back"])}).parse(result).side
      if (!native) recordUsage({...ledger,note:"请查服务商账单"})
      return side
    }
    const { output } = await generateText({
      model: textModel(),
      output: Output.object({ schema: z.object({ side: z.enum(["front", "back"]) }) }),
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: "这是一张 T 恤商品图。判断图中印花位于衣服的正面（胸前）还是背面（背部）。模特背对镜头、能看到后脑勺和肩胛、或平铺图显示的是衣服背面，都算 back；其余算 front。",
            },
            { type: "image", image },
          ],
        },
      ],
    })
    recordUsage(ledger)
    return output.side
  } catch (e) {
    if(selected!=="qwen" && selected!=="seedream") recordUsage({...ledger,ok:false,note:e instanceof Error?e.message:"识别失败"})
    return "front"
  }
}

export function pickBlankModel(garmentId: string, colorName: string, side: Side, preferId?: number | null): BlankModel | undefined {
  const models = listBlankModels().filter((m) => m.garment === garmentId && modelColor(m) === colorName && m.side === side && m.enabled)
  if (!models.length) return undefined
  if (preferId) {
    const hit = models.find((m) => m.id === preferId)
    if (hit) return hit
  }
  // Least-used first so products spread across the model library.
  return models.sort((a, b) => a.uses - b.uses || a.id - b.id)[0]
}

// Puts the print on the chest and lets the fabric's own light/shadow modulate it so it reads as printed cloth.
export async function composeOnModel(blank: BlankModel, printPng: Buffer, spot?: Spot): Promise<Buffer> {
  const base = sharp(await readFileRel(blank.image))
  const meta = await base.metadata()
  const W = meta.width ?? 768
  const H = meta.height ?? 1024

  const g = garmentOf(blank.garment)
  const px = spot?.px ?? blank.px
  const py = spot?.py ?? blank.py
  const pw = spot?.pw ?? blank.pw
  const maxH = spot?.maxH ?? (blank.side === "back" ? g.back.maxH : g.front.maxH)

  const trimmed = await extractInk(printPng)
  const printW = Math.max(40, Math.round(pw * W))
  const resized = sharp(trimmed)
    .resize({ width: printW, height: Math.round(H * maxH), fit: "inside", kernel: "lanczos3" })
    .sharpen({ sigma: 0.7, m1: 0.8, m2: 1.4 })
  const { data: pr, info: pi } = await resized.ensureAlpha().raw().toBuffer({ resolveWithObject: true })

  const left = Math.max(0, Math.min(W - pi.width, Math.round(px * W - pi.width / 2)))
  const top = Math.max(0, Math.min(H - pi.height, Math.round(py * H)))

  const region = await sharp(await base.clone().toBuffer())
    .extract({ left, top, width: pi.width, height: pi.height })
    .removeAlpha()
    .raw()
    .toBuffer()

  // Local fabric brightness relative to its average becomes a soft shading factor.
  const gray = new Float32Array(pi.width * pi.height)
  let mean = 0
  for (let p = 0, i = 0; p < gray.length; p++, i += 3) {
    gray[p] = 0.299 * region[i] + 0.587 * region[i + 1] + 0.114 * region[i + 2]
    mean += gray[p]
  }
  mean = Math.max(mean / gray.length, 1)
  const isDark = mean < 90

  const out = Buffer.from(region)
  for (let p = 0, i = 0, j = 0; p < gray.length; p++, i += 3, j += 4) {
    const alpha = (pr[j + 3] / 255) * 0.94
    if (alpha <= 0) continue
    const shade = isDark
      ? Math.min(1.15, Math.max(0.85, 0.92 + (gray[p] - mean) / 255))
      : Math.min(1.05, Math.max(0.72, 0.9 + (gray[p] - mean) / 160))
    // Ink soaks into the cloth: on a light tee the folds and weave still show through dark ink.
    const showThrough = isDark ? 0 : 0.09 * gray[p]
    for (let c = 0; c < 3; c++) {
      const v = Math.min(255, pr[j + c] * shade + showThrough)
      out[i + c] = Math.round(region[i + c] * (1 - alpha) + v * alpha)
    }
  }

  const patch = await sharp(out, { raw: { width: pi.width, height: pi.height, channels: 3 } })
    .png()
    .toBuffer()
  return sharp(await base.toBuffer())
    .composite([{ input: patch, left, top }])
    .jpeg({ quality: 93 })
    .toBuffer()
}

export type PrintApplier = (blank: BlankModel, printPng: Buffer, spot?: Spot) => Promise<Buffer>

const pct = (v: number) => `${Math.round(clamp01(v) * 100)}%`

// 让所选的 AI 模型真正生成：把空白模特照和印花一起交给它，由模型把印花「穿」到衣服上。
export function aiApplier(provider: ImageProvider): PrintApplier {
  return async (blank, printPng, spot) => {
    const g = garmentOf(blank.garment)
    const color = colorOf(modelColor(blank))
    const px = spot?.px ?? blank.px
    const py = spot?.py ?? blank.py
    const pw = spot?.pw ?? blank.pw
    const area = blank.side === "back" ? "upper back" : "chest"

    const base = await sharp(await readFileRel(blank.image))
      .resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 92 })
      .toBuffer({ resolveWithObject: true })
    const art = await sharp(await extractInk(printPng))
      .resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#8a8a8a" })
      .jpeg({ quality: 94 })
      .toBuffer()

    const prompt = [
      `Image 1 is a photo of a model wearing a plain blank ${g.wear.replaceAll("{color}", color.en)} with no print.`,
      "Image 2 is the print artwork on a flat grey background (the grey is NOT part of the artwork).",
      `Edit image 1: print the artwork from image 2 onto the ${area} of the garment, horizontally centered at about ${pct(px)} from the left edge of the image, its top edge at about ${pct(py)} from the top, and about ${pct(pw)} of the image width wide.`,
      "Reproduce the artwork exactly: same shapes, colors, text, spelling and proportions, without cropping, redrawing, restyling or adding anything. It must look like a real screen print, following the fabric folds, lighting and shadows.",
      "Keep everything else in image 1 completely unchanged: the person, face, pose, garment color and cut, background, lighting and framing. Add no other logo, text or decoration. Output the same 3:4 portrait composition.",
    ].join(" ")

    const { image } = await generateImageBuffer({ prompt:configuredPrompt("model-tryon",prompt,prompt.split("Reproduce")[0]) , images: [base.data, art], aspect: "3:4", kind: "AI 模特图贴印花", provider })
    return sharp(image)
      .resize({ width: base.info.width, height: base.info.height, fit: "cover" })
      .jpeg({ quality: 93 })
      .toBuffer()
  }
}

// 双面合成里这个模特的印花位置：模特库里单独调过就用调过的，否则用款式默认值。
function dualSpot(model: BlankModel, fallback: Spot): Spot {
  return {
    px: model.dpx ?? fallback.px,
    py: model.dpy ?? fallback.py,
    pw: model.dpw ?? fallback.pw,
    maxH: fallback.maxH,
  }
}

// Double-sided layout: the back model carries the big print, and a round inset at the bottom-right shows the
// front model of the same tee with the small chest print.
export async function composeDualOnModels(
  back: BlankModel,
  front: BlankModel,
  printPng: Buffer,
  apply: PrintApplier = composeOnModel,
): Promise<Buffer> {
  const dual = garmentOf(back.garment).dual
  if (!dual) return apply(back, printPng)

  const big = await apply(back, printPng, dualSpot(back, dual.back))
  const small = await apply(front, printPng, dualSpot(front, dual.front))
  const bigMeta = await sharp(big).metadata()
  const smallMeta = await sharp(small).metadata()
  const W = bigMeta.width ?? 768
  const H = bigMeta.height ?? 1024
  const fw = smallMeta.width ?? 768
  const fh = smallMeta.height ?? 1024

  const cropTop = Math.round(fh * dual.crop)
  const side = Math.max(1, Math.min(fw, fh - cropTop))
  const diameter = Math.round(W * 0.4)
  const ring = Math.max(4, Math.round(W * 0.008))
  const outer = diameter + ring * 2
  const margin = Math.round(W * 0.03)

  const disc = (d: number) => Buffer.from(`<svg width="${d}" height="${d}"><circle cx="${d / 2}" cy="${d / 2}" r="${d / 2}" fill="#fff"/></svg>`)
  const inset = await sharp(small)
    .extract({ left: Math.round((fw - side) / 2), top: cropTop, width: side, height: side })
    .resize(diameter, diameter, { fit: "cover" })
    .ensureAlpha()
    .composite([{ input: disc(diameter), blend: "dest-in" }])
    .png()
    .toBuffer()

  return sharp(big)
    .composite([
      { input: disc(outer), left: W - outer - margin, top: H - outer - margin },
      { input: inset, left: W - outer - margin + ring, top: H - outer - margin + ring },
    ])
    .jpeg({ quality: 93 })
    .toBuffer()
}

// Reads the chest area of an uploaded model photo to tell whether the tee is black or white.
export async function detectShirtTone(image: Buffer): Promise<Tone> {
  const meta = await sharp(image).metadata()
  const w = meta.width ?? 0
  const h = meta.height ?? 0
  if (!w || !h) return "black"
  const { data } = await sharp(image)
    .extract({ left: Math.round(w * 0.38), top: Math.round(h * 0.38), width: Math.round(w * 0.24), height: Math.round(h * 0.16) })
    .resize(24, 24, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  let lum = 0
  for (let i = 0; i < data.length; i += 3) lum += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255
  return lum / (data.length / 3) > 0.5 ? "white" : "black"
}
