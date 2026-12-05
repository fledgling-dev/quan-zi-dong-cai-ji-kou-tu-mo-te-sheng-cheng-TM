import { strToU8, zipSync } from "fflate"
import type { Product } from "./db"
import { readFileRel } from "./files"
import type { Garment } from "./garments"

// Column order of the TEMU / ERP bulk-upload template ("模版" sheet).
export const TEMU_COLUMNS = [
  "*产品主编号",
  "*产品名称",
  "货币类型",
  "产品主图",
  "货源链接",
  "货源平台",
  "货源ID",
  "详情描述",
  "详情图",
  "货源类目",
  "自定义属性",
  "产品视频",
  "产品证书",
  "尺寸图表",
  "SKU规格1",
  "SKU规格2",
  "平台SKU",
  "*SKU售价",
  "SKU图片",
  "SKU库存",
  "SKU重量(KG)",
  "SKU尺寸(CM)",
] as const

export type TemuOptions = {
  prefix: string
  currency: string
  price: string
  stock: string
  dimensions: string
  sizes: string[]
  baseWeight: number
  weightStep: number
  withImages: boolean
  garments: string[]
  colors: string[]
}

// 一个款式 = 表格里的一个商品；它下面每个颜色一张模特主图，对标 SKU规格1 的颜色
export type Listing = { product: Product; garment: Garment; variants: { color: string; rel: string }[] }

export const DEFAULT_TEMU_OPTIONS: Omit<TemuOptions, "prefix"> = {
  currency: "CNY",
  price: "22",
  stock: "1000",
  dimensions: "35*25*1",
  sizes: ["S", "M", "L", "XL", "XXL"],
  baseWeight: 0.185,
  weightStep: 0.01,
  withImages: true,
  garments: ["tee"],
  colors: [],
}

// 各款式相对短袖T恤的大致克重，乘到「首个尺码重量」上
const WEIGHT_RATIO: Record<string, number> = {
  tee: 1,
  ls: 1.45,
  "ls-milk": 1.35,
  tank: 0.75,
  "ls-fade": 1.4,
  "tee-2s": 1.05,
  "tee-wash": 1.6,
  puffer: 3.5,
  vest: 2.2,
}

function pad(n: number, width: number) {
  return String(n).padStart(width, "0")
}

// Deterministic 19-digit-style id: 50 + yyMMdd + product id, so re-exporting never changes it.
export function mainId(p: Product, garmentId = "tee"): string {
  const d = new Date(p.created_at)
  const stamp = Number.isNaN(d.getTime())
    ? "000000"
    : `${pad(d.getUTCFullYear() % 100, 2)}${pad(d.getUTCMonth() + 1, 2)}${pad(d.getUTCDate(), 2)}`
  if (garmentId === "tee") return `50${stamp}${pad(p.id, 7)}`
  const idx = Math.max(1, ["ls", "ls-milk", "tank", "ls-fade", "tee-2s", "tee-wash", "puffer", "vest"].indexOf(garmentId) + 1)
  return `51${stamp}${pad(p.id, 5)}${pad(idx, 2)}`
}

function extOf(rel: string) {
  return rel.split(".").pop()?.toLowerCase() || "png"
}

function imageUrl(prefix: string, rel: string) {
  const base = prefix.replace(/\/+$/, "")
  return `${base}/api/files/${rel.split("/").map(encodeURIComponent).join("/")}`
}

function cleanTitle(p: Product) {
  return (p.new_title || p.original_title || "").replace(/\s+/g, " ").trim()
}

function weightFor(index: number, garmentId: string, o: TemuOptions) {
  const base = o.baseWeight * (WEIGHT_RATIO[garmentId] ?? 1)
  return (base + o.weightStep * index).toFixed(3).replace(/0+$/, "").replace(/\.$/, "")
}

