import { NextResponse } from "next/server"
import { getProduct, listProducts, type Product } from "@/lib/db"
import { COLOR_NAMES, GARMENTS, garmentOf, toneColor } from "@/lib/garments"
import { colorModelImage } from "@/lib/pipeline"
import { cloudConfigured, pendingPublish, publishImages } from "@/lib/public-images"
import { buildTemuPackage, DEFAULT_TEMU_OPTIONS, type Listing, type TemuOptions } from "@/lib/temu-export"

export const dynamic = "force-dynamic"
export const maxDuration = 300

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
  garments: string[]
  colors: string[]
  plan: boolean
}>

function text(v: unknown, fallback: string) {
  return typeof v === "string" && v.trim() ? v.trim() : fallback
}

function num(v: unknown, fallback: number) {
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

// 本机或内网地址妙手访问不到，不能当作"手动填写的公网前缀"。
function isPrivatePrefix(prefix: string) {
  try {
    const h = new URL(prefix).hostname
    return (
      h === "localhost" ||
      h === "[::1]" ||
      h.endsWith(".local") ||
      /^127\./.test(h) ||
      /^10\./.test(h) ||
      /^192\.168\./.test(h) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h)
    )
  } catch {
    return false
  }
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Body
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "localhost"
  const proto = req.headers.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https")
  const manualPrefix = body.prefix?.trim() && !isPrivatePrefix(body.prefix.trim()) ? body.prefix.trim() : ""

  const sizes = text(body.sizes, DEFAULT_TEMU_OPTIONS.sizes.join(","))
    .split(/[,，\s]+/)
    .map((s) => s.trim())
    .filter(Boolean)

  const garments = (Array.isArray(body.garments) ? body.garments : []).filter((id) => GARMENTS.some((g) => g.id === id))
  const colors = (Array.isArray(body.colors) ? body.colors : []).filter((c) => COLOR_NAMES.includes(c))

  const options: TemuOptions = {
    prefix: manualPrefix || `${proto}://${host}`,
    currency: text(body.currency, DEFAULT_TEMU_OPTIONS.currency),
    price: text(body.price, DEFAULT_TEMU_OPTIONS.price),
    stock: text(body.stock, DEFAULT_TEMU_OPTIONS.stock),
    dimensions: text(body.dimensions, DEFAULT_TEMU_OPTIONS.dimensions),
    sizes: sizes.length ? sizes : DEFAULT_TEMU_OPTIONS.sizes,
    baseWeight: num(body.baseWeight, DEFAULT_TEMU_OPTIONS.baseWeight),
    weightStep: num(body.weightStep, DEFAULT_TEMU_OPTIONS.weightStep),
    withImages: body.withImages !== false,
    garments: garments.length ? garments : DEFAULT_TEMU_OPTIONS.garments,
    colors,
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

  const listings: Listing[] = []
  for (const p of products) {
    // 没有勾选颜色时沿用老逻辑：只导出该印花对应的黑/白色
    const wanted = colors.length ? colors : p.print_image || p.model_image ? [toneColor(p.print_tone)] : []
    for (const gid of options.garments) {
      const variants: Listing["variants"] = []
      const used = new Set<string>()
      for (const color of wanted) {
        const rel = await colorModelImage(p.id, gid, color, false)
        // 同一张图不能同时当两个颜色的图，否则下载到的货和颜色对不上
        if (rel && !used.has(rel)) {
          used.add(rel)
          variants.push({ color, rel })
        }
      }
      listings.push({ product: p, garment: garmentOf(gid), variants })
    }
  }

  const publishing = !manualPrefix && cloudConfigured()

  // 预检：只告诉前端哪些图还没传图床，由前端分批上传并显示进度
  if (body.plan) {
    const rels = listings.flatMap((l) => l.variants.map((v) => v.rel))
    return NextResponse.json({ pending: publishing ? pendingPublish(rels) : [] })
  }

  // 妙手/TEMU 需要从公网下载图片：没有手动填写地址前缀时，把图片传到卡密服务器的公网存储
  let urlOf: ((rel: string) => string) | undefined
  let uploadFailed = 0
  if (publishing) {
    const rels = listings.flatMap((l) => l.variants.map((v) => v.rel))
    const { urls, failed } = await publishImages(rels, { compress: true })
    uploadFailed = failed.size
    // 表格里混进本机地址，妙手读不到、整张表等于作废：宁可不导出，让用户先把上传问题解决。
    if (failed.size) {
      const reason = [...failed.values()][0]
      return NextResponse.json(
        { error: `${failed.size} 张图片没能上传到图床，已取消导出（避免表格里出现本机链接）。原因：${reason}。请到「分机与安装」页点「测试上传」检查网络和令牌，处理好后重新导出` },
        { status: 502 },
      )
    }
    const base = options.prefix.replace(/\/+$/, "")
    urlOf = (rel) => urls.get(rel) ?? `${base}/api/files/${rel.split("/").map(encodeURIComponent).join("/")}`
  }

  const { zip, exported, listings: count } = await buildTemuPackage(listings, options, urlOf)
  if (count === 0) {
    return NextResponse.json({ error: "没有可导出的商品：先在上方选好款式和颜色，让它生成对应颜色的模特图" }, { status: 400 })
  }

  const stamp = new Date().toISOString().slice(0, 10)
  return new Response(new Uint8Array(zip), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": `attachment; filename="temu-upload-${stamp}.zip"`,
      "x-exported": String(exported),
      "x-listings": String(count),
      "x-skipped": String(listings.length - count),
      "x-upload-failed": String(uploadFailed),
      "x-public-urls": urlOf ? "1" : "0",
      "x-local-urls": !manualPrefix && !urlOf ? "1" : "0",
      "access-control-expose-headers": "x-exported, x-listings, x-skipped, x-upload-failed, x-public-urls, x-local-urls",
    },
  })
}
