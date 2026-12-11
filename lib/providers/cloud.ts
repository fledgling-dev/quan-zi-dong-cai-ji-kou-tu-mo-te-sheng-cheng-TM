import crypto from "node:crypto"
import sharp from "../sharp-lazy"
import { getSetting } from "../db"
import { getPrices, recordUsage } from "../ai-usage"

// 千问、豆包、火山都是国内服务，一律直连本机网络，不走 Google 用的那个代理。

export const QWEN_DEFAULT_MODEL = "qwen-image-2.0-pro"
export const QWEN_DEFAULT_BASE = "https://dashscope.aliyuncs.com"
export const SEEDREAM_DEFAULT_MODEL = "doubao-seedream-4-0-250828"
const ARK_URL = "https://ark.cn-beijing.volces.com/api/v3/images/generations"
const VOLC_HOST = "visual.volcengineapi.com"

export function cloudConfig() {
  return {
    qwenKey: getSetting("qwenKey"),
    qwenModel: getSetting("qwenModel") || QWEN_DEFAULT_MODEL,
    qwenBase: (getSetting("qwenBase") || QWEN_DEFAULT_BASE).replace(/\/$/, ""),
    arkKey: getSetting("arkKey"),
    seedreamModel: getSetting("seedreamModel") || SEEDREAM_DEFAULT_MODEL,
    volcAk: getSetting("volcAk"),
    volcSk: getSetting("volcSk"),
  }
}

const dataUrl = (b: Buffer) => `data:image/jpeg;base64,${b.toString("base64")}`

type ApiBody = { code?: string | number; message?: string; error?: { code?: string; message?: string } }

function cloudError(label: string, status: number, body: ApiBody | null): Error {
  const code = String(body?.error?.code ?? body?.code ?? "")
  const msg = body?.error?.message ?? body?.message ?? ""
  const text = `${code} ${msg}`
  if (status === 401 || status === 403 || /InvalidApiKey|AuthenticationError|Unauthorized|SignatureDoesNotMatch|InvalidAccessKey/i.test(text)) {
    return new Error(`${label} 的 Key 无效或没有权限：请到「API 设置 → 接口配置」重新填写。${msg}`.trim())
  }
  if (/Arrearage|Overdue|AccountOverdue|欠费|insufficient|balance/i.test(text)) {
    return new Error(`${label} 账户欠费或余额不足：请先到平台充值，再回来更新余额。${msg}`.trim())
  }
  if (status === 429 || /Throttling|RateLimit|QuotaExceeded|TooManyRequests/i.test(text)) {
    return new Error(`${label} 请求太频繁或额度用完：稍等一会儿再试。${msg}`.trim())
  }
  return new Error(`${label} 调用失败（${status}）：${msg || code || "未知错误"}`)
}

async function postJson(label: string, url: string, headers: Record<string, string>, body: string, timeoutMs = 180000) {
  let res: Response
  try {
    res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" })
  } catch (e) {
    const reason = e instanceof Error ? e.message : String(e)
    throw new Error(`连不上 ${label}（${reason}）：请检查本机网络是否能直连国内服务`)
  }
  const json = (await res.json().catch(() => null)) as (ApiBody & Record<string, unknown>) | null
  return { res, json }
}

async function download(url: string): Promise<Buffer> {
  const res = await fetch(url, { signal: AbortSignal.timeout(120000) })
  if (!res.ok) throw new Error(`下载生成的图片失败（${res.status}）`)
  return Buffer.from(await res.arrayBuffer())
}

export type CloudImage = { image: Buffer; outputs: number; model: string }

