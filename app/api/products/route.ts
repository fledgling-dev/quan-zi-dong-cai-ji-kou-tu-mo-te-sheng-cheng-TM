import {timingSafeEqual} from "node:crypto"
import {localAdminToken,localAuthenticate} from "@/lib/local-accounts"
import { NextResponse } from "next/server"
import { kickAuto } from "@/lib/auto"
import { deleteProducts, purgeProducts, restoreProducts } from "@/lib/library"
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
  const action = body?.trashAction ?? (Number.isSafeInteger(body?.restoreId) ? "restore" : undefined)
  const ids = Array.isArray(body?.ids) ? body.ids : [body?.restoreId]
  if ((action !== "restore" && action !== "purge") || !ids.length || ids.some((id: unknown) => !Number.isSafeInteger(id) || Number(id) <= 0)) {
    return NextResponse.json({ error: "请选择有效的垃圾箱商品和操作" }, { status: 400 })
  }
  const count = action === "restore" ? restoreProducts(ids) : await purgeProducts(ids)
  return NextResponse.json({ ok: true, count })
}

function canClearLibrary(req: Request) {
  if(process.env.MT_LOCAL_ACCOUNTS !== "1") return false
  const value = req.headers.get("cookie")?.split(";").map(v=>v.trim()).find(v=>v.startsWith("mt_library_admin="))?.slice("mt_library_admin=".length)
  if(!value || !/^[0-9a-f]{64}$/.test(value)) return false
  const expected=localAdminToken()
  return !!expected && timingSafeEqual(Buffer.from(value),Buffer.from(expected))
}

export async function DELETE(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { ids?: number[]; status?: "failed" | "all"; password?: string }
  if (body.status === "all") {
    if (!canClearLibrary(req)) return NextResponse.json({error:"只有管理员可以清空商品库"},{status:403})
    if (typeof body.password !== "string" || body.password.length > 128 || !localAuthenticate("admin", body.password)) {
      return NextResponse.json({error:"管理员密码错误"},{status:403})
    }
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
  const scope = { resolution:u.searchParams.get("resolution")||"", minWidth:Number(u.searchParams.get("minWidth")), q, status, tone, tryon, only, printFrom, printUntil, trashed: u.searchParams.get("trashed") === "1" }
  const { rows, total } = queryProducts({ page, size, ...scope })
  return NextResponse.json({
    canClearLibrary: canClearLibrary(req),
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
    const result = await ingestProduct({ ...body, device: body.device || "主机", target: body.target ?? "library" }, true)
    return NextResponse.json({ ok: true, ...result })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "添加失败" }, { status: 400 })
  }
}

