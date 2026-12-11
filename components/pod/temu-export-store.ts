"use client"
import { useSyncExternalStore } from "react"
import { reviewSaveProblem } from "./review-save-guard"
export type ExportForm = {
  prefix: string
  origin: string
  customProduct: string
  sensitive: string
  currency: string
  price: string
  stock: string
  sizes: string
  dimensions: string
  baseWeight: string
  weightStep: string
  withImages: boolean
  reviewedOnly: boolean
  reviewSource: string
}
export type ExportState = {
  open: boolean
  busy: boolean
  message: string | null
  progress: { done: number; total: number } | null
  garments: string[]
  colors: string[]
  form: ExportForm
}
const INITIAL: ExportState = {
  open: false,
  busy: false,
  message: null,
  progress: null,
  garments: ["tee"],
  colors: [],
  form: {
    prefix: "",
    origin: "中国-福建省",
    customProduct: "否",
    sensitive: "否",
    currency: "CNY",
    price: "22",
    stock: "1000",
    sizes: "S,M,L,XL,XXL",
    dimensions: "35*25*1",
    baseWeight: "0.185",
    weightStep: "0.01",
    withImages: true,
    reviewedOnly: false,
    reviewSource: 'all',
  },
}
// 状态放在模块里而不是组件里：切到别的页签、组件被卸载后，导出任务照常跑完，切回来还能看到进度。
let state: ExportState = INITIAL
const listeners = new Set<() => void>()
function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}
export function patchExport(patch: Partial<ExportState>) {
  state = { ...state, ...patch }
  for (const fn of listeners) fn()
}
export function useTemuExport() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => INITIAL,
  )
}
async function runPool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  let next = 0
  const worker = async () => {
    for (let i = next++; i < items.length; i = next++) await fn(items[i])
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
}
function exportBody(selectedIds: number[], extra: Record<string, unknown> = {}) {
  const { garments, colors, form } = state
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
type PrepareJob = { id: number; garment: string; color: string }
// 同一个「款式:颜色」第一次可能要生成空白模特，先各跑一个再并行跑其余，避免重复生成。
async function prepareImages(selectedIds: number[]) {
  const { garments, colors } = state
  if (state.form.reviewedOnly) return 0
  if (colors.length === 0) return 0
  const ids =
    selectedIds.length > 0
      ? selectedIds
      : await fetch("/api/products?size=1&ids=1")
          .then((r) => r.json())
          .then((d: { allIds?: number[] }) => d.allIds ?? [])
  const jobs: PrepareJob[] = ids.flatMap((id) => garments.flatMap((g) => colors.map((c) => ({ id, garment: g, color: c }))))
  const seen = new Set<string>()
  const first: PrepareJob[] = []
  const rest: PrepareJob[] = []
  for (const j of jobs) {
    const key = `${j.garment}:${j.color}`
    ;(seen.has(key) ? rest : first).push(j)
    seen.add(key)
  }
  let done = 0
  let failed = 0
  const run = async (job: PrepareJob) => {
    const res = await fetch("/api/export/temu/prepare", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(job),
    })
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean }
    if (!data.ok) failed++
    done++
    patchExport({
      message: `正在生成对应颜色的模特图 ${done}/${jobs.length}（已有的会直接复用）…`,
      progress: { done, total: jobs.length },
    })
  }
  patchExport({ message: `正在生成对应颜色的模特图 0/${jobs.length}（已有的会直接复用）…`, progress: { done: 0, total: jobs.length } })
  await runPool(first, 3, run)
  await runPool(rest, 4, run)
  return failed
}
// 先问服务器哪些图还没传图床，分批并行上传并显示进度；传完后导出时全是现成链接，几秒就能打包。
async function uploadPending(selectedIds: number[]) {
  const plan = await fetch("/api/export/temu", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: exportBody(selectedIds, { plan: true }),
  })
    .then((r) => r.json())
    .catch(() => ({}) as { pending?: string[] })
  const pending: string[] = Array.isArray(plan.pending) ? plan.pending : []
  if (pending.length === 0) return
  const batches: string[][] = []
  for (let i = 0; i < pending.length; i += 8) batches.push(pending.slice(i, i + 8))
  let done = 0
  const label = () => `正在上传图片到图床 ${done}/${pending.length}（已传过的不会重复上传）…`
  patchExport({ message: label(), progress: { done: 0, total: pending.length } })
  await runPool(batches, 3, async (batch) => {
    const res = await fetch("/api/export/temu/publish", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ rels: batch }),
    })
    const data = (await res.json().catch(() => ({}))) as { failed?: { reason: string }[] }
    done += batch.length - (data.failed?.length ?? batch.length)
    patchExport({ message: label(), progress: { done, total: pending.length } })
  })
}
function warnBeforeLeave(e: BeforeUnloadEvent) {
  e.preventDefault()
}
export async function startTemuExport(selectedIds: number[]) {
  if (state.busy) return
  if (!state.form.origin.trim()) { patchExport({message:'请先填写真实产地，例如：中国-福建省'}); return }
  if (state.form.sensitive === '是') { patchExport({message:'敏感属性详细字段暂未配置，请在妙手中处理'}); return }
  if (state.form.reviewedOnly && !state.colors.length) { patchExport({message:'导出已筛查商品时，请明确选择筛查过的颜色'}); return }
  if (state.form.reviewedOnly && reviewSaveProblem()) { patchExport({ message: reviewSaveProblem() }); return }
  patchExport({ busy: true, message: null, progress: null })
  window.addEventListener("beforeunload", warnBeforeLeave)
  try {
    const failedGen = await prepareImages(selectedIds)
    await uploadPending(selectedIds)
    patchExport({ message: "正在打包表格和图片…", progress: null })
    const res = await fetch("/api/export/temu", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: exportBody(selectedIds),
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
    patchExport({
      message:
        `已导出 ${exported} 个商品 / ${listings} 个款式${skipped ? `，${skipped} 个款式没有对应颜色的模特图已跳过` : ""}` +
        `${failedGen ? `，${failedGen} 张模特图生成失败` : ""}` +
        `${publicUrls ? (uploadFailed ? `；${uploadFailed} 张图片没能传到公网` : "；表格里的图片都是图床链接，妙手可直接读取") : ""}` +
        `${localUrls ? "；注意：还没填图床令牌，表格里的图片是本机地址，妙手读不到。请到「API 设置 → 图床配置」页填入聚合图床令牌后重新导出" : ""}`,
    })
  } catch (e) {
    patchExport({ message: e instanceof Error ? e.message : "导出失败" })
  } finally {
    window.removeEventListener("beforeunload", warnBeforeLeave)
    patchExport({ busy: false, progress: null })
  }
}
