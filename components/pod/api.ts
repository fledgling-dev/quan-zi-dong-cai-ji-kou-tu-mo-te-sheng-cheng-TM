import type { BlankModel, Device, Product, Settings } from "@/lib/db"
import { garmentOf, modelColor } from "@/lib/garments"

export type Overview = {
  products: Product[]
  total: number
  page: number
  size: number
  counts: { total: number; pending: number; failed: number }
  inboxCount: number
  devices: Device[]
  blankModels: BlankModel[]
  settings: Settings
  accessKey: string
  allIds?: number[]
}

export type InboxRow = {
  id: number
  site: string
  source_url: string | null
  original_title: string
  original_image: string | null
  created_at: string
}

export const modelLabel = (m: BlankModel) =>
  `${garmentOf(m.garment).name} · ${modelColor(m)} · ${m.side === "back" ? "背面" : "正面"}${m.name ? ` · ${m.name}` : ""} #${m.id}`

export const LANGS = [
  "英文",
  "德文",
  "法文",
  "意大利文",
  "西班牙文",
  "日文",
  "葡萄牙文",
  "荷兰文",
  "波兰文",
  "瑞典文",
  "繁体中文",
  "泰文",
  "越南文",
  "印尼文",
]

export const fetcher = (url: string) => fetch(url).then((r) => r.json())

export const fileUrl = (rel: string | null) => (rel ? `/api/files/${rel}` : null)

export async function call<T = Record<string, unknown>>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `请求失败 ${res.status}`)
  return data as T
}
