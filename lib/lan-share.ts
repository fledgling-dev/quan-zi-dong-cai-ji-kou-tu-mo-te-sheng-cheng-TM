import os from "node:os"
import { db, getAccessKey, getSetting, setSetting, type Product } from "./db"
import { describeNetworkError, knownPublicUrl } from "./public-images"
import { productImageRels } from "./qualify"
import { applyBatch, limiter, localReadyCount, toItem, type Ctx, type SyncItem, type Tally } from "./product-sync"

// 局域网共享：本机服务本来就监听在 0.0.0.0，同一个路由器下的电脑能直接访问。
// 共享方提供「清单 + 图片」，拉取方用访问密钥取清单，再按清单直接从对方电脑下载图片，走局域网速度，不经过图床。

const PEERS_KEY = "lanPeers"
const VIRTUAL_NIC = /vmware|virtualbox|vethernet|docker|wsl|hyper-v|loopback|bluetooth/i
const PAGE = 24

export type Peer = { url: string; key: string; name: string }
export type PeerInfo = { url: string; name: string; ready: number }

export const lanPort = () => Number(process.env.PORT) || 3210

export function selfAddresses(): { ip: string; url: string }[] {
  const out: { ip: string; url: string }[] = []
  for (const [name, list] of Object.entries(os.networkInterfaces())) {
    if (VIRTUAL_NIC.test(name)) continue
    for (const a of list ?? []) {
      if (a.family !== "IPv4" || a.internal || a.address.startsWith("169.254.")) continue
      out.push({ ip: a.address, url: `http://${a.address}:${lanPort()}` })
    }
  }
  return out
}

export function selfInfo() {
  return { name: os.hostname(), ready: localReadyCount(), addresses: selfAddresses(), accessKey: getAccessKey() }
}

// 对方用它判断「这是不是另一台同款软件」，不含任何敏感信息，所以不需要密钥。
export function hello() {
  return { app: "pod", name: os.hostname(), ready: localReadyCount() }
}

export type ManifestItem = SyncItem & { pub: Record<string, string> }

// 共享方：按商品编号往后翻，每个商品带上图片在本机的相对路径，以及这些图已有的图床链接。
export function manifestPage(after: number, limit = PAGE) {
  const rows = db()
    .prepare("SELECT * FROM products WHERE id > ? AND trashed_at IS NULL AND cut_status = 'done' AND print_image IS NOT NULL ORDER BY id LIMIT ?")
    .all(after, limit) as Product[]
  const items: ManifestItem[] = []
  for (const p of rows) {
    const rels = productImageRels(p)
    const item = toItem(p, new Map(rels.map((r) => [r, r])))
    if (!item) continue
    const pub: Record<string, string> = {}
    for (const r of rels) {
      const u = knownPublicUrl(r)
      if (u) pub[r] = u
    }
    items.push({ ...item, pub })
  }
  return { items, next: rows.length ? rows[rows.length - 1].id : after, done: rows.length < limit, total: localReadyCount() }
}

export function listPeers(): Peer[] {
  try {
    const v = JSON.parse(getSetting(PEERS_KEY, "[]"))
    return Array.isArray(v) ? (v as Peer[]).filter((p) => p && typeof p.url === "string") : []
  } catch {
    return []
  }
}

const savePeers = (list: Peer[]) => setSetting(PEERS_KEY, JSON.stringify(list))

export function removePeer(url: string) {
  savePeers(listPeers().filter((p) => p.url !== url))
}

export function normalizeUrl(input: string): string {
  let u = input.trim().replace(/\/+$/, "")
  const explicit = /^https?:\/\//i.test(u)
  if (!explicit) u = /\.trycloudflare\.com(\/|$)/i.test(u) ? `https://${u}` : `http://${u}`
  const parsed = new URL(u)
  if (!parsed.port && parsed.protocol === "http:") parsed.port = "3210"
  return `${parsed.protocol}//${parsed.host}`
}

async function probe(url: string, timeout = 800): Promise<PeerInfo | null> {
  try {
    const res = await fetch(`${url}/api/lan/hello`, { signal: AbortSignal.timeout(timeout) })
    if (!res.ok) return null
    const d = (await res.json()) as { app?: string; name?: string; ready?: number }
    return d.app === "pod" ? { url, name: d.name || url, ready: Number(d.ready) || 0 } : null
  } catch {
    return null
  }
}

