import { db, getProduct, updateProduct, type Product } from "./db"
import { cloudConfigured, publishImages, superbedToken, uploadProvider } from "./public-images"

function parseVariants(raw: string | null): string[] {
  try {
    return Object.values(JSON.parse(raw ?? "{}") as Record<string, string>)
  } catch {
    return []
  }
}

// 一个商品当前所有要上图床的图：原主图、印花、试穿主图和各颜色试穿图，同一个文件只算一次。
export function productImageRels(p: Pick<Product, "original_image" | "print_image" | "model_image" | "model_images">): string[] {
  const all = [p.original_image, p.print_image, p.model_image, ...parseVariants(p.model_images)]
  return [...new Set(all.filter((r): r is string => !!r))]
}

// 点「合格」：把这个商品的原主图、印花、模特试穿图上传到图床，并标记为合格。
export async function qualifyProduct(id: number): Promise<number> {
  const p = getProduct(id)
  if (!p) throw new Error("商品不存在")
  if (!cloudConfigured()) throw new Error("还没有在「API 设置 → 图床配置」里填图床令牌，填好后才能上传")
  const rels = productImageRels(p)
  if (!rels.length) throw new Error("这个商品还没有图片")
  const { urls, failed } = await publishImages(rels)
  if (failed.size) {
    const first = [...failed.values()][0]
    throw new Error(`${failed.size} 张图上传失败：${first}`)
  }
  updateProduct(id, { qualified: 1, pipeline_error: null })
  return urls.size
}

let lastSync = 0

// 模特库的图都应该在图床里：配好令牌后，把还没传过的模特图补传一遍（每 5 分钟最多检查一次）。
export async function syncBlankModels(force = false): Promise<void> {
  if (uploadProvider()!=="superbed" || !superbedToken() || (!force && Date.now() - lastSync < 5 * 60_000)) return
  lastSync = Date.now()
  const rows = db()
    .prepare(
      "SELECT image FROM blank_models WHERE image != '' AND ('rel:' || image) NOT IN (SELECT hash FROM public_urls)",
    )
    .all() as { image: string }[]
  if (rows.length) await publishImages(rows.map((r) => r.image))
}
