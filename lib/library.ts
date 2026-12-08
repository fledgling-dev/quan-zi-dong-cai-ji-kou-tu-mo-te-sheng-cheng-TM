import { db, now } from "./db"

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

export function restoreProduct(id: number): boolean {
  return Boolean(db().prepare("UPDATE products SET trashed_at = NULL WHERE id = ? AND trashed_at IS NOT NULL").run(id).changes)
}
