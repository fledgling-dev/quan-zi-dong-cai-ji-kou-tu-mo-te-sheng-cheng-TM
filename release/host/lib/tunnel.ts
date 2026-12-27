import fs from "node:fs"
import { spawn, type ChildProcess } from "node:child_process"

// 互联网共享：用内置的 cloudflared 开一条临时公网隧道，把本机服务映射成一个 https 地址，
// 不同城市、不同网络的电脑拿这个地址 + 访问密钥就能来取图。地址每次开启都会变。

export type TunnelState = {
  status: "off" | "starting" | "on" | "error"
  url: string
  error: string
  available: boolean
}

type Holder = { proc: ChildProcess | null; state: TunnelState }

const g = globalThis as unknown as { __podTunnel?: Holder }
const holder: Holder = (g.__podTunnel ??= { proc: null, state: { status: "off", url: "", error: "", available: true } })

const URL_RE = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i

function binary(): string | null {
  const p = process.env.POD_CLOUDFLARED
  return p && fs.existsSync(p) ? p : null
}

export function tunnelState(): TunnelState {
  return { ...holder.state, available: !!binary() }
}

export function stopTunnel() {
  const proc = holder.proc
  holder.proc = null
  if (proc && !proc.killed) proc.kill()
  holder.state = { status: "off", url: "", error: "", available: !!binary() }
}

export function startTunnel(port: number): Promise<TunnelState> {
  if (holder.proc && holder.state.status !== "error") return Promise.resolve(tunnelState())
  const exe = binary()
  if (!exe) {
    holder.state = { status: "error", url: "", error: "这个版本没有内置隧道程序，请更新到最新的安装包", available: false }
    return Promise.resolve(tunnelState())
  }
  stopTunnel()
  holder.state = { status: "starting", url: "", error: "", available: true }

  return new Promise((resolve) => {
    const proc = spawn(exe, ["tunnel", "--no-autoupdate", "--url", `http://127.0.0.1:${port}`], {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
    })
    holder.proc = proc
    let recent = ""
    let settled = false
    const settle = () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(tunnelState())
    }
    const fail = (message: string) => {
      if (holder.proc === proc) {
        holder.proc = null
        holder.state = { status: "error", url: "", error: message, available: true }
      }
      if (!proc.killed) proc.kill()
      settle()
    }
    const onData = (buf: Buffer) => {
      recent = (recent + buf.toString()).slice(-4000)
      const m = recent.match(URL_RE)
      if (m && holder.proc === proc && holder.state.status === "starting") {
        holder.state = { status: "on", url: m[0], error: "", available: true }
        settle()
      }
    }
    proc.stdout?.on("data", onData)
    proc.stderr?.on("data", onData)
    proc.on("error", (e) => fail(`隧道程序启动失败：${e.message}`))
    proc.on("exit", (code) => {
      if (holder.proc === proc) {
        holder.proc = null
        holder.state =
          holder.state.status === "on"
            ? { status: "off", url: "", error: "隧道已断开，请重新开启", available: true }
            : { status: "error", url: "", error: `隧道程序已退出（${code ?? "未知"}），可能是网络无法连到 Cloudflare，请检查网络或 VPN`, available: true }
      }
      settle()
    })
    const timer = setTimeout(() => fail("开启隧道超时，请检查网络或 VPN 后重试"), 30_000)
  })
}
