import { NextResponse } from "next/server"
import { getHostCfg, saveStatus, takeCommands, type CollectorStatus } from "@/lib/collector-ctl"
import { touchDevice } from "@/lib/db"
import { checkKey, corsHeaders } from "@/lib/ingest"

export const dynamic = "force-dynamic"

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders })
}

// Collector pages call this every few seconds: it reports progress and receives console commands plus the settings revision.
export async function POST(req: Request) {
  if (!checkKey(req)) return NextResponse.json({ error: "访问密钥不正确" }, { status: 401, headers: corsHeaders })
  const body = (await req.json()) as { device?: string; status?: CollectorStatus; rev?: number }
  const device = (body.device || "").slice(0, 60)
  if (!device) return NextResponse.json({ error: "缺少设备名" }, { status: 400, headers: corsHeaders })
  touchDevice(device, req.headers.get("x-forwarded-for"), "collector")
  if (body.status) saveStatus(device, body.status)
  const { rev, cfg } = getHostCfg()
  // Settings are only sent when the collector's known revision differs, and revision 0 means nothing was ever pushed.
  const push = rev > 0 && body.rev !== rev ? cfg : undefined
  return NextResponse.json({ ok: true, commands: takeCommands(device), rev, cfg: push }, { headers: corsHeaders })
}
