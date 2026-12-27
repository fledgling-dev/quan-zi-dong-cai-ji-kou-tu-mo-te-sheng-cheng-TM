import defaultBank from "./keyword-bank.json"
import { getSetting, setSetting } from "./db"

export type TitleBank = {
  dimensions: { dimension: string; keywords: string[]; priority?: string; note?: string }[]
  hot: { dimension: string; keywords: string[]; scene?: string; note?: string }[]
  rules: { name: string; text: string }[]
  banned: string[]
}

export const DEFAULT_BANNED = [
  "free shipping",
  "best seller",
  "bestseller",
  "hot sale",
  "on sale",
  "new arrival",
  "包邮",
  "爆款",
  "特价",
  "限时",
]

export function defaultTitleBank(): TitleBank {
  const base = JSON.parse(JSON.stringify(defaultBank)) as Omit<TitleBank, "banned">
  return { dimensions: base.dimensions, hot: base.hot, rules: base.rules, banned: [...DEFAULT_BANNED] }
}

const cleanList = (list: unknown): string[] =>
  Array.isArray(list)
    ? [...new Set(list.map((k) => String(k).trim()).filter(Boolean))]
    : []

export function sanitizeBank(input: Partial<TitleBank>): TitleBank {
  return {
    dimensions: (input.dimensions ?? [])
      .filter((d) => d && String(d.dimension).trim())
      .map((d) => ({
        dimension: String(d.dimension).trim(),
        keywords: cleanList(d.keywords),
        priority: d.priority ? String(d.priority) : "可选",
        note: d.note ? String(d.note) : "",
      })),
    hot: (input.hot ?? [])
      .filter((d) => d && String(d.dimension).trim())
      .map((d) => ({
        dimension: String(d.dimension).trim(),
        keywords: cleanList(d.keywords),
        scene: d.scene ? String(d.scene) : "",
        note: d.note ? String(d.note) : "",
      })),
    rules: (input.rules ?? [])
      .filter((r) => r && String(r.name).trim() && String(r.text).trim())
      .map((r) => ({ name: String(r.name).trim(), text: String(r.text).trim() })),
    banned: cleanList(input.banned),
  }
}

export function getTitleBank(): { bank: TitleBank; custom: boolean; updatedAt: string | null } {
  const raw = getSetting("titleBank", "")
  if (raw) {
    try {
      return { bank: sanitizeBank(JSON.parse(raw)), custom: true, updatedAt: getSetting("titleBankAt", "") || null }
    } catch {
      // fall through to default
    }
  }
  return { bank: defaultTitleBank(), custom: false, updatedAt: null }
}

export function saveTitleBank(bank: Partial<TitleBank>): TitleBank {
  const clean = sanitizeBank(bank)
  setSetting("titleBank", JSON.stringify(clean))
  setSetting("titleBankAt", new Date().toISOString())
  return clean
}

export function resetTitleBank() {
  setSetting("titleBank", "")
  setSetting("titleBankAt", "")
}

export function stripBanned(title: string, banned: string[]): string {
  let out = title
  for (const word of banned) {
    if (!word) continue
    out = out.replace(new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), " ")
  }
  return out.replace(/\s{2,}/g, " ").replace(/\s+([,.:;])/g, "$1").trim()
}
