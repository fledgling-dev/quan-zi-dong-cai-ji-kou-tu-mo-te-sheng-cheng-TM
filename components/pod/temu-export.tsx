"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { COLORS, GARMENTS } from "@/lib/garments"

const FIELD = "h-8 w-full rounded-md border border-input bg-background px-2 text-sm"

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      {label}
      {children}
    </label>
  )
}

export function TemuExport({ selectedIds, total }: { selectedIds: number[]; total: number }) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [garments, setGarments] = useState<string[]>(["tee"])
  const [colors, setColors] = useState<string[]>([])
  const [form, setForm] = useState({
    prefix: "",
    currency: "CNY",
    price: "22",
    stock: "1000",
    sizes: "S,M,L,XL,XXL",
    dimensions: "35*25*1",
    baseWeight: "0.185",
    weightStep: "0.01",
    withImages: true,
  })

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }))
  const scope = selectedIds.length > 0 ? `已选 ${selectedIds.length} 个` : `全部 ${total} 个`

  const toggle = (list: string[], v: string, apply: (next: string[]) => void) =>
    apply(list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  async function prepareImages() {
    if (colors.length === 0) return 0
    const ids =
      selectedIds.length > 0
        ? selectedIds
        : await fetch("/api/products?size=1&ids=1")
            .then((r) => r.json())
            .then((d: { allIds?: number[] }) => d.allIds ?? [])
    const jobs = ids.flatMap((id) => garments.flatMap((g) => colors.map((c) => ({ id, garment: g, color: c }))))
    let failed = 0
    for (let i = 0; i < jobs.length; i++) {
      setMessage(`正在生成对应颜色的模特图 ${i + 1}/${jobs.length}（已有的会直接复用）…`)
      const res = await fetch("/api/export/temu/prepare", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(jobs[i]),
      })
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean }
      if (!data.ok) failed++
    }
    return failed
  }

  function exportBody(extra: Record<string, unknown> = {}) {
    return JSON.stringify({
      ids: selectedIds,
      garments,
      colors,
      ...form,
      baseWeight: Number(form.baseWeight),
      weightStep: Number(form.weightStep),
      ...extra,
    })
  }

  // 先问服务器哪些图还没传图床，分批并行上传并显示进度；传完后导出时全是现成链接，几秒就能打包。
  async function uploadPending() {
    const plan = await fetch("/api/export/temu", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: exportBody({ plan: true }),
    })
      .then((r) => r.json())
      .catch(() => ({}) as { pending?: string[] })
    const pending: string[] = Array.isArray(plan.pending) ? plan.pending : []
    if (pending.length === 0) return
    const batches: string[][] = []
    for (let i = 0; i < pending.length; i += 8) batches.push(pending.slice(i, i + 8))
    let done = 0
    let next = 0
    const worker = async () => {
      for (let i = next++; i < batches.length; i = next++) {
        const res = await fetch("/api/export/temu/publish", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ rels: batches[i] }),
        })
        const data = (await res.json().catch(() => ({}))) as { failed?: { reason: string }[] }
        done += batches[i].length - (data.failed?.length ?? batches[i].length)
        setMessage(`正在上传图片到图床 ${done}/${pending.length}（已传过的不会重复上传）…`)
      }
    }
    setMessage(`正在上传图片到图床 0/${pending.length}（已传过的不会重复上传）…`)
    await Promise.all(Array.from({ length: Math.min(3, batches.length) }, worker))
  }

  async function download() {
    setBusy(true)
    setMessage(null)
    try {
      const failedGen = await prepareImages()
      await uploadPending()
      setMessage("正在打包表格和图片…")
      const res = await fetch("/api/export/temu", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: exportBody(),
      })
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(data.error || "导出失败")
      }
      const exported = res.headers.get("x-exported")
      const listings = res.headers.get("x-listings")
      const skipped = Number(res.headers.get("x-skipped") || 0)
      const uploadFailed = Number(res.headers.get("x-upload-failed") || 0)
      const publicUrls = res.headers.get("x-public-urls") === "1"
      const localUrls = res.headers.get("x-local-urls") === "1"
      const blob = await res.blob()
      const a = document.createElement("a")
      a.href = URL.createObjectURL(blob)
      a.download = `temu-upload-${new Date().toISOString().slice(0, 10)}.zip`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(a.href)
      setMessage(
        `已导出 ${exported} 个商品 / ${listings} 个款式${skipped ? `，${skipped} 个款式没有对应颜色的模特图已跳过` : ""}` +
          `${failedGen ? `，${failedGen} 张模特图生成失败` : ""}` +
          `${publicUrls ? (uploadFailed ? `；${uploadFailed} 张图片没能传到公网` : "；表格里的图片都是图床链接，妙手可直接读取") : ""}` +
          `${localUrls ? "；注意：还没填图床令牌，表格里的图片是本机地址，妙手读不到。请到「分机与安装」页填入聚合图床令牌后重新导出" : ""}`,
      )
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "导出失败")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        导出 TEMU 表格
      </Button>
      {open && (
        <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground text-pretty">
            按 TEMU 批量上传模板导出（产品主图 / SKU 图片 = 印花模特图，每个商品按尺码展开 SKU）。当前范围：{scope}，没有模特图的商品会跳过。
          </p>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-xs text-muted-foreground">款式（可多选，每个款式在表格里是一个商品）</legend>
            <div className="flex flex-wrap gap-2">
              {GARMENTS.map((g) => (
                <label
                  key={g.id}
                  className="flex cursor-pointer items-center gap-1.5 rounded-md border border-input px-2 py-1 text-xs has-[:checked]:border-primary has-[:checked]:bg-primary/10"
                >
                  <input type="checkbox" checked={garments.includes(g.id)} onChange={() => toggle(garments, g.id, setGarments)} />
                  {g.code ? `${g.code} ` : ""}
                  {g.name}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-xs text-muted-foreground">
              颜色（可多选；每个颜色一张对应颜色的模特主图，SKU 规格1 与之一一对应。不选则按印花深浅只导出黑/白色）
            </legend>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <label
                  key={c.name}
                  className="flex cursor-pointer items-center gap-1.5 rounded-md border border-input px-2 py-1 text-xs has-[:checked]:border-primary has-[:checked]:bg-primary/10"
                >
                  <input type="checkbox" checked={colors.includes(c.name)} onChange={() => toggle(colors, c.name, setColors)} />
                  <span aria-hidden className="size-3 rounded-full border border-border" style={{ backgroundColor: c.hex }} />
                  {c.name}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="col-span-2 md:col-span-4">
              <Field label="图片地址前缀（留空：已在「分机与安装」里填了图床令牌，或已联网验证卡密时，自动把图片传到公网，妙手可直接读取；手动填写则用你自己的公网域名）">
                <input
                  className={FIELD}
                  placeholder="https://你的域名"
                  value={form.prefix}
                  onChange={(e) => set("prefix", e.target.value)}
                />
              </Field>
            </div>
            <Field label="货币类型">
              <input className={FIELD} value={form.currency} onChange={(e) => set("currency", e.target.value)} />
            </Field>
            <Field label="SKU 售价">
              <input className={FIELD} value={form.price} onChange={(e) => set("price", e.target.value)} />
            </Field>
            <Field label="SKU 库存">
              <input className={FIELD} value={form.stock} onChange={(e) => set("stock", e.target.value)} />
            </Field>
            <Field label="SKU 尺寸 (CM)">
              <input className={FIELD} value={form.dimensions} onChange={(e) => set("dimensions", e.target.value)} />
            </Field>
            <div className="col-span-2">
              <Field label="尺码（逗号分隔）">
                <input className={FIELD} value={form.sizes} onChange={(e) => set("sizes", e.target.value)} />
              </Field>
            </div>
            <Field label="首个尺码重量 (KG)">
              <input className={FIELD} value={form.baseWeight} onChange={(e) => set("baseWeight", e.target.value)} />
            </Field>
            <Field label="每加一码增加 (KG)">
              <input className={FIELD} value={form.weightStep} onChange={(e) => set("weightStep", e.target.value)} />
            </Field>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.withImages} onChange={(e) => set("withImages", e.target.checked)} />
              同时打包模特图 / 印花图 / 原主图
            </label>
            <Button size="sm" disabled={busy || total === 0} onClick={download}>
              {busy ? "正在导出…" : "下载 zip（表格 + 图片）"}
            </Button>
            {message && (
              <span role="status" className="text-sm text-muted-foreground">
                {message}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
