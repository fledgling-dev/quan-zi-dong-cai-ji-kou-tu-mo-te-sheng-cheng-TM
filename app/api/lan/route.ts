import { addPeer, discover, lanPort, listPeers, pullFromPeer, removePeer, selfInfo } from "@/lib/lan-share"
import { startTunnel, stopTunnel, tunnelState } from "@/lib/tunnel"

export const dynamic = "force-dynamic"
export const maxDuration = 90

const publicPeers = () => listPeers().map(({ url, name }) => ({ url, name }))

export async function GET() {
  return Response.json({ self: selfInfo(), peers: publicPeers(), tunnel: tunnelState() })
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { action?: string; url?: string; key?: string; after?: number }
  try {
    switch (body.action) {
      case "tunnel-start":
        return Response.json({ tunnel: await startTunnel(lanPort()) })
      case "tunnel-stop":
        stopTunnel()
        return Response.json({ tunnel: tunnelState() })
      case "discover":
        return Response.json({ found: await discover(), peers: publicPeers() })
      case "add":
        if (!body.url || !body.key) throw new Error("请填写对方的地址和访问密钥")
        await addPeer(body.url, body.key)
        return Response.json({ peers: publicPeers() })
      case "remove":
        removePeer(body.url ?? "")
        return Response.json({ peers: publicPeers() })
      case "pull":
        return Response.json(await pullFromPeer(body.url ?? "", Math.max(0, Number(body.after) || 0)))
      default:
        return Response.json({ error: "未知操作" }, { status: 400 })
    }
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 })
  }
}
