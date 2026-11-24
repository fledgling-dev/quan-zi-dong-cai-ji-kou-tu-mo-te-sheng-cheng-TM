import { NextResponse } from "next/server"
import { touchDevice } from "@/lib/db"
import { checkKey, corsHeaders, ingestProduct, type IngestInput } from "@/lib/ingest"

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders })
}

// Called by the browser collector script on any machine; the key keeps strangers on the LAN out.
export async function POST(req: Request) {
  if (!checkKey(req)) return NextResponse.json({ error: "访问密钥不正确" }, { status: 401, headers: corsHeaders })
  try {
    const body = (await req.json()) as IngestInput
    const result = await ingestProduct(body)
    if (body.device) touchDevice(body.device, req.headers.get("x-forwarded-for"), "collector")
    return NextResponse.json({ ok: true, ...result }, { headers: corsHeaders })
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "入库失败" },
      { status: 400, headers: corsHeaders },
    )
  }
}
