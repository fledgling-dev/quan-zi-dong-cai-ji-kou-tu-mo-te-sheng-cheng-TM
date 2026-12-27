import { db, now } from "./db"
import { removeFileRel } from "./files"

export type InboxItem = {
  id: number
  site: string
  lang: string
  source_url: string | null
  original_title: string
  original_image: string | null
  image_hash: string | null
  created_by: string | null
  created_at: string
}

type Scope = { ids?: number[]; all?: boolean }

export function inboxCount(): number {
  return (db().prepare("SELECT COUNT(*) AS n FROM inbox").get() as { n: number }).n
}

export function listInbox(o: { page?: number; size?: number; q?: string }): { rows: InboxItem[]; total: number } {
  const q = (o.q ?? "").trim()
  const where = q ? "WHERE original_title LIKE ? OR source_url LIKE ?" : ""
  const args = q ? [`%${q}%`, `%${q}%`] : []
  const size = Math.min(200, Math.max(1, Math.floor(o.size ?? 60)))
  const page = Math.max(1, Math.floor(o.page ?? 1))
  const total = (db().prepare(`SELECT COUNT(*) AS n FROM inbox ${where}`).get(...args) as { n: number }).n
  const rows = db()
    .prepare(`SELECT * FROM inbox ${where} ORDER BY id DESC LIMIT ? OFFSET ?`)
    .all(...args, size, (page - 1) * size) as InboxItem[]
  return { rows, total }
}

function selectRows(scope: Scope): InboxItem[] {
  if (scope.ids?.length) {
    const marks = scope.ids.map(() => "?").join(",")
    return db().prepare(`SELECT * FROM inbox WHERE id IN (${marks}) ORDER BY id`).all(...scope.ids) as InboxItem[]
  }
  if (scope.all) return db().prepare("SELECT * FROM inbox ORDER BY id").all() as InboxItem[]
  return []
}

export async function deleteInbox(scope: Scope): Promise<number> {
  const rows = selectRows(scope)
  if (!rows.length) return 0
  const del = db().prepare("DELETE FROM inbox WHERE id = ?")
  db().exec("BEGIN")
  try {
    for (const r of rows) del.run(r.id)
    db().exec("COMMIT")
  } catch (e) {
    db().exec("ROLLBACK")
    throw e
  }
  await Promise.all(rows.map((r) => (r.original_image ? removeFileRel(r.original_image) : Promise.resolve())))
  return rows.length
}

// 把收集箱里选中的主图放进商品库，并记下要印到哪些款式+颜色的模特；之后商品库会自动抠图、识别、搭配这些模特。
export async function moveInboxToLibrary(scope: Scope & { targets: string[] }): Promise<{ moved: number; skipped: number }> {
  const rows = selectRows(scope)
  if (!rows.length) return { moved: 0, skipped: 0 }
  const targets = scope.targets.length ? JSON.stringify(scope.targets) : null
  const exists = db().prepare("SELECT 1 FROM products WHERE source_url = ?")
  const sameImage = db().prepare("SELECT 1 FROM products WHERE image_hash = ?")
  const insert = db().prepare(
    `INSERT INTO products (site, lang, source_url, original_title, original_image, image_hash, target_models, created_by, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  )
  const del = db().prepare("DELETE FROM inbox WHERE id = ?")
  const duplicated: string[] = []
  let moved = 0
  db().exec("BEGIN")
  try {
    const ts = now()
    for (const r of rows) {
      if ((r.source_url && exists.get(r.source_url)) || (r.image_hash && sameImage.get(r.image_hash))) {
        if (r.original_image) duplicated.push(r.original_image)
      } else {
        insert.run(r.site, r.lang, r.source_url, r.original_title, r.original_image, r.image_hash, targets, r.created_by, ts, ts)
        moved++
      }
      del.run(r.id)
    }
    db().exec("COMMIT")
  } catch (e) {
    db().exec("ROLLBACK")
    throw e
  }
  await Promise.all(duplicated.map((f) => removeFileRel(f)))
  return { moved, skipped: rows.length - moved }
}
