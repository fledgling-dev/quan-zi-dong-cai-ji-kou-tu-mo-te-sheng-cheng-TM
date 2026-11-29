"use server"

import crypto from "node:crypto"
import { cookies } from "next/headers"
import { revalidatePath } from "next/cache"
import {
  adminPassword,
  adminToken,
  createLicense,
  deleteLicense,
  resetLicenseDevices,
  setRevoked,
} from "@/lib/license"

export type FormState = { error?: string; created?: string } | null

const COOKIE = "pod_admin"

export async function isAdmin() {
  const c = (await cookies()).get(COOKIE)?.value
  const token = adminToken()
  if (!c || !token) return false
  const a = Buffer.from(c)
  const b = Buffer.from(token)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("未登录")
}

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const expected = adminPassword()
  const token = adminToken()
  if (!expected || !token) return { error: "还没有设置管理密码：请在 v0 的 Vars 里添加 ADMIN_PASSWORD" }
  const pw = String(form.get("password") ?? "")
  const a = Buffer.from(pw)
  const b = Buffer.from(expected)
  if (!pw || a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { error: "管理密码错误" }
  ;(await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/admin", maxAge: 60 * 60 * 24 * 7 })
  revalidatePath("/admin")
  return null
}

export async function logout() {
  ;(await cookies()).delete({ name: COOKIE, path: "/admin" })
  revalidatePath("/admin")
}

export async function create(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin()
  const note = String(form.get("note") ?? "").trim().slice(0, 60)
  const maxDevices = Math.trunc(Number(form.get("maxDevices") ?? 1))
  const days = Math.trunc(Number(form.get("days") ?? 0))
  const custom = String(form.get("code") ?? "").trim()
  if (!note) return { error: "请填写使用人 / 备注" }
  if (!Number.isFinite(maxDevices) || maxDevices < 1 || maxDevices > 20) return { error: "设备数需在 1–20 之间" }
  if (!Number.isFinite(days) || days < 0 || days > 3650) return { error: "有效天数需在 0–3650 之间（0 = 永久）" }
  if (custom && !/^[A-Za-z0-9-]{6,64}$/.test(custom)) return { error: "自定义卡密只能含字母、数字和横线，6–64 位" }
  try {
    const code = await createLicense({ note, maxDevices, days, code: custom || undefined })
    revalidatePath("/admin")
    return { created: code }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "创建失败" }
  }
}

async function idOf(form: FormData) {
  await requireAdmin()
  const id = Number(form.get("id"))
  if (!Number.isInteger(id) || id <= 0) throw new Error("参数错误")
  return id
}

export async function toggle(form: FormData) {
  const id = await idOf(form)
  await setRevoked(id, form.get("revoke") === "1")
  revalidatePath("/admin")
}

export async function resetDevices(form: FormData) {
  await resetLicenseDevices(await idOf(form))
  revalidatePath("/admin")
}

export async function remove(form: FormData) {
  await deleteLicense(await idOf(form))
  revalidatePath("/admin")
}
