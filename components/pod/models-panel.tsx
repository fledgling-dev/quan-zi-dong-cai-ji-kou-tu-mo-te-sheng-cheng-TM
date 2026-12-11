"use client"

import { useEffect, useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { MODEL_ATTRIBUTE_FIELDS, parseModelAttributes, type ModelAttributes } from "@/lib/model-attributes"
import type { BlankModel, Product } from "@/lib/db"
import { COLORS, GARMENTS, garmentOf, modelColor } from "@/lib/garments"
import { call, fileUrl, useCustomGarments } from "./api"
import { CustomGarmentForm } from "./custom-garment-form"

const inputCls = "h-8 w-full rounded-md border border-input bg-background px-2 text-xs"

function AttributeField({ label, options, value, onChange }: { label: string; options: readonly string[]; value: string; onChange: (v: string) => void }) {
  const [custom, setCustom] = useState(!!value && !options.includes(value))
  return <label className="flex min-w-0 flex-col gap-1 text-xs">{label}
    <select className={inputCls} value={custom ? "__custom" : value} onChange={(e) => { const v = e.target.value; setCustom(v === "__custom"); onChange(v === "__custom" ? "" : v) }}>
      <option value="">未填写</option>{options.map((o) => <option key={o} value={o}>{o}</option>)}<option value="__custom">自定义…</option>
    </select>
    {custom && <input className={inputCls} aria-label={`${label}自定义`} value={value} maxLength={120} placeholder="请输入已确认的属性" onChange={(e) => onChange(e.target.value)} />}
  </label>
}
function MultiAttributeField({ label, options, value, onChange }: { label: string; options: readonly string[]; value: string; onChange: (v: string) => void }) {
  const values = value.split("、").map(v => v.trim()).filter(Boolean)
  const [custom, setCustom] = useState(() => values.filter(v => !options.includes(v)).join("、"))
  return <fieldset className="col-span-2 rounded border p-2 text-xs"><legend>{label}（可多选）</legend><div className="flex flex-wrap gap-2">{options.map(option => <label key={option}><input type="checkbox" checked={values.includes(option)} onChange={e => onChange((e.target.checked ? [...values, option] : values.filter(v => v !== option)).join("、"))} /> {option}</label>)}</div><input className={`${inputCls} mt-1`} aria-label={`${label}自定义`} placeholder="自定义，多个用顿号分隔" value={custom} onChange={e => { setCustom(e.target.value); onChange([...values.filter(v => options.includes(v)), ...e.target.value.split(/[、,，]/)].map(v => v.trim()).filter(Boolean).join("、")) }} /></fieldset>
}
function AttributeFields({ value, onChange }: { value: ModelAttributes; onChange: (v: ModelAttributes) => void }) {
  return <div className="grid grid-cols-2 gap-2 md:grid-cols-3">{MODEL_ATTRIBUTE_FIELDS.map((f) => ["occasion", "feature", "finish", "style", "season"].includes(f.key) ? <MultiAttributeField key={f.key} label={f.label} options={f.options} value={value[f.key] || ""} onChange={(v) => onChange({ ...value, [f.key]: v })} /> : <AttributeField key={f.key} label={f.label} options={f.options} value={value[f.key] || ""} onChange={(v) => onChange({ ...value, [f.key]: v })} />)}</div>
}

type GarmentProfile = {garment:string;name:string;attributes:string}
function GarmentProfileEditor({garment, profiles, onSaved}: {garment:string;profiles:GarmentProfile[];onSaved:()=>void}) {
  const old=profiles.find(p=>p.garment===garment)
  const [name,setName]=useState(old?.name || garmentOf(garment).name)
  const [attrs,setAttrs]=useState<ModelAttributes>(()=>parseModelAttributes(old?.attributes))
  const [status,setStatus]=useState("")
  useEffect(()=>{setName(old?.name||garmentOf(garment).name);setAttrs(parseModelAttributes(old?.attributes));setStatus("")},[garment,old?.name,old?.attributes])
  return <details className="rounded-xl border border-border bg-card p-3"><summary className="cursor-pointer font-medium">服装款式信息：{old?.name||garmentOf(garment).name}</summary><p className="my-2 text-xs text-muted-foreground">共同属性对本款式的模特生效；模特卡片中单独填写的属性优先。名称只标记现有款式，不会更改已生成图片或历史编码。旧分类如果曾选错，请勿直接把整类都当作水洗款。</p><label className="block text-xs">款式名称<input className={inputCls} value={name} onChange={e=>setName(e.target.value)} /></label><div className="my-2 text-xs">旧款式关联：{garmentOf(garment).name} · {garmentOf(garment).dual ? "双面印花" : "单面印花"}</div><AttributeFields value={attrs} onChange={setAttrs}/><Button className="mt-2" size="sm" onClick={async()=>{try{await call('/api/garment-profiles','PUT',{garment,name,attributes:attrs});setStatus('已保存');onSaved()}catch(e){setStatus(e instanceof Error?e.message:'保存失败')}}}>保存款式信息</Button><span role="status" className="ml-2 text-xs">{status}</span></details>
}

function ModelItem({ m, previewProduct, onChange, profiles }: { m: BlankModel; previewProduct: number | null; onChange: () => void; profiles:GarmentProfile[] }) {
  const [px, setPx] = useState(m.px)
  const [py, setPy] = useState(m.py)
  const [pw, setPw] = useState(m.pw)
  const dual = garmentOf(m.garment).dual
  const dualDefault = dual?.[m.side === "back" ? "back" : "front"]
  const [dpx, setDpx] = useState(m.dpx ?? dualDefault?.px ?? 0.5)
  const [dpy, setDpy] = useState(m.dpy ?? dualDefault?.py ?? 0.3)
  const [dpw, setDpw] = useState(m.dpw ?? dualDefault?.pw ?? 0.3)
  const [name, setName] = useState(m.name)
  const [note, setNote] = useState(m.note)
  const [attributes, setAttributes] = useState<ModelAttributes>(() => parseModelAttributes(m.title_attributes))
  const [attributeMessage, setAttributeMessage] = useState("")
  const [tryOn, setTryOn] = useState<string | null>(null)
  const [settling, setSettling] = useState(false)
  const [saved, setSaved] = useState(false)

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
          body: JSON.stringify({ modelId: m.id, productId: previewProduct, px, py, pw, ...(dual ? { dpx, dpy, dpw } : {}) }),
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
  }, [previewProduct, m.id, px, py, pw, dual, dpx, dpy, dpw])

  const patch = (body: Record<string, unknown>) => call("/api/models", "PATCH", { id: m.id, ...body }).then(onChange)
  const savePos = () => patch({ px, py, pw })
  const saveDual = () => patch({ dpx, dpy, dpw })
  const toneLabel = `${modelColor(m)}${profiles.find(p=>p.garment===m.garment)?.name || garmentOf(m.garment).name}${m.side === "back" ? "背面" : "正面"}`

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
      <p className="flex items-center justify-between gap-2 text-sm font-medium">
        <span className="min-w-0 truncate">{toneLabel}</span>
        <span className="shrink-0 text-xs font-normal text-muted-foreground">{dual ? "双面印花" : "单面印花"} · #{m.id}</span>
      </p>
      <input aria-label="模特名称" className={inputCls} placeholder={`#${m.id} 名称（可选）`} value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name !== m.name && patch({ name })} />
      <input aria-label="备注" className={inputCls} placeholder="备注，例如：胸肌款 / 站姿正" value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== m.note && patch({ note })} />
      <div className="flex items-center justify-between gap-2 text-xs">
        <select
          aria-label="款式"
          className="h-8 min-w-0 flex-1 rounded-md border border-input bg-background px-1 text-xs"
          value={m.garment}
          onChange={(e) => patch({ garment: e.target.value })}
        >
          {GARMENTS.map((g) => (
            <option key={g.id} value={g.id}>
              {profiles.find(p=>p.garment===g.id)?.name || g.name}
            </option>
          ))}
        </select>
        <select
          aria-label="衣服颜色"
          className="h-8 rounded-md border border-input bg-background px-1 text-xs"
          value={modelColor(m)}
          onChange={(e) => patch({ color: e.target.value })}
        >
          {COLORS.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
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
      <p className="text-xs text-muted-foreground">修改这里的关联只影响此模特，已有商品试穿图仍保留原款式记录。</p>
      <details className="rounded-md border border-border p-2">
        <summary className="cursor-pointer text-xs font-medium">标题用的服装属性 · {Object.keys(parseModelAttributes(m.title_attributes)).length} 项已填写</summary>
        <p className="my-2 text-xs text-muted-foreground">请尽量完整填写已确认的商品信息，以便生成更贴近商品的标题；不确定可留空。基础颜色和旧款式仍用于图片匹配；标题是否写颜色可在标题库选择。</p>
        <AttributeFields value={attributes} onChange={setAttributes} />
        <Button size="sm" variant="outline" className="mt-2" onClick={async () => { try { await patch({ title_attributes: attributes }); setAttributeMessage("已保存") } catch { setAttributeMessage("保存失败，请重试") } }}>{attributeMessage || "保存服装属性"}</Button>
      </details>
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
      {dual && (
        <fieldset className="flex flex-col gap-2 rounded-md border border-dashed border-border p-2">
          <legend className="px-1 text-xs font-medium">双面款印花位置（{m.side === "back" ? "背面大图" : "正面小圆图"}）</legend>
          {(
            [
              ["水平位置", dpx, setDpx, 0.2, 0.8],
              ["印花顶部", dpy, setDpy, 0.05, 0.7],
              ["印花宽度", dpw, setDpw, 0.05, 0.7],
            ] as const
          ).map(([label, value, set, min, max]) => (
            <label key={label} className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="w-14 shrink-0">{label}</span>
              <input type="range" min={min} max={max} step={0.005} value={value} onChange={(e) => set(Number(e.target.value))} onPointerUp={saveDual} onKeyUp={saveDual} className="w-full" />
            </label>
          ))}
          <Button size="sm" variant="ghost" className="self-start" disabled={m.dpx == null && m.dpy == null && m.dpw == null} onClick={() => patch({ resetDual: true })}>
            恢复双面默认位置
          </Button>
        </fieldset>
      )}
      <Button
        size="sm"
        variant="outline"
        disabled={!previewProduct || settling}
        title={previewProduct ? "用当前试穿预览的印花生成身穿此款的图，并设为该商品的模特主图" : "先在右上角选一个「试穿预览」商品"}
        onClick={async () => {
          if (!previewProduct) return
          setSettling(true)
          try {
            await call(`/api/products/${previewProduct}/run`, "POST", { step: "model", modelId: m.id })
            setSaved(true)
            setTimeout(() => setSaved(false), 2500)
            onChange()
          } finally {
            setSettling(false)
          }
        }}
      >
        {settling ? "生成中…" : saved ? "已设为商品 #" + previewProduct + " 主图" : "用此款生成商品主图"}
      </Button>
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

export function ModelsPanel({ models, products, onChange, openApi }: {openApi:()=>void; models: BlankModel[]; products: Product[]; onChange: () => void }) {
  const { custom, refresh: refreshGarments } = useCustomGarments()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [garmentFilter, setGarmentFilter] = useState("all")
  const [colorFilter, setColorFilter] = useState("all")
  const [genGarment, setGenGarment] = useState("tee")
  const [genColor, setGenColor] = useState("黑色")
  const [genGender, setGenGender] = useState<"male" | "female">("male")
  const [sideFilter, setSideFilter] = useState<"all" | "front" | "back">("all")
  const [profiles,setProfiles]=useState<GarmentProfile[]>([])
  const refreshProfiles=()=>{void fetch("/api/garment-profiles").then(r=>r.json()).then(d=>setProfiles(d.profiles||[]))}
  useEffect(()=>{refreshProfiles()},[])
  const [uploadAttributes, setUploadAttributes] = useState<ModelAttributes>({})
  const [uploadColor, setUploadColor] = useState("auto")
  const [uploadSide, setUploadSide] = useState<"front" | "back">("front")
  const [previewProduct, setPreviewProduct] = useState<number | null>(null)
  const uploadInput = useRef<HTMLInputElement>(null)
  const importInput = useRef<HTMLInputElement>(null)

  const withPrint = products.filter((p) => p.print_image).slice(0, 40)
  const shown = models.filter((m) => (garmentFilter === "all" || m.garment === garmentFilter) && (colorFilter === "all" || modelColor(m) === colorFilter) && (sideFilter === "all" || m.side === sideFilter))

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

  const generate = (side: "front" | "back") =>
    run(`gen-${side}`, async () => {
      await call("/api/models", "POST", { garment: genGarment, color: genColor, side, gender: genGender })
      setGarmentFilter(genGarment)
      setColorFilter(genColor)
      setSideFilter("all")
      return `已生成：${genGender === "female" ? "女" : "男"}模特 · ${garmentOf(genGarment).name} · ${genColor} · ${side === "back" ? "背面" : "正面"}（只生成上半身）`
    })

  const upload = (files: FileList) =>
    run("upload", async () => {
      const form = new FormData()
      form.set("garment", genGarment)
      form.set("color", uploadColor)
      form.set("side", uploadSide)
      form.set("title_attributes", JSON.stringify(uploadAttributes))
      Array.from(files).forEach((f) => form.append("files", f))
      const res = await fetch("/api/models/upload", { method: "POST", body: form })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "上传失败")
      const skipped = data.skipped ? `，${data.skipped} 张已存在已跳过` : ""
      return `已添加 ${data.added.length} 个模特${skipped}，已自动传到图床${data.added.length ? "，请逐个调整印花落点" : ""}`
    })

  const dedupe = () =>
    run("dedupe", async () => {
      const res = await fetch("/api/dedupe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ scope: "models" }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || "去重失败")
      return data.models ? `已清理 ${data.models} 个重复模特` : "没有发现重复的模特"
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
      <p className="text-xs text-muted-foreground">AI 服务及密钥可在“AI 服务设置”中管理。</p>
      <p className="max-w-3xl text-sm text-muted-foreground text-pretty">
        模特库里放不带印花的空白衣服模特，按「款式 + 颜色 + 正反面」分类。每个商品抠出印花后，会按款式和颜色自动选一个「参与自动选用」的模特合成上身图。可以让 AI 生成，也可以上传自己的模特照片；上传后拖动滑块把印花落点对准胸前，选一个商品就能实时试穿。
      </p>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
        <select aria-label="款式" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={genGarment} onChange={(e) => setGenGarment(e.target.value)}>
          {GARMENTS.map((g) => (
            <option key={g.id} value={g.id}>
              {g.code ? `${g.code} ` : ""}
              {profiles.find(p=>p.garment===g.id)?.name || g.name}
            </option>
          ))}
        </select>
        <select aria-label="AI 生成的颜色" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={genColor} onChange={(e) => setGenColor(e.target.value)}>
          {COLORS.map((c) => (
            <option key={c.name} value={c.name}>
              生成：{c.name}
            </option>
          ))}
        </select>
        <select aria-label="AI 生成的模特性别" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={genGender} onChange={(e) => setGenGender(e.target.value as typeof genGender)}>
          <option value="male">男模特</option>
          <option value="female">女模特</option>
        </select>
        {(
          [
            ["front", "AI 生成正面", true],
            ["back", "AI 生成背面", false],
          ] as const
        ).map(([side, label, primary]) => (
          <Button key={side} variant={primary ? "default" : "outline"} disabled={!!busy || (side === "back" && !garmentOf(genGarment).sides.includes("back"))} onClick={() => generate(side)}>
            {busy === `gen-${side}` ? "生成中（约 30 秒）…" : label}
          </Button>
        ))}
        <span className="mx-1 h-6 w-px bg-border" aria-hidden="true" />
        <select aria-label="上传的模特衣服颜色" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={uploadColor} onChange={(e) => setUploadColor(e.target.value)}>
          <option value="auto">上传：自动判断深浅</option>
          {COLORS.map((c) => (
            <option key={c.name} value={c.name}>
              上传：都是{c.name}
            </option>
          ))}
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
        <Button variant="ghost" disabled={!!busy || models.length === 0} onClick={dedupe}>
          {busy === "dedupe" ? "清理中…" : "清理重复模特"}
        </Button>
        <Button variant="ghost" disabled={models.length === 0} onClick={() => (window.location.href = "/api/models/export")}>
          导出模特库
        </Button>
      </div>

      <details className="rounded-xl border border-border bg-card p-3">
        <summary className="cursor-pointer text-sm font-medium">上传前填写服装属性（本次上传的所有图片共用）</summary>
        <p className="my-2 text-xs text-muted-foreground">请尽量完整填写已确认的信息，未知可留空；可从下拉框选择或自定义，旧模特可在各自卡片中补充。款式、颜色和正反面请在上方选择。</p>
        <AttributeFields value={uploadAttributes} onChange={setUploadAttributes} />
      </details>
      <CustomGarmentForm custom={custom} onChanged={() => refreshGarments()} onCreated={setGenGarment} />
      <Button variant="outline" onClick={openApi}>API 设置 · 选择模特接口 →</Button>
      <GarmentProfileEditor garment={genGarment} profiles={profiles} onSaved={refreshProfiles} />

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <select aria-label="按款式筛选" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={garmentFilter} onChange={(e) => setGarmentFilter(e.target.value)}>
          <option value="all">全部款式 {models.length}</option>
          {GARMENTS.map((g) => (
            <option key={g.id} value={g.id}>
              {profiles.find(p=>p.garment===g.id)?.name || g.name} {models.filter((m) => m.garment === g.id).length}
            </option>
          ))}
        </select>
        <select aria-label="按颜色筛选" className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={colorFilter} onChange={(e) => setColorFilter(e.target.value)}>
          <option value="all">全部颜色</option>
          {COLORS.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name} {models.filter((m) => modelColor(m) === c.name).length}
            </option>
          ))}
        </select>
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
        <p className="rounded-xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">还没有符合条件的模特：选好款式和颜色后点上面的「AI 生成」，或上传自己的模特图（导出表格时缺的颜色也会自动生成）。</p>
      ) : (
        <div className="space-y-5">{[...new Set(shown.map(m=>m.garment))].map(gid=><section key={gid}><h3 className="mb-2 text-sm font-semibold">{profiles.find(p=>p.garment===gid)?.name || garmentOf(gid).name} · {shown.filter(m=>m.garment===gid).length} 张模特图</h3><div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">{shown.filter(m=>m.garment===gid).map(m=><ModelItem key={`${m.id}-${m.px}-${m.py}-${m.pw}-${m.dpx}-${m.dpy}-${m.dpw}-${m.garment}-${m.color}-${m.side}-${m.enabled}`} m={m} previewProduct={previewProduct} onChange={onChange} profiles={profiles}/>)}</div></section>)}</div>
      )}
    </section>
  )
}
