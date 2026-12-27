import fs from "node:fs/promises"
import path from "node:path"
import crypto from "node:crypto"
import { filesDir, legacyDirs } from "./storage"

export const hashBuffer = (buf: Buffer) => crypto.createHash("sha1").update(buf).digest("hex")

export type FileKind = "orig" | "print" | "model" | "blank"

function within(base: string, rel: string): string {
  const root = path.resolve(base)
  const abs = path.resolve(root, rel)
  if (!abs.startsWith(root + path.sep)) throw new Error("非法路径")
  return abs
}

export async function saveFile(kind: FileKind, id: number, buffer: Buffer, ext: string, tag?: string): Promise<string> {
  const rel = `${kind}/${id}-${Date.now()}${tag ? `-${tag}` : ""}.${ext}`
  const abs = within(filesDir(), rel)
  await fs.mkdir(path.dirname(abs), { recursive: true })
  await fs.writeFile(abs, buffer)
  // 只有模特库的图自动传图床；原主图、印花、试穿图要点「合格」才上传，没通过的不占图床空间。失败不影响本机保存。
  if (kind === "blank") void import("./public-images").then((m) => m.mirrorFile(rel, buffer, ext)).catch(() => {})
  return rel
}

// 新位置优先；找不到再去换盘前的旧目录找。
export async function resolveExisting(rel: string): Promise<string> {
  for (const base of [filesDir(), ...legacyDirs()]) {
    const abs = within(base, rel)
    if (await fs.access(abs).then(() => true, () => false)) return abs
  }
  return within(filesDir(), rel)
}

export async function readFileRel(rel: string): Promise<Buffer> {
  try {
    return await fs.readFile(await resolveExisting(rel))
  } catch (e) {
    const remote = await import("./public-images").then((m) => m.remoteBuffer(rel)).catch(() => null)
    if (remote) return remote
    throw e
  }
}

export async function removeFileRel(rel: string): Promise<void> {
  for (const base of [filesDir(), ...legacyDirs()]) {
    await fs.unlink(within(base, rel)).catch(() => {})
  }
}

export function safePath(rel: string): string {
  return within(filesDir(), rel)
}

export const fileUrl = (rel: string | null) => (rel ? `/api/files/${rel}` : null)

export function extFromType(contentType: string | null, url = ""): string {
  const t = (contentType || "").toLowerCase()
  if (t.includes("png")) return "png"
  if (t.includes("webp")) return "webp"
  if (t.includes("gif")) return "gif"
  if (t.includes("jpeg") || t.includes("jpg")) return "jpg"
  const m = url.split("?")[0].match(/\.(png|jpe?g|webp|gif)$/i)
  return m ? m[1].toLowerCase().replace("jpeg", "jpg") : "jpg"
}
