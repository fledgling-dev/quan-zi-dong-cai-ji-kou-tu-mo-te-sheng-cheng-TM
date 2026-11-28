"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"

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

  async function download() {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch("/api/export/temu", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ids: selectedIds,
          ...form,
          baseWeight: Number(form.baseWeight),
          weightStep: Number(form.weightStep),
        }),
      })
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string }
        throw new Error(data.error || "导出失败")
      }
      const exported = res.headers.get("x-exported")
      const skipped = Number(res.headers.get("x-skipped") || 0)
      const blob = await res.blob()
      const a = document.createElement("a")
      a.href = URL.createObjectURL(blob)
      a.download = `temu-upload-${new Date().toISOString().slice(0, 10)}.zip`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(a.href)
      setMessage(`已导出 ${exported} 个商品${skipped ? `，跳过 ${skipped} 个没有模特图的商品` : ""}`)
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
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="col-span-2 md:col-span-4">
              <Field label="图片地址前缀（TEMU 需要能访问到图片的公网地址；留空则使用当前访问地址）">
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
