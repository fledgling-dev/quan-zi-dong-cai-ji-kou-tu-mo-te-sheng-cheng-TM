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

function remember(rel: string, url: string) {
  db().prepare("INSERT OR REPLACE INTO public_urls (hash, url) VALUES (?, ?)").run(`rel:${rel}`, url)
}

// 新生成的图立刻同步到图床，并记下「本机路径 -> 图床链接」。只有配了 Superbed 令牌才会做。
export async function mirrorFile(rel: string, buf: Buffer, ext: string) {
  if (!superbedToken()) return
  remember(rel, await uploadOne(buf, ext))
}

// 本机文件丢了（换电脑、清盘）时，用记下的图床链接把图取回来。
export async function remoteBuffer(rel: string): Promise<Buffer | null> {
  const url = cached(`rel:${rel}`)
  if (!url) return null
  const res = await fetch(url, { signal: AbortSignal.timeout(30_000) }).catch(() => null)
  return res?.ok ? Buffer.from(await res.arrayBuffer()) : null
}

export type SuperbedUsage = {
  plan: string
  planExpiresAt: string | null
  used: number
  limit: number | null
  remaining: number | null
}

// 读图床账号的套餐和空间用量，后台用来显示还剩多少空间。
export async function superbedUsage(token = superbedToken()): Promise<SuperbedUsage> {
  const res = await fetch("https://api.superbed.cn/api/v1/users/me", {
    headers: { "x-api-key": token },
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(res.status === 401 ? "令牌无效或已过期" : `图床返回 ${res.status}`)
  const u = (await res.json()) as { plan?: string; plan_expires_at?: string | null; storage_used?: number; storage_limit?: number | null }
  const used = u.storage_used ?? 0
  const limit = u.storage_limit ?? null
  return { plan: u.plan ?? "", planExpiresAt: u.plan_expires_at ?? null, used, limit, remaining: limit === null ? null : Math.max(0, limit - used) }
}

// 返回 相对路径 -> 公网链接。妙手/TEMU 要从公网下载图片，本机地址它访问不到。已同步过的图直接用记录的链接。
export async function publishImages(rels: string[]) {
  const urls = new Map<string, string>()
  const failed = new Map<string, string>()
  const queue = [...new Set(rels)]
  const worker = async () => {
    for (let rel = queue.shift(); rel; rel = queue.shift()) {
      try {
        const known = superbedToken() ? cached(`rel:${rel}`) : undefined
        if (known) {
          urls.set(rel, known)
          continue
        }
        const ext = rel.split(".").pop()?.toLowerCase() || "jpg"
        const url = await uploadOne(await readFileRel(rel), ext)
        if (superbedToken()) remember(rel, url)
        urls.set(rel, url)
      } catch (e) {
        failed.set(rel, e instanceof Error ? e.message : "上传失败")
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker))
  return { urls, failed }
}
