import sharp from "./sharp-lazy"
import { extractInk } from "./compose"
import { db } from "./db"
import { readFileRel } from "./files"

const GRID = 32
const MIN_KEEP = 0.5
const MAX_RESULTS = 400

type Fingerprint = { vec: Float32Array; ratio: number }

// 把图缩成固定大小的灰度指纹：透明处垫中性灰，减去均值后归一化，两张图的余弦值就是相似度。
async function fingerprint(png: Buffer): Promise<Fingerprint | null> {
  const meta = await sharp(png).metadata()
  if (!meta.width || !meta.height) return null
  const { data } = await sharp(png)
    .resize({ width: GRID, height: GRID, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const vec = new Float32Array(GRID * GRID)
  let mean = 0
  for (let i = 0; i < vec.length; i++) {
    const a = data[i * 4 + 3] / 255
    const lum = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]
    vec[i] = lum * a + 128 * (1 - a)
    mean += vec[i]
  }
  mean /= vec.length
  let norm = 0
  for (let i = 0; i < vec.length; i++) {
    vec[i] -= mean
    norm += vec[i] * vec[i]
  }
  norm = Math.sqrt(norm)
  if (norm < 1e-3) return null
  for (let i = 0; i < vec.length; i++) vec[i] /= norm
  return { vec, ratio: meta.width / meta.height }
}

function similarity(a: Fingerprint, b: Fingerprint): number {
  let dot = 0
  for (let i = 0; i < a.vec.length; i++) dot += a.vec[i] * b.vec[i]
  const ratio = Math.min(a.ratio, b.ratio) / Math.max(a.ratio, b.ratio)
  return Math.max(0, dot) * Math.sqrt(ratio)
}

async function smallPng(buf: Buffer): Promise<Buffer> {
  return sharp(buf).rotate().resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true }).png().toBuffer()
}

async function inkFingerprint(buf: Buffer) {
  return fingerprint(await extractInk(await smallPng(buf)))
}

async function photoFingerprint(buf: Buffer) {
  return fingerprint(await smallPng(buf))
}

// 文件路径里带编号/时间戳，重新抠图会换路径，所以按路径缓存指纹即可。
const cache = new Map<string, Fingerprint | null>()

async function cached(kind: "ink" | "photo", rel: string): Promise<Fingerprint | null> {
  const key = `${kind}:${rel}`
  if (cache.has(key)) return cache.get(key) ?? null
  let fp: Fingerprint | null = null
  try {
    const buf = await readFileRel(rel)
    fp = kind === "ink" ? await inkFingerprint(buf) : await photoFingerprint(buf)
  } catch {
    fp = null
  }
  cache.set(key, fp)
  return fp
}

async function mapPool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length)
  let next = 0
  await Promise.all(
    Array.from({ length: Math.min(size, items.length) }, async () => {
      while (next < items.length) {
        const i = next++
        out[i] = await fn(items[i])
      }
    }),
  )
  return out
}

export type SimilarHit = { id: number; score: number }

// 用上传的图片在商品库里找同款印花。上传的可以是单独的印花图，也可以是带印花的商品主图：
// 印花图去比对抠出的印花，商品主图去比对原主图，每个商品取更高的那个分数。
export async function findSimilarPrints(query: Buffer): Promise<SimilarHit[]> {
  const [qInk, qPhoto] = await Promise.all([inkFingerprint(query), photoFingerprint(query)])
  if (!qInk && !qPhoto) throw new Error("这张图太空了，认不出印花")

  const rows = db()
    .prepare("SELECT id, print_image, original_image FROM products WHERE print_image IS NOT NULL OR original_image IS NOT NULL")
    .all() as { id: number; print_image: string | null; original_image: string | null }[]

  const scored = await mapPool(rows, 8, async (r): Promise<SimilarHit> => {
    let best = 0
    if (qInk && r.print_image) {
      const fp = await cached("ink", r.print_image)
      if (fp) best = Math.max(best, similarity(qInk, fp))
    }
    if (qPhoto && r.original_image) {
      const fp = await cached("photo", r.original_image)
      if (fp) best = Math.max(best, similarity(qPhoto, fp))
    }
    return { id: r.id, score: best }
  })

  return scored
    .filter((h) => h.score >= MIN_KEEP)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RESULTS)
}
