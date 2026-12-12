"use client"

import { useActionState, useState } from "react"
import { create, login, type FormState } from "@/app/admin/actions"

const input = "w-full rounded-md border bg-background px-3 py-2"
const button = "rounded-md bg-primary px-4 py-2 text-primary-foreground"

export function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(login, null)
  return <form action={action} className="mx-auto w-full max-w-sm space-y-3 rounded-xl border p-6">
    <h1 className="text-lg font-semibold">账号管理后台</h1>
    <label>账号<input className={input} name="username" autoComplete="username" required /></label>
    <label>密码<input className={input} name="password" type="password" autoComplete="current-password" required /></label>
    {state?.error && <p role="alert">{state.error}</p>}
    <button className={button} disabled={pending}>登录</button>
  </form>
}

export function CreateForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(create, null)
  return <form action={action} className="space-y-3 rounded-lg border p-4">
    <label>账号<input className={input} name="username" required maxLength={40} /></label>
    <label>密码<input className={input} name="password" type="password" autoComplete="new-password" placeholder="至少 6 位，留空自动生成" minLength={6} maxLength={128} /></label>
    <div className="flex gap-3">
      <button className={button} name="operation" value="create" disabled={pending}>创建账号</button>
    </div>
    {state?.error && <p role="alert">{state.error}</p>}
    {state?.created && <output className="block break-all">请保存新凭据　{state.created}</output>}
  </form>
}

export function AccountRow({username}:{username:string}) {
  const [state, action, pending] = useActionState<FormState, FormData>(create, null)
  const [reset,setReset] = useState(false)
  return <li className="space-y-2 p-3">
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="username" value={username} />
      <span className="mr-auto">{username}{username==="admin" ? "（管理员）" : ""}</span>
      {reset && <>
        <input name="password" type="password" autoComplete="new-password" minLength={6} maxLength={128}
          placeholder="至少 6 位，留空自动生成" aria-label="新密码" className="w-40 rounded border px-2 py-1" />
        <button name="operation" value="reset" disabled={pending}>确认重置</button>
      </>}
      <button type="button" onClick={()=>setReset(!reset)} disabled={pending} className="rounded border px-3 py-1">{reset?"取消":"重置密码"}</button>
      {username!=="admin" && <button name="operation" value="delete" formNoValidate disabled={pending} className="rounded border px-3 py-1 text-red-600"
        onClick={event=>{if(!window.confirm("确认删除账号 "+username+"？")) event.preventDefault()}}>删除账号</button>}
    </form>
    {state?.error && <p role="alert">{state.error}</p>}
    {state?.created && <output className="block break-all">{state.created}</output>}
  </li>
}

