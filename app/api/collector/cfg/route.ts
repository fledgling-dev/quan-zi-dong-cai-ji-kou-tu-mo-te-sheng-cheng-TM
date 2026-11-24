import { NextResponse } from "next/server"
import { getHostCfg, resetHostCfg, saveHostCfg } from "@/lib/collector-ctl"
import { DEFAULT_REMOVE_WORDS, DEFAULT_SKIP_WORDS, PLATFORM_NAMES, SITES } from "@/lib/collector/userscript"

export const dynamic = "force-dynamic"

function payload() {
  return {
    ...getHostCfg(),
    meta: {
      platforms: Object.entries(PLATFORM_NAMES).map(([id, name]) => ({ id, name })),
      sites: SITES.map((s) => ({ id: s.id, p: s.p, name: s.name, lang: s.lang, men: s.men, women: s.women })),
      defaultSkip: DEFAULT_SKIP_WORDS.join("，"),
      defaultRemove: DEFAULT_REMOVE_WORDS.join("，"),
    },
  }
}

export function GET() {
  return NextResponse.json(payload())
}

export async function PUT(req: Request) {
  const patch = (await req.json()) as Record<string, unknown>
  if (!patch || typeof patch !== "object" || Array.isArray(patch)) {
    return NextResponse.json({ error: "参数错误" }, { status: 400 })
  }
  saveHostCfg(patch)
  return NextResponse.json(payload())
}

export function DELETE() {
  resetHostCfg()
  return NextResponse.json(payload())
}
