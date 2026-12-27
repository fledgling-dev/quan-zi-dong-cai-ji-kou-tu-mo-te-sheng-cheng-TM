import crypto from "node:crypto"
import { db, getProduct, getSetting, now, setSetting, type Product } from "./db"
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
  return (db().prepare("SELECT COUNT(*) AS n FROM products WHERE trashed_at IS NULL AND cut_status = 'done' AND print_image IS NOT NULL").get() as { n: number }).n
}

export async function syncStatus() {
  const base = { configured: syncConfigured(), localReady: localReadyCount(), localTotal: (db().prepare("SELECT COUNT(*) AS n FROM products WHERE trashed_at IS NULL").get() as { n: number }).n }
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

export function toItem(p: Product, urls: Map<string, string>): SyncItem | null {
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
    .prepare("SELECT * FROM products WHERE id > ? AND trashed_at IS NULL AND cut_status = 'done' AND print_image IS NOT NULL ORDER BY id LIMIT ?")
    .all(after, limit) as Product[]
  if (!rows.length) return { next: after, scanned: 0, pushed: 0, failed: 0, error: null, done: true }

  const { urls, failed } = await publishImages(rows.flatMap((p) => productImageRels(p)))
  const items: SyncItem[] = []
  let failedCount = 0
  let error: string | null = null
  for (const p of rows) {
    if (!getProduct(p.id)) continue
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

// 下载来源：图床（走 VPN/直连）或局域网里的另一台电脑。publicUrl 返回这张图原本的图床链接，用来之后推送时复用。
export type Source = { get: (url: string) => Promise<Response>; publicUrl: (url: string) => string | undefined }
type Gate = <T>(run: () => Promise<T>) => Promise<T>
export type Ctx = { src: Source; gate: Gate }

// 同时进行的下载数上限，超出的排队，避免一次开几十个连接把图床或网络打满。
export function limiter(max: number): Gate {
  let active = 0
  const waiting: Array<() => void> = []
  return async (run) => {
    if (active >= max) await new Promise<void>((r) => waiting.push(r))
    else active++
    try {
      return await run()
    } finally {
      const next = waiting.shift()
      if (next) next()
      else active--
    }
  }
}

async function mapPool<T, R>(list: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(list.length)
  let i = 0
  await Promise.all(
    Array.from({ length: Math.min(size, list.length) }, async () => {
      for (let n = i++; n < list.length; n = i++) out[n] = await fn(list[n])
    }),
  )
  return out
}

const proxyHosts = new Set<string>()

// 授权服务器（vercel.app）上的图要走 VPN；图床（Superbed 等）的图直连通常更快，直连不通的域名记下来，之后直接走 VPN 通道。
async function fetchImage(url: string): Promise<Response> {
  let host = ""
  try {
    host = new URL(url).host
  } catch {}
  const viaProxy = () => fetchLicenseServer(url, { method: "GET", headers: {} })
  const licenseHosts = servers().map((s) => {
    try {
      return new URL(s).host
    } catch {
      return ""
    }
  })
  if (licenseHosts.includes(host) || proxyHosts.has(host)) return viaProxy()
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(15_000) })
    if (res.status < 500) return res
  } catch {}
  proxyHosts.add(host)
  return viaProxy()
}

const cloudCtx: Ctx = { src: { get: fetchImage, publicUrl: (u) => u }, gate: limiter(10) }

async function download(ctx: Ctx, kind: FileKind, id: number, url: string | null): Promise<string | null> {
  if (!url) return null
  return ctx.gate(async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await ctx.src.get(url)
        if (res.status === 404) return null
        if (res.ok) {
          const buf = Buffer.from(await res.arrayBuffer())
          if (buf.length) {
            // 并发下载同一个商品的多张图，文件名里加随机后缀，避免同一毫秒保存时互相覆盖
            const rel = await saveFile(kind, id, buf, extFromType(res.headers.get("content-type"), url), crypto.randomBytes(3).toString("hex"))
            const pub = ctx.src.publicUrl(url)
            if(kind==="model") db().prepare("INSERT OR REPLACE INTO image_origins(image,source,created_at) VALUES (?,'sync',?)").run(rel,now())
            if (pub) rememberPublicUrl(rel, pub)
            return rel
          }
        }
      } catch {}
      await new Promise((r) => setTimeout(r, 600 * (attempt + 1)))
    }
    return null
  })
}

function findLocal(item: SyncItem, full: boolean): Product | undefined {
  return db().prepare(
    `SELECT p.* FROM products p WHERE p.image_hash = ? OR p.source_url = ? OR EXISTS (
        SELECT 1 FROM public_urls u WHERE u.hash = 'rel:' || p.print_image AND u.url = ?
      ) ORDER BY (p.trashed_at IS NULL) ${full ? "DESC" : "ASC"},
        (p.image_hash IS ?) DESC, p.id LIMIT 1`,
  ).get(item.image_hash || null, item.source_url || null, item.images.print, item.image_hash || "") as Product | undefined
}

