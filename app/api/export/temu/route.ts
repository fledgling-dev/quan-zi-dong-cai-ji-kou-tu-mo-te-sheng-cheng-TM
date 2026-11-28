import { NextResponse } from "next/server"
import { getProduct, listProducts, type Product } from "@/lib/db"
import { buildTemuPackage, DEFAULT_TEMU_OPTIONS, type TemuOptions } from "@/lib/temu-export"

export const dynamic = "force-dynamic"
export const maxDuration = 120

type Body = Partial<{
  ids: number[]
  prefix: string
  currency: string
  price: string
  stock: string
  dimensions: string
  sizes: string
  baseWeight: number
  weightStep: number
  withImages: boolean
}>

function text(v: unknown, fallback: string) {
  return typeof v === "string" && v.trim() ? v.trim() : fallback
}

function num(v: unknown, fallback: number) {
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost"
  const proto = req.headers.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https")

  const sizes = text(body.sizes, DEFAULT_TEMU_OPTIONS.sizes.join(","))
    .split(/[,，\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)

  const options: TemuOptions = {
    prefix: text(body.prefix, `${proto}://${host}`),
    currency: text(body.currency, DEFAULT_TEMU_OPTIONS.currency),
    price: text(body.price, DEFAULT_TEMU_OPTIONS.price),
    stock: text(body.stock, DEFAULT_TEMU_OPTIONS.stock),
    dimensions: text(body.dimensions, DEFAULT_TEMU_OPTIONS.dimensions),
    sizes: sizes.length ? sizes : DEFAULT_TEMU_OPTIONS.sizes,
    baseWeight: num(body.baseWeight, DEFAULT_TEMU_OPTIONS.baseWeight),
    weightStep: num(body.weightStep, DEFAULT_TEMU_OPTIONS.weightStep),
    withImages: body.withImages !== false,
  }

  const ids = Array.isArray(body.ids) ? body.ids.map(Number).filter(Number.isInteger) : []
  const products: Product[] = ids.length
    ? ids.flatMap((id) => {
        const p = getProduct(id)
        return p ? [p] : []
      })
    : listProducts()

  // Oldest first so the sheet follows collection order.
  products.sort((a, b) => a.id - b.id)

  const { zip, exported, skipped } = await buildTemuPackage(products, options)
  if (exported === 0) {
    return NextResponse.json({ error: "没有可导出的商品：需要先生成模特图" }, { status: 400 })
  }

  const stamp = new Date().toISOString().slice(0, 10)
  return new Response(new Uint8Array(zip), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="temu-upload-${stamp}.zip"`,
      "x-exported": String(exported),
      "x-skipped": String(skipped),
      "access-control-expose-headers": "x-exported, x-skipped",
    },
  })
}
