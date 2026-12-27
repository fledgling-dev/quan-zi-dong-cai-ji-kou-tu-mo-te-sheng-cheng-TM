import {localAuthenticate,localAdminToken,localCreate,localReset,localList,localDelete} from "./local-accounts"
import { randomBytes, scryptSync, timingSafeEqual, createHmac } from "node:crypto"
import { ready } from "./pg"

function passwordHash(password: string, salt = randomBytes(16).toString("hex")) {
  return salt + ":" + scryptSync(password, salt, 64).toString("hex")
}

let initialization: Promise<void> | undefined
async function accountsDb() {
  const pool = await ready()
  initialization ??= (async () => {
    await pool.query(`CREATE TABLE IF NOT EXISTS desktop_accounts (
      username TEXT PRIMARY KEY, password_hash TEXT NOT NULL,
      license_code TEXT NOT NULL UNIQUE REFERENCES licenses(code) ON UPDATE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`)
    const initial = process.env.ADMIN_PASSWORD
    if (initial && !(await pool.query("SELECT 1 FROM desktop_accounts WHERE username='admin'")).rowCount) {
      await addAccount(pool, "admin", initial, true)
    }
  })().catch(error => { initialization = undefined; throw error })
  await initialization
  return pool
}

async function addAccount(pool: Awaited<ReturnType<typeof ready>>, username: string, password: string, bootstrap = false) {
  const client = await pool.connect()
  try {
    await client.query("BEGIN")
    await client.query("SELECT pg_advisory_xact_lock(419062)")
    const exists = await client.query("SELECT 1 FROM desktop_accounts WHERE username=$1", [username])
    if (exists.rowCount) {
      if (!bootstrap) throw new Error("账号已存在")
    } else {
      const code = "acct_" + randomBytes(30).toString("hex")
      await client.query("INSERT INTO licenses(code,note,max_devices) VALUES($1,$2,$3)", [code, username, username === "admin" ? 100 : 1])
      await client.query("INSERT INTO desktop_accounts(username,password_hash,license_code) VALUES($1,$2,$3)", [username, passwordHash(password), code])
    }
    await client.query("COMMIT")
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally { client.release() }
}

export async function authenticate(username: string, password: string) {
  if (!/^[a-z0-9_.-]{3,40}$/.test(username) || !password || password.length > 128) return null
  if (process.env.MT_LOCAL_ACCOUNTS === "1") return localAuthenticate(username,password) ? {license_code:""} : null
  const { rows } = await (await accountsDb()).query<{ password_hash: string; license_code: string }>(
    "SELECT password_hash,license_code FROM desktop_accounts WHERE username=$1", [username]
  )
  const account = rows[0]
  const stored = account?.password_hash ?? "00000000000000000000000000000000:" + "0".repeat(128)
  const verified = timingSafeEqual(Buffer.from(stored), Buffer.from(passwordHash(password, stored.split(":")[0])))
  return verified ? account : null
}

export async function accountAdminToken() {
  if (process.env.MT_LOCAL_ACCOUNTS === '1') return localAdminToken()
  const { rows } = await (await accountsDb()).query<{ password_hash: string; license_code: string }>(
    "SELECT password_hash,license_code FROM desktop_accounts WHERE username='admin'"
  )
  const admin = rows[0]
  return admin ? createHmac("sha256", admin.license_code).update(admin.password_hash).digest("hex") : null
}

export async function createAccount(username: string, password: string) {
  if (!/^[a-z0-9_.-]{3,40}$/.test(username) || username === "admin") throw new Error("账号须为 3 至 40 位字母、数字、点、短横线或下划线")
  if (process.env.MT_LOCAL_ACCOUNTS === '1') return localCreate(username,password)
  await addAccount(await accountsDb(), username, password)
}

export async function listAccounts() {
  if (process.env.MT_LOCAL_ACCOUNTS === '1') return localList()
  return (await (await accountsDb()).query<{ username: string }>("SELECT username FROM desktop_accounts ORDER BY username")).rows
}


export async function resetAccount(username: string, password: string) {
  if (process.env.MT_LOCAL_ACCOUNTS === '1') return localReset(username,password)
  const client = await (await accountsDb()).connect()
  try {
    await client.query("BEGIN")
    const { rows } = await client.query<{ license_code: string }>(
      "SELECT license_code FROM desktop_accounts WHERE username=$1 FOR UPDATE", [username]
    )
    const account = rows[0]
    if (!account) throw new Error("账号不存在")
    await client.query("UPDATE desktop_accounts SET password_hash=$2 WHERE username=$1", [username, passwordHash(password)])
    await client.query("UPDATE licenses SET code=$2 WHERE code=$1", [account.license_code, "acct_" + randomBytes(30).toString("hex")])
    await client.query("COMMIT")
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally { client.release() }
}

export async function deleteAccount(username: string) {
  if (username === "admin") throw new Error("管理员账号不能删除")
  if (process.env.MT_LOCAL_ACCOUNTS === "1") return localDelete(username)
  const client = await (await accountsDb()).connect()
  try {
    await client.query("BEGIN")
    const result = await client.query<{license_code:string}>("DELETE FROM desktop_accounts WHERE username=$1 RETURNING license_code",[username])
    const account = result.rows[0]
    if (!account) throw new Error("账号不存在")
    await client.query("DELETE FROM license_devices WHERE license_id IN (SELECT id FROM licenses WHERE code=$1)",[account.license_code])
    await client.query("DELETE FROM licenses WHERE code=$1",[account.license_code])
    await client.query("COMMIT")
  } catch (error) {
    await client.query("ROLLBACK")
    throw error
  } finally { client.release() }
}