function setFields(id: number, fields: Record<string, string | number | null>, updatedAt: string) {
  const keys = Object.keys(fields)
  if (!keys.length) return
  db()
    .prepare(`UPDATE products SET ${keys.map((k) => `${k} = ?`).join(", ")}, updated_at = ? WHERE id = ?`)
    .run(...keys.map((k) => fields[k]), updatedAt, id)
}

async function downloadVariants(ctx: Ctx, id: number, urls: Variants, have: Variants): Promise<Variants> {
  const out: Variants = { ...have }
  const todo = Object.entries(urls).filter(([k]) => !out[k])
  const got = await Promise.all(todo.map(async ([k, url]) => [k, await download(ctx, "model", id, url)] as const))
  for (const [k, rel] of got) if (rel) out[k] = rel
  return out
}

type Outcome = "created" | "updated" | "skipped" | "failed"

// 返回 created / updated / skipped / failed
async function applyItem(ctx: Ctx, item: SyncItem, full: boolean): Promise<Outcome> {
  const local = findLocal(item, full)
  if (local?.trashed_at && !full) return "skipped"
  const img = item.images
  if (local && !local.trashed_at) {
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
    const have = parseVariants(local.model_images)
    const [original, print, model, merged] = await Promise.all([
      local.original_image ? null : download(ctx, "orig", local.id, img.original),
      local.print_image ? null : download(ctx, "print", local.id, img.print),
      local.model_image ? null : download(ctx, "model", local.id, img.model),
      downloadVariants(ctx, local.id, img.variants, have),
    ])
    if (!local.original_image) fields.original_image = original
    if (!local.print_image) {
      fields.print_image = print
      if (print) Object.assign(fields, { print_imported_at: now(), print_tone: item.print_tone, print_side: item.print_side, cut_status: "done" })
    }
    if (!local.model_image) fields.model_image = model
    if (Object.keys(merged).length !== Object.keys(have).length) fields.model_images = JSON.stringify(merged)
    for (const k of Object.keys(fields)) if (fields[k] === null && !["new_title", "new_title_zh", "title_lang", "keywords", "design_desc"].includes(k)) delete fields[k]
    if (!Object.keys(fields).length) return "skipped"
    setFields(local.id, fields, remoteNewer ? item.updated_at : local.updated_at)
    return "updated"
  }

  const ts = now()
  let id = local?.id
  if (id === undefined) {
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
  }
  const [print, original, model, variants] = await Promise.all([
    download(ctx, "print", id, img.print),
    download(ctx, "orig", id, img.original),
    download(ctx, "model", id, img.model),
    downloadVariants(ctx, id, img.variants, {}),
  ])
  if (!print) {
    if (!local) db().prepare("DELETE FROM products WHERE id = ?").run(id)
    // 印花没下下来就整条作废，顺手清掉已经下好的其他图，下次重新拉
    await Promise.all([original, model, ...Object.values(variants)].filter((r): r is string => !!r).map((r) => removeFileRel(r)))
    return "failed"
  }
  setFields(
    id,
    {
      print_image: print,
      ...(local ? { trashed_at: null, purged_at: null, cut_status: "done", cut_error: null, pipeline_error: null, model_id: null } : {}),
      print_imported_at: now(),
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
  return local ? "updated" : "created"
}

export type Tally = { created: number; updated: number; skipped: number; failed: number }

// 一批商品并发处理（同时 6 个商品，图片总下载数由 ctx.gate 限流）；失败的稍等一下自动再试一次，偶发的网络抖动不用用户重点。
export async function applyBatch(ctx: Ctx, items: SyncItem[], full = false): Promise<Tally> {
  const run = async (item: SyncItem): Promise<Outcome> => {
    try {
      return await applyItem(ctx, item, full)
    } catch {
      return "failed"
    }
  }
  const results = await mapPool(items, 6, run)
  const retryIdx = results.flatMap((r, i) => (r === "failed" ? [i] : []))
  if (retryIdx.length) {
    await new Promise((r) => setTimeout(r, 1500))
    const again = await mapPool(retryIdx, 6, (i) => run(items[i]))
    retryIdx.forEach((i, n) => (results[i] = again[n]))
  }
  const tally: Tally = { created: 0, updated: 0, skipped: 0, failed: 0 }
  for (const r of results) tally[r]++
  return tally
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

export async function pullChunk(since: number, limit = 16, full = false): Promise<PullResult> {
  const r = await callServer<{ items: SyncItem[]; total: number }>("GET", `/api/sync/products?since=${since}&limit=${limit}`)
  const out: PullResult = { next: since, got: r.items.length, created: 0, updated: 0, skipped: 0, failed: 0, total: r.total, done: r.items.length < limit }
  Object.assign(out, await applyBatch(cloudCtx, r.items, full))
  for (const item of r.items) if (typeof item.rev === "number") out.next = Math.max(out.next, item.rev)
  // 这一批里有下载失败的就不推进「已拉到」的位置记录，下次会重试；成功才记下进度
  if (out.failed === 0) setSetting(REV_KEY, String(Math.max(out.next, Number(getSetting(REV_KEY, "0")) || 0)))
  return out
}

export { removeFileRel }
