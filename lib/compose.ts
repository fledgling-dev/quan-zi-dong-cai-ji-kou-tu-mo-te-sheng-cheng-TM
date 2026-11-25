import { generateImage } from "ai"
import sharp from "sharp"
import { explainAiError, imageModel } from "./ai-model"
import { db, listBlankModels, now, type BlankModel, type Tone } from "./db"
import { readFileRel, saveFile } from "./files"

// Light prints go on a black tee, dark prints on a white tee.
export async function detectTone(printPng: Buffer): Promise<Tone> {
  const { data, info } = await sharp(printPng)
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

function modelPrompt(tone: Tone, index: number): string {
  const tee = tone === "black" ? "solid pure black" : "solid pure white"
  const look = LOOKS[index % LOOKS.length]
  return [
    `Professional fashion e-commerce photo of a very handsome, tall, athletic Western male model in his late 20s (${look}).`,
    `He wears a plain ${tee} short-sleeve crew-neck cotton T-shirt, regular fit, with absolutely NO print, NO logo, NO text and NO graphic on the shirt - a completely blank flat chest area.`,
    "Front view, facing the camera, arms relaxed at the sides, confident calm expression, framed from head to mid-thigh with the torso centered.",
    "Premium high-end studio lighting, soft light-grey seamless backdrop, sharp focus, realistic skin and fabric texture, magazine quality, 3:4 portrait.",
  ].join(" ")
}

export async function generateBlankModel(tone: Tone): Promise<BlankModel> {
  const count = (db().prepare("SELECT COUNT(*) AS c FROM blank_models WHERE tone = ?").get(tone) as { c: number }).c
  let image
  try {
    ;({ image } = await generateImage({
      model: imageModel(),
      prompt: modelPrompt(tone, count),
      aspectRatio: "3:4",
    }))
  } catch (e) {
    throw explainAiError(e)
  }
  const buffer = await sharp(Buffer.from(image.uint8Array)).jpeg({ quality: 92 }).toBuffer()
  const info = db()
    .prepare("INSERT INTO blank_models (tone, image, created_at) VALUES (?, '', ?)")
    .run(tone, now())
  const id = Number(info.lastInsertRowid)
  const rel = await saveFile("blank", id, buffer, "jpg")
  db().prepare("UPDATE blank_models SET image = ? WHERE id = ?").run(rel, id)
  return db().prepare("SELECT * FROM blank_models WHERE id = ?").get(id) as BlankModel
}

export function pickBlankModel(tone: Tone, preferId?: number | null): BlankModel | undefined {
  const models = listBlankModels().filter((m) => m.tone === tone && m.enabled)
  if (!models.length) return undefined
  if (preferId) {
    const hit = listBlankModels().find((m) => m.id === preferId)
    if (hit) return hit
  }
  // Least-used first so products spread across the model library.
  return models.sort((a, b) => a.uses - b.uses || a.id - b.id)[0]
}

// Puts the print on the chest and lets the fabric's own light/shadow modulate it so it reads as printed cloth.
export async function composeOnModel(blank: BlankModel, printPng: Buffer): Promise<Buffer> {
  const base = sharp(await readFileRel(blank.image))
  const meta = await base.metadata()
  const W = meta.width ?? 768
  const H = meta.height ?? 1024

  const trimmed = await sharp(printPng).trim({ threshold: 5 }).toBuffer()
  const printW = Math.max(40, Math.round(blank.pw * W))
  const resized = sharp(trimmed).resize({ width: printW, height: Math.round(H * 0.42), fit: "inside" })
  const { data: pr, info: pi } = await resized.ensureAlpha().raw().toBuffer({ resolveWithObject: true })

  const left = Math.max(0, Math.min(W - pi.width, Math.round(blank.px * W - pi.width / 2)))
  const top = Math.max(0, Math.min(H - pi.height, Math.round(blank.py * H)))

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
    const alpha = (pr[j + 3] / 255) * 0.97
    if (alpha <= 0) continue
    const shade = isDark
      ? Math.min(1.15, Math.max(0.85, 0.92 + (gray[p] - mean) / 255))
      : Math.min(1.05, Math.max(0.72, 0.9 + (gray[p] - mean) / 160))
    for (let c = 0; c < 3; c++) {
      const v = Math.min(255, pr[j + c] * shade)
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
