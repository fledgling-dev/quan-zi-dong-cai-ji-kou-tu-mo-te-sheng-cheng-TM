"use client"

import useSWR from "swr"
import { fetcher } from "./api"
import { Button } from "@/components/ui/button"
import { COLORS, GARMENTS } from "@/lib/garments"
import { patchExport, startTemuExport, useTemuExport, type ExportForm } from "./temu-export-store"

const FIELD = "h-8 w-full rounded-md border border-input bg-background px-2 text-sm"

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      {label}
      {children}
    </label>
  )
}

// 导出任务在后台继续跑，切到别的页签时也能在顶部看到进度。
export function TemuExportStatusBar() {
  const { busy, message, progress } = useTemuExport()
  if (!busy) return null
  const percent = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : null
  return (
    <div role="status" className="flex flex-col gap-2 rounded-lg border border-border bg-card px-4 py-3 text-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="text-pretty">TEMU 导出进行中：{message ?? "准备中…"}</span>
        <span className="shrink-0 text-xs text-muted-foreground">可以切换页签，任务不会中断</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
        <div
          className={`h-full rounded-full bg-primary transition-all ${percent === null ? "w-1/3 animate-pulse" : ""}`}
          style={percent === null ? undefined : { width: `${percent}%` }}
        />
      </div>
    </div>
  )
}

export function TemuExport({ selectedIds, total }: { selectedIds: number[]; total: number }) {
  const { open, busy, message, progress, garments, colors, form } = useTemuExport()
  const {data:profileData}=useSWR<{profiles:{garment:string;name:string}[]}>("/api/garment-profiles",fetcher)
  const set = <K extends keyof ExportForm>(key: K, value: ExportForm[K]) => patchExport({ form: { ...form, [key]: value } })
  const scope = selectedIds.length > 0 ? `已选 ${selectedIds.length} 个` : `全部 ${total} 个`
  const percent = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : null

  const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

  return (
    <div className="flex flex-col gap-3">
      <Button size="sm" variant="outline" aria-expanded={open} onClick={() => patchExport({ open: !open })}>
        导出 TEMU 表格{busy ? "（进行中）" : ""}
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
                  <input
                    type="checkbox"
                    checked={garments.includes(g.id)}
                    onChange={() => patchExport({ garments: toggle(garments, g.id) })}
                  />
                  {g.code ? `${g.code} ` : ""}
                  {profileData?.profiles.find(p=>p.garment===g.id)?.name || g.name}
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
                  <input
                    type="checkbox"
                    checked={colors.includes(c.name)}
                    onChange={() => patchExport({ colors: toggle(colors, c.name) })}
                  />
                  <span aria-hidden className="size-3 rounded-full border border-border" style={{ backgroundColor: c.hex }} />
                  {c.name}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <div className="col-span-2 md:col-span-4">
              <Field label="图片地址前缀（留空：已在「API 设置 → 图床配置」里填了图床令牌，或已联网验证卡密时，自动把图片传到公网，妙手可直接读取；手动填写则用你自己的公网域名）">
                <input
                  className={FIELD}
                  placeholder="https://你的域名"
                  value={form.prefix}
                  onChange={(e) => set("prefix", e.target.value)}
                />
              </Field>
            </div>
            <Field label="产地（必填，例如：中国-福建省）"><input className={FIELD} value={form.origin} onChange={e=>set("origin",e.target.value)} placeholder="填写真实产地"/></Field>
            <Field label="是否定制品"><select className={FIELD} value={form.customProduct} onChange={e=>set("customProduct",e.target.value)}><option>否</option><option>是</option></select></Field>
            <Field label="是否敏感属性"><select className={FIELD} value={form.sensitive} onChange={e=>set("sensitive",e.target.value)}><option>否</option><option>是</option></select></Field>
            <Field label="供货价（CNY）"><input className={FIELD} value={form.price} onChange={e=>set("price",e.target.value)}/></Field>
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
          <p className="text-xs text-muted-foreground">新版模板使用人民币供货价，不含库存列；产品标题优先中文参考标题，英文标题优先新标题。请核实产地和商品属性。</p>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.reviewedOnly} onChange={(e) => set("reviewedOnly", e.target.checked)} />
              只导出筛查中已保留的对应款式和颜色
            </label>
            {form.reviewedOnly && <label className="flex items-center gap-2 text-sm">已保留图片来源
              <select className="rounded border p-1" value={form.reviewSource} onChange={e => set('reviewSource', e.target.value)}>
                <option value="all">全部来源</option><option value="local">本机生成</option><option value="sync">同步所得</option><option value="unknown">来源不明</option>
              </select>
            </label>}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.withImages} onChange={(e) => set("withImages", e.target.checked)} />
              同时打包模特图 / 印花图 / 原主图
            </label>
            <Button size="sm" disabled={busy || total === 0} onClick={() => startTemuExport(selectedIds)}>
              {busy ? "正在导出…" : "下载 zip（表格 + 图片）"}
            </Button>
            {message && (
              <span role="status" className="text-sm text-muted-foreground">
                {message}
                {busy && percent !== null ? `（${percent}%）` : ""}
              </span>
            )}
          </div>

        </div>
      )}
    </div>
  )
}
