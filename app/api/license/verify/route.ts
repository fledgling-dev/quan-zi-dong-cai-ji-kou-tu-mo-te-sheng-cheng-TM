import { verifyLicense } from "@/lib/license"
import { corsHeaders } from "@/lib/ingest"
import { getAccessKey } from "@/lib/db"

export const dynamic = "force-dynamic"

export function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders })
}

export async function POST(req: Request) {
  let body: { key?: unknown; machineId?: unknown; label?: unknown }
  try {
    body = await req.json()
  } catch {
    return Response.json({ ok: false, reason: "bad_request" }, { status: 400, headers: corsHeaders })
  }
  const key = typeof body.key === "string" ? body.key.trim() : ""
  const machineId = typeof body.machineId === "string" ? body.machineId.trim() : ""
  const label = typeof body.label === "string" ? body.label : ""
  const result = verifyLicense(key, machineId, label)
  // A valid license also receives the ingest key, so the desktop app does not have to ship it inside the installer.
  const payload = result.ok ? { ...result, hostKey: getAccessKey() } : result
  return Response.json(payload, { status: result.ok ? 200 : result.reason === "bad_request" ? 400 : 403, headers: corsHeaders })
}
