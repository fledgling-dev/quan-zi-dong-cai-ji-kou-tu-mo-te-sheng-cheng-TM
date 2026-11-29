import { DatabaseSync } from "node:sqlite"
import fs from "node:fs"
import crypto from "node:crypto"
import { DATA_DIR, DB_PATH, FILES_DIR } from "./config"

export type Tone = "black" | "white"
export type Side = "front" | "back"
export type CutStatus = "pending" | "cutting" | "done" | "failed"

export type Product = {
  id: number
  site: string
  lang: string
  source_url: string | null
  original_title: string
  original_image: string | null
  print_image: string | null
  print_tone: Tone | null
  print_side: Side | null
  cut_status: CutStatus
  cut_error: string | null
  cut_by: string | null
  cut_seconds: number | null
  model_image: string | null
  // JSON：{"款式id:颜色": 模特图相对路径}，每个颜色一张模特图，导出表格时一一对标
  model_images: string | null
  model_id: number | null
  design_desc: string | null
  new_title: string | null
  new_title_zh: string | null
  title_lang: string | null
  keywords: string | null
  pipeline_error: string | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export type BlankModel = {
  id: number
  tone: Tone
  side: Side
  garment: string
  color: string
  image: string
  px: number
  py: number
  pw: number
  uses: number
  name: string
  note: string
  enabled: number
  source: "ai" | "upload"
  created_at: string
}

export type Device = {
  name: string
  role: string
  ip: string | null
  last_seen: string
  done_count: number
  current_job: number | null
}

const globalForDb = globalThis as unknown as { __podDb?: DatabaseSync }

function open(): DatabaseSync {
  fs.mkdirSync(FILES_DIR, { recursive: true })
  fs.mkdirSync(DATA_DIR, { recursive: true })
  const db = new DatabaseSync(DB_PATH)
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      site TEXT NOT NULL DEFAULT 'other',
      lang TEXT NOT NULL DEFAULT '英文',
      source_url TEXT UNIQUE,
      original_title TEXT NOT NULL DEFAULT '',
      original_image TEXT,
      print_image TEXT,
      print_tone TEXT,
      cut_status TEXT NOT NULL DEFAULT 'pending',
      cut_error TEXT,
      cut_by TEXT,
      cut_seconds REAL,
      model_image TEXT,
      model_id INTEGER,
      design_desc TEXT,
      new_title TEXT,
      new_title_zh TEXT,
      title_lang TEXT,
      pipeline_error TEXT,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS blank_models (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tone TEXT NOT NULL,
      image TEXT NOT NULL,
      px REAL NOT NULL DEFAULT 0.5,
      py REAL NOT NULL DEFAULT 0.36,
      pw REAL NOT NULL DEFAULT 0.34,
      uses INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS devices (
      name TEXT PRIMARY KEY,
      role TEXT NOT NULL DEFAULT 'sub',
      ip TEXT,
      last_seen TEXT NOT NULL,
      done_count INTEGER NOT NULL DEFAULT 0,
      current_job INTEGER
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS licenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      note TEXT NOT NULL DEFAULT '',
      max_devices INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT,
      revoked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS license_devices (
      license_id INTEGER NOT NULL,
      machine_id TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      first_seen TEXT NOT NULL,
      last_seen TEXT NOT NULL,
      PRIMARY KEY (license_id, machine_id)
    );
    CREATE TABLE IF NOT EXISTS collector_cmds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device TEXT NOT NULL,
      cmd TEXT NOT NULL,
      created_at TEXT NOT NULL,
      taken_at TEXT
    );
    CREATE TABLE IF NOT EXISTS collector_status (
      device TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `)
  for (const col of [
    "name TEXT NOT NULL DEFAULT ''",
    "note TEXT NOT NULL DEFAULT ''",
    "enabled INTEGER NOT NULL DEFAULT 1",
    "source TEXT NOT NULL DEFAULT 'ai'",
    "side TEXT NOT NULL DEFAULT 'front'",
  ]) {
    try {
      db.exec(`ALTER TABLE blank_models ADD COLUMN ${col}`)
    } catch {
      // column already exists
    }
  }
  // 旧版默认的印花位置（顶部 0.36）会顶到领口，只迁移还停留在旧默认值的正面模特
  db.exec("UPDATE blank_models SET py = 0.42, pw = 0.32 WHERE side = 'front' AND py = 0.36 AND pw = 0.34")
  try {
    db.exec("ALTER TABLE products ADD COLUMN keywords TEXT")
  } catch {
    // column already exists
  }
  try {
    db.exec("ALTER TABLE products ADD COLUMN print_side TEXT")
  } catch {
    // column already exists
  }
  try {
    db.exec("ALTER TABLE products ADD COLUMN model_images TEXT")
  } catch {
    // column already exists
  }
  for (const col of ["garment TEXT NOT NULL DEFAULT 'tee'", "color TEXT NOT NULL DEFAULT ''"]) {
    try {
      db.exec(`ALTER TABLE blank_models ADD COLUMN ${col}`)
    } catch {
      // column already exists
    }
  }
  db.exec("CREATE TABLE IF NOT EXISTS public_urls (hash TEXT PRIMARY KEY, url TEXT NOT NULL)")
  return db
}

export function db(): DatabaseSync {
  if (!globalForDb.__podDb) globalForDb.__podDb = open()
  return globalForDb.__podDb
}

export const now = () => new Date().toISOString()

export function getSetting(key: string, fallback = ""): string {
  const row = db().prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined
  return row?.value ?? fallback
}

export function setSetting(key: string, value: string) {
  db()
    .prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(key, value)
}

export type Settings = {
  autoCut: boolean
  autoTitle: boolean
  autoModel: boolean
  langMode: "site" | "fixed"
  fixedLang: string
}

export function getSettings(): Settings {
  return {
    autoCut: getSetting("autoCut", "1") === "1",
    autoTitle: getSetting("autoTitle", "1") === "1",
    autoModel: getSetting("autoModel", "1") === "1",
    langMode: getSetting("langMode", "site") === "fixed" ? "fixed" : "site",
    fixedLang: getSetting("fixedLang", "英文"),
  }
}

export function getAccessKey(): string {
  let key = getSetting("accessKey")
  if (!key) {
    key = crypto.randomBytes(8).toString("hex")
    setSetting("accessKey", key)
  }
  return key
}

export function getProduct(id: number): Product | undefined {
  return db().prepare("SELECT * FROM products WHERE id = ?").get(id) as Product | undefined
}

export function updateProduct(id: number, fields: Partial<Omit<Product, "id" | "created_at">>) {
  const keys = Object.keys(fields)
  if (!keys.length) return
  const sets = keys.map((k) => `${k} = ?`).join(", ")
  const values = Object.values(fields) as (string | number | null)[]
  db()
    .prepare(`UPDATE products SET ${sets}, updated_at = ? WHERE id = ?`)
    .run(...values, now(), id)
}

export function listProducts(): Product[] {
  return db().prepare("SELECT * FROM products ORDER BY id DESC").all() as Product[]
}

export function listBlankModels(): BlankModel[] {
  return db().prepare("SELECT * FROM blank_models ORDER BY id DESC").all() as BlankModel[]
}

export function touchDevice(name: string, ip: string | null, role = "sub", currentJob: number | null = null) {
  db()
    .prepare(
      `INSERT INTO devices (name, role, ip, last_seen, current_job) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(name) DO UPDATE SET ip = excluded.ip, last_seen = excluded.last_seen, current_job = excluded.current_job`,
    )
    .run(name, role, ip, now(), currentJob)
}

export function listDevices(): Device[] {
  return db().prepare("SELECT * FROM devices ORDER BY last_seen DESC").all() as Device[]
}
