import type { generateImage, generateText } from "ai"
import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { ProxyAgent, fetch as undiciFetch } from "undici"
import { IMAGE_MODEL, TEXT_MODEL } from "./config"
import { getMattingConfig } from "./engine"

type TextModel = Parameters<typeof generateText>[0]["model"]
type ImageModel = Parameters<typeof generateImage>[0]["model"]

const GOOGLE_TEXT_MODEL = process.env.POD_GOOGLE_TEXT_MODEL || "gemini-2.5-flash"
const GOOGLE_IMAGE_MODEL = process.env.POD_GOOGLE_IMAGE_MODEL || "gemini-2.5-flash-image"

function normalizeProxy(raw: string): string {
  const v = raw.trim()
  if (!v) return ""
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : `http://${v}`
}

// The host runs on the user's own PC, so Gemini is called directly with their key and (optional) local proxy.
function googleProvider(apiKey: string, proxy: string) {
  const proxyUrl = normalizeProxy(proxy)
  const dispatcher = proxyUrl ? new ProxyAgent(proxyUrl) : undefined
  return createGoogleGenerativeAI({
    apiKey,
    fetch: dispatcher
      ? (((input: unknown, init?: Record<string, unknown>) =>
          undiciFetch(input as string, { ...init, dispatcher } as never)) as unknown as typeof fetch)
      : undefined,
  })
}

// Vercel AI Gateway only works where Vercel injects credentials (web preview / deployment), never on a user's PC.
function hasGatewayAuth(): boolean {
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN)
}

const NO_KEY_MESSAGE =
  "未设置 Google API Key：请到「抠图工具 → 引擎与 Google AI」填写 Gemini Key（aistudio.google.com 免费申请），需要代理的话一并填写代理地址"

// A proxy typed into the settings wins; otherwise use the one the desktop app detected from the system.
function effectiveProxy(configured: string): string {
  return (
    configured.trim() ||
    process.env.POD_SYSTEM_PROXY ||
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.HTTP_PROXY ||
    process.env.http_proxy ||
    ""
  )
}

export function textModel(): TextModel {
  const { googleKey, proxy } = getMattingConfig()
  if (googleKey) return googleProvider(googleKey, effectiveProxy(proxy))(GOOGLE_TEXT_MODEL)
  if (hasGatewayAuth()) return TEXT_MODEL
  throw new Error(NO_KEY_MESSAGE)
}

export function imageModel(): ImageModel {
  const { googleKey, proxy } = getMattingConfig()
  if (googleKey) return googleProvider(googleKey, effectiveProxy(proxy)).image(GOOGLE_IMAGE_MODEL)
  if (hasGatewayAuth()) return IMAGE_MODEL
  throw new Error(NO_KEY_MESSAGE)
}

// Turns raw provider errors into something the user can act on.
export function explainAiError(e: unknown): Error {
  const raw = e instanceof Error ? e.message : String(e)
  const cause = e instanceof Error && e.cause instanceof Error ? e.cause.message : ""
  const text = `${raw} ${cause}`
  if (raw === NO_KEY_MESSAGE) return new Error(raw)
  if (/location is not supported/i.test(text)) {
    return new Error(
      "当前网络出口所在地区不支持 Gemini（香港和中国大陆节点都不行）：请把代理节点换成美国、日本或新加坡，并在「引擎与 Google AI」里填好代理地址",
    )
  }
  if (/API key not valid|API_KEY_INVALID|invalid api key|PERMISSION_DENIED|401|403/i.test(text)) {
    return new Error("Google API Key 无效或没有权限：请检查「引擎与 Google AI」里填的 Key")
  }
  if (/quota|RESOURCE_EXHAUSTED|429/i.test(text)) {
    return new Error("Gemini 额度用完或请求太频繁：稍等一会儿再试，或换一个 Key")
  }
  if (/ETIMEDOUT|ECONNREFUSED|ECONNRESET|ENOTFOUND|UND_ERR|fetch failed|timed out|Cannot connect/i.test(text)) {
    return new Error(
      `连不上 Gemini（当前代理：${effectiveProxy(getMattingConfig().proxy) || "未检测到"}）：请确认代理软件已开启，并在「引擎与 Google AI」里填写代理软件的 HTTP 代理地址（例如 http://127.0.0.1:7890，端口看代理软件的设置）`,
    )
  }
  return e instanceof Error ? e : new Error(raw)
}
