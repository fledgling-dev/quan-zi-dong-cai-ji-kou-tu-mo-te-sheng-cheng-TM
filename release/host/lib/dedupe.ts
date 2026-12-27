import { db } from "./db"
import { hashBuffer, readFileRel, removeFileRel } from "./files"
import { deleteProducts } from "./library"

async function fillHash(table: "products" | "inbox" | "blank_models"): Promise<void> {
  const column = table === "blank_models" ? "hash" : "image_hash"
  const imageColumn = table === "blank_models" ? "image" : "original_image"
  const rows = db()
    .prepare(`SELECT id, ${imageColumn} AS rel FROM ${table} WHERE ${column} IS NULL AND ${imageColumn} IS NOT NULL AND ${imageColumn} != ''`)
    .all() as { id: number; rel: string }[]
  for (const r of rows) {
    try {
      const buf = await readFileRel(r.rel)
      db().prepare(`UPDATE ${table} SET ${column} = ? WHERE id = ?`).run(hashBuffer(buf), r.id)
    } catch {
      // 文件丢了就跳过
    }
  }
}

// 模特库里内容完全一样的图只留最早那张；用到被删模特的商品改指向保留的那张。
export async function dedupeModels(): Promise<number> {
  await fillHash("blank_models")
  const rows = db().prepare("SELECT id, image, hash FROM blank_models WHERE hash IS NOT NULL ORDER BY id").all() as {
    id: number
    image: string
    hash: string
  }[]
  const keep = new Map<string, number>()
  const drop: { id: number; image: string; keep: number }[] = []
  for (const r of rows) {
    const k = keep.get(r.hash)
    if (k === undefined) keep.set(r.hash, r.id)
    else drop.push({ id: r.id, image: r.image, keep: k })
  }
  for (const d of drop) {
    db().prepare("UPDATE products SET model_id = ? WHERE model_id = ?").run(d.keep, d.id)
    db().prepare("DELETE FROM blank_models WHERE id = ?").run(d.id)
    if (d.image) await removeFileRel(d.image)
  }
  return drop.length
}

// 原主图去重：收集箱里和商品库重复的删掉；商品库里同一张主图的多个商品只留进度最好的一个（已合格 > 有试穿图 > 最早）。
export async function dedupeOriginals(): Promise<{ inbox: number; products: number }> {
  await fillHash("products")
  await fillHash("inbox")

  const products = db()
    .prepare("SELECT id, image_hash, qualified, model_image FROM products WHERE trashed_at IS NULL AND image_hash IS NOT NULL")
    .all() as { id: number; image_hash: string; qualified: number; model_image: string | null }[]
  const best = new Map<string, (typeof products)[number]>()
  const score = (p: (typeof products)[number]) => p.qualified * 2 + (p.model_image ? 1 : 0)
  const losers: number[] = []
  for (const p of products) {
    const b = best.get(p.image_hash)
    if (!b) best.set(p.image_hash, p)
    else if (score(p) > score(b)) (losers.push(b.id), best.set(p.image_hash, p))
    else losers.push(p.id)
  }
  if (losers.length) await deleteProducts({ ids: losers })

  const known = new Set(best.keys())
  const inbox = db().prepare("SELECT id, image_hash, original_image FROM inbox WHERE image_hash IS NOT NULL ORDER BY id").all() as {
    id: number
    image_hash: string
    original_image: string | null
  }[]
  let inboxDropped = 0
  for (const r of inbox) {
    if (known.has(r.image_hash)) {
      db().prepare("DELETE FROM inbox WHERE id = ?").run(r.id)
      if (r.original_image) await removeFileRel(r.original_image)
      inboxDropped++
    } else known.add(r.image_hash)
  }
  return { inbox: inboxDropped, products: losers.length }
}
