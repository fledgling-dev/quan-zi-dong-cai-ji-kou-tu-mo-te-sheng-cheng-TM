import crypto from "node:crypto"
import { db, getAccessKey, now } from "./db"

export type LicenseRow = {
  id: number
  code: string
  note: string
  max_devices: number
  expires_at: string | null
  revoked: number
  created_at: string
  devices: number
  last_seen: string | null
}

export type VerifyReason = "invalid" | "revoked" | "expired" | "device_limit" | "bad_request"

export function verifyLicense(
  code: string,
  machineId: string,
  label = "",
): { ok: true; holder: string; expiresAt: string | null } | { ok: false; reason: VerifyReason } {
  if (!code || code.length > 64 || !/^[a-f0-9]{32,128}$/i.test(machineId)) return { ok: false, reason: "bad_request" }
  const lic = db().prepare("SELECT * FROM licenses WHERE code = ?").get(code) as
    | { id: number; note: string; max_devices: number; expires_at: string | null; revoked: number }
    | undefined
  if (!lic) return { ok: false, reason: "invalid" }
  if (lic.revoked) return { ok: false, reason: "revoked" }
  if (lic.expires_at && new Date(lic.expires_at).getTime() < Date.now()) return { ok: false, reason: "expired" }

  const known = db()
    .prepare("SELECT 1 AS x FROM license_devices WHERE license_id = ? AND machine_id = ?")
    .get(lic.id, machineId)
  if (known) {
    db()
      .prepare("UPDATE license_devices SET last_seen = ? WHERE license_id = ? AND machine_id = ?")
      .run(now(), lic.id, machineId)
  } else {
    const { n } = db().prepare("SELECT COUNT(*) AS n FROM license_devices WHERE license_id = ?").get(lic.id) as {
      n: number
    }
    if (n >= lic.max_devices) return { ok: false, reason: "device_limit" }
    db()
      .prepare("INSERT INTO license_devices (license_id, machine_id, label, first_seen, last_seen) VALUES (?, ?, ?, ?, ?)")
      .run(lic.id, machineId, label.slice(0, 60), now(), now())
  }
  return { ok: true, holder: lic.note, expiresAt: lic.expires_at }
}

function newCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
  const chars = Array.from(crypto.randomBytes(16), (b) => alphabet[b % alphabet.length]).join("")
  return chars.match(/.{4}/g)!.join("-")
}

export function createLicense(input: { note: string; maxDevices: number; days: number; code?: string }) {
  const code = input.code || newCode()
  const expires = input.days > 0 ? new Date(Date.now() + input.days * 86400_000).toISOString() : null
  try {
    db()
      .prepare("INSERT INTO licenses (code, note, max_devices, expires_at, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(code, input.note, input.maxDevices, expires, now())
  } catch {
    throw new Error("该卡密已存在")
  }
  return code
}

export function listLicenses(): LicenseRow[] {
  return db()
    .prepare(
      `SELECT l.*, (SELECT COUNT(*) FROM license_devices d WHERE d.license_id = l.id) AS devices,
              (SELECT MAX(last_seen) FROM license_devices d WHERE d.license_id = l.id) AS last_seen
       FROM licenses l ORDER BY l.id DESC`,
    )
    .all() as LicenseRow[]
}

export function setRevoked(id: number, revoked: boolean) {
  db().prepare("UPDATE licenses SET revoked = ? WHERE id = ?").run(revoked ? 1 : 0, id)
}

export function resetLicenseDevices(id: number) {
  db().prepare("DELETE FROM license_devices WHERE license_id = ?").run(id)
}

export function deleteLicense(id: number) {
  resetLicenseDevices(id)
  db().prepare("DELETE FROM licenses WHERE id = ?").run(id)
}

// The admin password is ADMIN_PASSWORD when set, otherwise the host access key (shown on the console's setup tab).
export function adminPassword() {
  return process.env.ADMIN_PASSWORD || getAccessKey()
}

export function adminToken() {
  return crypto.createHmac("sha256", adminPassword()).update("pod-admin").digest("hex")
}
