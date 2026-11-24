import fs from "node:fs/promises"
import path from "node:path"
import { FILES_DIR } from "./config"

export type FileKind = "orig" | "print" | "model" | "blank"

export async function saveFile(kind: FileKind, id: number, buffer: Buffer, ext: string): Promise<string> {
  const rel = `${kind}/${id}-${Date.now()}.${ext}`
  const abs = path.join(FILES_DIR, rel)
  await fs.mkdir(path.dirname(abs), { recursive: true })
  await fs.writeFile(abs, buffer)
  return rel
}

export async function readFileRel(rel: string): Promise<Buffer> {
  const abs = safePath(rel)
  return fs.readFile(abs)
}

export function safePath(rel: string): string {
  const abs = path.resolve(FILES_DIR, rel)
  if (!abs.startsWith(path.resolve(FILES_DIR) + path.sep)) throw new Error("非法路径")
  return abs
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
