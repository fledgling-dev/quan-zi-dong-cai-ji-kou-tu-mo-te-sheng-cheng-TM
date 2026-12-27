import sharp from "./sharp-lazy"
import { extractInk } from "./compose"
import { db } from "./db"
import { readFileRel } from "./files"

const COARSE = 16
const FINE = 32
const COARSE_KEEP = 0.3
const COARSE_TOP = 800
const MIN_KEEP = 0.5
const MAX_RESULTS = 400

type Fingerprint = { vec: Int8Array; ratio: number }
type Source = "ink" | "photo"

// 把图缩成固定大小的灰度指纹：透明处垫中性灰，减去均值后按最大绝对值量化成 int8。
// 搜索时用两张图的余弦值做相似度，指纹本身可以长期存在数据库里，不用每次重新读图。
async function fingerprint(png: Buffer, grid: number): Promise<Fingerprint | null> {
  const meta = await sharp(png).metadata()
  if (!meta.width || !meta.height) return null
  const { data } = await sharp(png)
    .resize({ width: grid, height: grid, fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const n = grid * grid
  const raw = new Float32Array(n)
  let mean = 0
  for (let i = 0; i < n; i++) {
    const a = data[i * 4 + 3] / 255
    const lum = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]
    raw[i] = lum * a + 128 * (1 - a)
    mean += raw[i]
  }
  mean /= n
  let peak = 0
  for (let i = 0; i < n; i++) {
    raw[i] -= mean
    peak = Math.max(peak, Math.abs(raw[i]))
  }
  if (peak < 1e-3) return null
  const vec = new Int8Array(n)
  for (let i = 0; i < n; i++) vec[i] = Math.round((raw[i] / peak) * 127)
  return { vec, ratio: meta.width / meta.height }
}

function norm(vec: Int8Array): number {
  let s = 0
  for (let i = 0; i < vec.length; i++) s += vec[i] * vec[i]
  return Math.sqrt(s)
}

function ratioFactor(a: number, b: number): number {
  return Math.sqrt(Math.min(a, b) / Math.max(a, b))
}

async function smallPng(buf: Buffer): Promise<Buffer> {
  return sharp(buf).rotate().resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true }).png().toBuffer()
}

type Pair = { coarse: Fingerprint; fine: Fingerprint }

async function pairFor(kind: Source, buf: Buffer): Promise<Pair | null> {
  const png = await smallPng(buf)
  const base = kind === "ink" ? await extractInk(png) : png
  const [coarse, fine] = await Promise.all([fingerprint(base, COARSE), fingerprint(base, FINE)])
  return coarse && fine ? { coarse, fine } : null
}

const blob = (v: Int8Array) => Buffer.from(v.buffer, v.byteOffset, v.byteLength)
const unblob = (b: unknown): Int8Array => {
  const u = b as Uint8Array
  return new Int8Array(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength))
}

type Row = { id: number; print_image: string | null; original_image: string | null }
type FpRow = {
  ink_src: string | null
  photo_src: string | null
}

// 给一个商品算好并存下印花和原主图的指纹。图片读不出来也会记下路径，避免反复重试。
async function indexOne(row: Row) {
  const old = db().prepare("SELECT ink_src, photo_src FROM print_fp WHERE product_id = ?").get(row.id) as FpRow | undefined
  async function build(kind: Source, src: string | null) {
    if (!src) return null
    try {
      return await pairFor(kind, await readFileRel(src))
    } catch {
      return null
    }
  }

  const doInk = !!row.print_image && row.print_image !== old?.ink_src
  const doPhoto = !!row.original_image && row.original_image !== old?.photo_src
  const [ink, photo] = await Promise.all([
    doInk ? build("ink", row.print_image) : null,
    doPhoto ? build("photo", row.original_image) : null,
  ])

  db()
    .prepare("INSERT OR IGNORE INTO print_fp (product_id) VALUES (?)")
    .run(row.id)
  if (doInk) {
    db()
      .prepare("UPDATE print_fp SET ink_src = ?, ink_ratio = ?, ink_coarse = ?, ink_fine = ? WHERE product_id = ?")
      .run(row.print_image, ink?.fine.ratio ?? null, ink ? blob(ink.coarse.vec) : null, ink ? blob(ink.fine.vec) : null, row.id)
  }
  if (doPhoto) {
    db()
      .prepare("UPDATE print_fp SET photo_src = ?, photo_ratio = ?, photo_coarse = ?, photo_fine = ? WHERE product_id = ?")
      .run(row.original_image, photo?.fine.ratio ?? null, photo ? blob(photo.coarse.vec) : null, photo ? blob(photo.fine.vec) : null, row.id)
  }
}

const PENDING_WHERE = `
  (p.print_image IS NOT NULL AND f.ink_src IS NOT p.print_image)
  OR (p.original_image IS NOT NULL AND f.photo_src IS NOT p.original_image)`

export function indexStatus(): { total: number; pending: number } {
  const total = (db().prepare("SELECT COUNT(*) AS n FROM products WHERE print_image IS NOT NULL OR original_image IS NOT NULL").get() as { n: number }).n
  const pending = (
    db()
      .prepare(`SELECT COUNT(*) AS n FROM products p LEFT JOIN print_fp f ON f.product_id = p.id WHERE ${PENDING_WHERE}`)
      .get() as { n: number }
  ).n
  return { total, pending }
}

const state = globalThis as unknown as { __fpBusy?: Promise<number>; __fpDirty?: boolean }

