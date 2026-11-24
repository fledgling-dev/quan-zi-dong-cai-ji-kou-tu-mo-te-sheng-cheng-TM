import { NextResponse } from "next/server"
import { engineUrl, getMattingConfig } from "@/lib/engine"

// Asks the engine to download the full U2-Net model in the background (it ships with the light model only).
export async function POST() {
  const base = engineUrl()
  if (!base) return NextResponse.json({ error: "引擎未启动" }, { status: 400 })
  try {
    await fetch(`${base}/upgrade`, { headers: { "x-proxy": getMattingConfig().proxy }, signal: AbortSignal.timeout(5000) })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: "连不上引擎" }, { status: 502 })
  }
}
