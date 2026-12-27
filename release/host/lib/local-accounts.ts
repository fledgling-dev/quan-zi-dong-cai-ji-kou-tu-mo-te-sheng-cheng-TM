import { DatabaseSync } from "node:sqlite"
import { randomBytes, scryptSync, timingSafeEqual, createHmac } from "node:crypto"
import path from "node:path"
import { DATA_DIR } from "./config"

function withAccounts<T>(callback: (db: DatabaseSync) => T): T {
  const database = new DatabaseSync(path.join(DATA_DIR, "local-accounts.db"))
  try { return callback(database) } finally { database.close() }
}

export function localHash(password: string) {
  const salt = randomBytes(16).toString("hex")
  return salt + ":" + scryptSync(password, salt, 64).toString("hex")
}

export function localAuthenticate(username: string, password: string) {
  return withAccounts(db => {
    const account = db.prepare("SELECT password_hash,secret FROM accounts WHERE username=?").get(username) as {password_hash:string; secret:string} | undefined
    const stored = account?.password_hash ?? "0".repeat(32) + ":" + "0".repeat(128)
    const [salt, hash] = stored.split(":")
    return timingSafeEqual(Buffer.from(hash,"hex"), scryptSync(password,salt,64)) ? account : null
  })
}

export function localAdminToken() {
  return withAccounts(db => {
    const admin = db.prepare("SELECT password_hash,secret FROM accounts WHERE username='admin'").get() as {password_hash:string;secret:string} | undefined
    return admin ? createHmac("sha256",admin.secret).update(process.env.MT_LOCAL_SESSION_NONCE || admin.password_hash).digest("hex") : null
  })
}

export function localCreate(username:string,password:string) {
  withAccounts(db => {
    if (!db.prepare("INSERT OR IGNORE INTO accounts VALUES(?,?,?)").run(username,localHash(password),randomBytes(32).toString("hex")).changes) throw new Error("账号已存在")
  })
}

export function localReset(username:string,password:string) {
  withAccounts(db => {
    const result = db.prepare("UPDATE accounts SET password_hash=? WHERE username=?").run(localHash(password),username)
    if (!result.changes) throw new Error("账号不存在")
  })
}

export function localList() {
  return withAccounts(db => db.prepare("SELECT username FROM accounts ORDER BY username").all() as {username:string}[])
}

export function localDelete(username: string) {
  withAccounts(db => {
    if (!db.prepare("DELETE FROM accounts WHERE username=?").run(username).changes) throw new Error("账号不存在")
  })
}
