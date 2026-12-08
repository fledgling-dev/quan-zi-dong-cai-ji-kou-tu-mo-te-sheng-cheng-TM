import { NextResponse } from "next/server"
import { kickAuto } from "@/lib/auto"
import { deleteProducts, restoreProduct } from "@/lib/library"
import { inboxCount } from "@/lib/inbox"
import { syncBlankModels } from "@/lib/qualify"
import {
  getAccessKey,
  getSettings,
  listBlankModels,
  listDevices,
  productCounts,
  productIds,
  queryProducts,
} from "@/lib/db"
import { ingestProduct, type IngestInput } from "@/lib/ingest"

export const dynamic = "force-dynamic"

export async function PATCH(req: Request) {
  const body = await req.json().catch(() => null)
  if (!body || !Number.isSafeInteger(body.restoreId)) return NextResponse.json({ error: "商品编号无效" }, { status: 400 })
  if (!restoreProduct(body.restoreId)) return NextResponse.json({ error: "垃圾箱里没有这条商品" }, { status: 404 })
  return NextResponse.json({ ok: true })
}

const CLEAR_LIBRARY_PASSWORD = "xiapu"

export async function DELETE(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { ids?: number[]; status?: "failed" | "all"; password?: string }
  if (body.status === "all" && body.password !== CLEAR_LIBRARY_PASSWORD) {
    return NextResponse.json({ error: "密码不对，商品库没有被清空" }, { status: 403 })
  }
  const ids = Array.isArray(body.ids) ? body.ids.map(Number).filter(Number.isInteger) : undefined
  const count = await deleteProducts({ ids, status: body.status })
  return NextResponse.json({ ok: true, count })
}

// 商品库可能有上百万条：列表分页，筛选/搜索在数据库里做；ids=1 只返回当前筛选条件下的全部 id，用来「全选」。
export async function GET(req: Request) {
  kickAuto()
  void syncBlankModels().catch(() => {})
  const u = new URL(req.url)
  const page = Number(u.searchParams.get("page") ?? 1)
  const size = Number(u.searchParams.get("size") ?? 24)
  const q = u.searchParams.get("q") ?? ""
  const status = u.searchParams.get("status") ?? ""
  const tone = u.searchParams.get("tone") ?? ""
  const tryon = u.searchParams.get("tryon") ?? ""
  const onlyParam = u.searchParams.get("only")
  const printFrom = u.searchParams.get("printFrom") ?? undefined
  const printUntil = u.searchParams.get("printUntil") ?? undefined
  const only = onlyParam === null ? undefined : onlyParam.split(",").map(Number).filter(Number.isInteger)
  const scope = { q, status, tone, tryon, only, printFrom, printUntil, trashed: u.searchParams.get("trashed") === "1" }
  const { rows, total } = queryProducts({ page, size, ...scope })
  return NextResponse.json({
    products: rows,
    total,
    page,
    size,
    counts: productCounts(),
    inboxCount: inboxCount(),
    devices: listDevices(),
    blankModels: listBlankModels(),
    settings: getSettings(),
    accessKey: getAccessKey(),
    ...(u.searchParams.get("ids") === "1"
      ? { allIds: productIds({ ...scope, hasPrint: u.searchParams.get("printed") === "1" }) }
      : {}),
  })
}

// Manual add from the web console (paste an image URL or upload a file).
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as IngestInput
    const result = await ingestProduct({ ...body, device: body.device || "主机", target: body.target ?? "library" })
    return NextResponse.json({ ok: true, ...result })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "添加失败" }, { status: 400 })
  }
}
