"use client"

import { useActionState } from "react"
import { create, login, type FormState } from "@/app/admin/actions"

const input = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
const primary = "rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60"

export function LoginForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(login, null)
  return (
    <form action={action} className="mx-auto flex w-full max-w-sm flex-col gap-3 rounded-xl border border-border bg-card p-6">
      <h1 className="text-lg font-semibold">卡密管理后台</h1>
      <label className="flex flex-col gap-1.5 text-sm">
        管理密码
        <input name="password" type="password" autoComplete="current-password" required className={input} />
      </label>
      <p className="text-xs text-muted-foreground">未设置 ADMIN_PASSWORD 时，使用主机的访问密钥作为管理密码。</p>
      {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      <button type="submit" disabled={pending} className={primary}>
        {pending ? "登录中…" : "登录"}
      </button>
    </form>
  )
}

export function CreateForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(create, null)
  return (
    <form action={action} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
      <h2 className="font-medium">生成卡密</h2>
      <div className="grid gap-3 sm:grid-cols-4">
        <label className="flex flex-col gap-1.5 text-sm sm:col-span-2">
          使用人 / 备注
          <input name="note" required maxLength={60} className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          可绑定设备数
          <input name="maxDevices" type="number" min={1} max={20} defaultValue={1} className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          有效天数（0 = 永久）
          <input name="days" type="number" min={0} defaultValue={30} className={input} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm sm:col-span-4">
          自定义卡密（可选，留空自动生成）
          <input name="code" maxLength={64} className={input} />
        </label>
      </div>
      {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      {state?.created && (
        <p className="rounded-md bg-secondary px-3 py-2 font-mono text-sm">
          已生成：<span className="select-all font-semibold">{state.created}</span>
        </p>
      )}
      <div>
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "生成中…" : "生成"}
        </button>
      </div>
    </form>
  )
}
