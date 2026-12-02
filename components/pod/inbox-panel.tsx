"use client"

import { useState } from "react"
import useSWR from "swr"
import { Button } from "@/components/ui/button"
import type { BlankModel } from "@/lib/db"
import { call, fetcher, fileUrl, type InboxRow } from "./api"
import { StyleColorPicker } from "./style-color-picker"

type InboxData = { items: InboxRow[]; total: number; count: number }

const SIZE = 60

export function InboxPanel({ models, onMoved }: { models: BlankModel[]; onMoved: () => void }) {
  const [page, setPage] = useState(1)
  const [q, setQ] = useState("")
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [targets, setTargets] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const key = `/api/inbox?page=${page}&size=${SIZE}&q=${encodeURIComponent(q)}`
  const { data, mutate } = useSWR<InboxData>(key, fetcher, { refreshInterval: 5000 })
  const items = data?.items ?? []
  const total = data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / SIZE))

  const pageAllSelected = items.length > 0 && items.every((i) => selected.has(i.id))

  function toggleOne(id: number, on: boolean) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }

  async function act(action: "move" | "delete", all: boolean) {
    const ids = all ? undefined : [...selected]
    const count = all ? (data?.count ?? 0) : selected.size
    if (count === 0) return
    if (action === "move" && targets.length === 0) {
      setMessage("先在上面勾好要印到的款式和颜色")
      return
    }
    if (action === "delete" && !confirm(`确定从收集箱删除 ${count} 张主图？`)) return
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch("/api/inbox", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action, ids, all, targets }),
      })
      const body = (await res.json().catch(() => ({}))) as { error?: string; moved?: number; skipped?: number; count?: number }
      if (!res.ok) throw new Error(body.error || "操作失败")
      setSelected(new Set())
      setMessage(
        action === "move"
          ? `已放入商品库 ${body.moved ?? 0} 张${body.skipped ? `，${body.skipped} 张已存在已跳过` : ""}，正在自动抠图并按所选款式颜色生成试穿图`
          : `已删除 ${body.count ?? 0} 张`,
      )
      await mutate()
      onMoved()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "操作失败")
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
        采集软件采到的产品主图先放在这里，不会直接进商品库，所以不会自动抠图和搭配模特。挑好要用的主图，选好要印到的款式和颜色，再点「放入商品库」，之后才会自动抠印花、识别、给每个款式颜色各生成一张试穿图。
      </p>

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
        <h2 className="text-sm font-semibold">要印到的款式和颜色（已选 {targets.length} 个）</h2>
        <StyleColorPicker models={models} value={targets} onChange={setTargets} />
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={pageAllSelected}
            onChange={(e) =>
              setSelected((prev) => {
                const next = new Set(prev)
                for (const i of items) {
                  if (e.target.checked) next.add(i.id)
                  else next.delete(i.id)
                }
                return next
              })
            }
          />
          选择本页（已选 {selected.size}）
        </label>
        <input
          aria-label="搜索收集箱"
          placeholder="搜索标题或链接"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(1)
          }}
          className="h-8 w-52 rounded-md border border-input bg-background px-2 text-sm"
        />
        <Button size="sm" disabled={busy || selected.size === 0} onClick={() => act("move", false)}>
          放入商品库（{selected.size}）
        </Button>
        <Button size="sm" variant="outline" disabled={busy || !data?.count} onClick={() => act("move", true)}>
          全部放入商品库（{data?.count ?? 0}）
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="text-destructive"
          disabled={busy || selected.size === 0}
          onClick={() => act("delete", false)}
        >
          删除选中
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={busy}
          onClick={async () => {
            setBusy(true)
            setMessage(null)
            try {
              const res = await fetch("/api/dedupe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scope: "originals" }) })
              const body = (await res.json().catch(() => ({}))) as { error?: string; inbox?: number; products?: number }
              if (!res.ok) throw new Error(body.error || "去重失败")
              const total = (body.inbox ?? 0) + (body.products ?? 0)
              setMessage(total ? `已清理重复原主图：收集箱 ${body.inbox ?? 0} 张，商品库 ${body.products ?? 0} 个` : "没有发现重复的原主图")
              await mutate()
              onMoved()
            } catch (e) {
              setMessage(e instanceof Error ? e.message : "去重失败")
            } finally {
              setBusy(false)
            }
          }}
        >
          清理重复原主图
        </Button>
        {message && (
          <span role="status" className="text-sm text-muted-foreground">
            {message}
          </span>
        )}
      </div>

      {!data ? (
        <p className="py-16 text-center text-sm text-muted-foreground">加载中…</p>
      ) : items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border py-20 text-center text-sm text-muted-foreground">
          收集箱是空的。用采集脚本采集后，商品主图会先出现在这里。
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
          {items.map((i) => (
            <li
              key={i.id}
              className={`flex flex-col gap-1.5 rounded-lg border bg-card p-2 ${selected.has(i.id) ? "border-primary ring-1 ring-primary" : "border-border"}`}
            >
              <label className="relative block cursor-pointer">
                <input
                  type="checkbox"
                  checked={selected.has(i.id)}
                  onChange={(e) => toggleOne(i.id, e.target.checked)}
                  aria-label={`选择 #${i.id}`}
                  className="absolute top-1.5 left-1.5 z-10 size-4"
                />
                <span className="flex aspect-square items-center justify-center overflow-hidden rounded-md bg-muted">
                  {i.original_image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={fileUrl(i.original_image) ?? ""}
                      alt={i.original_title}
                      loading="lazy"
                      className="size-full object-contain"
                    />
                  ) : (
                    <span className="text-xs text-muted-foreground">无图</span>
                  )}
                </span>
              </label>
              <p className="line-clamp-2 text-xs leading-snug" title={i.original_title}>
                {i.original_title}
              </p>
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{i.site}</span>
                <span>#{i.id}</span>
              </div>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <div className="flex items-center justify-center gap-3 text-sm">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            上一页
          </Button>
          <span className="text-muted-foreground">
            {page} / {pages}（共 {total} 张）
          </span>
          <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            下一页
          </Button>
        </div>
      )}
    </section>
  )
}
