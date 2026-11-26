"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import type { BlankModel, Product } from "@/lib/db"
import { call, fileUrl } from "./api"

const inputCls = "h-8 w-full rounded-md border border-input bg-background px-2 text-xs"

function ModelItem({ m, previewProduct, onChange }: { m: BlankModel; previewProduct: number | null; onChange: () => void }) {
  const [px, setPx] = useState(m.px)
  const [py, setPy] = useState(m.py)
  const [pw, setPw] = useState(m.pw)
  const [name, setName] = useState(m.name)
  const [note, setNote] = useState(m.note)
  const [tryOn, setTryOn] = useState<string | null>(null)

  useEffect(() => {
    if (!previewProduct) {
      setTryOn(null)
      return
    }
    const ctl = new AbortController()
    const t = setTimeout(async () => {
      try {
        const res = await fetch("/api/models/preview", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ modelId: m.id, productId: previewProduct, px, py, pw }),
          signal: ctl.signal,
        })
        if (res.ok) setTryOn(URL.createObjectURL(await res.blob()))
      } catch {
        // aborted by a newer request
      }
    }, 350)
    return () => {
      clearTimeout(t)
      ctl.abort()
    }
  }, [previewProduct, m.id, px, py, pw])

  const patch = (body: Record<string, unknown>) => call("/api/models", "PATCH", { id: m.id, ...body }).then(onChange)
  const savePos = () => patch({ px, py, pw })
  const toneLabel = `${m.tone === "black" ? "黑 T 恤" : "白 T 恤"}${m.side === "back" ? "背面" : "正面"}`

  return (
    <div className={`flex flex-col gap-3 rounded-xl border border-border bg-card p-3 ${m.enabled ? "" : "opacity-60"}`}>
      <div className="relative aspect-[3/4] overflow-hidden rounded-md bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={tryOn ?? fileUrl(m.image) ?? ""} alt={`${toneLabel}模特 ${m.id}`} className="size-full object-cover" />
        {!tryOn && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute border border-dashed border-sky-500 bg-sky-500/10"
            style={{ left: `${(px - pw / 2) * 100}%`, top: `${py * 100}%`, width: `${pw * 100}%`, aspectRatio: "1" }}
          />
        )}
        <span className="absolute left-2 top-2 rounded bg-background/85 px-1.5 py-0.5 text-[10px]">{m.source === "upload" ? "自己上传" : "AI 生成"}</span>
      </div>
      <input aria-label="模特名称" className={inputCls} placeholder={`#${m.id} 名称（可选）`} value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name !== m.name && patch({ name })} />
      <input aria-label="备注" className={inputCls} placeholder="备注，例如：胸肌款 / 站姿正" value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== m.note && patch({ note })} />
      <div className="flex items-center justify-between gap-2 text-xs">
        <select
          aria-label="T 恤颜色"
          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
          value={m.tone}
          onChange={(e) => patch({ tone: e.target.value })}
        >
          <option value="black">黑 T 恤</option>
          <option value="white">白 T 恤</option>
        </select>
        <select
          aria-label="拍摄面"
          className="h-8 rounded-md border border-input bg-background px-2 text-xs"
          value={m.side}
          onChange={(e) => patch({ side: e.target.value })}
        >
          <option value="front">正面</option>
          <option value="back">背面</option>
        </select>
        <span className="text-muted-foreground">已用 {m.uses} 次</span>
      </div>
      {(
        [
          ["水平位置", px, setPx, 0.2, 0.8],
          ["印花顶部", py, setPy, 0.1, 0.7],
          ["印花宽度", pw, setPw, 0.1, 0.7],
        ] as const
      ).map(([label, value, set, min, max]) => (
        <label key={label} className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="w-14 shrink-0">{label}</span>
          <input type="range" min={min} max={max} step={0.005} value={value} onChange={(e) => set(Number(e.target.value))} onPointerUp={savePos} onKeyUp={savePos} className="w-full" />
        </label>
      ))}
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-1.5 text-xs">
          <input type="checkbox" checked={!!m.enabled} onChange={(e) => patch({ enabled: e.target.checked })} />
          参与自动选用
        </label>
        <Button
          size="sm"
          variant="ghost"
          className="text-destructive"
          onClick={async () => {
            if (!confirm("删除这个空白模特？")) return
            await call(`/api/models?id=${m.id}`, "DELETE")
            onChange()
          }}
        >
          删除
        </Button>
      </div>
    </div>
  )
}

