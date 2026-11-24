"use client"

import { Fragment, useEffect, useRef, useState } from "react"
import useSWR from "swr"
import { CATS, GROUPS, type Field } from "./collector-schema"
import { call, fetcher } from "./api"

type Meta = {
  platforms: { id: string; name: string }[]
  sites: { id: string; p: string; name: string; lang: string; men: string; women: string }[]
  defaultSkip: string
  defaultRemove: string
}
type Payload = { rev: number; cfg: Record<string, unknown>; meta: Meta }
type SiteEntry = { on?: boolean }

const inputCls = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm"

export function CollectorSettings() {
  const { data, mutate } = useSWR<Payload>("/api/collector/cfg", fetcher)
  const [group, setGroup] = useState(GROUPS[0].id)
  const [draft, setDraft] = useState<Record<string, unknown>>({})
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle")
  const [kwScope, setKwScope] = useState("temu")
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<Record<string, unknown>>({})

  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), [])

  if (!data) return <p className="py-16 text-center text-sm text-muted-foreground">加载中…</p>
  const { cfg, meta } = data
  const val = <T,>(k: string, d: T) => (k in draft ? (draft[k] as T) : ((cfg[k] as T | undefined) ?? d))

  // Edits are batched for a moment, then saved to the host; collector pages pick up the new revision on their next heartbeat.
  const set = (patch: Record<string, unknown>) => {
    setDraft((d) => ({ ...d, ...patch }))
    pending.current = { ...pending.current, ...patch }
    setState("saving")
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(async () => {
      const body = pending.current
      pending.current = {}
      await call("/api/collector/cfg", "PUT", body)
      await mutate()
      setDraft({})
      setState("saved")
    }, 600)
  }

  const category = val<string>("category", "cotton")
  const sites = val<Record<string, SiteEntry>>("sites", {})
  const siteOn = (id: string) => (sites[id]?.on ?? id === "temu-us")
  const setSite = (ids: string[], on: boolean) => {
    const next = { ...sites }
    for (const id of ids) next[id] = { ...next[id], on }
    set({ sites: next })
  }

  const kwStore = category === "cotton" ? "platKws" : "catKws"
  const kwKey = category === "cotton" ? kwScope : category
  const kwMap = val<Record<string, string>>(kwStore, {})

  const render = (f: Field | null, i: number) => {
    if (!f) return <div key={i} />
    switch (f.t) {
      case "head":
        return <h3 key={i} className="pt-2 text-sm font-medium">{f.text}</h3>
      case "hint":
        return <p key={i} className="text-xs leading-relaxed text-muted-foreground">{f.text}</p>
      case "check":
        return (
          <label key={i} className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-0.5" checked={val(f.k, f.d)} onChange={(e) => set({ [f.k]: e.target.checked })} />
            <span>
              {f.label}
              {f.hint && <span className="mt-0.5 block text-xs text-muted-foreground">{f.hint}</span>}
            </span>
          </label>
        )
      case "number":
        return (
          <label key={i} className="flex flex-col gap-1.5 text-sm">
            {f.label}
            <input
              type="number"
              min={f.min}
              max={f.max}
              className={inputCls}
              value={val<number>(f.k, f.d)}
              onChange={(e) => set({ [f.k]: e.target.value === "" ? 0 : Number(e.target.value) })}
            />
            {f.hint && <span className="text-xs text-muted-foreground">{f.hint}</span>}
          </label>
        )
      case "text":
      case "password":
        return (
          <label key={i} className="flex flex-col gap-1.5 text-sm">
            {f.label}
            <input
              type={f.t}
              autoComplete="off"
              placeholder={f.placeholder}
              className={inputCls}
              value={val<string>(f.k, f.d)}
              onChange={(e) => set({ [f.k]: e.target.value })}
            />
            {f.hint && <span className="text-xs text-muted-foreground">{f.hint}</span>}
          </label>
        )
      case "textarea": {
        const fallback = f.k === "skipWords" ? meta.defaultSkip : f.k === "removeWords" ? meta.defaultRemove : f.d
        return (
          <label key={i} className="flex flex-col gap-1.5 text-sm">
            {f.label}
            <textarea
              rows={4}
              className="rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={val<string>(f.k, fallback)}
              onChange={(e) => set({ [f.k]: e.target.value })}
            />
          </label>
        )
      }
      case "select":
        return (
          <label key={i} className="flex flex-col gap-1.5 text-sm">
            {f.label}
            <select className={inputCls} value={val<string>(f.k, f.d)} onChange={(e) => set({ [f.k]: e.target.value })}>
              {f.options.map(([v, n]) => (
                <option key={v} value={v}>{n}</option>
              ))}
            </select>
            {f.k === "category" && <span className="text-xs text-muted-foreground">{CATS[category]?.look}</span>}
          </label>
        )
      case "row":
        return (
          <div key={i} className="grid gap-3 sm:grid-cols-2">
            {f.fields.map((x, j) => (
              <Fragment key={j}>{render(x, j)}</Fragment>
            ))}
          </div>
        )
      case "resetWords":
        return (
          <div key={i}>
            <button
              type="button"
              className="rounded-md border border-border px-3 py-1.5 text-sm hover:bg-secondary"
              onClick={() => set({ skipWords: meta.defaultSkip, removeWords: meta.defaultRemove })}
            >
              恢复默认跳过词 / 删除词
            </button>
          </div>
        )
      case "kwEditor":
        return (
          <div key={i} className="flex flex-col gap-2 rounded-lg border border-border p-3">
            {category === "cotton" ? (
              <label className="flex flex-col gap-1.5 text-sm">
                编辑哪个平台的关键词（各国站点共用，自动翻译）
                <select className={inputCls} value={kwScope} onChange={(e) => setKwScope(e.target.value)}>
                  {meta.platforms.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </label>
            ) : (
              <p className="text-sm">当前品类「{CATS[category]?.name}」使用独立关键词，所有平台共用。</p>
            )}
            <textarea
              rows={6}
              aria-label="关键词，每行一个"
              placeholder="每行一个关键词；留空则用站点默认词"
              className="rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={kwMap[kwKey] ?? ""}
              onChange={(e) => set({ [kwStore]: { ...kwMap, [kwKey]: e.target.value } })}
            />
          </div>
        )
      case "sites":
        return (
          <div key={i} className="flex flex-col gap-3">
            {meta.platforms.map((p) => {
              const list = meta.sites.filter((s) => s.p === p.id)
              const ids = list.map((s) => s.id)
              const on = ids.filter(siteOn).length
              return (
                <fieldset key={p.id} className="rounded-lg border border-border p-3">
                  <legend className="px-1 text-sm font-medium">
                    {p.name}
                    <span className="ml-2 text-xs font-normal text-muted-foreground">已选 {on}/{ids.length}</span>
                  </legend>
                  <div className="mb-2 flex gap-2">
                    <button type="button" className="rounded border border-border px-2 py-0.5 text-xs hover:bg-secondary" onClick={() => setSite(ids, true)}>
                      全选
                    </button>
                    <button type="button" className="rounded border border-border px-2 py-0.5 text-xs hover:bg-secondary" onClick={() => setSite(ids, false)}>
                      全不选
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-3 lg:grid-cols-4">
                    {list.map((s) => (
                      <label key={s.id} className="flex items-center gap-2 text-sm">
                        <input type="checkbox" checked={siteOn(s.id)} onChange={(e) => setSite([s.id], e.target.checked)} />
                        {s.name}
                        <span className="text-xs text-muted-foreground">{s.lang}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              )
            })}
          </div>
        )
    }
  }

  const current = GROUPS.find((g) => g.id === group) ?? GROUPS[0]
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="设置分组" className="flex flex-wrap gap-1 rounded-lg bg-secondary p-1">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              role="tab"
              type="button"
              aria-selected={group === g.id}
              onClick={() => setGroup(g.id)}
              className={`rounded-md px-3 py-1.5 text-sm ${group === g.id ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              {g.name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 text-sm text-muted-foreground" aria-live="polite">
          <span>{state === "saving" ? "保存中…" : state === "saved" ? "已保存，采集页下次心跳自动同步" : `设置版本 v${data.rev}`}</span>
          <button
            type="button"
            className="rounded-md border border-border px-3 py-1.5 text-foreground hover:bg-secondary"
            onClick={async () => {
              if (!confirm("清除主机下发的所有设置，采集页将恢复各自本地的设置？")) return
              await call("/api/collector/cfg", "DELETE")
              setDraft({})
              mutate()
            }}
          >
            清除下发设置
          </button>
        </div>
      </div>
      <div className="flex max-w-3xl flex-col gap-4 rounded-xl border border-border bg-card p-5">
        {current.fields.map(render)}
      </div>
    </section>
  )
}
