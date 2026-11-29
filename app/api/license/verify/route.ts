import { verifyLicense } from "@/lib/license"
import { corsHeaders } from "@/lib/ingest"
import { getCloudHostKey } from "@/lib/pg"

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
  try {
    const result = await verifyLicense(key, machineId, label)
    if (!result.ok) {
      return Response.json(result, { status: result.reason === "bad_request" ? 400 : 403, headers: corsHeaders })
    }
    // A valid license also receives the ingest key, so the desktop app does not have to ship it inside the installer.
    const { licenseId: _licenseId, ...rest } = result
    return Response.json({ ...rest, hostKey: await getCloudHostKey() }, { headers: corsHeaders })
  } catch (e) {
    console.log("[v0] license verify failed:", e instanceof Error ? e.message : e)
    // 5xx makes the desktop treat it as "offline" and keep its grace period instead of rejecting a valid key.
    return Response.json({ ok: false, reason: "server_error" }, { status: 503, headers: corsHeaders })
  }
}
