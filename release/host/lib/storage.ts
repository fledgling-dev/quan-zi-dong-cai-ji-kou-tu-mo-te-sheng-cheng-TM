import fs from "node:fs"
import fsp from "node:fs/promises"
import path from "node:path"
import { DATA_DIR, FILES_DIR as DEFAULT_FILES_DIR } from "./config"

// 图片（原图、印花、模特图）可以放到另一块大硬盘或局域网共享盘；数据库仍留在本机 DATA_DIR，保证查询速度。
type StorageConfig = { filesDir?: string; legacy?: string[] }

const CONFIG_FILE = path.join(DATA_DIR, "storage.json")
const g = globalThis as unknown as { __podStorage?: StorageConfig }

function load(): StorageConfig {
  if (!g.__podStorage) {
    try {
      g.__podStorage = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8")) as StorageConfig
    } catch {
      g.__podStorage = {}
    }
  }
  return g.__podStorage
}

function save(cfg: StorageConfig) {
  fs.mkdirSync(DATA_DIR, { recursive: true })
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(cfg, null, 2))
  g.__podStorage = cfg
}

export const defaultFilesDir = () => DEFAULT_FILES_DIR
export const filesDirLocked = () => !!process.env.POD_FILES_DIR

export function filesDir(): string {
  return process.env.POD_FILES_DIR || load().filesDir || DEFAULT_FILES_DIR
}

// 以前用过的旧目录：新位置找不到图片时还会去这里找，换盘后老商品不会变空白。
export function legacyDirs(): string[] {
  const cur = path.resolve(filesDir())
  return (load().legacy ?? []).filter((d) => path.resolve(d) !== cur)
}

export async function storageInfo() {
  const dir = filesDir()
  let freeBytes: number | null = null
  let online = true
  try {
    await fsp.mkdir(dir, { recursive: true })
    const s = await fsp.statfs(dir)
    freeBytes = Number(s.bavail) * Number(s.bsize)
  } catch {
    online = false
  }
  return {
    filesDir: dir,
    defaultDir: DEFAULT_FILES_DIR,
    dataDir: DATA_DIR,
    legacy: legacyDirs(),
    locked: filesDirLocked(),
    online,
    freeBytes,
  }
}

export async function changeFilesDir(next: string, migrate: boolean): Promise<{ changed: boolean }> {
  if (filesDirLocked()) throw new Error("图片目录由环境变量 POD_FILES_DIR 指定，不能在这里修改")
  const input = next.trim().replace(/^"|"$/g, "")
  if (!input || !path.isAbsolute(input)) {
    throw new Error("请填写完整路径，例如 D:\\pod-files 或 \\\\NAS\\pod\\files")
  }
  const target = path.resolve(input)
  await fsp.mkdir(target, { recursive: true })
  const probe = path.join(target, `.pod-write-test-${Date.now()}`)
  try {
    await fsp.writeFile(probe, "ok")
    await fsp.unlink(probe)
  } catch {
    throw new Error("这个目录不能写入，请检查盘符是否存在、共享盘是否已连接、有没有写权限")
  }

  const current = path.resolve(filesDir())
  if (current === target) return { changed: false }

  if (migrate) {
    const exists = await fsp.access(current).then(() => true, () => false)
    if (exists) await fsp.cp(current, target, { recursive: true, force: false, errorOnExist: false })
  }
  const legacy = [current, ...(load().legacy ?? [])].filter((d) => path.resolve(d) !== target)
  save({ filesDir: target, legacy: [...new Set(legacy)] })
  return { changed: true }
}