export async function cloudTitle(
  provider: "qwen" | "seedream",
  system: string,
  prompt: string,
  image: Buffer | null,
  kind = "生成标题",
): Promise<string> {
  const c = cloudConfig()
  const isQwen = provider === "qwen"
  const label = isQwen ? "阿里千问" : "豆包（火山方舟）"
  const key = isQwen ? c.qwenKey : c.arkKey
  if (!key) throw new Error(`未填写${label} API Key：请到「API 设置 → 接口配置」填写`)
  const url = isQwen
    ? `${c.qwenBase}/compatible-mode/v1/chat/completions`
    : "https://ark.cn-beijing.volces.com/api/v3/chat/completions"
  const model = isQwen
    ? process.env.POD_QWEN_TITLE_MODEL || "qwen3-vl-plus"
    : process.env.POD_ARK_TITLE_MODEL || "doubao-seed-1-6-flash-250828"
  const content = [
    { type: "text", text: prompt },
    ...(image ? [{ type: "image_url", image_url: { url: dataUrl(image) } }] : []),
  ]
  let response
  try {
    response = await postJson(label, url, { authorization: `Bearer ${key}` }, JSON.stringify({
      model,
      messages: [{ role: "system", content: system }, { role: "user", content }],
      ...(isQwen ? {} : { thinking: { type: "disabled" } }),
    }), 60000)
    const { res, json } = response
    if (isQwen && res.status === 404) {
      throw new Error(`百炼标题模型 ${model} 不可用：请确认 API Key 和服务地址属于同一地区，并检查工作空间是否可调用此模型。`)
    }
    if (!res.ok || json?.error || json?.code) throw cloudError(label, res.status, json)
  } catch (e) {
    recordUsage({ provider, model, kind, cost: 0, ok: false, note: e instanceof Error ? e.message : String(e) })
    throw e
  }
  const out = response.json as {
    model?: string
    choices?: { message?: { content?: string } }[]
    usage?: { prompt_tokens?: number; completion_tokens?: number }
  } | null
  const prices = getPrices()
  const inRate = isQwen ? prices.qwenTitleIn : prices.arkTitleIn
  const outRate = isQwen ? prices.qwenTitleOut : prices.arkTitleOut
  const input = out?.usage?.prompt_tokens
  const output = out?.usage?.completion_tokens
  const hasUsage = Number.isSafeInteger(input) && Number.isSafeInteger(output) && (input ?? -1) >= 0 && (output ?? -1) >= 0
  const cost = hasUsage ? ((input ?? 0) * inRate + (output ?? 0) * outRate) / 1_000_000 : 0
  const estimateNote = !hasUsage ? "（用量不完整，未估算）" : !inRate && !outRate ? "（未设置标题单价）" : ""
  const note = `输入 ${input ?? "未知"} / 输出 ${output ?? "未知"} token${estimateNote}`
  recordUsage({ provider, model: out?.model || model, kind, cost, note })
  const value = out?.choices?.[0]?.message?.content
  if (typeof value !== "string" || !value.trim()) throw new Error(`${label}没有返回标题内容`)
  return value
}

// 阿里百炼 Qwen-Image：文生图和图像编辑共用同一个接口，带参考图就是编辑。
export async function qwenImage(opts: { prompt: string; images: Buffer[]; size: string }): Promise<CloudImage> {
  const c = cloudConfig()
  if (!c.qwenKey) throw new Error("未填写千问（百炼）API Key：请到「API 设置 → 接口配置」填写")
  const content = [...opts.images.slice(0, 3).map((b) => ({ image: dataUrl(b) })), { text: opts.prompt }]
  const { res, json } = await postJson(
    "阿里千问",
    `${c.qwenBase}/api/v1/services/aigc/multimodal-generation/generation`,
    { authorization: `Bearer ${c.qwenKey}` },
    JSON.stringify({
      model: c.qwenModel,
      input: { messages: [{ role: "user", content }] },
      parameters: { n: 1, size: opts.size, watermark: false, prompt_extend: false, negative_prompt: " " },
    }),
  )
  if (!res.ok || json?.code) throw cloudError("阿里千问", res.status, json)
  const out = json as unknown as {
    output?: { choices?: { message?: { content?: { image?: string }[] } }[] }
    usage?: { image_count?: number }
  }
  const url = out.output?.choices?.[0]?.message?.content?.find((x) => x.image)?.image
  if (!url) throw new Error("阿里千问没有返回图片")
  return { image: await download(url), outputs: out.usage?.image_count ?? 1, model: c.qwenModel }
}

