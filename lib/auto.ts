import { db, getProduct, getSettings, now, updateProduct, type Tone } from "./db"
import { engineHealth, getMattingConfig } from "./engine"
import { matteImage } from "./matte"
import { readFileRel, saveFile } from "./files"
import { detectOriginalShirtTone, detectTone } from "./compose"
import { runAutoModel, runTitle } from "./pipeline"

const HOST = "主机"

const g = globalThis as unknown as { __podAutoRunning?: boolean }

function message(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}

function claimNext(): { id: number; original_image: string } | undefined {
  return db()
    .prepare(
      `UPDATE products SET cut_status = 'cutting', cut_by = ?, updated_at = ?
       WHERE id = (
         SELECT id FROM products
         WHERE trashed_at IS NULL AND original_image IS NOT NULL AND cut_status = 'pending'
         ORDER BY id LIMIT 1
       )
       RETURNING id, original_image`,
    )
    .get(HOST, now()) as { id: number; original_image: string } | undefined
}

// Cut out the print, take the tee colour from the original photo, then title + keywords + model image.
async function processOne(job: { id: number; original_image: string }): Promise<"ok" | "engine-down"> {
  const started = Date.now()
  let cut: Awaited<ReturnType<typeof matteImage>>
  const prefs = getMattingConfig().prefs
  let originalTone: Tone | undefined
  try {
    const original = await readFileRel(job.original_image)
    originalTone = prefs.shirt === "auto" ? await detectOriginalShirtTone(original).catch(() => undefined) : prefs.shirt
    cut = await matteImage(original, originalTone ? { ...prefs, shirt: originalTone } : prefs)
  } catch (e) {
    const msg = message(e)
    if (msg.includes("连不上") || msg.includes("未启动")) {
      updateProduct(job.id, { cut_status: "pending", cut_by: null })
      return "engine-down"
    }
    updateProduct(job.id, { cut_status: "failed", cut_error: msg.slice(0, 300), cut_by: HOST })
    return "ok"
  }

  const rel = await saveFile("print", job.id, cut.png, "png")
  const tone: Tone =
    originalTone ?? (cut.shirt === "black" || cut.shirt === "white" ? cut.shirt : await detectTone(cut.png))
  updateProduct(job.id, {
    print_image: rel,
    print_tone: tone,
    cut_status: "done",
    cut_error: null,
    cut_by: HOST,
    cut_seconds: Math.round((Date.now() - started) / 100) / 10,
    pipeline_error: null,
  })

  const s = getSettings()
  const errors: string[] = []
  if (s.autoTitle) {
    try {
      await runTitle(job.id)
    } catch (e) {
      errors.push(`标题：${message(e)}`)
    }
  }
  if (s.autoModel) {
    try {
      await runAutoModel(job.id)
    } catch (e) {
      errors.push(`模特图：${message(e)}`)
    }
  }
  if (errors.length) updateProduct(job.id, { pipeline_error: errors.join("；").slice(0, 300) })
  return "ok"
}

async function loop() {
  // Jobs this host left half-way before a restart go back in the queue.
  db().prepare("UPDATE products SET cut_status = 'pending' WHERE cut_status = 'cutting' AND cut_by = ?").run(HOST)
  for (;;) {
    if (!getSettings().autoCut) return
    const health = await engineHealth()
    if (!health.online) return
    const job = claimNext()
    if (!job) return
    const result = await processOne(job).catch((e) => {
      if (getProduct(job.id)) updateProduct(job.id, { cut_status: "failed", cut_error: message(e).slice(0, 300) })
      return "ok" as const
    })
    if (result === "engine-down") return
  }
}

// Safe to call from anywhere and as often as needed: only one loop runs at a time.
export function kickAuto() {
  if (g.__podAutoRunning) return
  g.__podAutoRunning = true
  loop()
    .catch(() => {})
    .finally(() => {
      g.__podAutoRunning = false
    })
}
