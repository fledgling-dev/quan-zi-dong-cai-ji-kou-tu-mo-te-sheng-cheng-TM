import fs from "node:fs/promises"
import path from "node:path"

const allowed = new Set(["sub_machine.py", "requirements.txt", "README.md"])

// Sub machines download their Python program straight from the host.
export async function GET(_req: Request, ctx: { params: Promise<{ name: string }> }) {
  const { name } = await ctx.params
  if (!allowed.has(name)) return new Response("Not found", { status: 404 })
  const buf = await fs.readFile(path.join(process.cwd(), "worker", name))
  return new Response(new Uint8Array(buf), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "content-disposition": `attachment; filename="${name}"`,
    },
  })
}
