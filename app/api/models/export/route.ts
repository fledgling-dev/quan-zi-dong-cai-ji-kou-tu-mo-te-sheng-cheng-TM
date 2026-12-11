import { NextResponse } from "next/server"
import { listBlankModels } from "@/lib/db"
import { readFileRel } from "@/lib/files"

export const dynamic = "force-dynamic"

// Whole model library as one JSON file (images embedded), so it can be moved to another computer.
export async function GET() {
  const models = await Promise.all(
    listBlankModels().map(async (m) => ({
      tone: m.tone,
      garment: m.garment,
      color: m.color,
      side: m.side,
      name: m.name,
      note: m.note,
      title_attributes: m.title_attributes,
      enabled: m.enabled,
      source: m.source,
      px: m.px,
      py: m.py,
      pw: m.pw,
      image: (await readFileRel(m.image)).toString("base64"),
    })),
  )
  return new Response(JSON.stringify({ kind: "pod-models", version: 1, models }), {
    headers: {
      "content-type": "application/json",
      "content-disposition": `attachment; filename="pod-models-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  })
}
