import { NextResponse } from "next/server"
import { kickAuto } from "@/lib/auto"
import { getSettings, setSetting } from "@/lib/db"

export async function PUT(req: Request) {
  const body = (await req.json()) as Partial<ReturnType<typeof getSettings>>
  if (typeof body.autoCut === "boolean") {
    setSetting("autoCut", body.autoCut ? "1" : "0")
    if (body.autoCut) kickAuto()
  }
  if (typeof body.autoTitle === "boolean") setSetting("autoTitle", body.autoTitle ? "1" : "0")
  if (typeof body.autoModel === "boolean") setSetting("autoModel", body.autoModel ? "1" : "0")
  if (body.langMode === "site" || body.langMode === "fixed") setSetting("langMode", body.langMode)
  if (typeof body.fixedLang === "string") setSetting("fixedLang", body.fixedLang)
  if (body.ingestTarget === "inbox" || body.ingestTarget === "library") setSetting("ingestTarget", body.ingestTarget)
  return NextResponse.json(getSettings())
}
