import { NextResponse } from "next/server"
import { kickAuto } from "@/lib/auto"
import { deleteInbox, inboxCount, listInbox, moveInboxToLibrary } from "@/lib/inbox"

export const dynamic = "force-dynamic"

const toIds = (v: unknown) => (Array.isArray(v) ? v.map(Number).filter(Number.isInteger) : undefined)

export async function GET(req: Request) {
  const u = new URL(req.url)
  const { rows, total } = listInbox({
    page: Number(u.searchParams.get("page") ?? 1),
    size: Number(u.searchParams.get("size") ?? 60),
    q: u.searchParams.get("q") ?? "",
  })
  return NextResponse.json({ items: rows, total, count: inboxCount() })
}

// action: move = 选好款式/颜色/模特后放进商品库；delete = 从收集箱删掉
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    action?: "move" | "delete"
    ids?: number[]
    all?: boolean
    targets?: string[]
  }
  const scope = { ids: toIds(body.ids), all: body.all === true }
  try {
    if (body.action === "delete") {
      return NextResponse.json({ ok: true, count: await deleteInbox(scope) })
    }
    const targets = (Array.isArray(body.targets) ? body.targets : []).filter(
      (t): t is string => typeof t === "string" && t.includes(":"),
    )
    if (!targets.length) {
      return NextResponse.json({ error: "请先选好要印到的款式和颜色" }, { status: 400 })
    }
    const r = await moveInboxToLibrary({ ...scope, targets })
    kickAuto()
    return NextResponse.json({ ok: true, ...r })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "操作失败" }, { status: 500 })
  }
}
