import { NextResponse } from "next/server"
import { COMMANDS, listStatus, pushCommand, type Command } from "@/lib/collector-ctl"

export const dynamic = "force-dynamic"

export function GET() {
  return NextResponse.json({ collectors: listStatus() })
}

// device "*" broadcasts to every collector page.
export async function POST(req: Request) {
  const { device, cmd } = (await req.json()) as { device?: string; cmd?: string }
  if (!device || !cmd || !COMMANDS.includes(cmd as Command)) {
    return NextResponse.json({ error: "参数错误" }, { status: 400 })
  }
  pushCommand(device, cmd as Command)
  return NextResponse.json({ ok: true })
}
