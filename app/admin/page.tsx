import { notFound } from "next/navigation"
import { AccountRow, CreateForm, LoginForm } from "@/components/admin/forms"
import { listAccounts } from "@/lib/accounts"
import { isAdmin, logout } from "./actions"

export const dynamic = "force-dynamic"
export const metadata = { title: "账号管理后台" }

export default async function AdminPage() {
  if (!await isAdmin()) {
    if (process.env.MT_LOCAL_ACCOUNTS === "1") notFound()
    return <main className="flex min-h-svh items-center px-4"><LoginForm /></main>
  }
  const accounts = await listAccounts()
  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
    <header className="flex justify-between"><h1 className="text-2xl font-semibold">账号管理后台</h1><form action={logout}><button>退出</button></form></header>
    <CreateForm />
    <ul className="divide-y rounded-lg border">{accounts.map(({username}) => <AccountRow key={username} username={username} />)}</ul>
  </main>
}
