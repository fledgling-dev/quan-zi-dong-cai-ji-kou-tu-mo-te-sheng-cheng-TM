import { ready } from "@/lib/pg"

export const dynamic = "force-dynamic"

// 妙手 / TEMU 下载图片用：公开只读，地址里是图片内容的哈希，猜不到也不会泄露其他数据。
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params
  const hash = file.replace(/\.(jpg|jpeg|png|webp)$/i, "")
  if (!/^[a-f0-9]{40}$/.test(hash)) return new Response("not found", { status: 404 })
  try {
    const p = await ready()
    const { rows } = await p.query<{ type: string; data: Buffer }>("SELECT type, data FROM public_images WHERE hash = $1", [hash])
    const row = rows[0]
    if (!row) return new Response("not found", { status: 404 })
    return new Response(new Uint8Array(row.data), {
      headers: {
        "content-type": row.type,
        "cache-control": "public, max-age=31536000, immutable",
        "access-control-allow-origin": "*",
      },
    })
  } catch {
    return new Response("unavailable", { status: 503 })
  }
}
