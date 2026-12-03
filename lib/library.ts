import { db, type Product } from "./db"
import { removeFileRel } from "./files"

// Removes products and their stored images (blank models are shared and stay).
export async function deleteProducts(scope: { ids?: number[]; status?: "failed" | "all" }): Promise<number> {
  let rows: Pick<Product, "id" | "original_image" | "print_image" | "model_image">[]
  if (scope.ids?.length) {
    const marks = scope.ids.map(() => "?").join(",")
    rows = db()
      .prepare(`SELECT id, original_image, print_image, model_image FROM products WHERE id IN (${marks})`)
      .all(...scope.ids) as typeof rows
  } else if (scope.status === "failed") {
    rows = db()
    .prepare(
      // 抠图失败的，以及导入中途出错留下的空壳（原主图和印花都没有，且不是刚刚才建的）
      `SELECT id, original_image, print_image, model_image FROM products
       WHERE cut_status = 'failed'
          OR (original_image IS NULL AND print_image IS NULL AND created_at < ?)`,
    )
    .all(new Date(Date.now() - 10 * 60 * 1000).toISOString()) as typeof rows
  } else if (scope.status === "all") {
    rows = db().prepare("SELECT id, original_image, print_image, model_image FROM products").all() as typeof rows
  } else {
    return 0
  }
  if (!rows.length) return 0

  const del = db().prepare("DELETE FROM products WHERE id = ?")
  for (const r of rows) del.run(r.id)
  await Promise.all(
    rows.flatMap((r) =>
      [r.original_image, r.print_image, r.model_image].filter((f): f is string => !!f).map((f) => removeFileRel(f)),
    ),
  )
  return rows.length
}
