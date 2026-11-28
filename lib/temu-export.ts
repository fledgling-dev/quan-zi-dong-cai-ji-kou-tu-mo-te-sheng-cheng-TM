import { strToU8, zipSync } from "fflate"
import type { Product } from "./db"
import { readFileRel } from "./files"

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
}

export const DEFAULT_TEMU_OPTIONS: Omit<TemuOptions, "prefix"> = {
  currency: "CNY",
  price: "22",
  stock: "1000",
  dimensions: "35*25*1",
  sizes: ["S", "M", "L", "XL", "XXL"],
  baseWeight: 0.185,
  weightStep: 0.01,
  withImages: true,
}

const COLOR_BY_TONE = { white: "白色", black: "黑色" } as const

function pad(n: number, width: number) {
  return String(n).padStart(width, "0")
}

// Deterministic 19-digit-style id: 50 + yyMMdd + product id, so re-exporting never changes it.
export function mainId(p: Product): string {
  const d = new Date(p.created_at)
  const stamp = Number.isNaN(d.getTime())
    ? "000000"
    : `${pad(d.getUTCFullYear() % 100, 2)}${pad(d.getUTCMonth() + 1, 2)}${pad(d.getUTCDate(), 2)}`
  return `50${stamp}${pad(p.id, 7)}`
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

function weightFor(index: number, o: TemuOptions) {
  return (o.baseWeight + o.weightStep * index).toFixed(3).replace(/0+$/, "").replace(/\.$/, "")
}

export function buildRows(products: Product[], o: TemuOptions): string[][] {
  const rows: string[][] = []
  for (const p of products) {
    if (!p.model_image) continue
    const id = mainId(p)
    const main = imageUrl(o.prefix, p.model_image)
    const color = COLOR_BY_TONE[p.print_tone ?? "white"]
    const title = cleanTitle(p)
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
        "",
        "",
        "",
        "",
        color,
        size,
        `${id}${pad(i + 1, 2)}`,
        o.price,
        main,
        o.stock,
        weightFor(i, o),
        o.dimensions,
      ])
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

export async function buildTemuPackage(products: Product[], o: TemuOptions) {
  const ready = products.filter((p) => p.model_image)
  const xlsx = buildXlsx(buildRows(ready, o))
  const files: Record<string, Uint8Array | [Uint8Array, { level: 0 }]> = {
    "TEMU上传表格.xlsx": [xlsx, { level: 0 }],
  }
  if (o.withImages) {
    for (const p of ready) {
      const id = mainId(p)
      const parts = [
        { rel: p.model_image, name: "模特图" },
        { rel: p.print_image, name: "印花图" },
        { rel: p.original_image, name: "原主图" },
      ]
      for (const part of parts) {
        if (!part.rel) continue
        try {
          const buf = await readFileRel(part.rel)
          files[`images/${id}/${part.name}.${extOf(part.rel)}`] = [new Uint8Array(buf), { level: 0 }]
        } catch {
          // A missing file only drops that image from the zip.
        }
      }
    }
  }
  return { zip: zipSync(files), exported: ready.length, skipped: products.length - ready.length }
}
