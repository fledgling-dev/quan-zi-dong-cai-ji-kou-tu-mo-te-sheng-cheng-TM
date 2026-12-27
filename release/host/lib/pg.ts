import crypto from "node:crypto"
import { Pool } from "pg"

// 云端（Vercel）的卡密数据放在 Neon Postgres；本机桌面版的采集数据仍在本地 SQLite，两者互不影响。
const g = globalThis as unknown as { __podPg?: Pool; __podPgReady?: Promise<void> }

export function pool(): Pool {
  if (!process.env.DATABASE_URL) throw new Error("云端数据库未连接：缺少 DATABASE_URL（请在 v0 里连接 Neon）")
  if (!g.__podPg) g.__podPg = new Pool({ connectionString: process.env.DATABASE_URL, max: 3 })
  return g.__podPg
}

async function init() {
  const p = pool()
  await p.query(`CREATE TABLE IF NOT EXISTS licenses (
    id SERIAL PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    note TEXT NOT NULL DEFAULT '',
    max_devices INTEGER NOT NULL DEFAULT 1,
    expires_at TIMESTAMPTZ,
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`)
  await p.query(`CREATE TABLE IF NOT EXISTS license_devices (
    license_id INTEGER NOT NULL,
    machine_id TEXT NOT NULL,
    label TEXT NOT NULL DEFAULT '',
    first_seen TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_seen TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (license_id, machine_id)
  )`)
  await p.query(`CREATE TABLE IF NOT EXISTS public_images (
    hash TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    data BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`)
  // 各台电脑推上来的商品（图片是图床链接，标题等文字在 data 里），rev 递增，拉取时按它增量取
  await p.query("CREATE SEQUENCE IF NOT EXISTS shared_products_rev")
  await p.query(`CREATE TABLE IF NOT EXISTS shared_products (
    key TEXT PRIMARY KEY,
    rev BIGINT NOT NULL DEFAULT nextval('shared_products_rev'),
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`)
  await p.query("CREATE INDEX IF NOT EXISTS shared_products_rev_idx ON shared_products (rev)")
  await p.query(`CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`)
}

export async function ready(): Promise<Pool> {
  if (!g.__podPgReady) {
    g.__podPgReady = init().catch((e) => {
      g.__podPgReady = undefined
      throw e
    })
  }
  await g.__podPgReady
  return pool()
}

export async function getCloudSetting(key: string): Promise<string | null> {
  const p = await ready()
  const r = await p.query<{ value: string }>("SELECT value FROM app_settings WHERE key = $1", [key])
  return r.rows[0]?.value ?? null
}

export async function setCloudSetting(key: string, value: string) {
  const p = await ready()
  await p.query("INSERT INTO app_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value", [key, value])
}

// 采集器与主机通信用的密钥：卡密校验通过后下发给桌面端。
export async function getCloudHostKey(): Promise<string> {
  const fromEnv = process.env.HOST_KEY
  if (fromEnv) return fromEnv
  const saved = await getCloudSetting("accessKey")
  if (saved) return saved
  const fresh = crypto.randomBytes(8).toString("hex")
  const p = await ready()
  await p.query("INSERT INTO app_settings (key, value) VALUES ('accessKey', $1) ON CONFLICT (key) DO NOTHING", [fresh])
  return (await getCloudSetting("accessKey")) ?? fresh
}
