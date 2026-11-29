import crypto from "node:crypto"
import { put } from "@vercel/blob"
import { verifyLicense } from "@/lib/license"

export const dynamic = "force-dynamic"
export const maxDuration = 60

const MAX_BYTES = 8 * 1024 * 1024

// 本机主机在导出妙手/TEMU 表格时，把图片传到这里换成公网链接（妙手要从公网下载图片，本机地址它访问不到）。
export async function POST(req: Request) {
  const key = (req.headers.get("x-license-key") || "").trim()
  const machineId = (req.headers.get("x-machine-id") || "").trim()
  try {
    const licence = await verifyLicense(key, machineId)
    if (!licence.ok) return Response.json({ error: "卡密无效或已过期", reason: licence.reason }, { status: 403 })

    const body = Buffer.from(await req.arrayBuffer())
    if (!body.length) return Response.json({ error: "没有图片数据" }, { status: 400 })
    if (body.length > MAX_BYTES) return Response.json({ error: "图片太大（上限 8MB）" }, { status: 413 })

    const type = req.headers.get("content-type") || "image/jpeg"
    if (!/^image\/(jpeg|png|webp)$/.test(type)) return Response.json({ error: "只支持 jpg / png / webp" }, { status: 415 })
    const ext = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg"

    // 内容相同的图片落在同一个地址，重复导出不会反复占用存储。
    const hash = crypto.createHash("sha1").update(body).digest("hex")
    const blob = await put(`pod/${hash}.${ext}`, body, {
      access: "public",
      contentType: type,
      addRandomSuffix: false,
      allowOverwrite: true,
    })
    return Response.json({ ok: true, url: blob.url })
  } catch (e) {
    console.log("[v0] public image upload failed:", e instanceof Error ? e.message : e)
    return Response.json({ error: "服务器暂时不可用，请稍后再试" }, { status: 503 })
  }
}
