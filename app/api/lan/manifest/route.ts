import { getAccessKey } from "@/lib/db"
import { manifestPage } from "@/lib/lan-share"

export const dynamic = "force-dynamic"

export async function GET(req: Request) {
  const key = req.headers.get("x-pod-key")
  if (!key || key !== getAccessKey()) return Response.json({ error: "访问密钥不对" }, { status: 401 })
  const u = new URL(req.url)
  const after = Math.max(0, Number(u.searchParams.get("after")) || 0)
  const limit = Math.min(100, Math.max(0, Number(u.searchParams.get("limit") ?? 24) || 0))
  return Response.json(manifestPage(after, limit))
}
