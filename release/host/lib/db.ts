import { DatabaseSync } from "node:sqlite"
import fs from "node:fs"
import crypto from "node:crypto"
import { DATA_DIR, DB_PATH } from "./config"
import { filesDir } from "./storage"
import { setCustomGarments, type CustomGarmentSpec } from "./garments"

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
  // JSON：[空白模特id]，同一个印花要穿到哪些款式+颜色；自动流水线会一次全部合成
  target_models: string | null
  model_id: number | null
  design_desc: string | null
  new_title: string | null
  new_title_zh: string | null
  title_lang: string | null
  keywords: string | null
  pipeline_error: string | null
  // 点过「合格」并已把原主图、印花、试穿图传到图床；之后重新生成图片会清零，需要再点一次
  qualified: number
  // 原主图内容指纹，不同链接采到同一张图时用它去重
  image_hash: string | null
  created_by: string | null
  print_imported_at: string | null
  trashed_at: string | null
  purged_at: string | null
  created_at: string
  updated_at: string
}

export type BlankModel = {
  title_attributes?: string | null
  id: number
  tone: Tone
  side: Side
  garment: string
  color: string
  image: string
  px: number
  py: number
  pw: number
  // 双面款合成图里的印花位置（背面=大印花，正面=右下角小印花），为空时用款式默认值
  dpx: number | null
  dpy: number | null
  dpw: number | null
  uses: number
  name: string
  note: string
  enabled: number
  source: "ai" | "upload"
  // 模特图内容指纹，上传/导入同一张图时去重
  hash: string | null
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
  try {
    fs.mkdirSync(filesDir(), { recursive: true })
  } catch {
    // 共享盘暂时没连上时不能让整个程序打不开，图片读写时再报错
  }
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
  for (const col of ["garment TEXT NOT NULL DEFAULT 'tee'", "color TEXT NOT NULL DEFAULT ''", "dpx REAL", "dpy REAL", "dpw REAL"]) {
    try {
      db.exec(`ALTER TABLE blank_models ADD COLUMN ${col}`)
    } catch {
      // column already exists
    }
  }
  db.exec(`CREATE TABLE IF NOT EXISTS print_resolution (product_id INTEGER PRIMARY KEY, image TEXT NOT NULL, width INTEGER, height INTEGER, effective_width INTEGER, error TEXT, checked_at TEXT NOT NULL)`)
  db.exec(`CREATE TABLE IF NOT EXISTS product_variant_titles (product_id INTEGER NOT NULL, garment TEXT NOT NULL, color_scope TEXT NOT NULL, title TEXT NOT NULL, title_zh TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL, PRIMARY KEY(product_id, garment, color_scope))`)
  try { db.exec("ALTER TABLE product_variant_titles ADD COLUMN keywords TEXT") } catch { /* already exists */ }
  try { db.exec("ALTER TABLE product_variant_titles ADD COLUMN design_desc TEXT") } catch { /* already exists */ }
  db.exec(`CREATE TABLE IF NOT EXISTS garment_profiles (garment TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', attributes TEXT NOT NULL DEFAULT '{}', updated_at TEXT NOT NULL)`)
  db.exec(`CREATE TABLE IF NOT EXISTS title_history (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL, garment TEXT NOT NULL, color_scope TEXT NOT NULL, title TEXT NOT NULL, title_zh TEXT NOT NULL DEFAULT '', keywords TEXT, saved_at TEXT NOT NULL)`)
  db.exec(`CREATE TABLE IF NOT EXISTS garment_export_codes (garment TEXT PRIMARY KEY, code INTEGER NOT NULL UNIQUE)`)
  db.exec(`CREATE TABLE IF NOT EXISTS title_design_cache (image_hash TEXT PRIMARY KEY, design TEXT NOT NULL, updated_at TEXT NOT NULL)`)
  db.exec(`CREATE TABLE IF NOT EXISTS image_reviews (
    product_id INTEGER NOT NULL, variant TEXT NOT NULL, image TEXT NOT NULL,
    status TEXT NOT NULL, updated_at TEXT NOT NULL,
    PRIMARY KEY(product_id, variant)
  )`)
  db.exec(`CREATE TABLE IF NOT EXISTS image_origins (
    image TEXT PRIMARY KEY, source TEXT NOT NULL, model_ids TEXT,
    created_at TEXT NOT NULL
  )`)
  if(!db.prepare("SELECT 1 FROM pragma_table_info('blank_models') WHERE name='title_attributes'").get()) db.exec("ALTER TABLE blank_models ADD COLUMN title_attributes TEXT")
  db.exec(`CREATE TRIGGER IF NOT EXISTS save_previous_title BEFORE UPDATE OF new_title ON products
    WHEN trim(COALESCE(OLD.new_title,''))!='' AND OLD.new_title IS NOT NEW.new_title
    BEGIN INSERT INTO title_history(product_id,garment,color_scope,title,title_zh,keywords,saved_at)
    VALUES(OLD.id,'__general__','*',OLD.new_title,COALESCE(OLD.new_title_zh,''),OLD.keywords,datetime('now')); END`)
  db.exec("CREATE TABLE IF NOT EXISTS product_reviews (product_id INTEGER PRIMARY KEY, status TEXT NOT NULL)")
  db.exec("CREATE TABLE IF NOT EXISTS public_urls (hash TEXT PRIMARY KEY, url TEXT NOT NULL)")
  for (const stmt of [
    "ALTER TABLE products ADD COLUMN qualified INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE products ADD COLUMN image_hash TEXT",
    "ALTER TABLE products ADD COLUMN print_imported_at TEXT",
    "ALTER TABLE products ADD COLUMN trashed_at TEXT",
    "ALTER TABLE products ADD COLUMN purged_at TEXT",
    "ALTER TABLE inbox ADD COLUMN image_hash TEXT",
    "ALTER TABLE blank_models ADD COLUMN hash TEXT",
  ]) {
    try {
      db.exec(stmt)
    } catch {
      // column already exists, or the inbox table is created below
    }
  }
  try {
    db.exec("ALTER TABLE products ADD COLUMN target_models TEXT")
  } catch {
    // column already exists
  }
  // 采集到的主图先进收集箱，手动选好要印的款式颜色后才进商品库，避免一采集就自动抠图和合成
  db.exec(`
    CREATE TABLE IF NOT EXISTS inbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      site TEXT NOT NULL DEFAULT 'other',
      lang TEXT NOT NULL DEFAULT '英文',
      source_url TEXT UNIQUE,
      original_title TEXT NOT NULL DEFAULT '',
      original_image TEXT,
      created_by TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_products_status ON products (cut_status, id);
    CREATE INDEX IF NOT EXISTS idx_inbox_created ON inbox (id);
    -- 图片搜同款用的「记忆指纹」：每个商品的印花和原主图各存一份粗指纹（16x16）和细指纹（32x32），
    -- *_src 记录算指纹时用的图片路径，路径变了（重新抠图）就会自动重算。
    CREATE TABLE IF NOT EXISTS print_fp (
      product_id INTEGER PRIMARY KEY,
      ink_src TEXT,
      ink_ratio REAL,
      ink_coarse BLOB,
      ink_fine BLOB,
      photo_src TEXT,
      photo_ratio REAL,
      photo_coarse BLOB,
      photo_fine BLOB
    );
  `)
  return db
}

