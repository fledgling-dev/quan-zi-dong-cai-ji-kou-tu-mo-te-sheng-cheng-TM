import crypto from "node:crypto"
import { ready } from "./pg"

export type LicenseRow = {
  id: number
  code: string
  note: string
  max_devices: number
  expires_at: string | null
  revoked: boolean
  created_at: string
  devices: number
  last_seen: string | null
}

export type VerifyReason = "invalid" | "revoked" | "expired" | "device_limit" | "bad_request"

export type VerifyResult =
  | { ok: true; licenseId: number; holder: string; expiresAt: string | null }
  | { ok: false; reason: VerifyReason }

export async function verifyLicense(code: string, machineId: string, label = ""): Promise<VerifyResult> {
  if (!code || code.length > 64 || !/^[a-f0-9]{32,128}$/i.test(machineId)) return { ok: false, reason: "bad_request" }
  const p = await ready()
  const found = await p.query<{ id: number; note: string; max_devices: number; expires_at: Date | null; revoked: boolean }>(
    "SELECT id, note, max_devices, expires_at, revoked FROM licenses WHERE code = $1",
    [code],
  )
  const lic = found.rows[0]
  if (!lic) return { ok: false, reason: "invalid" }
  if (lic.revoked) return { ok: false, reason: "revoked" }
  if (lic.expires_at && lic.expires_at.getTime() < Date.now()) return { ok: false, reason: "expired" }

  const known = await p.query("UPDATE license_devices SET last_seen = now() WHERE license_id = $1 AND machine_id = $2", [lic.id, machineId])
  if (!known.rowCount) {
    const { rows } = await p.query<{ n: string }>("SELECT COUNT(*) AS n FROM license_devices WHERE license_id = $1", [lic.id])
    if (Number(rows[0].n) >= lic.max_devices) return { ok: false, reason: "device_limit" }
    await p.query(
      "INSERT INTO license_devices (license_id, machine_id, label) VALUES ($1, $2, $3) ON CONFLICT (license_id, machine_id) DO NOTHING",
      [lic.id, machineId, label.slice(0, 60)],
    )
  }
  return { ok: true, licenseId: lic.id, holder: lic.note, expiresAt: lic.expires_at ? lic.expires_at.toISOString() : null }
}

function newCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  const chars = Array.from(crypto.randomBytes(16), (b) => alphabet[b % alphabet.length]).join("")
  return chars.match(/.{4}/g)!.join("-")
}

export async function createLicense(input: { note: string; maxDevices: number; days: number; code?: string }) {
  const code = input.code || newCode()
  const expires = input.days > 0 ? new Date(Date.now() + input.days * 86400_000) : null
  const p = await ready()
  try {
    await p.query("INSERT INTO licenses (code, note, max_devices, expires_at) VALUES ($1, $2, $3, $4)", [code, input.note, input.maxDevices, expires])
  } catch {
    throw new Error("该卡密已存在")
  }
  return code
}

export async function listLicenses(): Promise<LicenseRow[]> {
  const p = await ready()
  const { rows } = await p.query(
    `SELECT l.id, l.code, l.note, l.max_devices, l.expires_at, l.revoked, l.created_at,
            (SELECT COUNT(*)::int FROM license_devices d WHERE d.license_id = l.id) AS devices,
            (SELECT MAX(last_seen) FROM license_devices d WHERE d.license_id = l.id) AS last_seen
     FROM licenses l ORDER BY l.id DESC`,
  )
  const iso = (v: Date | null) => (v ? new Date(v).toISOString() : null)
  return rows.map((r) => ({ ...r, expires_at: iso(r.expires_at), created_at: iso(r.created_at) as string, last_seen: iso(r.last_seen) }))
}

export async function setRevoked(id: number, revoked: boolean) {
  await (await ready()).query("UPDATE licenses SET revoked = $1 WHERE id = $2", [revoked, id])
}

export async function resetLicenseDevices(id: number) {
  await (await ready()).query("DELETE FROM license_devices WHERE license_id = $1", [id])
}

export async function deleteLicense(id: number) {
  const p = await ready()
  await p.query("DELETE FROM license_devices WHERE license_id = $1", [id])
  await p.query("DELETE FROM licenses WHERE id = $1", [id])
}

// 管理密码只来自环境变量 ADMIN_PASSWORD；没设置时后台不开放登录。
export function adminPassword(): string | null {
  return process.env.ADMIN_PASSWORD || null
}

export function adminToken() {
  const pw = adminPassword()
  if (!pw) return null
  return crypto.createHmac("sha256", pw).update("pod-admin").digest("hex")
}