// 火山方舟 Seedream：同一个接口，传 image 就是参考图生图 / 编辑。
export async function seedreamImage(opts: { prompt: string; images: Buffer[]; size: string }): Promise<CloudImage> {
  const c = cloudConfig()
  if (!c.arkKey) throw new Error("未填写豆包（火山方舟）API Key：请到「API 设置 → 接口配置」填写")
  const body: Record<string, unknown> = {
    model: c.seedreamModel,
    prompt: opts.prompt,
    size: opts.size,
    response_format: "b64_json",
    watermark: false,
    sequential_image_generation: "disabled",
  }
  if (opts.images.length) body.image = opts.images.length === 1 ? dataUrl(opts.images[0]) : opts.images.map(dataUrl)
  const { res, json } = await postJson("豆包 Seedream", ARK_URL, { authorization: `Bearer ${c.arkKey}` }, JSON.stringify(body))
  if (!res.ok) throw cloudError("豆包 Seedream", res.status, json)
  const out = json as unknown as { data?: { b64_json?: string; url?: string; error?: { message?: string } }[]; usage?: { generated_images?: number } }
  const first = out.data?.[0]
  if (first?.error) throw new Error(`豆包 Seedream 生成失败：${first.error.message ?? "未知错误"}`)
  const image = first?.b64_json ? Buffer.from(first.b64_json, "base64") : first?.url ? await download(first.url) : null
  if (!image) throw new Error("豆包 Seedream 没有返回图片")
  return { image, outputs: out.usage?.generated_images ?? 1, model: c.seedreamModel }
}

const sha256 = (data: string) => crypto.createHash("sha256").update(data).digest("hex")
const hmac = (key: string | Buffer, data: string) => crypto.createHmac("sha256", key).update(data).digest()

// 火山视觉智能走 HMAC-SHA256 签名（V4）：Region cn-north-1，Service cv。
function volcHeaders(ak: string, sk: string, query: string, body: string) {
  const xDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "")
  const shortDate = xDate.slice(0, 8)
  const bodyHash = sha256(body)
  const signedHeaders = "content-type;host;x-content-sha256;x-date"
  const canonicalHeaders = `content-type:application/json\nhost:${VOLC_HOST}\nx-content-sha256:${bodyHash}\nx-date:${xDate}\n`
  const canonicalRequest = ["POST", "/", query, canonicalHeaders, signedHeaders, bodyHash].join("\n")
  const scope = `${shortDate}/cn-north-1/cv/request`
  const stringToSign = ["HMAC-SHA256", xDate, scope, sha256(canonicalRequest)].join("\n")
  const signingKey = hmac(hmac(hmac(hmac(sk, shortDate), "cn-north-1"), "cv"), "request")
  const signature = crypto.createHmac("sha256", signingKey).update(stringToSign).digest("hex")
  return {
    host: VOLC_HOST,
    "x-date": xDate,
    "x-content-sha256": bodyHash,
    authorization: `HMAC-SHA256 Credential=${ak}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
  }
}

// 火山显著性分割：返回主体抠出后的透明底 PNG。
export async function volcMatting(image: Buffer): Promise<Buffer> {
  const c = cloudConfig()
  if (!c.volcAk || !c.volcSk) throw new Error("未填写火山引擎 Access Key / Secret Key：请到「API 设置 → 接口配置」填写")
  const source = await sharp(image).rotate().resize({ width: 2048, height: 2048, fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 92 }).toBuffer()
  const query = "Action=CVProcess&Version=2022-08-31"
  const body = JSON.stringify({ req_key: "saliency_seg", binary_data_base64: [source.toString("base64")], only_mask: 3, rgb: [-1, -1, -1] })
  const { res, json } = await postJson("火山抠图", `https://${VOLC_HOST}/?${query}`, volcHeaders(c.volcAk, c.volcSk, query, body), body, 90000)
  const out = json as unknown as { code?: number; message?: string; data?: { binary_data_base64?: string[] } } | null
  if (!res.ok || out?.code !== 10000) {
    throw cloudError("火山抠图", res.status, { code: out?.code, message: out?.message })
  }
  const b64 = out.data?.binary_data_base64?.[0]
  if (!b64) throw new Error("火山抠图没有返回图片")
  const result = Buffer.from(b64, "base64")
  const meta = await sharp(result).metadata()
  if (meta.hasAlpha) return sharp(result).png().toBuffer()
  // 接口只给了灰度遮罩：把它当作透明度贴回原图。
  const mask = await sharp(result).resize({ width: meta.width, height: meta.height }).greyscale().raw().toBuffer()
  return sharp(source).resize({ width: meta.width, height: meta.height }).removeAlpha().joinChannel(mask, { raw: { width: meta.width ?? 1, height: meta.height ?? 1, channels: 1 } }).png().toBuffer()
}
