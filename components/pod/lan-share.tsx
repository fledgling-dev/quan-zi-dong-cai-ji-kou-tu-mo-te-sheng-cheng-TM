"use client"

import { useRef, useState } from "react"
import useSWR from "swr"
import { Button } from "@/components/ui/button"
import { fetcher } from "./api"

type Self = { name: string; ready: number; accessKey: string; addresses: { ip: string; url: string }[] }
type Peer = { url: string; name: string }
type Found = { url: string; name: string; ready: number }
type Tunnel = { status: "off" | "starting" | "on" | "error"; url: string; error: string; available: boolean }
type Overview = { self: Self; peers: Peer[]; tunnel: Tunnel }
type PullResult = { next: number; got: number; created: number; updated: number; skipped: number; failed: number; total: number; done: boolean }

async function call<T>(body: unknown): Promise<T> {
  const res = await fetch("/api/lan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
  const data = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (!res.ok) throw new Error(data.error || "操作失败")
  return data
}

function CopyField({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-20 shrink-0 text-xs text-muted-foreground">{label}</span>
      <code className="rounded-md bg-muted px-2 py-1 font-mono text-xs">{value}</code>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => {
          void navigator.clipboard.writeText(value)
          setCopied(true)
          setTimeout(() => setCopied(false), 1500)
        }}
      >
        {copied ? "已复制" : "复制"}
      </Button>
    </div>
  )
}

