import crypto from "node:crypto"
import { ProxyAgent, fetch as undiciFetch } from "undici"
import { db, getSetting } from "./db"
import { readFileRel } from "./files"

// 授权服务器（vercel.app）在部分网络下直连打不开：桌面版检测到 VPN 时先走它，走不通再直连。
export async function fetchLicenseServer(url: string, init: { method: string; headers: Record<string, string>; body?: Uint8Array }) {
  const proxy = (process.env.POD_SYSTEM_PROXY || "").trim()
  if (proxy) {
    try {
      const res = await undiciFetch(url, { ...init, dispatcher: new ProxyAgent(proxy), signal: AbortSignal.timeout(45_000) })
      return res as unknown as Response
    } catch {
      // VPN 通道不通，退回直连再试一次
    }
  }
  return fetch(url, { ...init, signal: AbortSignal.timeout(45_000) })
}

const TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" }
const SUPERBED_UPLOAD = "https://api.superbed.cn/upload"

// 令牌填在「设置」里存进本机数据库，也可以用环境变量 SUPERBED_TOKEN；绝不写进代码。
export function superbedToken() {
  return (process.env.SUPERBED_TOKEN || getSetting("superbedToken", "")).trim()
}

export function uploadProvider() {
  const mode = getSetting("api.hosting","auto")
  if(mode==="superbed" || (mode==="auto" && superbedToken())) return "superbed"
  return "license"
}

export function cloudConfigured() {
  if(getSetting("api.hosting","auto")!=="auto") return true
  return Boolean(superbedToken()) || Boolean(process.env.TM_LICENSE_KEY && process.env.TM_LICENSE_SERVERS)
}

function cached(hash: string) {
  return (db().prepare("SELECT url FROM public_urls WHERE hash = ?").get(hash) as { url: string } | undefined)?.url
}

const CAUSE_HINTS: Record<string, string> = {
  ENOTFOUND: "域名解析失败，检查网络/DNS",
  EAI_AGAIN: "域名解析失败，检查网络/DNS",
  ECONNREFUSED: "连接被拒绝，可能被代理或防火墙拦截",
  ECONNRESET: "连接被中断，网络不稳定或被防火墙/杀毒软件拦截",
  ETIMEDOUT: "连接超时，检查网络或代理",
  UND_ERR_CONNECT_TIMEOUT: "连接超时，检查网络或代理",
  CERT_HAS_EXPIRED: "证书错误，检查电脑时间是否正确",
  UNABLE_TO_VERIFY_LEAF_SIGNATURE: "证书校验失败，杀毒软件或代理可能在拦截 HTTPS",
  SELF_SIGNED_CERT_IN_CHAIN: "证书校验失败，杀毒软件或代理可能在拦截 HTTPS",
  UNABLE_TO_GET_ISSUER_CERT_LOCALLY: "证书校验失败，杀毒软件或代理可能在拦截 HTTPS",
}

// Node 的 fetch 失败时只会说 "fetch failed"，真正原因藏在 cause 里，这里把它翻出来给用户看。
export function describeNetworkError(e: unknown): string {
  if (!(e instanceof Error)) return "网络错误"
  const cause = (e as Error & { cause?: { code?: string; message?: string } }).cause
  if (!cause) return e.message
  const code = cause.code ?? ""
  const hint = CAUSE_HINTS[code]
  return `${e.message}（${[code, hint ?? cause.message].filter(Boolean).join("：")}）`
}

// 网络类错误才重试；图床明确拒绝（令牌错、空间满）重试没有意义。
async function withRetry<T>(run: () => Promise<T>, attempts = 3): Promise<T> {
  let last: unknown
  for (let i = 0; i < attempts; i++) {
    try {
      return await run()
    } catch (e) {
      last = e
      if (!(e instanceof Error) || !(e as Error & { cause?: unknown }).cause) break
      await new Promise((r) => setTimeout(r, 800 * (i + 1)))
    }
  }
  throw new Error(describeNetworkError(last))
}

// Superbed（聚合图床）简易上传：multipart 里放 token 和 file，返回 { err: 0, url }。
export async function uploadToSuperbed(buf: Buffer, ext: string, token: string): Promise<string> {
  return withRetry(async () => {
    const form = new FormData()
    form.append("token", token)
    form.append("file", new Blob([new Uint8Array(buf)], { type: TYPES[ext] || "image/jpeg" }), `pod-${Date.now()}.${ext}`)
    const res = await fetch(SUPERBED_UPLOAD, { method: "POST", body: form, signal: AbortSignal.timeout(60_000) })
    const data = (await res.json().catch(() => ({}))) as { err?: number; url?: string; msg?: string; error?: string }
    if (res.ok && data.err === 0 && data.url) return data.url
    throw new Error(data.msg || data.error || `图床返回 ${res.status}`)
  })
}

