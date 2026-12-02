import { NextResponse } from "next/server"
import { engineUrl } from "@/lib/engine"

// Asks the engine to download the full U2-Net model in the background (it ships with the light model only).
// The download stays on the local network: only Google AI calls go through the proxy.
export async function POST() {
  const base = engineUrl()
  if (!base) return NextResponse.json({ error: "引擎未启动" }, { status: 400 })
  try {
    await fetch(`${base}/upgrade`, { signal: AbortSignal.timeout(5000) })
    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json({ error: "连不上引擎" }, { status: 502 })
  }
}
