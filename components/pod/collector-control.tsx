"use client"

import { useRef, useState } from "react"
import useSWR from "swr"
import { call, fetcher } from "./api"

type Collector = {
  device: string
  updated_at: string
  status: { running?: boolean; paused?: boolean; site?: string; keyword?: string; collected?: number; synced?: number; url?: string }
}

const COMMANDS: { cmd: string; label: string; primary?: boolean }[] = [
  { cmd: "start", label: "开始多站点采集", primary: true },
  { cmd: "here", label: "只采当前页" },
  { cmd: "pause", label: "暂停 / 继续" },
  { cmd: "end", label: "结束任务" },
  { cmd: "csv", label: "采集页导出 CSV" },
]

const btn = "rounded-md border border-border px-3 py-1.5 text-sm hover:bg-secondary disabled:opacity-50"

export function CollectorControl() {
  const { data } = useSWR<{ collectors: Collector[] }>("/api/collector/control", fetcher, { refreshInterval: 3000 })
  const [notice, setNotice] = useState("")
  const collectors = data?.collectors ?? []

  const send = async (device: string, cmd: string) => {
    await call("/api/collector/control", "POST", { device, cmd })
    setNotice("指令已发出，采集页会在几秒内收到")
    setTimeout(() => setNotice(""), 4000)
  }
  const online = (c: Collector) => Date.now() - new Date(c.updated_at).getTime() < 20000

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
        <div>
          <h2 className="font-medium">全部采集页</h2>
          <p className="text-xs text-muted-foreground">对所有在线的采集页（浏览器脚本或桌面采集器）同时下发指令。</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {COMMANDS.map((c) => (
            <button
              key={c.cmd}
              type="button"
              onClick={() => send("*", c.cmd)}
              className={c.primary ? "rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground" : btn}
            >
              {c.label}
            </button>
          ))}
        </div>
        <p aria-live="polite" className="h-4 text-xs text-muted-foreground">{notice}</p>
      </div>

      {collectors.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
          还没有采集页上报。打开任意平台网页并启用采集脚本后，这里会显示实时进度。
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {collectors.map((c) => (
            <article key={c.device} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
              <header className="flex items-center justify-between gap-2">
                <h3 className="font-medium">{c.device}</h3>
                <span className={`rounded-full px-2 py-0.5 text-xs ${online(c) ? "bg-secondary text-foreground" : "text-muted-foreground"}`}>
                  {!online(c) ? "离线" : c.status.running ? (c.status.paused ? "已暂停" : "采集中") : "空闲"}
                </span>
              </header>
              <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                <dt className="text-muted-foreground">站点</dt>
                <dd>{c.status.site || "—"}</dd>
                <dt className="text-muted-foreground">关键词</dt>
                <dd className="break-all">{c.status.keyword || "—"}</dd>
                <dt className="text-muted-foreground">本轮</dt>
                <dd>已采 {c.status.collected ?? 0} · 已同步 {c.status.synced ?? 0}</dd>
                <dt className="text-muted-foreground">页面</dt>
                <dd className="truncate" title={c.status.url}>{c.status.url || "—"}</dd>
              </dl>
              <div className="flex flex-wrap gap-2">
                {COMMANDS.slice(0, 4).map((x) => (
                  <button key={x.cmd} type="button" disabled={!online(c)} onClick={() => send(c.device, x.cmd)} className={btn}>
                    {x.label}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export function CollectorData({ onImported }: { onImported: () => void }) {
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState("")
  const [busy, setBusy] = useState(false)

  const upload = async (f: File) => {
    setBusy(true)
    setMsg("导入中，图片较多时需要一会儿…")
    try {
      const res = await fetch("/api/collector/data", { method: "POST", body: await f.text() })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "导入失败")
      setMsg(`导入完成：新增 ${json.added}，已存在跳过 ${json.skipped}，失败 ${json.failed}${json.errors?.length ? `（${json.errors[0]}）` : ""}`)
      onImported()
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "导入失败")
    } finally {
      setBusy(false)
      if (file.current) file.current.value = ""
    }
  }

  return (
    <section className="flex max-w-2xl flex-col gap-4 rounded-xl border border-border bg-card p-5">
      <div>
        <h2 className="font-medium">采集数据库导入 / 导出</h2>
        <p className="text-sm text-muted-foreground">
          导出的 CSV / JSON 包含站点、商品链接、原标题、主图链接、新标题和抠图状态。导入时按商品链接去重，已存在的会跳过，并重新下载主图进入抠图队列。
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <a href="/api/collector/data?format=csv" download className={btn}>导出 CSV</a>
        <a href="/api/collector/data?format=json" download className={btn}>导出 JSON 备份</a>
        <button type="button" disabled={busy} onClick={() => file.current?.click()} className={btn}>
          {busy ? "导入中…" : "导入 CSV / JSON"}
        </button>
        <input
          ref={file}
          type="file"
          accept=".csv,.json,text/csv,application/json"
          className="sr-only"
          aria-label="选择要导入的文件"
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
        />
      </div>
      <p aria-live="polite" className="text-sm text-muted-foreground">{msg}</p>
    </section>
  )
}
