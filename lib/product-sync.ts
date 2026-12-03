import crypto from "node:crypto"
import { db, getSetting, now, setSetting, type Product } from "./db"
import { extFromType, saveFile, removeFileRel, type FileKind } from "./files"
import { describeNetworkError, fetchLicenseServer, publishImages, rememberPublicUrl } from "./public-images"
import { productImageRels } from "./qualify"

// 把商品库（原主图、印花、模特试穿图、各颜色试穿图和标题）同步到共享清单：
// 推送 = 图片传图床 + 清单写到授权服务器；拉取 = 从服务器取清单，图片按链接下载到本机。
// 其他电脑登录同一个授权服务器后一键拉取，就能得到同样的商品库。

type Variants = Record<string, string>
type SyncImages = { original: string | null; print: string | null; model: string | null; variants: Variants }
export type SyncItem = {
  key: string
  rev?: number
  site: string
  lang: string
  source_url: string | null
  image_hash: string | null
  original_title: string
  new_title: string | null
  new_title_zh: string | null
  title_lang: string | null
  keywords: string | null
  design_desc: string | null
  print_tone: "black" | "white" | null
  print_side: "front" | "back" | null
  qualified: number
  updated_at: string
  images: SyncImages
}

const REV_KEY = "productSyncRev"

function servers() {
  return (process.env.TM_LICENSE_SERVERS || "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean)
}

export function syncConfigured() {
  return Boolean(process.env.TM_LICENSE_KEY && servers().length)
}

function parseVariants(raw: string | null): Variants {
  try {
    const v = JSON.parse(raw ?? "{}")
    return v && typeof v === "object" ? (v as Variants) : {}
  } catch {
    return {}
  }
}

async function callServer<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<T> {
  if (!syncConfigured()) throw new Error("请先在桌面软件里用卡密登录，才能连接同步服务器")
  let last = "没有可用的服务器"
  for (const server of servers()) {
    try {
      const res = await fetchLicenseServer(`${server}${path}`, {
        method,
        headers: {
          "content-type": "application/json",
          "x-license-key": process.env.TM_LICENSE_KEY || "",
          "x-machine-id": process.env.TM_MACHINE_ID || "",
        },
        body: body === undefined ? undefined : new TextEncoder().encode(JSON.stringify(body)),
      })
      const data = (await res.json().catch(() => ({}))) as T & { error?: string }
      if (res.ok) return data
      last = data.error || `服务器返回 ${res.status}`
      if (res.status === 403) break
    } catch (e) {
      last = describeNetworkError(e)
    }
  }
  throw new Error(last)
}

export function localReadyCount(): number {
  return (db().prepare("SELECT COUNT(*) AS n FROM products WHERE cut_status = 'done' AND print_image IS NOT NULL").get() as { n: number }).n
}

export async function syncStatus() {
  const base = { configured: syncConfigured(), localReady: localReadyCount(), localTotal: (db().prepare("SELECT COUNT(*) AS n FROM products").get() as { n: number }).n }
  if (!base.configured) return { ...base, remoteTotal: null as number | null, remoteError: "未登录：请用卡密登录后再同步" }
  try {
    const r = await callServer<{ total: number; maxRev: number }>("GET", "/api/sync/products?limit=0")
    const pulledRev = Number(getSetting(REV_KEY, "0")) || 0
    return { ...base, remoteTotal: r.total, remoteError: null as string | null, behind: r.maxRev > pulledRev }
  } catch (e) {
    return { ...base, remoteTotal: null as number | null, remoteError: e instanceof Error ? e.message : "连接失败" }
  }
}

const sha = (s: string) => crypto.createHash("sha1").update(s).digest("hex")

function toItem(p: Product, urls: Map<string, string>): SyncItem | null {
  const print = p.print_image ? urls.get(p.print_image) : null
  if (!print) return null
  const variants: Variants = {}
  for (const [k, rel] of Object.entries(parseVariants(p.model_images))) {
    const u = urls.get(rel)
    if (u) variants[k] = u
  }
  const key = p.image_hash || (p.source_url ? `src:${sha(p.source_url)}` : `print:${sha(print)}`)
  return {
    key,
    site: p.site,
    lang: p.lang,
    source_url: p.source_url,
    image_hash: p.image_hash,
    original_title: p.original_title,
    new_title: p.new_title,
    new_title_zh: p.new_title_zh,
    title_lang: p.title_lang,
    keywords: p.keywords,
    design_desc: p.design_desc,
    print_tone: p.print_tone,
    print_side: p.print_side,
    qualified: p.qualified,
    updated_at: p.updated_at,
    images: {
      original: (p.original_image && urls.get(p.original_image)) || null,
      print,
      model: (p.model_image && urls.get(p.model_image)) || null,
      variants,
    },
  }
}

export type PushResult = { next: number; scanned: number; pushed: number; failed: number; error: string | null; done: boolean }

// 一次推一小批（按商品编号往后翻），界面循环调用并显示进度；已经传过图床的图直接复用链接。
export async function pushChunk(after: number, limit = 20): Promise<PushResult> {
  const rows = db()
    .prepare("SELECT * FROM products WHERE id > ? AND cut_status = 'done' AND print_image IS NOT NULL ORDER BY id LIMIT ?")
    .all(after, limit) as Product[]
  if (!rows.length) return { next: after, scanned: 0, pushed: 0, failed: 0, error: null, done: true }

  const { urls, failed } = await publishImages(rows.flatMap((p) => productImageRels(p)))
  const items: SyncItem[] = []
  let failedCount = 0
  let error: string | null = null
  for (const p of rows) {
    const bad = productImageRels(p).find((r) => failed.has(r))
    const item = bad ? null : toItem(p, urls)
    if (!item) {
      failedCount++
      error ??= bad ? `图床上传失败：${failed.get(bad)}` : "商品缺少印花图"
      continue
    }
    items.push(item)
  }
  let pushed = 0
  if (items.length) pushed = (await callServer<{ changed: number }>("POST", "/api/sync/products", { items })).changed
  return { next: rows[rows.length - 1].id, scanned: rows.length, pushed, failed: failedCount, error, done: rows.length < limit }
}

async function download(kind: FileKind, id: number, url: string | null): Promise<string | null> {
  if (!url) return null
  try {
    const res = await fetchLicenseServer(url, { method: "GET", headers: {} })
    if (!res.ok) return null
    const buf = Buffer.from(await res.arrayBuffer())
    if (!buf.length) return null
    const rel = await saveFile(kind, id, buf, extFromType(res.headers.get("content-type"), url))
    rememberPublicUrl(rel, url)
    return rel
  } catch {
    return null
  }
}

function findLocal(item: SyncItem): Product | undefined {
  if (item.image_hash) {
    const hit = db().prepare("SELECT * FROM products WHERE image_hash = ?").get(item.image_hash) as Product | undefined
    if (hit) return hit
  }
  if (item.source_url) return db().prepare("SELECT * FROM products WHERE source_url = ?").get(item.source_url) as Product | undefined
  return undefined
}

function setFields(id: number, fields: Record<string, string | number | null>, updatedAt: string) {
  const keys = Object.keys(fields)
  if (!keys.length) return
  db()
    .prepare(`UPDATE products SET ${keys.map((k) => `${k} = ?`).join(", ")}, updated_at = ? WHERE id = ?`)
    .run(...keys.map((k) => fields[k]), updatedAt, id)
}

async function downloadVariants(id: number, urls: Variants, have: Variants): Promise<Variants> {
  const out: Variants = { ...have }
  for (const [k, url] of Object.entries(urls)) {
    if (out[k]) continue
    const rel = await download("model", id, url)
    if (rel) out[k] = rel
  }
  return out
}

// 返回 created / updated / skipped / failed
async function applyItem(item: SyncItem): Promise<"created" | "updated" | "skipped" | "failed"> {
  const local = findLocal(item)
  const img = item.images
  if (local) {
    const fields: Record<string, string | number | null> = {}
    // 标题等文字：远端更新才覆盖；updated_at 沿用远端的值，这样不会因为拉取又被当成「本机更新」推回去来回弹
    const remoteNewer = item.updated_at > local.updated_at
    if (remoteNewer) {
      Object.assign(fields, {
        new_title: item.new_title,
        new_title_zh: item.new_title_zh,
        title_lang: item.title_lang,
        keywords: item.keywords,
        design_desc: item.design_desc,
        qualified: item.qualified,
      })
    }
    if (!local.original_image) fields.original_image = await download("orig", local.id, img.original)
    if (!local.print_image) {
      fields.print_image = await download("print", local.id, img.print)
      if (fields.print_image) Object.assign(fields, { print_tone: item.print_tone, print_side: item.print_side, cut_status: "done" })
    }
    if (!local.model_image) fields.model_image = await download("model", local.id, img.model)
    const have = parseVariants(local.model_images)
    const merged = await downloadVariants(local.id, img.variants, have)
    if (Object.keys(merged).length !== Object.keys(have).length) fields.model_images = JSON.stringify(merged)
    for (const k of Object.keys(fields)) if (fields[k] === null && !["new_title", "new_title_zh", "title_lang", "keywords", "design_desc"].includes(k)) delete fields[k]
    if (!Object.keys(fields).length) return "skipped"
    setFields(local.id, fields, remoteNewer ? item.updated_at : local.updated_at)
    return "updated"
  }

  const ts = now()
  let id: number
  try {
    id = Number(
      db()
        .prepare(
          `INSERT INTO products (site, lang, source_url, original_title, image_hash, created_by, created_at, updated_at, cut_status)
           VALUES (?, ?, ?, ?, ?, '同步', ?, ?, 'done')`,
        )
        .run(item.site, item.lang, item.source_url, item.original_title, item.image_hash, ts, item.updated_at).lastInsertRowid,
    )
  } catch {
    return "skipped"
  }
  const print = await download("print", id, img.print)
  if (!print) {
    db().prepare("DELETE FROM products WHERE id = ?").run(id)
    return "failed"
  }
  const original = await download("orig", id, img.original)
  const model = await download("model", id, img.model)
  const variants = await downloadVariants(id, img.variants, {})
  setFields(
    id,
    {
      print_image: print,
      original_image: original,
      model_image: model,
      model_images: Object.keys(variants).length ? JSON.stringify(variants) : null,
      print_tone: item.print_tone,
      print_side: item.print_side,
      new_title: item.new_title,
      new_title_zh: item.new_title_zh,
      title_lang: item.title_lang,
      keywords: item.keywords,
      design_desc: item.design_desc,
      qualified: item.qualified,
    },
    item.updated_at,
  )
  return "created"
}

export type PullResult = {
  next: number
  got: number
  created: number
  updated: number
  skipped: number
  failed: number
  total: number
  done: boolean
}

// 起点：默认从上次拉到的位置往后（只拿新增和改过的）；本机商品库是空的或选了「全量」就从头拉。
export function pullStart(full: boolean): number {
  const empty = (db().prepare("SELECT COUNT(*) AS n FROM products").get() as { n: number }).n === 0
  return full || empty ? 0 : Number(getSetting(REV_KEY, "0")) || 0
}

export async function pullChunk(since: number, limit = 8): Promise<PullResult> {
  const r = await callServer<{ items: SyncItem[]; total: number }>("GET", `/api/sync/products?since=${since}&limit=${limit}`)
  const out: PullResult = { next: since, got: r.items.length, created: 0, updated: 0, skipped: 0, failed: 0, total: r.total, done: r.items.length < limit }
  for (const item of r.items) {
    try {
      out[await applyItem(item)]++
    } catch {
      out.failed++
    }
    if (typeof item.rev === "number") out.next = Math.max(out.next, item.rev)
  }
  // 这一批里有下载失败的就不推进「已拉到」的位置记录，下次会重试；成功才记下进度
  if (out.failed === 0) setSetting(REV_KEY, String(Math.max(out.next, Number(getSetting(REV_KEY, "0")) || 0)))
  return out
}

export { removeFileRel }