export function db(): DatabaseSync {
  if (!globalForDb.__podDb) {
    const opened = open()
    globalForDb.__podDb = opened
    try {
      const row = opened.prepare("SELECT value FROM settings WHERE key = 'customGarments'").get() as { value: string } | undefined
      if (row) setCustomGarments(JSON.parse(row.value) as CustomGarmentSpec[])
    } catch {
      // 自定义类型数据损坏时忽略，只用内置款式
    }
  }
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
  // 采集脚本采到的商品先放收集箱（默认），还是直接进商品库自动抠图
  ingestTarget: "inbox" | "library"
}

export function getSettings(): Settings {
  return {
    autoCut: getSetting("autoCut", "1") === "1",
    autoTitle: getSetting("autoTitle", "1") === "1",
    autoModel: getSetting("autoModel", "1") === "1",
    langMode: getSetting("langMode", "site") === "fixed" ? "fixed" : "site",
    fixedLang: getSetting("fixedLang", "英文"),
    ingestTarget: getSetting("ingestTarget", "inbox") === "library" ? "library" : "inbox",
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
  return db().prepare("SELECT * FROM products WHERE id = ? AND trashed_at IS NULL").get(id) as Product | undefined
}

export function updateProduct(id: number, fields: Partial<Omit<Product, "id" | "created_at">>) {
  // undefined 表示「这一项不改」；SQLite 不能绑定 undefined，直接带进去会整条更新失败。
  const keys = Object.keys(fields).filter((k) => (fields as Record<string, unknown>)[k] !== undefined)
  if (!keys.length) return
  const sets = keys.map((k) => `${k} = ?`).join(", ")
  const values = keys.map((k) => (fields as Record<string, unknown>)[k]) as (string | number | null)[]
  db()
    .prepare(`UPDATE products SET ${sets}, updated_at = ? WHERE id = ?`)
    .run(...values, now(), id)
}

export function listProducts(): Product[] {
  return db().prepare("SELECT * FROM products WHERE trashed_at IS NULL ORDER BY id DESC").all() as Product[]
}

export function minimumWidth(n?:number){return n && Number.isSafeInteger(n) && n>0 && n<=100000 ? n : 2362}
export type ProductQuery = {
  page?: number
  size?: number
  q?: string
  status?: string
  resolution?: string
  minWidth?: number
  hasPrint?: boolean
  tone?: string
  printFrom?: string
  printUntil?: string
  trashed?: boolean
  // 按模特试穿图筛选："款式"、"款式:颜色"、":颜色"，或 "any"（有试穿图）
  tryon?: string
  // 图片找同款的结果：只看这些商品，并按这里的顺序（相似度从高到低）排列
  only?: number[]
}

function onlyIds(o: ProductQuery): number[] | null {
  if (!o.only) return null
  return o.only.filter((n) => Number.isInteger(n) && n > 0)
}

function productClause(o: ProductQuery): { clause: string; args: (string | number)[] } {
  const where = [o.trashed ? "trashed_at IS NOT NULL AND purged_at IS NULL" : "trashed_at IS NULL"]
  const args: (string | number)[] = []
  const only = onlyIds(o)
  // 编号已经校验成正整数，直接拼进 SQL，不占用参数个数
  if (only) where.push(only.length ? `id IN (${only.join(",")})` : "0")
  const q = (o.q ?? "").trim()
  if (q) {
    const idMatch = q.match(/^#?(\d+)$/)
    if (idMatch) {
      where.push("(id = ? OR original_title LIKE ? OR new_title LIKE ?)")
      args.push(Number(idMatch[1]), `%${q}%`, `%${q}%`)
    } else {
      where.push("(original_title LIKE ? OR new_title LIKE ?)")
      args.push(`%${q}%`, `%${q}%`)
    }
  }
  if (o.status === "nomodel") where.push("cut_status = 'done' AND model_image IS NULL")
  else if (o.status === "pending" || o.status === "cutting" || o.status === "done" || o.status === "failed") {
    where.push("cut_status = ?")
    args.push(o.status)
  }
  const resolution = o.resolution
  if (resolution === 'low' || resolution === 'high') where.push(`EXISTS (SELECT 1 FROM print_resolution r WHERE r.product_id=products.id AND r.image=products.print_image AND r.error IS NULL AND r.effective_width ${resolution === 'low' ? '<' : '>='} ${minimumWidth(o.minWidth)})`)
  else if (resolution === 'failed') where.push("EXISTS (SELECT 1 FROM print_resolution r WHERE r.product_id=products.id AND r.image=products.print_image AND r.error IS NOT NULL)")
  else if (resolution === 'unscanned') where.push("print_image IS NOT NULL AND NOT EXISTS (SELECT 1 FROM print_resolution r WHERE r.product_id=products.id AND r.image=products.print_image)")
  if (o.hasPrint) where.push("print_image IS NOT NULL")
  if (o.tone === "black" || o.tone === "white") {
    where.push("print_tone = ?")
    args.push(o.tone)
  }
  if (o.printFrom || o.printUntil) {
    // 有印花入库时间时优先使用；本机抠图和旧记录用商品首次入库日期。
    const importedAt = "COALESCE(NULLIF(print_imported_at, ''), created_at)"
    where.push("print_image IS NOT NULL")
    if (o.printFrom) {
      where.push(`${importedAt} >= ?`)
      args.push(o.printFrom)
    }
    if (o.printUntil) {
      where.push(`${importedAt} < ?`)
      args.push(o.printUntil)
    }
  }
  const tryon = (o.tryon ?? "").trim()
  if (tryon === "any") where.push("model_image IS NOT NULL")
  else if (tryon) {
    const [garment, color] = tryon.split(":")
    // 每次合成都会把「款式:颜色」写进 model_images；老数据只有主图的 model_id，再用模特库补一层匹配
    const like = garment ? (color ? `%"${garment}:${color}"%` : `%"${garment}:%`) : `%:${color}"%`
    const byModel: string[] = []
    if (garment) byModel.push("garment = ?")
    if (color) byModel.push("color = ?")
    const modelArgs = [garment, color].filter(Boolean) as string[]
    where.push(`(model_images LIKE ? OR model_id IN (SELECT id FROM blank_models WHERE ${byModel.join(" AND ")}))`)
    args.push(like, ...modelArgs)
  }
  return { clause: where.length ? `WHERE ${where.join(" AND ")}` : "", args }
}

// 商品库可能有上百万条，列表一律分页，筛选和搜索都在数据库里做。
export function queryProducts(o: ProductQuery): { rows: Product[]; total: number } {
  const { clause, args } = productClause(o)
  const size = Math.min(200, Math.max(1, Math.floor(o.size ?? 24)))
  const page = Math.max(1, Math.floor(o.page ?? 1))
  const total = (db().prepare(`SELECT COUNT(*) AS n FROM products ${clause}`).get(...args) as { n: number }).n
  const only = onlyIds(o)
  const order = o.trashed ? "trashed_at DESC, id DESC" : only?.length ? `CASE id ${only.map((id, i) => `WHEN ${id} THEN ${i}`).join(" ")} END` : "id DESC"
  const rows = db()
    .prepare(`SELECT * FROM products ${clause} ORDER BY ${order} LIMIT ? OFFSET ?`)
    .all(...args, size, (page - 1) * size) as Product[]
  return { rows, total }
}

export function productCounts(): { total: number; pending: number; failed: number } {
  const r = db()
    .prepare(
      "SELECT COUNT(*) AS total, COALESCE(SUM(cut_status = 'pending'), 0) AS pending, COALESCE(SUM(cut_status = 'failed'), 0) AS failed FROM products WHERE trashed_at IS NULL",
    )
    .get() as { total: number; pending: number; failed: number }
  return r
}

// 当前搜索/筛选条件下的全部商品 id，整套选中用；hasPrint 只取已经抠出印花、能直接试穿的。
export function productIds(o: ProductQuery = {}): number[] {
  const { clause, args } = productClause(o)
  return (db().prepare(`SELECT id FROM products ${clause} ORDER BY id DESC`).all(...args) as { id: number }[]).map(
    (r) => r.id,
  )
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
