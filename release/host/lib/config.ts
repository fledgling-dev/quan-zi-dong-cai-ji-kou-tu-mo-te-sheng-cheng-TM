import path from "node:path"

export const DATA_DIR = process.env.POD_DATA_DIR || path.join(process.cwd(), "pod-data")
export const FILES_DIR = path.join(DATA_DIR, "files")
export const DB_PATH = path.join(DATA_DIR, "pod.db")

export const TEXT_MODEL = process.env.POD_TEXT_MODEL || "google/gemini-3.6-flash"
export const IMAGE_MODEL = process.env.POD_IMAGE_MODEL || "google/gemini-3.1-flash-image"

export const LANGUAGES = [
  "英文",
  "德文",
  "法文",
  "意大利文",
  "西班牙文",
  "葡萄牙文",
  "日文",
  "荷兰文",
  "波兰文",
  "瑞典文",
  "繁体中文",
  "泰文",
  "越南文",
  "印尼文",
] as const

export const SITE_PLATFORMS: Record<string, string> = {
  temu: "Temu",
  shein: "SHEIN",
  etsy: "Etsy",
  amazon: "Amazon",
  shopee: "Shopee",
  lazada: "Lazada",
  aliexpress: "速卖通",
  other: "其他",
}

// Maps a site id such as "temu-de" to the listing language used by the collector script.
export function langFromSite(site: string): string {
  const code = site.split("-")[1] || "us"
  const map: Record<string, string> = {
    us: "英文",
    uk: "英文",
    ca: "英文",
    au: "英文",
    hk: "英文",
    de: "德文",
    fr: "法文",
    it: "意大利文",
    es: "西班牙文",
    mx: "西班牙文",
    br: "葡萄牙文",
    jp: "日文",
    nl: "荷兰文",
    pl: "波兰文",
    se: "瑞典文",
    tw: "繁体中文",
    th: "泰文",
    vn: "越南文",
    id: "印尼文",
  }
  return map[code] ?? "英文"
}