export function ModelsPanel({ models, products, onChange }: { models: BlankModel[]; products: Product[]; onChange: () => void }) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [filter, setFilter] = useState<"all" | "black" | "white">("all")
  const [sideFilter, setSideFilter] = useState<"all" | "front" | "back">("all")
  const [uploadTone, setUploadTone] = useState<"auto" | "black" | "white">("auto")
  const [uploadSide, setUploadSide] = useState<"front" | "back">("front")
  const [previewProduct, setPreviewProduct] = useState<number | null>(null)
  const uploadInput = useRef<HTMLInputElement>(null)
  const importInput = useRef<HTMLInputElement>(null)

  const withPrint = products.filter((p) => p.print_image).slice(0, 40)
  const shown = models.filter((m) => (filter === "all" || m.tone === filter) && (sideFilter === "all" || m.side === sideFilter))

  async function run(label: string, fn: () => Promise<string | void>) {
    setBusy(label)
    setError(null)
    setInfo(null)
    try {
      const msg = await fn()
      if (msg) setInfo(msg)
    } catch (e) {
      setError(e instanceof Error ? e.message : "操作失败")
    } finally {
      setBusy(null)
      onChange()
    }
  }

  const generate = (tone: "black" | "white", side: "front" | "back" = "front") =>
    run(`${tone}-${side}`, () => call("/api/models", "POST", { tone, side }))

  const upload = (files: FileList) =>
    run("upload", async () => {
      const form = new FormData()
      form.set("tone", uploadTone)
      form.set("side", uploadSide)
      Array.from(files).forEach((f) => form.append("files", f))
      const res = await fetch("/api/models/upload", { method: "POST", body: form })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "上传失败")
      return `已添加 ${data.added.length} 个模特，请逐个调整印花落点`
    })

  const importFile = (file: File) =>
    run("import", async () => {
      let parsed: unknown
      try {
        parsed = JSON.parse(await file.text())
      } catch {
        throw new Error("文件不是有效的模特库 JSON")
      }
      const res = await fetch("/api/models/import", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "导入失败")
      return `已导入 ${data.count} 个模特`
    })

  return (
    <section className="flex flex-col gap-4">
      <p className="max-w-3xl text-sm text-muted-foreground text-pretty">
        模特库里放不带印花的空白 T 恤模特。每个商品抠出印花后，会按颜色自动选一个「参与自动选用」的模特合成上身图。可以让 AI 生成，也可以上传自己的模特照片；上传后拖动滑块把印花落点对准胸前，选一个商品就能实时试穿。
      </p>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
        {(
          [
            ["black", "front", "AI 生成黑 T 正面", true],
            ["white", "front", "AI 生成白 T 正面", false],
            ["black", "back", "AI 生成黑 T 背面", false],
            ["white", "back", "AI 生成白 T 背面", false],
          ] as const
        ).map(([tone, side, label, primary]) => (
          <Button key={`${tone}-${side}`} variant={primary ? "default" : "outline"} disabled={!!busy} onClick={() => generate(tone, side)}>
            {busy === `${tone}-${side}` ? "生成中（约 30 秒）…" : label}
          </Button>
        ))}
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <select aria-label="上传的模特 T 恤颜色" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={uploadTone} onChange={(e) => setUploadTone(e.target.value as typeof uploadTone)}>
          <option value="auto">上传：自动判断颜色</option>
          <option value="black">上传：都是黑 T</option>
          <option value="white">上传：都是白 T</option>
        </select>
        <select aria-label="上传的模特拍摄面" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={uploadSide} onChange={(e) => setUploadSide(e.target.value as typeof uploadSide)}>
          <option value="front">上传：正面照</option>
          <option value="back">上传：背面照</option>
        </select>
        <input ref={uploadInput} type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files?.length && upload(e.target.files)} />
        <Button variant="outline" disabled={!!busy} onClick={() => uploadInput.current?.click()}>
          {busy === "upload" ? "上传中…" : "上传我的模特图"}
        </Button>
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <input ref={importInput} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
        <Button variant="ghost" disabled={!!busy} onClick={() => importInput.current?.click()}>
          导入模特库
        </Button>
        <Button variant="ghost" disabled={models.length === 0} onClick={() => (window.location.href = "/api/models/export")}>
          导出模特库
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <nav aria-label="按颜色筛选" className="flex rounded-lg bg-secondary p-1">
          {(
            [
              ["all", `全部 ${models.length}`],
              ["black", `黑 T ${models.filter((m) => m.tone === "black").length}`],
              ["white", `白 T ${models.filter((m) => m.tone === "white").length}`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              aria-current={filter === id ? "page" : undefined}
              className={`rounded-md px-3 py-1 ${filter === id ? "bg-background font-medium shadow-sm" : "text-muted-foreground"}`}
            >
              {label}
            </button>
          ))}
        </nav>
        <nav aria-label="按正反面筛选" className="flex rounded-lg bg-secondary p-1">
          {(
            [
              ["all", "正反面"],
              ["front", `正面 ${models.filter((m) => m.side === "front").length}`],
              ["back", `背面 ${models.filter((m) => m.side === "back").length}`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSideFilter(id)}
              aria-current={sideFilter === id ? "page" : undefined}
              className={`rounded-md px-3 py-1 ${sideFilter === id ? "bg-background font-medium shadow-sm" : "text-muted-foreground"}`}
            >
              {label}
            </button>
          ))}
        </nav>
        <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
          试穿预览
          <select
            className="h-8 max-w-56 rounded-md border border-input bg-background px-2 text-xs"
            value={previewProduct ?? ""}
            onChange={(e) => setPreviewProduct(e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">不预览（显示虚线落点框）</option>
            {withPrint.map((p) => (
              <option key={p.id} value={p.id}>
                #{p.id} {p.original_title.slice(0, 24) || "印花"}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {info && (
        <p role="status" className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          {info}
        </p>
      )}

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">还没有模特，先生成或上传黑色和白色各一个（背面款的商品会自动生成背面模特）。</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
          {shown.map((m) => (
            <ModelItem key={`${m.id}-${m.px}-${m.py}-${m.pw}-${m.tone}-${m.side}-${m.enabled}`} m={m} previewProduct={previewProduct} onChange={onChange} />
          ))}
        </div>
      )}
    </section>
  )
}
