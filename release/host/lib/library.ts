import { db, now, type Product } from "./db"
import { removeFileRel } from "./files"
import { productImageRels } from "./qualify"

export async function deleteProducts(scope: { ids?: number[]; status?: "failed" | "all" }): Promise<number> {
  const database = db()
  const ts = now()
  if (scope.ids?.length) {
    const move = database.prepare("UPDATE products SET trashed_at = ? WHERE id = ? AND trashed_at IS NULL")
    database.exec("BEGIN")
    try {
      let count = 0
      for (const id of new Set(scope.ids)) count += Number(move.run(ts, id).changes)
      database.exec("COMMIT")
      return count
    } catch (error) {
      database.exec("ROLLBACK")
      throw error
    }
  }
  if (scope.status === "failed") {
    return Number(database.prepare(
      `UPDATE products SET trashed_at = ? WHERE trashed_at IS NULL
       AND (cut_status = 'failed' OR (original_image IS NULL AND print_image IS NULL AND created_at < ?))`,
    ).run(ts, new Date(Date.now() - 10 * 60 * 1000).toISOString()).changes)
  }
  if (scope.status === "all") {
    return Number(database.prepare("UPDATE products SET trashed_at = ? WHERE trashed_at IS NULL").run(ts).changes)
  }
  return 0
}

export function restoreProducts(ids: number[]): number {
  if (!ids.length) return 0
  return Number(db().prepare(
    "UPDATE products SET trashed_at = NULL WHERE id IN (SELECT value FROM json_each(?)) AND trashed_at IS NOT NULL AND purged_at IS NULL",
  ).run(JSON.stringify(ids)).changes)
}

export async function purgeProducts(ids: number[]): Promise<number> {
  if (!ids.length) return 0
  // Keep product identities and the print path used to look up old cloud URLs.
  const database = db()
  const rows = database.prepare(
    `UPDATE products SET purged_at = ?
     WHERE id IN (SELECT value FROM json_each(?)) AND trashed_at IS NOT NULL AND purged_at IS NULL
     RETURNING original_image, print_image, model_image, model_images`,
  ).all(now(), JSON.stringify(ids)) as Pick<Product, "original_image" | "print_image" | "model_image" | "model_images">[]
  const referenced = database.prepare(
    `SELECT 1 FROM products
     WHERE purged_at IS NULL AND (original_image = ? OR print_image = ? OR model_image = ? OR EXISTS (
       SELECT 1 FROM json_each(CASE WHEN json_valid(model_images) THEN model_images ELSE '{}' END) WHERE value = ?
     )) LIMIT 1`,
  )
  for (const rel of new Set(rows.flatMap(productImageRels))) {
    if (!referenced.get(rel, rel, rel, rel)) await removeFileRel(rel)
  }
  return rows.length
}