export function buildRows(listings: Listing[], o: TemuOptions, urlOf: (rel: string) => string): string[][] {
  const rows: string[][] = []
  for (const { product: p, garment, variants } of listings) {
    if (variants.length === 0) continue
    const id = mainId(p, garment.id)
    const title = cleanTitle(p)
    const attrs = garment.area ? `最大设计区域:${garment.area}` : ""
    variants.forEach((v, ci) => {
      // 主图和 SKU 图都取这一行自己颜色的模特图，不同颜色的行链接不会相同，避免货不对板
      const main = urlOf(v.rel)
      o.sizes.forEach((size, i) => {
        rows.push([
          id,
          title,
          o.currency,
          main,
          "",
          "",
          "",
          "",
          "",
          "",
          attrs,
          "",
          "",
          "",
          v.color,
          size,
          `${id}${pad(ci + 1, 2)}${pad(i + 1, 2)}`,
          o.price,
          urlOf(v.rel),
          o.stock,
          weightFor(i, garment.id, o),
          o.dimensions,
        ])
      })
    })
  }
  return rows
}

function colName(i: number) {
  let s = ""
  for (let n = i; n >= 0; n = Math.floor(n / 26) - 1) s = String.fromCharCode(65 + (n % 26)) + s
  return s
}

function esc(v: string) {
  return v
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
}

// Minimal .xlsx writer: one sheet, every cell an inline string like the original template.
export function buildXlsx(rows: string[][]): Uint8Array {
  const all = [[...TEMU_COLUMNS] as string[], ...rows]
  const sheetRows = all
    .map((cells, r) => {
      const cs = cells
        .map((v, c) => (v === "" ? "" : `<c r="${colName(c)}${r + 1}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`))
        .join("")
      return `<row r="${r + 1}">${cs}</row>`
    })
    .join("")
  const widths = [24, 60, 10, 40, 10, 10, 10, 12, 12, 10, 10, 10, 10, 10, 10, 10, 24, 10, 40, 10, 12, 12]
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")
  const sheet =
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
    `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
    `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>` +
    `<cols>${cols}</cols><sheetData>${sheetRows}</sheetData></worksheet>`
  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    ),
    "_rels/.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ),
    "xl/workbook.xml": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="模版" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    ),
    "xl/_rels/workbook.xml.rels": strToU8(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    ),
    "xl/worksheets/sheet1.xml": strToU8(sheet),
  }
  return zipSync(files, { level: 6 })
}

export async function buildTemuPackage(listings: Listing[], o: TemuOptions, urlOf?: (rel: string) => string) {
  const ready = listings.filter((l) => l.variants.length > 0)
  const resolve = urlOf ?? ((rel: string) => imageUrl(o.prefix, rel))
  const xlsx = buildXlsx(buildRows(ready, o, resolve))
  const files: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {
    "TEMU上传表格.xlsx": [xlsx, { level: 0 }],
  }
  if (o.withImages) {
    const add = async (dir: string, name: string, rel: string | null) => {
      if (!rel) return
      try {
        const buf = await readFileRel(rel)
        files[`images/${dir}/${name}.${extOf(rel)}`] = [new Uint8Array(buf), { level: 0 }]
      } catch {
        // A missing file only drops that image from the zip.
      }
    }
    const jobs: (() => Promise<void>)[] = []
    for (const l of ready) {
      const id = mainId(l.product, l.garment.id)
      for (const v of l.variants) jobs.push(() => add(id, `模特图-${v.color}`, v.rel))
      jobs.push(() => add(id, "印花图", l.product.print_image))
      jobs.push(() => add(id, "原主图", l.product.original_image))
    }
    const queue = [...jobs]
    await Promise.all(
      Array.from({ length: 8 }, async () => {
        for (let job = queue.shift(); job; job = queue.shift()) await job()
      }),
    )
  }
  return { zip: zipSync(files), exported: new Set(ready.map((l) => l.product.id)).size, listings: ready.length }
}
