import fs from "node:fs/promises"
import path from "node:path"
import { zipSync } from "fflate"

const WORKER_DIR = path.join(process.cwd(), "worker")
const SKIP = new Set(["__pycache__", "models", ".venv"])

async function collect(dir: string, prefix = "", out: Record<string, Uint8Array> = {}) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name) || entry.name.endsWith(".pyc")) continue
    const full = path.join(dir, entry.name)
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) await collect(full, rel, out)
    else out[`pod-worker/${rel}`] = new Uint8Array(await fs.readFile(full))
  }
  return out
}

// Sub machines download their whole Python program (sub_machine.py + pod_extract/) as one zip.
export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params
  if (name !== "pod-worker.zip") return new Response("Not found", { status: 404 })
  const zip = zipSync(await collect(WORKER_DIR))
  return new Response(new Uint8Array(zip), {
    headers: {
      "content-type": "application/zip",
      "content-disposition": 'attachment; filename="pod-worker.zip"',
    },
  })
}
