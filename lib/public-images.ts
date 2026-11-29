import crypto from "node:crypto"
import { db } from "./db"
import { readFileRel } from "./files"

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" }

export function cloudConfigured() {
  return Boolean(process.env.TM_LICENSE_KEY && process.env.TM_LICENSE_SERVERS)
}

function cached(hash: string) {
  return (db().prepare("SELECT url FROM public_urls WHERE hash = ?").get(hash) as { url: string } | undefined)?.url
}

async function uploadOne(buf: Buffer, ext: string): Promise<string> {
  const hash = crypto.createHash("sha1").update(buf).digest("hex")
  const hit = cached(hash)
  if (hit) return hit
  const servers = (process.env.TM_LICENSE_SERVERS || "").split(",").filter(Boolean)
  let lastError = "没有可用的服务器"
  for (const server of servers) {
    try {
      const res = await fetch(`${server.replace(/\/+$/, "")}/api/public-images`, {
        method: "POST",
        headers: {
          "content-type": TYPES[ext] || "image/jpeg",
          "x-license-key": process.env.TM_LICENSE_KEY || "",
          "x-machine-id": process.env.TM_MACHINE_ID || "",
        },
        body: new Uint8Array(buf),
        signal: AbortSignal.timeout(45_000),
      })
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string }
      if (res.ok && data.url) {
        db().prepare("INSERT OR REPLACE INTO public_urls (hash, url) VALUES (?, ?)").run(hash, data.url)
        return data.url
      }
      lastError = data.error || `服务器返回 ${res.status}`
      if (res.status === 403) break
    } catch (e) {
      lastError = e instanceof Error ? e.message : "网络错误"
    }
  }
  throw new Error(lastError)
}

// 把本机图片传到卡密服务器的公网存储，返回 相对路径 -> 公网链接。妙手/TEMU 要从公网下载图片，本机地址它访问不到。
export async function publishImages(rels: string[]) {
  const urls = new Map<string, string>()
  const failed = new Map<string, string>()
  const queue = [...new Set(rels)]
  const worker = async () => {
    for (let rel = queue.shift(); rel; rel = queue.shift()) {
      try {
        const ext = rel.split(".").pop()?.toLowerCase() || "jpg"
        urls.set(rel, await uploadOne(await readFileRel(rel), ext))
      } catch (e) {
        failed.set(rel, e instanceof Error ? e.message : "上传失败")
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  return { urls, failed }
}
