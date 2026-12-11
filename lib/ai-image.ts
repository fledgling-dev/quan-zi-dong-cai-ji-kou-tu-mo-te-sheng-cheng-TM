import { relayImage, imageRelayConfig } from "./image-relay"
import { generateImage } from "ai"
import { explainAiError, imageModel } from "./ai-model"
import { getSetting, setSetting } from "./db"
import { getPrices, recordUsage, type AiProvider } from "./ai-usage"
import { qwenImage, seedreamImage, cloudConfig } from "./providers/cloud"

export type ImageProvider = "google" | "qwen" | "relay" | "seedream"
export type Aspect = "1:1" | "3:4"

export const IMAGE_PROVIDERS: ImageProvider[] = ["google", "qwen", "relay", "seedream"]

// 接口传入的模型名只认这三个，其他值（含空）都当作「跟随当前设置」。
export function parseImageProvider(v: unknown): ImageProvider | undefined {
  return IMAGE_PROVIDERS.find((p) => p === v)
}

export function imageProvider(): ImageProvider {
  const v = getSetting("imageProvider", "google")
  return v === "qwen" || v === "relay" || v === "seedream" ? v : "google"
}

export function setImageProvider(v: ImageProvider) {
  setSetting("imageProvider", v)
}

const SIZES: Record<ImageProvider, Record<Aspect, string>> = {
  google: { "1:1": "1:1", "3:4": "3:4" },
  qwen: { "1:1": "1024*1024", "3:4": "960*1280" },
  relay: { "1:1": "1024x1024", "3:4": "1024x1536" },
  seedream: { "1:1": "1024x1024", "3:4": "864x1152" },
}

export type ImageResult = { image: Buffer; cost: number; provider: ImageProvider; model: string }

// 所有「让 AI 画图」的地方（AI 模特图、印花修复 / 二创 / 提取）都走这里：按设置选模型，并把每次花费记进账本。
export async function generateImageBuffer(opts: {
  prompt: string
  images?: Buffer[]
  aspect: Aspect
  kind: string
  provider?: ImageProvider
  resolution?: "2K"
}): Promise<ImageResult> {
  const provider = opts.provider ?? imageProvider()
  const images = opts.images ?? []
  const ledger = provider as AiProvider
  let model = provider === "google" ? "gemini-image" : provider === "qwen" ? cloudConfig().qwenModel : cloudConfig().seedreamModel
  try {
    if (provider === "relay") {
      model = imageRelayConfig().model
      const image = await relayImage({ ...opts, images })
      recordUsage({provider, model, kind: opts.kind, cost: 0, note: "金额未估算，请查中转站账单"})
      return {image, cost: 0, provider, model}
    }
    if (provider === "google") {
      const r = await generateImage({
        model: imageModel(),
        prompt: images.length ? { text: opts.prompt, images } : opts.prompt,
        aspectRatio: SIZES.google[opts.aspect] as "1:1" | "3:4",
      })
      recordUsage({ provider: ledger, model, kind: opts.kind, cost: 0 })
      return { image: Buffer.from(r.image.uint8Array), cost: 0, provider, model }
    }
    const prices = getPrices()
    if (provider === "qwen") {
      const size = opts.resolution === "2K" && opts.aspect === "1:1" ? "2048*2048" : SIZES.qwen[opts.aspect]
      const r = await qwenImage({ prompt: opts.prompt, images, size })
      model = r.model
      const cost = recordUsage({ provider: ledger, model, kind: opts.kind, cost: Math.min(images.length, 3) * prices.qwenIn + r.outputs * prices.qwenOut })
      return { image: r.image, cost, provider, model }
    }
    const size = opts.resolution === "2K" && opts.aspect === "1:1" ? "2048x2048" : SIZES.seedream[opts.aspect]
    const r = await seedreamImage({ prompt: opts.prompt, images, size })
    model = r.model
    const cost = recordUsage({ provider: ledger, model, kind: opts.kind, cost: r.outputs * prices.seedream })
    return { image: r.image, cost, provider, model }
  } catch (e) {
    const err = provider === "google" ? explainAiError(e) : e instanceof Error ? e : new Error(String(e))
    recordUsage({ provider: ledger, model, kind: opts.kind, cost: 0, ok: false, note: err.message })
    throw err
  }
}
