import type { BlankModel, Device, Product, Settings } from "@/lib/db"

export type Overview = {
  products: Product[]
  devices: Device[]
  blankModels: BlankModel[]
  settings: Settings
  accessKey: string
}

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

export async function call(url: string, method: string, body?: unknown): Promise<void> {
  const res = await fetch(url, {
    method,
    headers: body ? { "content-type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `请求失败 ${res.status}`)
}
