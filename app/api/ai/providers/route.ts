import { NextResponse } from "next/server"
import { setSetting } from "@/lib/db"
import { IMAGE_PROVIDERS, imageProvider, setImageProvider, type ImageProvider } from "@/lib/ai-image"
import { cloudConfig, QWEN_DEFAULT_BASE, QWEN_DEFAULT_MODEL, SEEDREAM_DEFAULT_MODEL } from "@/lib/providers/cloud"
import { DEFAULT_PRICES, PROVIDERS, getPrices, setBalance, setPrices, usageSummary, type AiProvider, type Prices } from "@/lib/ai-usage"

export const dynamic = "force-dynamic"

const tail = (v: string) => (v ? v.slice(-4) : "")

function snapshot() {
  const c = cloudConfig()
  return {
    imageProvider: imageProvider(),
    keys: {
      qwen: { set: !!c.qwenKey, tail: tail(c.qwenKey) },
      ark: { set: !!c.arkKey, tail: tail(c.arkKey) },
      volcAk: { set: !!c.volcAk, tail: tail(c.volcAk) },
      volcSk: { set: !!c.volcSk, tail: tail(c.volcSk) },
    },
    qwenModel: c.qwenModel,
    qwenBase: c.qwenBase,
    seedreamModel: c.seedreamModel,
    defaults: { qwenModel: QWEN_DEFAULT_MODEL, qwenBase: QWEN_DEFAULT_BASE, seedreamModel: SEEDREAM_DEFAULT_MODEL, prices: DEFAULT_PRICES },
    prices: getPrices(),
    usage: usageSummary(),
  }
}

export async function GET() {
  return NextResponse.json(snapshot())
}

type Body = {
  imageProvider?: string
  qwenKey?: string
  arkKey?: string
  volcAk?: string
  volcSk?: string
  qwenModel?: string
  qwenBase?: string
  seedreamModel?: string
  prices?: Partial<Prices>
  balance?: { provider?: string; amount?: number }
}

// 空字符串表示不改（Key 只保存在本机，页面拿不到原文），要清除某个 Key 传 "-"。
const put = (key: string, v: unknown) => {
  if (typeof v !== "string") return
  const t = v.trim()
  if (!t) return
  setSetting(key, t === "-" ? "" : t)
}

export async function PUT(req: Request) {
  const b = (await req.json().catch(() => ({}))) as Body
  if (b.imageProvider && (IMAGE_PROVIDERS as string[]).includes(b.imageProvider)) setImageProvider(b.imageProvider as ImageProvider)
  put("qwenKey", b.qwenKey)
  put("arkKey", b.arkKey)
  put("volcAk", b.volcAk)
  put("volcSk", b.volcSk)
  put("qwenModel", b.qwenModel)
  put("seedreamModel", b.seedreamModel)
  if (typeof b.qwenBase === "string") setSetting("qwenBase", b.qwenBase.trim() === "-" ? "" : b.qwenBase.trim())
  if (b.prices) setPrices(b.prices)
  if (b.balance && (PROVIDERS as string[]).includes(b.balance.provider ?? "") && Number.isFinite(b.balance.amount)) {
    setBalance(b.balance.provider as AiProvider, Number(b.balance.amount))
  }
  return NextResponse.json(snapshot())
}
