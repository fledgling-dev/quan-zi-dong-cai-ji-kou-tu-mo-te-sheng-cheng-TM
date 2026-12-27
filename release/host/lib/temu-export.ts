import { strToU8, strFromU8, unzipSync, zipSync } from "fflate"
import fs from "node:fs"
import path from "node:path"
import type { Product } from "./db"
import { readFileRel } from "./files"
import { db } from "./db"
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
  origin: string
  customProduct: string
  sensitive: string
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
export type Listing = { product: Product; garment: Garment; titleOverride?: string; titleZhOverride?: string; variantRequired?: boolean; variants: { color: string; rel: string }[] }

export const DEFAULT_TEMU_OPTIONS: Omit<TemuOptions, "prefix"> = {
  origin: "",
  customProduct: "否",
  sensitive: "否",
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
  const assigned = db().prepare("SELECT code FROM garment_export_codes WHERE garment=?").get(garmentId) as {code:number}|undefined
  const idx = assigned?.code ?? Math.max(1, ["ls", "ls-milk", "tank", "ls-fade", "tee-2s", "tee-wash", "puffer", "vest"].indexOf(garmentId) + 1)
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
  for (const { product: p, garment, variants, titleOverride, titleZhOverride } of listings) {
    if (variants.length === 0) continue
    const id = mainId(p, garment.id)
    const title = titleOverride || cleanTitle(p)
    const titleZh = (titleOverride ? (titleZhOverride || title) : (p.new_title_zh || p.original_title || title)).replace(/\s+/g, " ").trim()
    const dims = o.dimensions.split(/[*x×,，\s]+/i).map(x => x.trim()).filter(Boolean)
    variants.forEach((v, ci) => {
      const main = urlOf(v.rel)
      o.sizes.forEach((size, i) => {
        const row = Array(49).fill("") as string[]
        row[3]=id; row[4]=titleZh; row[5]=title; row[7]=o.origin
        row[10]=main; row[11]=o.customProduct; row[12]="颜色"; row[13]=v.color
        row[14]="尺码"; row[15]=size; row[16]=main
        row[18]=o.price; row[20]=dims[0] || ""; row[21]=dims[1] || ""; row[22]=dims[2] || ""
        row[23]=String(Math.round(Number(weightFor(i, garment.id, o))*1000))
        row[25]=`${id}${pad(ci + 1, 2)}${pad(i + 1, 2)}`; row[26]=o.sensitive
        rows.push(row)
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

// Preserve the supplied ERP workbook, including the instruction row and reference sheets.
export function buildXlsx(rows: string[][]): Uint8Array {
  const template = fs.readFileSync(path.join(process.cwd(), "public", "templates", "miaoshou-temu.xlsx"))
  const files = unzipSync(new Uint8Array(template))
  const key = "xl/worksheets/sheet1.xml"
  let sheet = strFromU8(files[key])
  const dataMatch = sheet.match(/<sheetData>([\s\S]*?)<\/sheetData>/)
  if (!dataMatch) throw new Error("妙手模板结构不正确")
  const header = (dataMatch[1].match(/<row\b[^>]*\br="[12]"[^>]*>[\s\S]*?<\/row>/g) || []).join("")
  if (!header.includes('r="1"') || !header.includes('r="2"')) throw new Error("妙手模板缺少表头或说明行")
  const generated = rows.map((cells, r) => `<row r="${r + 3}">${cells.map((v,c)=>v === "" ? "" : [18,20,21,22,23].includes(c) ? `<c r="${colName(c)}${r + 3}"><v>${Number(v)}</v></c>` : `<c r="${colName(c)}${r + 3}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`).join("")}</row>`).join("")
  sheet = sheet.replace(dataMatch[0], `<sheetData>${header}${generated}</sheetData>`)
    .replace(/<mergeCells\b[\s\S]*?<\/mergeCells>/, "")
    .replace(/<hyperlinks\b[\s\S]*?<\/hyperlinks>/, "")
    .replace(/<dimension\b[^>]*\/>/, `<dimension ref="A1:AW${Math.max(2, rows.length + 2)}"/>`)
  files[key] = strToU8(sheet)
  delete files["xl/worksheets/_rels/sheet1.xml.rels"]
  return zipSync(files,{level:6})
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
