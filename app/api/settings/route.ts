import { NextResponse } from "next/server"
import { getSettings, setSetting } from "@/lib/db"

export async function PUT(req: Request) {
  const body = (await req.json()) as Partial<ReturnType<typeof getSettings>>
  if (typeof body.autoTitle === "boolean") setSetting("autoTitle", body.autoTitle ? "1" : "0")
  if (typeof body.autoModel === "boolean") setSetting("autoModel", body.autoModel ? "1" : "0")
  if (body.langMode === "site" || body.langMode === "fixed") setSetting("langMode", body.langMode)
  if (typeof body.fixedLang === "string") setSetting("fixedLang", body.fixedLang)
  return NextResponse.json(getSettings())
}
