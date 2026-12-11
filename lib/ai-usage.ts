import { db, getSetting, now, setSetting } from "./db"

export type AiProvider = "google" | "qwen" | "relay" | "seedream" | "volc"

export const PROVIDERS: AiProvider[] = ["google", "qwen", "relay", "seedream", "volc"]

export const PROVIDER_LABEL: Record<AiProvider, string> = {
  google: "Google Gemini",
  qwen: "阿里千问 Qwen-Image",
  relay: "AI 中转站",
  seedream: "豆包 Seedream",
  volc: "火山抠图",
}

// 单价由用户设置，按接口返回的图片张数或 token 用量估算。
export type Prices = {
  qwenOut: number
  qwenIn: number
  seedream: number
  volc: number
  qwenTitleIn: number
  qwenTitleOut: number
  arkTitleIn: number
  arkTitleOut: number
}

export const DEFAULT_PRICES: Prices = {
  qwenOut: 0.18, qwenIn: 0.02, seedream: 0.259, volc: 0.04,
  qwenTitleIn: 0, qwenTitleOut: 0, arkTitleIn: 0, arkTitleOut: 0,
}

export function getPrices(): Prices {
  let saved: Partial<Prices> = {}
  try {
    saved = JSON.parse(getSetting("aiPrices", "{}"))
  } catch {
    saved = {}
  }
  const pick = (k: keyof Prices) => (Number.isFinite(saved[k]) && (saved[k] as number) >= 0 ? (saved[k] as number) : DEFAULT_PRICES[k])
  return {
    qwenOut: pick("qwenOut"), qwenIn: pick("qwenIn"), seedream: pick("seedream"), volc: pick("volc"),
    qwenTitleIn: pick("qwenTitleIn"), qwenTitleOut: pick("qwenTitleOut"),
    arkTitleIn: pick("arkTitleIn"), arkTitleOut: pick("arkTitleOut"),
  }
}

export function setPrices(patch: Partial<Prices>) {
  const next = { ...getPrices() }
  for (const k of Object.keys(DEFAULT_PRICES) as (keyof Prices)[]) {
    const v = patch[k]
    if (typeof v === "number" && Number.isFinite(v) && v >= 0) next[k] = Math.round(v * 10000) / 10000
  }
  setSetting("aiPrices", JSON.stringify(next))
}

let ready = false
function table() {
  if (ready) return db()
  db().exec(`CREATE TABLE IF NOT EXISTS ai_usage (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    provider TEXT NOT NULL,
    model TEXT NOT NULL DEFAULT '',
    kind TEXT NOT NULL DEFAULT '',
    cost REAL NOT NULL DEFAULT 0,
    ok INTEGER NOT NULL DEFAULT 1,
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS ai_usage_provider ON ai_usage (provider, created_at);`)
  ready = true
  return db()
}

export function recordUsage(e: { provider: AiProvider; model: string; kind: string; cost: number; ok?: boolean; note?: string }): number {
  const cost = e.ok === false ? 0 : round(e.cost)
  table()
    .prepare("INSERT INTO ai_usage (provider, model, kind, cost, ok, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(e.provider, e.model, e.kind, cost, e.ok === false ? 0 : 1, (e.note ?? "").slice(0, 200), now())
  return cost
}

export type UsageRow = {
  id: number
  provider: AiProvider
  model: string
  kind: string
  cost: number
  ok: number
  note: string
  created_at: string
}

type Balance = { amount: number; since: string }

function getBalances(): Partial<Record<AiProvider, Balance>> {
  try {
    return JSON.parse(getSetting("aiBalances", "{}"))
  } catch {
    return {}
  }
}

// 余额是用户填的「当前余额」减去从那一刻起累计的花费，所以每次到平台充值或核对后重新填一次即可。
export function setBalance(provider: AiProvider, amount: number) {
  const all = getBalances()
  all[provider] = { amount: Math.round(amount * 100) / 100, since: now() }
  setSetting("aiBalances", JSON.stringify(all))
}

export type ProviderSummary = {
  id: AiProvider
  label: string
  total: number
  today: number
  calls: number
  failed: number
  balance: number | null
  remaining: number | null
  balanceSince: string | null
}

export type UsageSummary = {
  providers: ProviderSummary[]
  recent: UsageRow[]
  total: number
  today: number
}

export function usageSummary(): UsageSummary {
  const d = table()
  const dayStart = new Date()
  dayStart.setHours(0, 0, 0, 0)
  const today = dayStart.toISOString()
  const balances = getBalances()
  const sum = (provider: AiProvider, since?: string) =>
    (
      d
        .prepare(`SELECT COALESCE(SUM(cost), 0) AS v FROM ai_usage WHERE provider = ?${since ? " AND created_at >= ?" : ""}`)
        .get(...(since ? [provider, since] : [provider])) as { v: number }
    ).v

  const providers = PROVIDERS.map((id): ProviderSummary => {
    const counts = d
      .prepare("SELECT COUNT(*) AS calls, COALESCE(SUM(CASE WHEN ok = 0 THEN 1 ELSE 0 END), 0) AS failed FROM ai_usage WHERE provider = ?")
      .get(id) as { calls: number; failed: number }
    const b = balances[id]
    return {
      id,
      label: PROVIDER_LABEL[id],
      total: round(sum(id)),
      today: round(sum(id, today)),
      calls: counts.calls,
      failed: counts.failed,
      balance: b ? b.amount : null,
      remaining: b ? round(b.amount - sum(id, b.since)) : null,
      balanceSince: b?.since ?? null,
    }
  })
  const recent = d.prepare("SELECT * FROM ai_usage ORDER BY id DESC LIMIT 12").all() as UsageRow[]
  return {
    providers,
    recent,
    total: round(providers.reduce((s, p) => s + p.total, 0)),
    today: round(providers.reduce((s, p) => s + p.today, 0)),
  }
}

const round = (v: number) => Math.round(v * 1000000) / 1000000
