import { NextResponse, type NextRequest } from "next/server"
import { isTunnelRequest } from "@/lib/tunnel-guard"

// 开启互联网共享后，整个本机服务会通过公网隧道可达。经隧道进来的请求只放行共享要用的三类接口，
// 其余页面和接口（包括控制台本身）一律 404。局域网和本机直连的请求不受影响。
const SHARED = [/^\/api\/lan\/hello$/, /^\/api\/lan\/manifest$/, /^\/api\/files\//]

export function proxy(req: NextRequest) {
  if (!isTunnelRequest(req.headers)) return NextResponse.next()
  const path = req.nextUrl.pathname
  if (SHARED.some((re) => re.test(path))) return NextResponse.next()
  return NextResponse.json({ error: "Not found" }, { status: 404 })
}
