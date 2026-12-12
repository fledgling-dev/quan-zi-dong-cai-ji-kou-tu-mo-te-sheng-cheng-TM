"use server"

import { randomBytes, timingSafeEqual } from "node:crypto"
import { cookies, headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { accountAdminToken, authenticate, createAccount, resetAccount, deleteAccount } from "@/lib/accounts"

export type FormState = { error?: string; created?: string } | null
const cookieName = "pod_account_admin"
const attempts = new Map<string, { count: number; expires: number }>()

export async function isAdmin() {
  const actual = (await cookies()).get(cookieName)?.value
  if (!actual || !/^[0-9a-f]{64}$/.test(actual)) return false
  const expected = await accountAdminToken()
  return !!expected && timingSafeEqual(Buffer.from(actual), Buffer.from(expected))
}

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  if (process.env.MT_LOCAL_ACCOUNTS === "1") return {error:"请从采集器的管理员入口打开"}
  const now = Date.now()
  for (const [key, entry] of attempts) if (entry.expires <= now) attempts.delete(key)
  const requestHeaders = await headers()
  const ip = requestHeaders.get("x-vercel-forwarded-for") || requestHeaders.get("x-real-ip") || "local"
  const entry = attempts.get(ip) ?? {count:0, expires:now + 60_000}
  if (entry.count >= 8) return {error:"登录尝试过多，请稍后再试"}
  entry.count++
  attempts.set(ip,entry)
  try {
    if (String(form.get("username")).trim().toLowerCase() !== "admin" || !await authenticate("admin", String(form.get("password") ?? ""))) {
      return { error: "账号或密码错误" }
    }
    const token = await accountAdminToken()
    if (!token) return { error: "管理员尚未初始化" }
    ;(await cookies()).set(cookieName, token, {httpOnly:true, sameSite:"strict", path:"/admin", secure:requestHeaders.get("x-forwarded-proto") === "https", maxAge:28_800})
    revalidatePath("/admin")
    return null
  } catch { return {error:"无法连接账号数据库，请检查服务器配置"} }
}

export async function logout() {
  ;(await cookies()).delete({name:cookieName,path:"/admin"})
  revalidatePath("/admin")
}

export async function create(_prev: FormState, form: FormData): Promise<FormState> {
  if (!await isAdmin()) return {error:"请先登录管理后台"}
  const username = String(form.get("username") ?? "").trim().toLowerCase()
  if (form.get("operation") === "delete") {
    try {
      await deleteAccount(username)
      revalidatePath("/admin")
      return {created:"账号已删除"}
    } catch (error) {
      return {error:error instanceof Error && /账号/.test(error.message) ? error.message : "删除失败"}
    }
  }
  const password = String(form.get("password") ?? "") || randomBytes(18).toString("base64url")
  if (password.length < 6 || password.length > 128) return {error:"密码须为 6 至 128 个字符"}
  try {
    if (form.get("operation")==="reset") await resetAccount(username,password)
    else await createAccount(username,password)
    revalidatePath("/admin")
    return {created:username + " / " + password}
  } catch(error) {return {error:error instanceof Error && /账号/.test(error.message) ? error.message : "保存失败，请检查数据库"}}
}

