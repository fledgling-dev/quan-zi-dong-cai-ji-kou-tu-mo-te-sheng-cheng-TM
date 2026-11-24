import { getAccessKey } from "@/lib/db"
import { buildUserscript } from "@/lib/collector/userscript"

export const dynamic = "force-dynamic"

// The script is generated per host: the address the browser used to reach this page and the access key are baked in.
export function GET(req: Request) {
  const url = new URL(req.url)
  const proto = req.headers.get("x-forwarded-proto") || url.protocol.replace(":", "")
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || url.host
  const origin = `${proto}://${host}`
  return new Response(buildUserscript(origin, getAccessKey()), {
    headers: {
      "content-type": "text/javascript; charset=utf-8",
      "cache-control": "no-store",
    },
  })
}