// 扫描本机所在网段（x.x.x.1-254），找出同样在运行的软件。
export async function discover(): Promise<PeerInfo[]> {
  const mine = new Set(selfAddresses().map((a) => a.ip))
  const hosts = new Set<string>()
  for (const { ip } of selfAddresses()) {
    const prefix = ip.split(".").slice(0, 3).join(".")
    for (let i = 1; i <= 254; i++) if (!mine.has(`${prefix}.${i}`)) hosts.add(`${prefix}.${i}`)
  }
  const ports = [...new Set([lanPort(), 3210])]
  const queue = [...hosts].flatMap((h) => ports.map((p) => `http://${h}:${p}`))
  const found: PeerInfo[] = []
  await Promise.all(
    Array.from({ length: 64 }, async () => {
      for (let url = queue.shift(); url; url = queue.shift()) {
        const info = await probe(url)
        if (info) found.push(info)
      }
    }),
  )
  return found.sort((a, b) => a.url.localeCompare(b.url, undefined, { numeric: true }))
}

async function fetchManifest(url: string, key: string, after: number, limit: number) {
  const res = await fetch(`${url}/api/lan/manifest?after=${after}&limit=${limit}`, {
    headers: { "x-pod-key": key },
    signal: AbortSignal.timeout(20_000),
  }).catch((e) => {
    throw new Error(`连不上 ${url}：${describeNetworkError(e)}。检查对方软件是否已打开；局域网地址要在同一个路由器下，互联网地址要对方还开着共享（每次开启地址会变）`)
  })
  if (res.status === 401) throw new Error("访问密钥不对，请到对方电脑的「共享」里复制")
  if (res.status === 404 || res.status === 530) throw new Error("对方的共享已关闭或地址已变化，请让对方重新开启并复制新地址")
  if (!res.ok) throw new Error(`对方返回 ${res.status}`)
  return (await res.json()) as { items: ManifestItem[]; next: number; done: boolean; total: number }
}

export async function addPeer(rawUrl: string, key: string): Promise<Peer> {
  const url = normalizeUrl(rawUrl)
  const info = await probe(url, 8000)
  if (!info) throw new Error(`${url} 上没有找到本软件，检查地址是否完整、对方软件是否已打开，以及对方是否还开着互联网共享（地址每次开启都会变）`)
  await fetchManifest(url, key.trim(), 0, 0)
  const peer: Peer = { url, key: key.trim(), name: info.name }
  savePeers([...listPeers().filter((p) => p.url !== url), peer])
  return peer
}

export type LanPullResult = Tally & { next: number; got: number; total: number; done: boolean }

// 拉取方：取一页清单，图片按清单直接从对方电脑下载（沿用同一套并发、重试和合并逻辑）。
export async function pullFromPeer(url: string, after: number): Promise<LanPullResult> {
  const peer = listPeers().find((p) => p.url === url)
  if (!peer) throw new Error("没有这台电脑的记录，请先添加")
  const data = await fetchManifest(peer.url, peer.key, after, PAGE)
  const publicByUrl = new Map<string, string>()
  const toUrl = (it: ManifestItem, rel: string | null) => {
    if (!rel) return null
    const u = `${peer.url}/api/files/${rel.split("/").map(encodeURIComponent).join("/")}`
    if (it.pub[rel]) publicByUrl.set(u, it.pub[rel])
    return u
  }
  const items: SyncItem[] = data.items.map((it) => ({
    ...it,
    images: {
      original: toUrl(it, it.images.original),
      print: toUrl(it, it.images.print),
      model: toUrl(it, it.images.model),
      variants: Object.fromEntries(Object.entries(it.images.variants).map(([k, rel]) => [k, toUrl(it, rel) as string])),
    },
  }))
  const ctx: Ctx = {
    src: {
      get: (u) => fetch(u, { headers: { "x-pod-key": peer.key }, signal: AbortSignal.timeout(60_000) }),
      publicUrl: (u) => publicByUrl.get(u),
    },
    gate: limiter(peer.url.startsWith("https:") ? 8 : 12),
  }
  const tally = await applyBatch(ctx, items)
  return { ...tally, next: data.next, got: items.length, total: data.total, done: data.done }
}
