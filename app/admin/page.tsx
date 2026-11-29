import type { Metadata } from "next"
import { CreateForm, LoginForm } from "@/components/admin/forms"
import { listLicenses } from "@/lib/license"
import { isAdmin, logout, remove, resetDevices, toggle } from "./actions"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "卡密管理后台" }

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString("zh-CN", { hour12: false }) : "—")
const btn = "rounded-md border border-border px-2.5 py-1 text-xs hover:bg-secondary"

export default async function AdminPage() {
  if (!(await isAdmin())) {
    return (
      <main className="flex min-h-svh items-center px-4">
        <LoginForm />
      </main>
    )
  }
  const rows = await listLicenses()
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">卡密管理后台</h1>
          <p className="text-sm text-muted-foreground">桌面采集器启动时用卡密 + 机器码向主机校验，超出设备数、过期或被停用都无法进入。</p>
        </div>
        <form action={logout}>
          <button type="submit" className={btn}>退出</button>
        </form>
      </header>
      <CreateForm />
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-border text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">卡密</th>
              <th className="px-4 py-2.5 font-medium">使用人</th>
              <th className="px-4 py-2.5 font-medium">设备</th>
              <th className="px-4 py-2.5 font-medium">到期</th>
              <th className="px-4 py-2.5 font-medium">最近使用</th>
              <th className="px-4 py-2.5 font-medium">状态</th>
              <th className="px-4 py-2.5 font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">还没有卡密</td>
              </tr>
            )}
            {rows.map((r) => {
              const expired = r.expires_at && new Date(r.expires_at).getTime() < Date.now()
              return (
                <tr key={r.id} className="border-b border-border last:border-0">
                  <td className="select-all px-4 py-2.5 font-mono text-xs">{r.code}</td>
                  <td className="px-4 py-2.5">{r.note}</td>
                  <td className="px-4 py-2.5">{r.devices}/{r.max_devices}</td>
                  <td className="px-4 py-2.5">{r.expires_at ? fmt(r.expires_at) : "永久"}</td>
                  <td className="px-4 py-2.5">{fmt(r.last_seen)}</td>
                  <td className="px-4 py-2.5">{r.revoked ? "已停用" : expired ? "已过期" : "正常"}</td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      <form action={toggle}>
                        <input type="hidden" name="id" value={r.id} />
                        <input type="hidden" name="revoke" value={r.revoked ? "0" : "1"} />
                        <button type="submit" className={btn}>{r.revoked ? "启用" : "停用"}</button>
                      </form>
                      <form action={resetDevices}>
                        <input type="hidden" name="id" value={r.id} />
                        <button type="submit" className={btn}>解绑设备</button>
                      </form>
                      <form action={remove}>
                        <input type="hidden" name="id" value={r.id} />
                        <button type="submit" className={`${btn} text-destructive`}>删除</button>
                      </form>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </main>
  )
}
