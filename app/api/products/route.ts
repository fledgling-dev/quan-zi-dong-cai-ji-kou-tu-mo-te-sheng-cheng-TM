import { NextResponse } from "next/server"
import { getAccessKey, getSettings, listBlankModels, listDevices, listProducts } from "@/lib/db"
import { ingestProduct, type IngestInput } from "@/lib/ingest"

export const dynamic = "force-dynamic"

export async function GET() {
  return NextResponse.json({
    products: listProducts(),
    devices: listDevices(),
    blankModels: listBlankModels(),
    settings: getSettings(),
    accessKey: getAccessKey(),
  })
}

// Manual add from the web console (paste an image URL or upload a file).
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as IngestInput
    const result = await ingestProduct({ ...body, device: body.device || "主机" })
    return NextResponse.json({ ok: true, ...result })
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "添加失败" }, { status: 400 })
  }
}
