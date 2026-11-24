import { NextResponse } from "next/server"
import { defaultTitleBank, getTitleBank, resetTitleBank, saveTitleBank, type TitleBank } from "@/lib/title-bank"

export const dynamic = "force-dynamic"

export async function GET() {
  return NextResponse.json({ ...getTitleBank(), defaults: defaultTitleBank() })
}

export async function PUT(req: Request) {
  const body = (await req.json()) as Partial<TitleBank>
  if (!Array.isArray(body.dimensions)) return NextResponse.json({ error: "词库格式不正确（缺少 dimensions）" }, { status: 400 })
  return NextResponse.json({ ok: true, bank: saveTitleBank(body) })
}

export async function DELETE() {
  resetTitleBank()
  return NextResponse.json({ ok: true })
}
