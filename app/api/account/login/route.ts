import { authenticate } from "@/lib/accounts"
import { verifyLicense } from "@/lib/license"
import { getCloudHostKey } from "@/lib/pg"

const attempts = new Map<string, { count: number; expires: number }>()
export async function POST(req: Request) {
  if (process.env.MT_LOCAL_ACCOUNTS === '1') return new Response(null,{status:404})
  const now = Date.now()
  for (const [key, entry] of attempts) if (entry.expires <= now) attempts.delete(key)
  const ip = req.headers.get("x-vercel-forwarded-for") || req.headers.get("x-real-ip") || "local"
  const entry = attempts.get(ip) ?? {count:0, expires:now + 60_000}
  if (entry.count >= 12) return Response.json({ok:false, reason:"rate_limit"}, {status:429})
  entry.count++
  attempts.set(ip,entry)
  try {
    const body = await req.json()
    if (typeof body?.username !== "string" || typeof body.password !== "string" || typeof body.machineId !== "string" || body.machineId.length > 128) {
      return Response.json({ok:false, reason:"invalid"}, {status:400})
    }
    const account = await authenticate(body.username.trim().toLowerCase(), body.password)
    if (!account) return Response.json({ok:false, reason:"invalid"}, {status:403})
    const result = await verifyLicense(account.license_code, body.machineId)
    if (!result.ok) return Response.json(result, {status:403})
    return Response.json({ok:true, token:account.license_code, holder:result.holder, expiresAt:result.expiresAt, hostKey:await getCloudHostKey()},
      {headers:{"Cache-Control":"no-store"}})
  } catch {
    return Response.json({ok:false, reason:"server_error"}, {status:503})
  }
}