export function LanShare({ onDone }: { onDone: () => void }) {
  const { data, mutate } = useSWR<Overview>("/api/lan", fetcher, { revalidateOnFocus: false })
  const [open, setOpen] = useState(false)
  const [found, setFound] = useState<Found[] | null>(null)
  const [scanning, setScanning] = useState(false)
  const [keys, setKeys] = useState<Record<string, string>>({})
  const [manualUrl, setManualUrl] = useState("")
  const [manualKey, setManualKey] = useState("")
  const [tunnelBusy, setTunnelBusy] = useState(false)
  const [pulling, setPulling] = useState<string | null>(null)
  const [progress, setProgress] = useState("")
  const [error, setError] = useState<string | null>(null)
  const stop = useRef(false)

  const saved = new Set(data?.peers.map((p) => p.url))

  async function run<T>(fn: () => Promise<T>) {
    setError(null)
    try {
      return await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : "操作失败")
    }
  }

  async function scan() {
    setScanning(true)
    setFound(null)
    const r = await run(() => call<{ found: Found[] }>({ action: "discover" }))
    if (r) setFound(r.found)
    setScanning(false)
  }

  async function add(url: string, key: string) {
    const r = await run(() => call<{ peers: Peer[] }>({ action: "add", url, key }))
    if (r) {
      await mutate()
      setManualUrl("")
      setManualKey("")
    }
  }

  async function toggleTunnel(on: boolean) {
    setTunnelBusy(true)
    await run(() => call({ action: on ? "tunnel-start" : "tunnel-stop" }))
    await mutate()
    setTunnelBusy(false)
  }

  async function remove(url: string) {
    await run(() => call({ action: "remove", url }))
    await mutate()
  }

  async function pull(peer: Peer) {
    setPulling(peer.url)
    setError(null)
    stop.current = false
    const started = Date.now()
    let after = 0
    let handled = 0
    let created = 0
    let updated = 0
    let failed = 0
    try {
      for (;;) {
        const r = await call<PullResult>({ action: "pull", url: peer.url, after })
        after = r.next
        handled += r.got
        created += r.created
        updated += r.updated
        failed += r.failed
        const rate = handled / Math.max(1, (Date.now() - started) / 1000)
        setProgress(
          `正在从 ${peer.name} 同步：已处理 ${handled} / ${r.total} 个，新增 ${created}，更新 ${updated}${failed ? `，失败 ${failed}` : ""}（每秒约 ${rate.toFixed(1)} 个）`,
        )
        onDone()
        if (r.done || stop.current) break
      }
      setProgress(
        `${stop.current ? "已停止" : "共享同步完成"}：新增 ${created} 个，更新 ${updated} 个${failed ? `，${failed} 个没拿到（对方电脑上缺图），其余已完成` : ""}`,
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : "同步失败")
    } finally {
      setPulling(null)
      onDone()
    }
  }

  return (
    <section aria-label="本机共享" className="flex flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">本机共享</span>
        <span className="text-muted-foreground">电脑之间直接拷图，不走图床。同一路由器用局域网地址，不同城市、不同网络开「互联网共享」</span>
        <Button size="sm" variant="outline" className="ml-auto" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
          {open ? "收起" : "展开"}
        </Button>
      </div>

      {open && data && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <h3 className="text-xs font-semibold">共享本机（让别的电脑来拿）</h3>
            {data.self.addresses.length ? (
              data.self.addresses.map((a) => <CopyField key={a.ip} label="本机地址" value={a.url} />)
            ) : (
              <p className="text-xs text-destructive">没有找到本机的局域网地址，请先连上路由器或 Wi-Fi</p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-20 shrink-0 text-xs text-muted-foreground">互联网共享</span>
              {data.tunnel.status === "on" ? (
                <>
                  <code className="rounded-md bg-muted px-2 py-1 font-mono text-xs">{data.tunnel.url}</code>
                  <Button size="sm" variant="outline" disabled={tunnelBusy} onClick={() => toggleTunnel(false)}>
                    关闭
                  </Button>
                </>
              ) : (
                <Button size="sm" variant="outline" disabled={tunnelBusy || data.tunnel.status === "starting" || !data.tunnel.available} onClick={() => toggleTunnel(true)}>
                  {tunnelBusy || data.tunnel.status === "starting" ? "开启中…" : "开启互联网共享"}
                </Button>
              )}
            </div>
            {data.tunnel.status === "on" && <CopyField label="互联网地址" value={data.tunnel.url} />}
            {!data.tunnel.available && <p className="text-xs text-destructive">这个版本没有内置隧道程序，请更新到最新的安装包后再开启互联网共享</p>}
            {data.tunnel.error && data.tunnel.status !== "on" && <p className="text-xs text-destructive">{data.tunnel.error}</p>}
            <CopyField label="访问密钥" value={data.self.accessKey} />
            <p className="text-xs leading-relaxed text-muted-foreground text-pretty">
              本机已有 {data.self.ready} 个已抠图商品可共享。对方电脑在下面「从其他电脑同步」里添加这个地址和密钥即可。本软件需要保持打开；互联网地址每次开启都会变，重开后要把新地址发给对方，且只有拿到密钥的人能取图。局域网使用时，第一次运行若 Windows 防火墙弹窗，请选「允许访问」。
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs font-semibold">从其他电脑同步</h3>
              <Button size="sm" variant="outline" disabled={scanning || !!pulling} onClick={scan}>
                {scanning ? "扫描中…" : "扫描局域网"}
              </Button>
              {pulling && (
                <Button size="sm" variant="ghost" onClick={() => (stop.current = true)}>
                  停止
                </Button>
              )}
            </div>

            {data.peers.map((p) => (
              <div key={p.url} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2">
                <span className="font-medium">{p.name}</span>
                <span className="font-mono text-xs text-muted-foreground">{p.url}</span>
                <div className="ml-auto flex gap-2">
                  <Button size="sm" disabled={!!pulling} onClick={() => pull(p)}>
                    {pulling === p.url ? "同步中…" : "从这台同步"}
                  </Button>
                  <Button size="sm" variant="ghost" disabled={!!pulling} onClick={() => remove(p.url)}>
                    删除
                  </Button>
                </div>
              </div>
            ))}

            {found && (
              <div className="flex flex-col gap-2">
                {found.filter((f) => !saved.has(f.url)).length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {found.length ? "扫描到的电脑都已添加。" : "没有扫描到其他电脑。确认对方软件已打开、在同一个路由器下，或在下面手动填地址。"}
                  </p>
                ) : (
                  found
                    .filter((f) => !saved.has(f.url))
                    .map((f) => (
                      <div key={f.url} className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2">
                        <span className="font-medium">{f.name}</span>
                        <span className="font-mono text-xs text-muted-foreground">{f.url}</span>
                        <span className="text-xs text-muted-foreground">已抠图 {f.ready} 个</span>
                        <input
                          aria-label={`${f.name} 的访问密钥`}
                          placeholder="对方的访问密钥"
                          value={keys[f.url] ?? ""}
                          onChange={(e) => setKeys((k) => ({ ...k, [f.url]: e.target.value }))}
                          className="ml-auto h-8 w-44 rounded-md border border-input bg-background px-2 font-mono text-xs"
                        />
                        <Button size="sm" disabled={!keys[f.url]?.trim()} onClick={() => add(f.url, keys[f.url])}>
                          添加
                        </Button>
                      </div>
                    ))
                )}
              </div>
            )}

            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                void add(manualUrl, manualKey)
              }}
            >
              <input
                aria-label="对方地址"
                placeholder="手动添加：互联网地址 或 192.168.1.23:3210"
                value={manualUrl}
                onChange={(e) => setManualUrl(e.target.value)}
                className="h-8 w-72 rounded-md border border-input bg-background px-2 font-mono text-xs"
              />
              <input
                aria-label="对方访问密钥"
                placeholder="访问密钥"
                value={manualKey}
                onChange={(e) => setManualKey(e.target.value)}
                className="h-8 w-44 rounded-md border border-input bg-background px-2 font-mono text-xs"
              />
              <Button size="sm" type="submit" variant="outline" disabled={!manualUrl.trim() || !manualKey.trim()}>
                添加
              </Button>
            </form>
          </div>
        </div>
      )}

      {(progress || error) && (
        <p role={error ? "alert" : "status"} className={error ? "text-xs text-destructive" : "text-xs"}>
          {error || progress}
        </p>
      )}
    </section>
  )
}
