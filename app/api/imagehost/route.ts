import { NextResponse } from "next/server"
import sharp from "sharp"
import { setSetting } from "@/lib/db"
import { uploadProvider, superbedToken, superbedUsage, uploadToSuperbed } from "@/lib/public-images"

export const dynamic = "force-dynamic"
export const maxDuration = 90

function status() {
  const token = superbedToken()
  const license = Boolean(process.env.TM_LICENSE_KEY && process.env.TM_LICENSE_SERVERS)
  return {
    provider: uploadProvider()==="superbed" ? (token ? "superbed" : "none") : license ? "license" : "none",
    hasToken: Boolean(token),
    tokenTail: token ? token.slice(-4) : "",
    fromEnv: Boolean(process.env.SUPERBED_TOKEN),
  }
}

export async function GET() {
  const info = status()
  if (!info.hasToken) return NextResponse.json(info)
  try {
    return NextResponse.json({ ...info, usage: await superbedUsage() })
  } catch (e) {
    return NextResponse.json({ ...info, usageError: e instanceof Error ? e.message : "读取用量失败" })
  }
}

// 保存或清空 Superbed 令牌（只存本机数据库，接口不会把令牌再返回给页面）。
export async function PUT(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { token?: string }
  if (typeof body.token !== "string") return NextResponse.json({ error: "参数不正确" }, { status: 400 })
  setSetting("superbedToken", body.token.trim())
  return GET()
}

// 传一张小测试图，再用 HEAD/GET 确认公网能直接打开，用来验证令牌和链接是否可用。
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { token?: string }
  const token = (typeof body.token === "string" && body.token.trim()) || superbedToken()
  if (!token) return NextResponse.json({ ok: false, error: "还没有填写令牌" }, { status: 400 })
  try {
    const png = await sharp({ create: { width: 320, height: 320, channels: 3, background: { r: 24, g: 24, b: 27 } } })
      .composite([{ input: Buffer.from('<svg width="320" height="320"><circle cx="160" cy="160" r="90" fill="#10b981"/></svg>') }])
      .png()
      .toBuffer()
    const url = await uploadToSuperbed(png, "png", token)
    const head = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(15_000) }).catch(() => null)
    return NextResponse.json({
      ok: true,
      url,
      reachable: Boolean(head?.ok),
      contentType: head?.headers.get("content-type") ?? "",
    })
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "上传失败" })
  }
}
