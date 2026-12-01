import fs from "node:fs/promises"
import { resolveExisting } from "@/lib/files"

const types: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
}

export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path: parts } = await ctx.params
  try {
    const abs = await resolveExisting(parts.join("/"))
    const buf = await fs.readFile(abs)
    const ext = abs.split(".").pop()?.toLowerCase() ?? ""
    return new Response(new Uint8Array(buf), {
      headers: {
        "content-type": types[ext] ?? "application/octet-stream",
        "cache-control": "public, max-age=31536000, immutable",
        "access-control-allow-origin": "*",
      },
    })
  } catch {
    return new Response("Not found", { status: 404 })
  }
}
