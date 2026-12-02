import crypto from "node:crypto"
import { db, getSetting } from "./db"
import { readFileRel } from "./files"

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" }
const SUPERBED_UPLOAD = "https://api.superbed.cn/upload"

// 令牌填在「设置」里存进本机数据库，也可以用环境变量 SUPERBED_TOKEN；绝不写进代码。
export function superbedToken() {
  return (process.env.SUPERBED_TOKEN || getSetting("superbedToken", "")).trim()
}

export function cloudConfigured() {
  return Boolean(superbedToken()) || Boolean(process.env.TM_LICENSE_KEY && process.env.TM_LICENSE_SERVERS)
}

function cached(hash: string) {
  return (db().prepare("SELECT url FROM public_urls WHERE hash = ?").get(hash) as { url: string } | undefined)?.url
}

// Superbed（聚合图床）简易上传：multipart 里放 token 和 file，返回 { err: 0, url }。
export async function uploadToSuperbed(buf: Buffer, ext: string, token: string): Promise<string> {
  const form = new FormData()
  form.append("token", token)
  form.append("file", new Blob([new Uint8Array(buf)], { type: TYPES[ext] || "image/jpeg" }), `pod-${Date.now()}.${ext}`)
  const res = await fetch(SUPERBED_UPLOAD, { method: "POST", body: form, signal: AbortSignal.timeout(60_000) })
  const data = (await res.json().catch(() => ({}))) as { err?: number; url?: string; msg?: string; error?: string }
  if (res.ok && data.err === 0 && data.url) return data.url
  throw new Error(data.msg || data.error || `图床返回 ${res.status}`)
}

async function uploadOne(buf: Buffer, ext: string): Promise<string> {
  const hash = crypto.createHash("sha1").update(buf).digest("hex")
  const token = superbedToken()
  if (token) {
    const key = `sb:${hash}`
    const hit = cached(key)
    if (hit) return hit
    const url = await uploadToSuperbed(buf, ext, token)
    db().prepare("INSERT OR REPLACE INTO public_urls (hash, url) VALUES (?, ?)").run(key, url)
    return url
  }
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
