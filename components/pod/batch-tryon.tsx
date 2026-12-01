"use client"

import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import type { BlankModel } from "@/lib/db"
import { call, fetcher } from "./api"
import { ModelPicker } from "./model-picker"

const CONCURRENCY = 3

type Progress = { total: number; done: number; failed: number; running: boolean; errors: string[] }

// 选中一批商品（搜索出来的整套）后，一次勾选多个「款式+颜色」模特，批量给每个商品合成各颜色试穿主图。
export function BatchTryOn({
  selectedIds,
  models,
  scopeQuery,
  onDone,
}: {
  selectedIds: number[]
  models: BlankModel[]
  scopeQuery: string
  onDone: () => void
}) {
  const [open, setOpen] = useState(false)
  const [modelIds, setModelIds] = useState<number[]>([])
  const [progress, setProgress] = useState<Progress | null>(null)
  const [skipped, setSkipped] = useState(0)
  const cancelled = useRef(false)

  async function start() {
    cancelled.current = false
    // 只有抠出印花的商品才能试穿，没抠完的先跳过，避免整批报错
    const printed = new Set<number>((await fetcher(`/api/products?size=1&ids=1&printed=1${scopeQuery}`)).allIds ?? [])
    const queue = selectedIds.filter((id) => printed.has(id))
    setSkipped(selectedIds.length - queue.length)
    const state: Progress = { total: queue.length, done: 0, failed: 0, running: true, errors: [] }
    setProgress({ ...state })

    async function worker() {
      while (!cancelled.current) {
        const id = queue.shift()
        if (id === undefined) return
        try {
          await call(`/api/products/${id}/run`, "POST", { step: "models", modelIds })
          state.done++
        } catch (e) {
          state.failed++
          if (state.errors.length < 5) state.errors.push(`#${id} ${e instanceof Error ? e.message : "失败"}`)
        }
        setProgress({ ...state })
      }
    }

    await Promise.all(Array.from({ length: CONCURRENCY }, worker))
    state.running = false
    setProgress({ ...state })
    onDone()
  }

  if (selectedIds.length === 0) return null

  const running = progress?.running ?? false
  const finished = progress ? progress.done + progress.failed : 0

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-sm font-medium">批量多款试穿（已选 {selectedIds.length} 个商品）</h2>
        <Button size="sm" variant="outline" onClick={() => setOpen(!open)} disabled={running}>
          {open ? "收起" : "选款式和颜色"}
        </Button>
        {modelIds.length > 0 && <span className="text-xs text-muted-foreground">已勾选 {modelIds.length} 个款式颜色</span>}
        <Button size="sm" disabled={running || modelIds.length === 0} onClick={start}>
          {running ? "批量生成中…" : "批量生成试穿图"}
        </Button>
        {running && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              cancelled.current = true
            }}
          >
            停止
          </Button>
        )}
      </div>

      {open && <ModelPicker models={models} value={modelIds} onChange={setModelIds} />}

      {progress && (
        <div className="flex flex-col gap-1.5 text-xs" role="status">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${progress.total ? (finished / progress.total) * 100 : 100}%` }}
            />
          </div>
          <p className="text-muted-foreground">
            {running ? "进行中" : "已结束"}：成功 {progress.done}，失败 {progress.failed}，共 {progress.total} 个
            {skipped > 0 && `；另有 ${skipped} 个还没抠出印花，已跳过`}
          </p>
          {progress.errors.map((m) => (
            <p key={m} className="text-destructive">
              {m}
            </p>
          ))}
        </div>
      )}
    </section>
  )
}
