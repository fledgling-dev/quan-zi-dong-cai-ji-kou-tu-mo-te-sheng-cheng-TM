import { db, type Product } from './db'
import { DEFAULT_GARMENT, toneColor } from './garments'
export type ReviewStatus = 'keep' | 'reject' | 'adjust' | 'pending'
export function variantsOf(p: Product): Record<string, string> {
  let images: Record<string, string> = {}
  try { const parsed = JSON.parse(p.model_images || '{}'); if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) images = parsed } catch {}
  const variants = Object.fromEntries(Object.entries(images).filter(([k, v]) => k.includes(':') && typeof v === 'string' && v))
  const legacy = `${DEFAULT_GARMENT}:${toneColor(p.print_tone)}`
  if (p.model_image && !Object.values(variants).includes(p.model_image) && !variants[legacy]) variants[legacy] = p.model_image
  return variants
}
export function reviewStatus(id: number, variant: string, image: string): ReviewStatus {
  const row = db().prepare('SELECT image, status FROM image_reviews WHERE product_id = ? AND variant = ?').get(id, variant) as { image: string; status: string } | undefined
  if(!row) return db().prepare("SELECT 1 FROM product_reviews WHERE product_id=? AND status='keep'").get(id) ? "keep" : "pending"
  return row?.image === image && (row.status === 'keep' || row.status === 'reject' || row.status === 'adjust') ? row.status : 'pending'
}
