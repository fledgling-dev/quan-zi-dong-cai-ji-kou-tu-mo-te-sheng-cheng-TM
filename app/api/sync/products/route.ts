import { verifyLicense } from "@/lib/license"
import { ready } from "@/lib/pg"

export const dynamic = "force-dynamic"
export const maxDuration = 30

const MAX_ITEMS = 100
const MAX_ITEM_BYTES = 24 * 1024
const isUrl = (v: unknown): v is string => typeof v === "string" && /^https?:\/\//i.test(v) && v.length < 1000

async function authorize(req: Request) {
  const key = (req.headers.get("x-license-key") || "").trim()
  const machineId = (req.headers.get("x-machine-id") || "").trim()
  const licence = await verifyLicense(key, machineId)
  return licence.ok ? null : Response.json({ error: "卡密无效或已过期", reason: licence.reason }, { status: 403 })
}

type Images = { original: string | null; print: string | null; model: string | null; variants: Record<string, string> }

// 只收预期的字段，图片必须是 http(s) 链接，避免把别的东西塞进共享库。
function clean(raw: unknown): { key: string; data: Record<string, unknown> } | null {
  if (!raw || typeof raw !== "object") return null
  const r = raw as Record<string, unknown>
  const key = typeof r.key === "string" ? r.key.trim() : ""
  if (!key || key.length > 200) return null
  const img = (r.images && typeof r.images === "object" ? r.images : {}) as Record<string, unknown>
  const variants: Record<string, string> = {}
  if (img.variants && typeof img.variants === "object") {
    for (const [k, v] of Object.entries(img.variants as Record<string, unknown>)) if (isUrl(v) && k.length < 80) variants[k] = v
  }
  const images: Images = { original: isUrl(img.original) ? img.original : null, print: isUrl(img.print) ? img.print : null, model: isUrl(img.model) ? img.model : null, variants }
  if (!images.print) return null
  const text = (v: unknown, max = 2000) => (typeof v === "string" ? v.slice(0, max) : null)
  const data = {
    site: text(r.site, 40) ?? "other",
    lang: text(r.lang, 20) ?? "英文",
    source_url: text(r.source_url, 1000),
    image_hash: text(r.image_hash, 80),
    original_title: text(r.original_title) ?? "",
    new_title: text(r.new_title),
    new_title_zh: text(r.new_title_zh),
    title_lang: text(r.title_lang, 20),
    keywords: text(r.keywords, 4000),
    design_desc: text(r.design_desc, 4000),
    print_tone: r.print_tone === "black" || r.print_tone === "white" ? r.print_tone : null,
    print_side: r.print_side === "front" || r.print_side === "back" ? r.print_side : null,
    qualified: r.qualified ? 1 : 0,
    updated_at: text(r.updated_at, 40) ?? new Date().toISOString(),
    images,
  }
  if (JSON.stringify(data).length > MAX_ITEM_BYTES) return null
  return { key, data }
}

// 推送：同一个商品（key 相同）内容没变就不动 rev，其他电脑不会重复拉取。
export async function POST(req: Request) {
  try {
    const denied = await authorize(req)
    if (denied) return denied
    const body = (await req.json().catch(() => ({}))) as { items?: unknown[] }
    if (!Array.isArray(body.items) || !body.items.length) return Response.json({ error: "没有商品数据" }, { status: 400 })
    if (body.items.length > MAX_ITEMS) return Response.json({ error: `一次最多 ${MAX_ITEMS} 个` }, { status: 413 })
    const p = await ready()
    let changed = 0
    let rejected = 0
    for (const raw of body.items) {
      const item = clean(raw)
      if (!item) {
        rejected++
        continue
      }
      const r = await p.query(
        `INSERT INTO shared_products (key, data) VALUES ($1, $2::jsonb)
         ON CONFLICT (key) DO UPDATE SET data = EXCLUDED.data, rev = nextval('shared_products_rev')
         WHERE shared_products.data IS DISTINCT FROM EXCLUDED.data`,
        [item.key, JSON.stringify(item.data)],
      )
      changed += r.rowCount ?? 0
    }
    return Response.json({ ok: true, changed, rejected })
  } catch (e) {
    console.log("[v0] shared products push failed:", e instanceof Error ? e.message : e)
    return Response.json({ error: "服务器暂时不可用，请稍后再试" }, { status: 503 })
  }
}

// 拉取：since 之后新增/改过的商品，按 rev 从小到大；limit=0 只返回总数。
export async function GET(req: Request) {
  try {
    const denied = await authorize(req)
    if (denied) return denied
    const u = new URL(req.url)
    const since = Math.max(0, Math.floor(Number(u.searchParams.get("since") ?? 0)) || 0)
    const limit = Math.min(50, Math.max(0, Math.floor(Number(u.searchParams.get("limit") ?? 20)) || 0))
    const p = await ready()
    const stat = await p.query<{ total: string; max_rev: string | null }>("SELECT COUNT(*) AS total, MAX(rev) AS max_rev FROM shared_products")
    const items = limit
      ? (
          await p.query<{ key: string; rev: string; data: Record<string, unknown> }>(
            "SELECT key, rev, data FROM shared_products WHERE rev > $1 ORDER BY rev LIMIT $2",
            [since, limit],
          )
        ).rows.map((r) => ({ ...r.data, key: r.key, rev: Number(r.rev) }))
      : []
    return Response.json({ items, total: Number(stat.rows[0].total), maxRev: Number(stat.rows[0].max_rev ?? 0) })
  } catch (e) {
    console.log("[v0] shared products pull failed:", e instanceof Error ? e.message : e)
    return Response.json({ error: "服务器暂时不可用，请稍后再试" }, { status: 503 })
  }
}