async function uploadOne(buf: Buffer, ext: string): Promise<string> {
  const hash = crypto.createHash("sha1").update(buf).digest("hex")
  const token = superbedToken()
  if (uploadProvider()==="superbed") {
    if(!token) throw new Error("请在 API 设置中填写聚合图床令牌")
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
      const res = await fetchLicenseServer(`${server.replace(/\/+$/, "")}/api/public-images`, {
        method: "POST",
        headers: {
          "content-type": TYPES[ext] || "image/jpeg",
          "x-license-key": process.env.TM_LICENSE_KEY || "",
          "x-machine-id": process.env.TM_MACHINE_ID || "",
        },
        body: new Uint8Array(buf),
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

// 从图床拉下来的图，记住它原本的图床链接，之后推送直接复用，不会重复上传、也不会因链接变化把别人的数据顶掉。
export function rememberPublicUrl(rel: string, url: string) {
  remember(rel, url)
}

// 这张本机图已经传过图床时的链接；局域网共享时一并告诉对方，对方之后推送就不用重复上传。
export function knownPublicUrl(rel: string): string | undefined {
  return cached(`rel:${rel}`)
}

// 新生成的图立刻同步到图床，并记下「本机路径 -> 图床链接」。只有配了 Superbed 令牌才会做。
export async function mirrorFile(rel: string, buf: Buffer, ext: string) {
  if (uploadProvider()!=="superbed" || !superbedToken()) return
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
  }).catch((e) => {
    throw new Error(describeNetworkError(e))
  })
  if (!res.ok) throw new Error(res.status === 401 ? "令牌无效或已过期" : `图床返回 ${res.status}`)
  const u = (await res.json()) as { plan?: string; plan_expires_at?: string | null; storage_used?: number; storage_limit?: number | null }
  const used = u.storage_used ?? 0
  const limit = u.storage_limit ?? null
  return { plan: u.plan ?? "", planExpiresAt: u.plan_expires_at ?? null, used, limit, remaining: limit === null ? null : Math.max(0, limit - used) }
}

// 不透明的大 PNG（模特图）转成 JPEG 再上传，体积通常缩到三分之一以下，走 VPN 时上传快很多。
// 带透明通道的印花图不能转，调用方只对模特图开启。
async function compressForUpload(buf: Buffer, ext: string): Promise<{ buf: Buffer; ext: string }> {
  if (ext !== "png" || buf.length < 300_000) return { buf, ext }
  try {
    const sharp = (await import("sharp")).default
    const out = await sharp(buf).flatten({ background: "#ffffff" }).jpeg({ quality: 90, mozjpeg: true }).toBuffer()
    return out.length < buf.length ? { buf: out, ext: "jpg" } : { buf, ext }
  } catch {
    return { buf, ext }
  }
}

// 还没传过图床的图，导出前先挑出来单独上传并显示进度。
export function pendingPublish(rels: string[]) {
  return [...new Set(rels)].filter((rel) => !cached(`rel:${rel}`))
}

// 返回 相对路径 -> 公网链接。妙手/TEMU 要从公网下载图片，本机地址它访问不到。已同步过的图直接用记录的链接。
export async function publishImages(rels: string[], opts: { compress?: boolean; concurrency?: number } = {}) {
  const urls = new Map<string, string>()
  const failed = new Map<string, string>()
  const queue = [...new Set(rels)]
  const worker = async () => {
    for (let rel = queue.shift(); rel; rel = queue.shift()) {
      try {
        // 文件名带时间戳、内容不会再变，传过一次就记下链接，批量同步商品时不用重复读盘上传
        const known = cached(`rel:${rel}`)
        if (known) {
          urls.set(rel, known)
          continue
        }
        const raw = await readFileRel(rel)
        const { buf, ext } = opts.compress
          ? await compressForUpload(raw, rel.split(".").pop()?.toLowerCase() || "jpg")
          : { buf: raw, ext: rel.split(".").pop()?.toLowerCase() || "jpg" }
        const url = await uploadOne(buf, ext)
        remember(rel, url)
        urls.set(rel, url)
      } catch (e) {
        failed.set(rel, e instanceof Error ? e.message : "上传失败")
      }
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, opts.concurrency ?? 8) }, worker))
  return { urls, failed }
}