// 在时间预算内给还没有指纹的商品补指纹，返回本次补了多少个。同一时间只跑一个，避免重复算。
export async function indexPending(budgetMs: number): Promise<number> {
  if (state.__fpBusy) return state.__fpBusy
  const run = (async () => {
    const deadline = Date.now() + budgetMs
    let done = 0
    while (Date.now() < deadline) {
      const rows = db()
        .prepare(
          `SELECT p.id, p.print_image, p.original_image FROM products p LEFT JOIN print_fp f ON f.product_id = p.id
           WHERE ${PENDING_WHERE} ORDER BY p.id DESC LIMIT 24`,
        )
        .all() as Row[]
      if (!rows.length) break
      await mapPool(rows, 4, indexOne)
      done += rows.length
    }
    if (done) state.__fpDirty = true
    return done
  })()
  state.__fpBusy = run
  try {
    return await run
  } finally {
    state.__fpBusy = undefined
  }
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

// 所有粗指纹常驻内存，一次搜索只是几十万次短向量点积，不碰磁盘和图片。
type Index = {
  ids: Int32Array
  ink: Int8Array
  photo: Int8Array
  inkNorm: Float32Array
  photoNorm: Float32Array
}

const mem = globalThis as unknown as { __fpIndex?: Index }

function loadIndex(): Index {
  if (mem.__fpIndex && !state.__fpDirty) return mem.__fpIndex
  const rows = db()
    .prepare(
      `SELECT f.product_id AS id, f.ink_coarse AS ink, f.photo_coarse AS photo
       FROM print_fp f JOIN products p ON p.id = f.product_id
       WHERE f.ink_coarse IS NOT NULL OR f.photo_coarse IS NOT NULL`,
    )
    .all() as { id: number; ink: unknown; photo: unknown }[]
  const n = rows.length
  const size = COARSE * COARSE
  const index: Index = {
    ids: new Int32Array(n),
    ink: new Int8Array(n * size),
    photo: new Int8Array(n * size),
    inkNorm: new Float32Array(n),
    photoNorm: new Float32Array(n),
  }
  rows.forEach((r, i) => {
    index.ids[i] = r.id
    if (r.ink) {
      const v = unblob(r.ink)
      index.ink.set(v, i * size)
      index.inkNorm[i] = norm(v)
    }
    if (r.photo) {
      const v = unblob(r.photo)
      index.photo.set(v, i * size)
      index.photoNorm[i] = norm(v)
    }
  })
  mem.__fpIndex = index
  state.__fpDirty = false
  return index
}

function dot(a: Int8Array, ao: number, b: Int8Array, bo: number, n: number): number {
  let s = 0
  for (let i = 0; i < n; i++) s += a[ao + i] * b[bo + i]
  return s
}

export type SimilarHit = { id: number; score: number }

// 用上传的图片找同款印花。上传的可以是单独的印花图，也可以是带印花的商品主图：
// 印花图去比对抠出的印花，商品主图去比对原主图，每个商品取更高的分数。
// 先用内存里的粗指纹筛出最像的几百个，再读它们的细指纹精排，所以库再大也是秒出。
export async function findSimilarPrints(query: Buffer): Promise<SimilarHit[]> {
  await indexPending(2500)
  const [qInk, qPhoto] = await Promise.all([pairFor("ink", query), pairFor("photo", query)])
  if (!qInk && !qPhoto) throw new Error("这张图太空了，认不出印花")

  const index = loadIndex()
  const size = COARSE * COARSE
  const qInkNorm = qInk ? norm(qInk.coarse.vec) : 0
  const qPhotoNorm = qPhoto ? norm(qPhoto.coarse.vec) : 0
  const coarse: { i: number; s: number }[] = []
  for (let i = 0; i < index.ids.length; i++) {
    let best = 0
    if (qInk && index.inkNorm[i] > 0) best = Math.max(best, dot(qInk.coarse.vec, 0, index.ink, i * size, size) / (qInkNorm * index.inkNorm[i]))
    if (qPhoto && index.photoNorm[i] > 0) best = Math.max(best, dot(qPhoto.coarse.vec, 0, index.photo, i * size, size) / (qPhotoNorm * index.photoNorm[i]))
    if (best >= COARSE_KEEP) coarse.push({ i, s: best })
  }
  coarse.sort((a, b) => b.s - a.s)
  const top = coarse.slice(0, COARSE_TOP)

  const select = db().prepare(
    "SELECT ink_ratio, ink_fine, photo_ratio, photo_fine FROM print_fp WHERE product_id = ?",
  )
  const hits: SimilarHit[] = []
  for (const c of top) {
    const id = index.ids[c.i]
    const r = select.get(id) as
      | { ink_ratio: number | null; ink_fine: unknown; photo_ratio: number | null; photo_fine: unknown }
      | undefined
    if (!r) continue
    let best = 0
    if (qInk && r.ink_fine) {
      const v = unblob(r.ink_fine)
      const cos = dot(qInk.fine.vec, 0, v, 0, v.length) / (norm(qInk.fine.vec) * norm(v))
      best = Math.max(best, Math.max(0, cos) * ratioFactor(qInk.fine.ratio, r.ink_ratio ?? qInk.fine.ratio))
    }
    if (qPhoto && r.photo_fine) {
      const v = unblob(r.photo_fine)
      const cos = dot(qPhoto.fine.vec, 0, v, 0, v.length) / (norm(qPhoto.fine.vec) * norm(v))
      best = Math.max(best, Math.max(0, cos) * ratioFactor(qPhoto.fine.ratio, r.photo_ratio ?? qPhoto.fine.ratio))
    }
    if (best >= MIN_KEEP) hits.push({ id, score: best })
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, MAX_RESULTS)
}
