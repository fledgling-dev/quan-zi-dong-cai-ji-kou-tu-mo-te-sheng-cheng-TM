import { NextResponse } from "next/server"
import { engineHealth, engineUrl, getMattingConfig, saveMattingConfig, type MattingPrefs } from "@/lib/engine"
import { checkKey } from "@/lib/ingest"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  const cfg = getMattingConfig()
  // The built-in sub machine fetches the secret key with the access key; the browser never receives it.
  if (new URL(req.url).searchParams.get("secret") === "1") {
    if (!checkKey(req)) return NextResponse.json({ error: "访问密钥不正确" }, { status: 401 })
    return NextResponse.json({ googleKey: cfg.googleKey, proxy: cfg.proxy })
  }
  const health = await engineHealth()
  return NextResponse.json({
    hasGoogleKey: !!cfg.googleKey,
    googleKeyTail: cfg.googleKey ? cfg.googleKey.slice(-4) : "",
    proxy: cfg.proxy,
    prefs: cfg.prefs,
    engineUrl: engineUrl(),
    builtin: !!process.env.POD_ENGINE_URL,
    engine: health,
  })
}

export async function PUT(req: Request) {
  const body = (await req.json()) as { googleKey?: string; proxy?: string; engineUrl?: string; prefs?: Partial<MattingPrefs> }
  saveMattingConfig(body)
  return NextResponse.json({ ok: true })
}
