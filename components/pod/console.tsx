"use client"
import { useEffect, useRef, useState } from "react"
import useSWR from "swr"
import { Button } from "@/components/ui/button"
import { GARMENTS } from "@/lib/garments"
import { call, fetcher, fileUrl, LANGS, useCustomGarments, type Overview } from "./api"
import { AddProduct } from "./add-product"
import {ResolutionPanel} from "./resolution-panel"
import { BatchTryOn } from "./batch-tryon"
import { CollectorControl, CollectorData } from "./collector-control"
import { CollectorSettings } from "./collector-settings"
import { InboxPanel } from "./inbox-panel"
import { MattingTool } from "./matting-tool"
import { ModelsPanel } from "./models-panel"
import { ProductCard } from "./product-card"
import { LanShare } from "./lan-share"
import { ProductSync } from "./product-sync"
import { SetupPanel } from "./setup-panel"
import { SloganBgm } from "./slogan-bgm"
import { TemuExport, TemuExportStatusBar } from "./temu-export"
import { TitleBankPanel } from "./title-bank-panel"
import { ReviewPanel } from "./review-panel"
import { TitleAiPanel } from "./title-ai-panel"
import { ApiSettings, type ApiSection } from "./api-settings"
type Tab = "review" | "batchTitle" | "services" | "inbox" | "products" | "trash" | "matting" | "titles" | "models" | "collect" | "control" | "data" | "setup"
const TABS: { id: Tab; label: string }[] = [
  { id: "inbox", label: "收集箱" },
  { id: "products", label: "商品库" },
  { id: "review", label: "快速筛图" },
  { id: "batchTitle", label: "批量英文标题" },
  { id: "services", label: "API 设置" },
  { id: "trash", label: "垃圾箱" },
  { id: "matting", label: "抠图工具" },
  { id: "titles", label: "标题库" },
  { id: "models", label: "模特库" },
  { id: "collect", label: "采集设置" },
  { id: "control", label: "任务控制" },
  { id: "data", label: "采集数据" },
  { id: "setup", label: "分机与安装" },
]
const PAGE_SIZE = 24
const STATUS_FILTERS = [
  ["", "全部"],
  ["pending", "待抠图"],
  ["cutting", "抠图中"],
  ["done", "已抠图"],
  ["nomodel", "已抠图未试穿"],
  ["failed", "失败"],
] as const
export function Console() {
  const [tab, setTab] = useState<Tab>("products")
  const [trashPage, setTrashPage] = useState(1)
  const [trashSelected, setTrashSelected] = useState<Set<number>>(new Set())
  const [trashBusy, setTrashBusy] = useState(false)
  const [apiSection, setApiSection] = useState<ApiSection>("models")
  function openSettings(section: ApiSection) {
    setApiSection(section)
    setTab("services")
    window.scrollTo(0,0)
  }
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [page, setPage] = useState(1)
  const [q, setQ] = useState("")
  const [status, setStatus] = useState("")
  const [tone, setTone] = useState("")
  const [resolution,setResolution]=useState("")
  const [minWidth,setMinWidth]=useState(2362)
  const [printStartDate, setPrintStartDate] = useState("")
  const [printEndDate, setPrintEndDate] = useState("")
  const [tryGarment, setTryGarment] = useState("")
  const tryon = tryGarment
  const [similar, setSimilar] = useState<{ name: string; preview: string; hits: { id: number; score: number }[] } | null>(null)
  const [minScore, setMinScore] = useState(0.75)
  const [searchingImage, setSearchingImage] = useState(false)
  const imageInput = useRef<HTMLInputElement>(null)
  const only = similar ? similar.hits.filter((h) => h.score >= minScore).map((h) => h.id) : null
  const onlyQuery = only ? `&only=${only.join(",")}` : ""
  const start = printStartDate ? new Date(`${printStartDate}T00:00:00`) : null
  const end = printEndDate ? new Date(`${printEndDate}T00:00:00`) : null
  if (end) end.setDate(end.getDate() + 1)
  const printFrom = start?.toISOString()
  const printUntil = end?.toISOString()
  const dateQuery = (printFrom ? `&printFrom=${encodeURIComponent(printFrom)}` : "")
    + (printUntil ? `&printUntil=${encodeURIComponent(printUntil)}` : "")
  const scopeQuery = `&q=${encodeURIComponent(q)}&status=${status}&tone=${tone}&tryon=${encodeURIComponent(tryon)}${onlyQuery}${dateQuery}&resolution=${resolution}&minWidth=${minWidth}`
  const key = `/api/products?page=${page}&size=${PAGE_SIZE}${scopeQuery}`
  useCustomGarments()
  const { data, mutate } = useSWR<Overview>(key, fetcher, { refreshInterval: 3000, keepPreviousData: true })
  const { data: trash, mutate: refreshTrash } = useSWR<Overview>(
    tab === "trash" ? `/api/products?trashed=1&page=${trashPage}&size=${PAGE_SIZE}` : null,
    fetcher,
  )
  const trashRows = trash?.products ?? []
  const trashPageSelected = trashRows.length > 0 && trashRows.every((p) => trashSelected.has(p.id))
  function selectTrash(ids: number[], checked: boolean) {
    setTrashSelected((current) => {
      const next = new Set(current)
      for (const id of ids) {
        if (checked) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }
  async function selectAllTrash() {
    setTrashBusy(true)
    try {
      const result = await fetcher("/api/products?trashed=1&size=1&ids=1")
      setTrashSelected(new Set<number>(result.allIds ?? []))
    } catch (error) {
      alert(error instanceof Error ? error.message : "全选失败")
    } finally {
      setTrashBusy(false)
    }
  }
  async function changeTrash(trashAction: "restore" | "purge", ids: number[]) {
    if (trashAction === "purge" && !confirm(`永久删除选中的 ${ids.length} 条商品及其本地图片？删除后无法从垃圾箱恢复。`)) return
    setTrashBusy(true)
    try {
      await call("/api/products", "PATCH", { trashAction, ids })
      selectTrash(ids, false)
      const [, updated] = await Promise.all([mutate(), refreshTrash()])
      if (updated) setTrashPage(Math.min(trashPage, Math.max(1, Math.ceil(updated.total / PAGE_SIZE))))
    } catch (error) {
      alert(error instanceof Error ? error.message : "垃圾箱操作失败")
    } finally {
      setTrashBusy(false)
    }
  }
  const { data: fpStatus, mutate: refreshFp } = useSWR<{ total: number; pending: number }>(
    "/api/products/similar/index",
    fetcher,
    { refreshInterval: (d) => (d && d.pending > 0 ? 4000 : 30000) },
  )
  const indexing = useRef(false)
  useEffect(() => {
    if (!fpStatus || fpStatus.pending === 0 || indexing.current) return
    indexing.current = true
    fetch("/api/products/similar/index", { method: "POST" })
      .catch(() => null)
      .finally(() => {
        indexing.current = false
        refreshFp()
      })
  }, [fpStatus, refreshFp])
  async function searchByImage(files: File[]) {
    setSearchingImage(true)
    try {
      const form = new FormData()
      for (const f of files) form.append("file", f)
      const res = await fetch("/api/products/similar", { method: "POST", body: form })
      const json = await res.json().catch(() => null)
      if (!res.ok) throw new Error(json?.error ?? "搜索失败")
      const failed = (json.perFile as { name: string; error?: string }[]).filter((f) => f.error)
      if (failed.length) alert(`有 ${failed.length} 张图没识别出印花：${failed.map((f) => f.name).join("、")}`)
      setSimilar({
        name: files.length > 1 ? `${files[0].name} 等 ${files.length} 张` : files[0].name,
        preview: URL.createObjectURL(files[0]),
        hits: json.hits,
      })
      setSelected(new Set())
      setPage(1)
    } catch (err) {
      alert(err instanceof Error ? err.message : "搜索失败")
    } finally {
      setSearchingImage(false)
    }
  }
  function clearSimilar() {
    if (similar) URL.revokeObjectURL(similar.preview)
    setSimilar(null)
    setSelected(new Set())
    setPage(1)
  }
  async function removeProducts(scope: { ids?: number[]; status?: "failed" | "all" }, question: string) {
    if (!confirm(question)) return
    await call("/api/products", "DELETE", scope)
    setSelected(new Set())
    mutate()
  }
  const [clearOpen, setClearOpen] = useState(false)
  const [clearPassword, setClearPassword] = useState("")
  const [clearError, setClearError] = useState<string | null>(null)
  async function clearLibrary(e: React.FormEvent) {
    e.preventDefault()
    try {
      await call("/api/products", "DELETE", { status: "all", password: clearPassword })
      setClearOpen(false)
      setClearPassword("")
      setSelected(new Set())
      mutate()
    } catch (err) {
      setClearError(err instanceof Error ? err.message : "清空失败")
    }
  }

  const [exportingPrints, setExportingPrints] = useState(false)
  async function exportPrints() {
    setExportingPrints(true)
    try {
      const res = await fetch("/api/export/prints", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(selected.size ? { ids: [...selected] } : { q, status, tone, tryon, only: only ?? undefined, printFrom, printUntil,resolution,minWidth }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "导出失败")
      const url = URL.createObjectURL(await res.blob())
      const a = document.createElement("a")
      a.href = url
      a.download = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "prints.zip"
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      alert(err instanceof Error ? err.message : "导出失败")
    } finally {
      setExportingPrints(false)
    }
  }
  async function selectEverything() {
    const all = await fetcher(`/api/products?size=1&ids=1${scopeQuery}`)
    setSelected(new Set<number>(all.allIds ?? []))
  }
  if (!data) {
    return <p className="py-24 text-center text-sm text-muted-foreground">加载中…</p>
  }
  const { products, devices, blankModels, settings, accessKey, counts, inboxCount, total } = data
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const onlineSubs = devices.filter((d) => d.role === "sub" && Date.now() - new Date(d.last_seen).getTime() < 30000).length
  const pageAllSelected = products.length > 0 && products.every((p) => selected.has(p.id))
  const unfiltered = !resolution && !q && !status && !tone && !tryon && !similar && !printStartDate && !printEndDate
  const tryGarments = GARMENTS.filter((g) => blankModels.some((m) => m.garment === g.id))
  const saveSettings = async (patch: Partial<typeof settings>) => {
    await call("/api/settings", "PUT", patch)
    mutate()
  }
  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">
            POD 印花
            <SloganBgm />
            主机控制台
          </h1>
          <p className="text-sm text-muted-foreground">
            共 {counts.total} 个商品 · 收集箱 {inboxCount} · 待抠图 {counts.pending} · 在线分机 {onlineSubs} · 空白模特{" "}
            {blankModels.length}
          </p>
        </div>
        <nav aria-label="功能" className="flex flex-wrap rounded-lg bg-secondary p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => t.id==="services" ? openSettings("models") : setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={`rounded-md px-4 py-1.5 text-sm transition-colors ${
                tab === t.id ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
              {t.id === "inbox" && inboxCount > 0 ? ` (${inboxCount})` : ""}
            </button>
          ))}
        </nav>
      </header>
      {tab !== "products" && <TemuExportStatusBar />}
      {tab === "inbox" && <InboxPanel models={blankModels} onMoved={() => mutate()} />}
      {tab === "products" && (
        <>
          <AddProduct onAdded={() => mutate()} />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-border bg-card px-4 py-3 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.ingestTarget === "inbox"}
                onChange={(e) => saveSettings({ ingestTarget: e.target.checked ? "inbox" : "library" })}
              />
              采集到的主图先放收集箱（不自动抠图）
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.autoCut}
                onChange={(e) => saveSettings({ autoCut: e.target.checked })}
              />
              入库后自动抠图
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.autoTitle}
                onChange={(e) => saveSettings({ autoTitle: e.target.checked })}
              />
              抠图后自动生成标题
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.autoModel}
                onChange={(e) => saveSettings({ autoModel: e.target.checked })}
              />
              自动合成模特图
            </label>
            <label className="flex items-center gap-2">
              标题语种
              <select
                value={settings.langMode}
                onChange={(e) => saveSettings({ langMode: e.target.value as "site" | "fixed" })}
                className="h-8 rounded-md border border-input bg-background px-2"
              >
                <option value="site">跟随采集站点</option>
                <option value="fixed">固定语种</option>
              </select>
              {settings.langMode === "fixed" && (
                <select
                  value={settings.fixedLang}
                  onChange={(e) => saveSettings({ fixedLang: e.target.value })}
                  aria-label="固定语种"
                  className="h-8 rounded-md border border-input bg-background px-2"
                >
                  {LANGS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              )}
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <input
              aria-label="搜索商品"
              placeholder="搜索标题或编号"
              value={q}
              onChange={(e) => {
                setQ(e.target.value)
                setPage(1)
              }}
              className="h-8 w-56 rounded-md border border-input bg-background px-2"
            />
            <select
              aria-label="按状态筛选"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value)
                setPage(1)
              }}
              className="h-8 rounded-md border border-input bg-background px-2"
            >
              {STATUS_FILTERS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <select
              aria-label="按 T 恤颜色筛选"
              value={tone}
              onChange={(e) => {
                setTone(e.target.value)
                setPage(1)
                setSelected(new Set())
              }}
              className="h-8 rounded-md border border-input bg-background px-2"
            >
              <option value="">全部 T 恤颜色</option>
              <option value="black">黑色 T 恤</option>
              <option value="white">白色 T 恤</option>
            </select>
            <div role="group" aria-label="印花入库日期范围" className="flex flex-wrap items-center gap-2 text-muted-foreground">
              印花入库日期
              <input
                type="date"
                aria-label="印花入库开始日期"
                value={printStartDate}
                onChange={(e) => {
                  const date = e.target.value
                  setPrintStartDate(date)
                  if (date && printEndDate && date > printEndDate) setPrintEndDate(date)
                  setPage(1)
                  setSelected(new Set())
                }}
                className="h-8 rounded-md border border-input bg-background px-2 text-foreground"
              />
              <span>至</span>
              <input
                type="date"
                aria-label="印花入库结束日期"
                value={printEndDate}
                onChange={(e) => {
                  const date = e.target.value
                  setPrintEndDate(date)
                  if (date && printStartDate && date < printStartDate) setPrintStartDate(date)
                  setPage(1)
                  setSelected(new Set())
                }}
                className="h-8 rounded-md border border-input bg-background px-2 text-foreground"
              />
            </div>
            {(printStartDate || printEndDate) && (
              <button type="button" className="text-muted-foreground underline" onClick={() => {
                setPrintStartDate("")
                setPrintEndDate("")
                setPage(1)
                setSelected(new Set())
              }}>
                清除日期
              </button>
            )}
            <span className="text-muted-foreground">按模特试穿图搜：</span>
            <select
              aria-label="按试穿款式搜索"
              value={tryGarment}
              onChange={(e) => {
                setTryGarment(e.target.value)
                setPage(1)
              }}
              className="h-8 rounded-md border border-input bg-background px-2"
            >
              <option value="">全部款式</option>
              <option value="any">有试穿图的</option>
              {tryGarments.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            {tryon && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setTryGarment("")
                  setPage(1)
                }}
              >
                清除试穿筛选
              </Button>
            )}
            <input
              ref={imageInput}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              aria-label="上传图片搜同款印花"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? [])
                e.target.value = ""
                if (files.length) searchByImage(files)
              }}
            />
            <Button size="sm" variant="outline" disabled={searchingImage} onClick={() => imageInput.current?.click()}>
              {searchingImage ? "搜索中…" : "导入图片搜同款印花（可多选）"}
            </Button>
            {fpStatus && fpStatus.pending > 0 && (
              <span className="text-xs text-muted-foreground">
                正在给新商品建搜索指纹，还剩 {fpStatus.pending} 个，建好后才搜得到
              </span>
            )}
            <span className="text-muted-foreground">符合条件 {total} 个</span>
          </div>
          {similar && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-muted/40 p-3 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={similar.preview || "/placeholder.svg"} alt="用来搜索的图片" className="size-14 rounded-md border border-border bg-background object-contain" />
              <div className="flex flex-col gap-0.5">
                <span className="font-medium">图片搜同款：{similar.name}</span>
                <span className="text-muted-foreground">
                  找到 {only?.length ?? 0} 个相似商品，相似度高的排在前面。选中后点「导出印花」即可打包给货盘。
                </span>
              </div>
              <label className="ml-auto flex items-center gap-2">
                <span className="text-muted-foreground">相似程度</span>
                <select
                  aria-label="相似程度"
                  value={minScore}
                  onChange={(e) => {
                    setMinScore(Number(e.target.value))
                    setSelected(new Set())
                    setPage(1)
                  }}
                  className="h-8 rounded-md border border-input bg-background px-2"
                >
                  <option value={0.6}>宽松（多找一些）</option>
                  <option value={0.75}>标准</option>
                  <option value={0.88}>严格（只要几乎一样的）</option>
                </select>
              </label>
              <Button size="sm" variant="ghost" onClick={clearSimilar}>
                清除图片搜索
              </Button>
            </div>
          )}
          <ResolutionPanel width={minWidth} filter={resolution} change={(w,f)=>{setMinWidth(w);setResolution(f);setSelected(new Set());setPage(1)}} refresh={()=>{setSelected(new Set());void mutate()}}/>
          {unfiltered && <ProductSync onDone={() => mutate()} />}
          {unfiltered && <LanShare onDone={() => mutate()} />}
          {products.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border py-20 text-center text-sm text-muted-foreground">
              {unfiltered
                ? "商品库还没有商品。采集的主图在「收集箱」里挑好款式颜色后放进来，也可以在上方手动添加。"
                : "没有符合条件的商品。"}
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={pageAllSelected}
                    onChange={(e) =>
                      setSelected((prev) => {
                        const next = new Set(prev)
                        for (const p of products) {
                          if (e.target.checked) next.add(p.id)
                          else next.delete(p.id)
                        }
                        return next
                      })
                    }
                  />
                  选择本页（已选 {selected.size}）
                </label>
                {total > products.length && (
                  <Button size="sm" variant="ghost" onClick={selectEverything}>
                    {unfiltered ? `选择全部 ${total} 个` : `选中搜索结果全部 ${total} 个`}
                  </Button>
                )}
                {selected.size > 0 && (
                  <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>
                    取消选择
                  </Button>
                )}
                <Button size="sm" variant="outline" disabled={exportingPrints} onClick={exportPrints}>
                  {exportingPrints
                    ? "打包中…"
                    : selected.size
                      ? `导出选中印花（${selected.size}）`
                      : unfiltered
                        ? "导出全部印花"
                        : `导出搜索结果印花（${total}）`}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-destructive"
                  disabled={selected.size === 0}
                  onClick={() => removeProducts({ ids: [...selected] }, `将选中的 ${selected.size} 条商品移到垃圾箱？`)}
                >
                  移到垃圾箱
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={counts.failed === 0}
                  onClick={() => removeProducts({ status: "failed" }, "确定清理所有抠图失败的商品？")}
                >
                  清理失败项
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => {
                    setClearOpen((v) => !v)
                    setClearPassword("")
                    setClearError(null)
                  }}
                >
                  清空商品库（需密码）
                </Button>
              </div>
              {clearOpen && (
                <form
                  onSubmit={clearLibrary}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm"
                >
                  <label htmlFor="clear-password" className="text-destructive">
                    将全部 {counts.total} 条商品移到垃圾箱。请输入密码确认：
                  </label>
                  <input
                    id="clear-password"
                    type="password"
                    autoFocus
                    autoComplete="off"
                    value={clearPassword}
                    onChange={(e) => setClearPassword(e.target.value)}
                    className="h-8 w-40 rounded-md border border-input bg-background px-2"
                  />
                  <Button size="sm" variant="destructive" type="submit" disabled={!clearPassword}>
                    确认清空
                  </Button>
                  <Button size="sm" variant="ghost" type="button" onClick={() => setClearOpen(false)}>
                    取消
                  </Button>
                  {clearError && (
                    <span role="alert" className="text-destructive">
                      {clearError}
                    </span>
                  )}
                </form>
              )}
              <Button size="sm" variant="outline" disabled={!selected.size} onClick={()=>setTab("batchTitle")}>批量英文标题（已选 {selected.size}）</Button>
              <BatchTryOn
                selectedIds={[...selected]}
                models={blankModels}
                scopeQuery={scopeQuery}
                total={total}
                searching={!unfiltered}
                onDone={() => mutate()}
              />
              {resolution&&!selected.size?<p>按印花尺寸筛选后，请先选中需要导出的商品。</p>:<TemuExport selectedIds={[...selected]} total={counts.total} />}
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {products.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    models={blankModels}
                    selected={selected.has(p.id)}
                    onSelect={(checked) =>
                      setSelected((prev) => {
                        const next = new Set(prev)
                        if (checked) next.add(p.id)
                        else next.delete(p.id)
                        return next
                      })
                    }
                    onChange={() => mutate()}
                  />
                ))}
              </div>
              {pages > 1 && (
                <div className="flex items-center justify-center gap-3 text-sm">
                  <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                    上一页
                  </Button>
                  <span className="text-muted-foreground">
                    {page} / {pages}
                  </span>
                  <Button size="sm" variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                    下一页
                  </Button>
                </div>
              )}
            </>
          )}
        </>
      )}
      {tab === "trash" && (
        <section aria-label="垃圾箱" className="space-y-3">
          {!trash ? <p className="text-sm text-muted-foreground">加载中…</p> : trash.total === 0 ? (
            <p className="text-sm text-muted-foreground">垃圾箱为空。</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={trashPageSelected} disabled={trashBusy || !trashRows.length}
                    onChange={(e) => selectTrash(trashRows.map((p) => p.id), e.target.checked)} />
                  选择本页
                </label>
                <span className="text-muted-foreground">共 {trash.total} 条，已选 {trashSelected.size} 条</span>
                <Button size="sm" variant="outline" disabled={trashBusy} onClick={selectAllTrash}>全选 {trash.total} 条</Button>
                <Button size="sm" variant="ghost" disabled={trashBusy || !trashSelected.size}
                  onClick={() => setTrashSelected(new Set())}>取消全选</Button>
                <Button size="sm" variant="outline" disabled={trashBusy || !trashSelected.size}
                  onClick={() => changeTrash("restore", [...trashSelected])}>批量恢复</Button>
                <Button size="sm" variant="outline" className="text-destructive" disabled={trashBusy || !trashSelected.size}
                  onClick={() => changeTrash("purge", [...trashSelected])}>批量永久删除</Button>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {trash.products.map((p) => {
                  const image = fileUrl(p.print_image ?? p.original_image)
                  return (
                    <li key={p.id} className="flex items-center gap-3 rounded-lg border p-3">
                      <input type="checkbox" aria-label={`选择商品 #${p.id}`} checked={trashSelected.has(p.id)} disabled={trashBusy}
                        onChange={(e) => selectTrash([p.id], e.target.checked)} />
                      {image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={image} alt="印花预览" loading="lazy" className="size-16 rounded bg-muted object-contain" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm">{p.new_title || p.original_title || `商品 #${p.id}`}</p>
                        <p className="text-xs text-muted-foreground">#{p.id} · {p.trashed_at && new Date(p.trashed_at).toLocaleString()}</p>
                      </div>
                      <div className="flex flex-col gap-1">
                        <Button size="sm" variant="outline" disabled={trashBusy} onClick={() => changeTrash("restore", [p.id])}>恢复</Button>
                        <Button size="sm" variant="ghost" className="text-destructive" disabled={trashBusy} onClick={() => changeTrash("purge", [p.id])}>永久删除</Button>
                      </div>
                    </li>
                  )
                })}
              </ul>
              <div className="flex items-center justify-center gap-3 text-sm">
                <Button size="sm" variant="outline" disabled={trashBusy || trashPage <= 1} onClick={() => setTrashPage(trashPage - 1)}>上一页</Button>
                <span>{trashPage} / {Math.ceil(trash.total / PAGE_SIZE)}</span>
                <Button size="sm" variant="outline" disabled={trashBusy || trashPage * PAGE_SIZE >= trash.total} onClick={() => setTrashPage(trashPage + 1)}>下一页</Button>
              </div>
            </>
          )}
        </section>
      )}
      {tab === "matting" && <MattingTool openApi={()=>openSettings("models")} onSaved={() => mutate()} />}
      {tab === "review" && <ReviewPanel />}
      {tab === "batchTitle" && <TitleAiPanel openApi={()=>openSettings("models")} selectedIds={[...selected]} />}
      {tab === "services" && <ApiSettings section={apiSection} onChange={setApiSection} />}
      {tab === "titles" && <TitleBankPanel />}
      {tab === "models" && <ModelsPanel openApi={()=>openSettings("models")} models={blankModels} products={products} onChange={() => mutate()} />}
      {tab === "collect" && <CollectorSettings />}
      {tab === "control" && <CollectorControl />}
      {tab === "data" && <CollectorData onImported={() => mutate()} />}
      {tab === "setup" && <SetupPanel openApi={()=>openSettings("hosting")} devices={devices} accessKey={accessKey} />}
    </div>
  )
}
