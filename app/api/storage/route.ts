import { NextResponse } from "next/server"
import { changeFilesDir, storageInfo } from "@/lib/storage"

export const dynamic = "force-dynamic"
export const maxDuration = 300

export async function GET() {
  return NextResponse.json(await storageInfo())
}

// 换图片存放位置；migrate=true 会把现有图片复制到新位置（旧文件保留，确认没问题后可自己删）。
export async function PUT(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { filesDir?: string; migrate?: boolean }
  try {
    await changeFilesDir(String(body.filesDir ?? ""), body.migrate !== false)
    return NextResponse.json({ ok: true, ...(await storageInfo()) })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "切换失败" }, { status: 400 })
  }
}
