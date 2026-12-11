import { existsSync, readFileSync } from "node:fs"
import { getSetting, setSetting } from "./db"

// The cutout engine is the Python sub machine started in "--serve" mode. The desktop app starts it and passes its address in POD_ENGINE_URL.
export function engineUrl(): string {
  return (process.env.POD_ENGINE_URL || getSetting("engineUrl", "")).replace(/\/$/, "")
}

export type MattingPrefs = {
  mode: "auto" | "local" | "ai" | "qwen" | "relay" | "seedream" | "volc"
  shirt: "auto" | "black" | "white"
  sensitivity: number
  feather: number
  keepAll: boolean
  keepSmall: boolean
  knockout: boolean
  complete: boolean
  threshold: number
  size: "crop" | "long" | "canvas"
  longSide: number
  canvas: string
  align: "center" | "top"
  padding: number
  fill: "shirt" | "transparent"
}

export const DEFAULT_MATTING_PREFS: MattingPrefs = {
  mode: "auto",
  shirt: "auto",
  sensitivity: 50,
  feather: 5,
  keepAll: false,
  keepSmall: false,
  knockout: false,
  complete: true,
  threshold: 0.8,
  size: "crop",
  longSide: 4500,
  canvas: "4500x5400",
  align: "center",
  padding: 20,
  fill: "transparent",
}

export function getMattingConfig() {
  let prefs = DEFAULT_MATTING_PREFS
  try {
    prefs = { ...DEFAULT_MATTING_PREFS, ...JSON.parse(getSetting("mattingPrefs", "{}")) }
  } catch {
    // keep defaults
  }
  return { googleKey: getSetting("googleKey", ""), proxy: getSetting("engineProxy", ""), prefs }
}

export function saveMattingConfig(patch: {
  googleKey?: string
  proxy?: string
  engineUrl?: string
  prefs?: Partial<MattingPrefs>
}) {
  if (typeof patch.googleKey === "string") setSetting("googleKey", patch.googleKey.trim())
  if (typeof patch.proxy === "string") setSetting("engineProxy", patch.proxy.trim())
  if (typeof patch.engineUrl === "string") setSetting("engineUrl", patch.engineUrl.trim())
  if (patch.prefs) setSetting("mattingPrefs", JSON.stringify({ ...getMattingConfig().prefs, ...patch.prefs }))
}

export type EngineHealth = {
  online: boolean
  model?: string
  upgrade?: "idle" | "downloading" | "done" | "failed"
  upgradeError?: string
  error?: string
}

export async function engineHealth(): Promise<EngineHealth> {
  const base = engineUrl()
  if (!base) return { online: false, error: "未连接抠图引擎" }
  try {
    const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(2500), cache: "no-store" })
    const data = await res.json()
    return { online: true, model: data.model, upgrade: data.upgrade, upgradeError: data.upgradeError }
  } catch {
    return { online: false, error: engineFailureReason() }
  }
}

// The desktop app writes the engine's output to engine.log; when the engine never answers, its last lines say why.
function engineFailureReason(): string {
  const logPath = process.env.POD_ENGINE_LOG
  if (logPath && existsSync(logPath)) {
    const tail = readFileSync(logPath, "utf8").trim().split(/\r?\n/).slice(-6).join(" / ").slice(-400)
    if (/DLL load failed|MSVCP140|VCRUNTIME|0xc000007b|找不到指定的模块/i.test(tail)) {
      return "抠图引擎启动失败：这台电脑缺少微软 VC++ 运行库，请安装 vc_redist.x64.exe（aka.ms/vs/17/release/vc_redist.x64.exe）后重启软件。" + tail
    }
    if (tail) return "抠图引擎启动失败：" + tail
  }
  return "抠图引擎没有响应，可能还在启动（首次启动约需 10–30 秒）；一直不行请查看 %APPDATA%\\MT采集器\\engine.log，或检查杀毒软件是否拦截了 engine 目录下的 python.exe"
}

export function prefsToQuery(p: MattingPrefs): string {
  const q = new URLSearchParams({
    mode: p.mode,
    shirt: p.shirt,
    sensitivity: String(p.sensitivity),
    feather: String(p.feather),
    keepAll: p.keepAll ? "1" : "0",
    keepSmall: p.keepSmall ? "1" : "0",
    knockout: p.knockout ? "1" : "0",
    complete: p.complete ? "1" : "0",
    threshold: String(p.threshold),
    size: p.size,
    longSide: String(p.longSide),
    canvas: p.canvas,
    align: p.align,
    padding: String(p.padding),
    fill: p.fill,
  })
  return q.toString()
}

// The only proxy in the app, and only Google AI calls may use it: a proxy typed into the settings wins,
// otherwise the one the desktop app detected from the system.
export function googleProxy(): string {
  return (
    getMattingConfig().proxy.trim() ||
    process.env.POD_SYSTEM_PROXY ||
    process.env.HTTPS_PROXY ||
    process.env.https_proxy ||
    process.env.HTTP_PROXY ||
    process.env.http_proxy ||
    ""
  )
}

export async function engineMatte(image: Buffer, prefs: MattingPrefs) {
  const base = engineUrl()
  if (!base) throw new Error("抠图引擎未启动。请使用 Windows 桌面版，或在本机运行 python sub_machine.py --serve 3211 并在「引擎设置」填入地址")
  const { googleKey } = getMattingConfig()
  let res: Response
  try {
    res = await fetch(`${base}/matte?${prefsToQuery(prefs)}`, {
      method: "POST",
      body: new Uint8Array(image),
      headers: { "x-google-key": googleKey, "x-proxy": googleProxy() },
      signal: AbortSignal.timeout(240000),
    })
  } catch {
    throw new Error("连不上抠图引擎，请稍后重试")
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new Error(data.error || `抠图失败 ${res.status}`)
  }
  return {
    png: Buffer.from(await res.arrayBuffer()),
    method: decodeURIComponent(res.headers.get("x-method") || ""),
    confidence: Number(res.headers.get("x-confidence") || 0),
    shirt: res.headers.get("x-shirt") || "",
    message: decodeURIComponent(res.headers.get("x-message") || ""),
    seconds: Number(res.headers.get("x-seconds") || 0),
  }
}
