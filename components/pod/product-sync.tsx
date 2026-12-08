"use client"

import { useRef, useState } from "react"
import useSWR from "swr"
import { Button } from "@/components/ui/button"
import { fetcher } from "./api"

type Status = {
  configured: boolean
  localReady: number
  localTotal: number
  remoteTotal: number | null
  remoteError: string | null
  behind?: boolean
}

type Mode = "push" | "pull" | null

async function post<T>(body: unknown): Promise<T> {
  const res = await fetch("/api/products/sync", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  })
  const data = (await res.json().catch(() => ({}))) as T & { error?: string }
  if (!res.ok) throw new Error(data.error || "同步失败")
  return data
}

export function ProductSync({ onDone }: { onDone: () => void }) {
  const { data, mutate } = useSWR<Status>("/api/products/sync", fetcher, { revalidateOnFocus: false })
  const [mode, setMode] = useState<Mode>(null)
  const [progress, setProgress] = useState("")
  const [error, setError] = useState<string | null>(null)
  const stop = useRef(false)

  async function push() {
    setMode("push")
    setError(null)
    stop.current = false
    let after = 0
    let scanned = 0
    let pushed = 0
    let failed = 0
    let firstError: string | null = null
    try {
      for (;;) {
        const r = await post<{ next: number; scanned: number; pushed: number; failed: number; error: string | null; done: boolean }>({ action: "push", after })
        after = r.next
        scanned += r.scanned
        pushed += r.pushed
        failed += r.failed
        firstError ??= r.error
        setProgress(`已处理 ${scanned} / ${data?.localReady ?? "?"} 个，其中新增或更新 ${pushed} 个${failed ? `，失败 ${failed} 个` : ""}`)
        if (r.done || stop.current) break
      }
      setProgress(
        `${stop.current ? "已停止" : "推送完成"}：处理 ${scanned} 个，新增或更新 ${pushed} 个${failed ? `，失败 ${failed} 个（${firstError}）` : ""}`,
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : "同步失败")
    } finally {
      setMode(null)
      void mutate()
    }
  }

  async function pull(full: boolean) {
    if (full && !confirm("从头扫描整个图床，并重新拉回曾移到垃圾箱或永久删除的商品？")) return
    setMode("pull")
    setError(null)
    stop.current = false
    let since: number | null = null
    let created = 0
    let updated = 0
    let failed = 0
    let handled = 0
    try {
      for (;;) {
        const r: { start: number; next: number; got: number; created: number; updated: number; failed: number; total: number; done: boolean } = await post({
          action: "pull",
          since,
          full,
        })
        since = r.next
        created += r.created
        updated += r.updated
        failed += r.failed
        handled += r.got
        setProgress(`已处理 ${handled} 个，新增 ${created} 个，更新 ${updated} 个${failed ? `，失败 ${failed} 个` : ""}`)
        onDone()
        // 有下载失败的批次不会推进进度，再循环只会重复同一批，直接结束让用户稍后重试
        if (r.done || stop.current || r.failed > 0) break
      }
      setProgress(
        `${stop.current ? "已停止" : "同步完成"}：新增 ${created} 个，更新 ${updated} 个${failed ? `，有 ${failed} 个下载失败，请检查网络/VPN 后再点一次` : ""}`,
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : "同步失败")
    } finally {
      setMode(null)
      void mutate()
      onDone()
    }
  }

  const busy = mode !== null
  const unavailable = !data?.configured

  return (
    <section aria-label="商品库同步" className="flex flex-col gap-2 rounded-xl border border-border bg-card px-4 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium">图床同步</span>
        <span className="text-muted-foreground">
          本机已抠图 {data?.localReady ?? "-"} 个
          {data?.remoteTotal != null && <> · 图床上共 {data.remoteTotal} 个</>}
          {data?.behind && <span className="ml-2 text-primary">图床有新商品可同步</span>}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" disabled={busy || unavailable || !data?.localReady} onClick={push}>
            {mode === "push" ? "推送中…" : "刷新到图床"}
          </Button>
          <Button size="sm" disabled={busy || unavailable} onClick={() => pull(false)}>
            {mode === "pull" ? "同步中…" : "从图床同步到本机"}
          </Button>
          <Button size="sm" variant="ghost" disabled={busy || unavailable} onClick={() => pull(true)}>
            全量重新拉取
          </Button>
          {busy && (
            <Button size="sm" variant="ghost" onClick={() => (stop.current = true)}>
              停止
            </Button>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        「刷新到图床」把本机商品的原主图、印花、模特试穿图（含各颜色）和标题上传，其他电脑点「从图床同步到本机」就能拿到。同款只会同步一份，不会重复。
      </p>
      {(progress || error || data?.remoteError) && (
        <p role={error ? "alert" : "status"} className={error || (data?.remoteError && !progress) ? "text-xs text-destructive" : "text-xs"}>
          {error || progress || data?.remoteError}
        </p>
      )}
    </section>
  )
}
