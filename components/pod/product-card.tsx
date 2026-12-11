"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import type { BlankModel, Product } from "@/lib/db"
import { GARMENTS, garmentOf, modelColor } from "@/lib/garments"
import { call, fileUrl, LANGS } from "./api"
import { ImageLightbox, type LightboxImage } from "./image-lightbox"
import { readTargets, StyleColorPicker } from "./style-color-picker"

function parseVariants(raw: string | null): { key: string; rel: string }[] {
  try {
    const v = JSON.parse(raw ?? "{}") as Record<string, string>
    return Object.entries(v).map(([key, rel]) => ({ key, rel }))
  } catch {
    return []
  }
}

const modelLabel = (m: BlankModel) =>
  `${garmentOf(m.garment).name} · ${modelColor(m)} · ${m.side === "back" ? "背面" : "正面"}${m.name ? ` · ${m.name}` : ""} #${m.id}`

const CUT_LABEL: Record<Product["cut_status"], string> = {
  pending: "等待分机抠图",
  cutting: "分机抠图中",
  done: "已抠图",
  failed: "抠图失败",
}

function Thumb({
  src,
  label,
  checker,
  onOpen,
}: {
  src: string | null
  label: string
  checker?: boolean
  onOpen: () => void
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <button
        type="button"
        disabled={!src}
        onClick={onOpen}
        aria-label={`放大查看${label}`}
        className={`flex aspect-square items-center justify-center overflow-hidden rounded-md border border-border enabled:cursor-zoom-in enabled:hover:border-primary ${
          checker ? "bg-[repeating-conic-gradient(#e5e5e5_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]" : "bg-muted"
        }`}
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={label} className="size-full object-contain" loading="lazy" />
        ) : (
          <span className="text-xs text-muted-foreground">暂无</span>
        )}
      </button>
    </div>
  )
}

const extOf = (rel: string) => rel.split("?")[0].split(".").pop() || "png"

type VariantTitle={garmentName:string;color_scope:string;title:string;title_zh:string;keywords:string|null}
function VariantTitles({id}:{id:number}) {
 const [data,setData]=useState<{current:VariantTitle[];history:VariantTitle[]}|null>(null)
 const [error,setError]=useState("")
 return <details className="rounded border p-2 text-xs" onToggle={e=>{if(e.currentTarget.open){fetch(`/api/title-history?id=${id}`).then(async r=>{if(!r.ok)throw new Error('读取失败');setData(await r.json())}).catch(()=>setError('读取失败'))}}}><summary className="cursor-pointer">查看各款式标题及历史标题</summary>{error&&<p>{error}</p>}{data&&<div className="mt-2 space-y-2">{data.current.length===0&&<p>暂无款式标题</p>}{data.current.map((x,i)=><div key={i} className="rounded border p-2"><p>{x.garmentName} · {x.color_scope==='*'?'不指定颜色':x.color_scope}</p><p className="whitespace-pre-wrap break-words">{x.title}</p>{x.title_zh&&<p>中文：{x.title_zh}</p>}<details><summary className="cursor-pointer">本款关键词</summary><p className="whitespace-pre-wrap">{x.keywords||'旧记录未单独保存关键词'}</p></details></div>)}<details><summary className="cursor-pointer">重写前的历史标题（{data.history.length}）</summary>{data.history.length===0?<p>暂无记录；升级前未保存的历史无法自动找回。</p>:data.history.map((x,i)=><p key={i} className="mt-1 break-words">{x.garmentName} · {x.color_scope} · {x.title} {x.title_zh} {x.keywords}</p>)}</details></div>}</details>
}

export function ProductCard({
  product: p,
  models,
  selected,
  onSelect,
  onChange,
}: {
  product: Product
  models: BlankModel[]
  selected: boolean
  onSelect: (checked: boolean) => void
  onChange: () => void
}) {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [title, setTitle] = useState(p.new_title ?? "")
  const [lastSynced, setLastSynced] = useState(p.new_title ?? "")
  const [keywords, setKeywords] = useState(p.keywords ?? "")
  const [lastKeywords, setLastKeywords] = useState(p.keywords ?? "")
  const [copied, setCopied] = useState(false)
  const [zoom, setZoom] = useState<number | null>(null)
  const [multiOpen, setMultiOpen] = useState(false)
  const [remixOpen, setRemixOpen] = useState(false)
  const [remixText, setRemixText] = useState("")
  const [remixNote, setRemixNote] = useState<string | null>(null)
  const [multiIds, setMultiIds] = useState<string[]>(() => readTargets(p.target_models, models))
  const variants = parseVariants(p.model_images)

  const gallery: (LightboxImage & { rel: string; name: string })[] = [
    { rel: p.original_image, label: "原主图", name: "原主图", checker: false },
    { rel: p.print_image, label: "抠出的印花", name: "印花图", checker: true },
    { rel: p.model_image, label: "模特试穿主图", name: "模特图", checker: false },
    ...variants
      .filter((v) => v.rel !== p.model_image)
      .map((v) => {
        const [garment, color] = v.key.split(":")
        const label = `同款试穿 · ${color ?? v.key}`
        return { rel: v.rel as string | null, label, name: `试穿-${garment}-${color ?? ""}`, checker: false }
      }),
  ].flatMap((g) => (g.rel ? [{ ...g, rel: g.rel, src: fileUrl(g.rel) ?? "" }] : []))

  function openZoom(rel: string | null) {
    const i = gallery.findIndex((g) => g.rel === rel)
    if (i >= 0) setZoom(i)
  }

  // Saves the original photo, the print and the model photo together, one file each.
  function downloadAll() {
    gallery.forEach((g, i) => {
      setTimeout(() => {
        const a = document.createElement("a")
        a.href = g.src
        a.download = `${p.id}-${g.name}.${extOf(g.rel)}`
        document.body.appendChild(a)
        a.click()
        a.remove()
      }, i * 400)
    })
  }

  if ((p.keywords ?? "") !== lastKeywords) {
    setLastKeywords(p.keywords ?? "")
    setKeywords(p.keywords ?? "")
  }

  // Pick up a title generated on the server while the user is not editing.
  if ((p.new_title ?? "") !== lastSynced) {
    setLastSynced(p.new_title ?? "")
    setTitle(p.new_title ?? "")
  }

  async function run(step: string, extra: Record<string, unknown> = {}) {
    setBusy(step)
    setError(null)
    try {
      await call(`/api/products/${p.id}/run`, "POST", { step, ...extra })
    } catch (e) {
      setError(e instanceof Error ? e.message : "处理失败")
    } finally {
      setBusy(null)
      onChange()
    }
  }

  // 二创结果会单独建成一个新商品，当前这条不会被改动。
  async function remixAsNew() {
    setBusy("print-remix-new")
    setError(null)
    setRemixNote(null)
    try {
      const res = await call<{ id?: number }>(`/api/products/${p.id}/run`, "POST", {
        step: "print-remix-new",
        instruction: remixText.trim(),
      })
      setRemixNote(`已创建新商品 #${res?.id ?? ""}，在商品库最前面`)
      setRemixText("")
      setRemixOpen(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : "二创失败")
    } finally {
      setBusy(null)
      onChange()
    }
  }

  async function patch(body: Record<string, unknown>) {
    await call(`/api/products/${p.id}`, "PATCH", body)
    onChange()
  }

  const enabledModels = models.filter((m) => m.enabled || m.id === p.model_id)
  const message = error || p.pipeline_error || p.cut_error

  return (
    <article
      className={`flex flex-col gap-4 rounded-xl border bg-card p-4 ${selected ? "border-primary ring-1 ring-primary" : "border-border"}`}
    >
      <header className="flex flex-wrap items-center gap-2 text-xs">
        <input
          type="checkbox"
          checked={selected}
          onChange={(e) => onSelect(e.target.checked)}
          aria-label={`选择商品 ${p.id}`}
          className="size-4"
        />
        <span className="rounded-md bg-secondary px-2 py-1 font-medium">{p.site}</span>
        <span
          className={`rounded-md px-2 py-1 font-medium ${
            p.cut_status === "done"
              ? "bg-emerald-100 text-emerald-800"
              : p.cut_status === "failed"
                ? "bg-red-100 text-red-800"
                : "bg-amber-100 text-amber-800"
          }`}
        >
          {CUT_LABEL[p.cut_status]}
          {p.cut_by ? ` · ${p.cut_by}` : ""}
        </span>
        {p.qualified ? (
          <span className="rounded-md bg-emerald-600 px-2 py-1 font-medium text-white">已合格 · 已传图床</span>
        ) : null}
        {p.print_tone && (
          <span className="rounded-md bg-secondary px-2 py-1">
            对标主体：{p.print_tone === "black" ? "黑色 T 恤" : "白色 T 恤"}
          </span>
        )}
        <span className="ml-auto text-muted-foreground">#{p.id}</span>
      </header>

      <div className="flex gap-3">
        <Thumb src={fileUrl(p.original_image)} label="原主图" onOpen={() => openZoom(p.original_image)} />
        <Thumb src={fileUrl(p.print_image)} label="抠出的印花" checker onOpen={() => openZoom(p.print_image)} />
        <Thumb src={fileUrl(p.model_image)} label="模特试穿主图" onOpen={() => openZoom(p.model_image)} />
      </div>
      {zoom !== null && gallery[zoom] && (
        <ImageLightbox images={gallery} index={zoom} onIndex={setZoom} onClose={() => setZoom(null)} />
      )}

      {variants.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs text-muted-foreground">同款多色试穿图（{variants.length} 张）</span>
          <ul className="flex gap-2 overflow-x-auto pb-1">
            {variants.map((v) => (
              <li key={v.key} className="flex w-20 shrink-0 flex-col items-center gap-1">
                <button
                  type="button"
                  onClick={() => openZoom(v.rel)}
                  aria-label={`放大查看 ${v.key.split(":")[1] ?? v.key} 试穿图`}
                  className="w-full cursor-zoom-in overflow-hidden rounded border border-border hover:border-primary"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={fileUrl(v.rel) ?? ""} alt={v.key} loading="lazy" className="aspect-[3/4] w-full object-cover" />
                </button>
                <span className="w-full truncate text-center text-[10px] text-muted-foreground" title={v.key}>
                  {v.key.split(":")[1] ?? v.key}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-1">
        <span className="text-xs text-muted-foreground">原标题</span>
        <p className="text-sm leading-relaxed text-pretty">
          {p.source_url ? (
            <a href={p.source_url} target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">
              {p.original_title}
            </a>
          ) : (
            p.original_title
          )}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={`title-${p.id}`} className="text-xs text-muted-foreground">
            新标题（{p.title_lang || p.lang}）
          </label>
          {p.new_title_zh && <span className="break-words text-xs text-muted-foreground">中文：{p.new_title_zh}</span>}
        </div>
        <VariantTitles id={p.id}/>
        <textarea
          id={`title-${p.id}`}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => title !== (p.new_title ?? "") && patch({ new_title: title })}
          rows={3}
          placeholder="抠图完成并识别颜色后自动生成"
          className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>{title.length} 字符</span>
          {p.design_desc && <span className="truncate pl-3">识别：{p.design_desc}</span>}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={`kw-${p.id}`} className="text-xs text-muted-foreground">
            关键词（每行一个）
          </label>
          <button
            type="button"
            disabled={!keywords}
            onClick={async () => {
              await navigator.clipboard.writeText(keywords.split("\n").filter(Boolean).join(", "))
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
            className="text-xs text-muted-foreground underline-offset-2 hover:underline disabled:opacity-40"
          >
            {copied ? "已复制" : "复制"}
          </button>
        </div>
        <textarea
          id={`kw-${p.id}`}
          value={keywords}
          onChange={(e) => setKeywords(e.target.value)}
          onBlur={() => keywords !== (p.keywords ?? "") && patch({ keywords })}
          rows={3}
          placeholder="生成标题时同步产出"
          className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="flex flex-col gap-2 rounded-lg border border-dashed border-border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium">
            同款多色试穿（已选 {multiIds.length} 个款式颜色，已生成 {variants.length} 张）
          </span>
          <button
            type="button"
            aria-expanded={multiOpen}
            onClick={() => setMultiOpen((v) => !v)}
            className="text-xs text-muted-foreground underline-offset-2 hover:underline"
          >
            {multiOpen ? "收起" : "选择款式颜色"}
          </button>
        </div>
        {multiOpen && (
          <>
            <StyleColorPicker models={models} value={multiIds} onChange={setMultiIds} />
            <Button
              size="sm"
              disabled={!!busy || !p.print_image || multiIds.length === 0}
              onClick={() => run("models", { targets: multiIds })}
            >
              {busy === "models" ? "合成中…" : `按所选 ${multiIds.length} 个款式颜色各生成一张试穿图`}
            </Button>
          </>
        )}
      </div>

      {message && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-800">
          {message}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label="标题语种"
          value={p.lang}
          onChange={(e) => patch({ lang: e.target.value })}
          className="h-8 rounded-md border border-input bg-background px-2 text-sm"
        >
          {LANGS.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <select
          aria-label="对标主体颜色"
          value={p.print_tone ?? ""}
          onChange={(e) => e.target.value && patch({ print_tone: e.target.value })}
          className="h-8 rounded-md border border-input bg-background px-2 text-sm"
        >
          <option value="">颜色未识别</option>
          <option value="black">黑 T 恤</option>
          <option value="white">白 T 恤</option>
        </select>
        <select
          aria-label="指定模特"
          value={p.model_id ?? ""}
          disabled={!!busy}
          onChange={async (e) => {
            const id = e.target.value ? Number(e.target.value) : null
            await patch({ model_id: id })
            // 选了具体模特就立刻用它的款式和颜色把印花穿上去，作为产品主图
            if (id) run("model", { modelId: id })
          }}
          className="h-8 max-w-64 rounded-md border border-input bg-background px-2 text-sm"
        >
          <option value="">模特：自动（按印花黑/白判断）</option>
          {GARMENTS.map((g) => {
            const list = enabledModels.filter((m) => m.garment === g.id)
            if (!list.length) return null
            return (
              <optgroup key={g.id} label={g.name}>
                {list.map((m) => (
                  <option key={m.id} value={m.id}>
                    {modelLabel(m)}
                  </option>
                ))}
              </optgroup>
            )
          })}
        </select>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" disabled={!!busy} onClick={() => run("recut")}>
          重新抠图
        </Button>
        <Button size="sm" variant="outline" disabled={!!busy || !p.print_image} onClick={() => run("tone")}>
          {busy === "tone" ? "识别中…" : "识别黑/白"}
        </Button>
        <Button size="sm" variant="outline" disabled={!!busy || !p.print_image} onClick={() => run("title", { lang: p.lang })}>
          {busy === "title" ? "生成中…" : "生成标题"}
        </Button>

        <Button size="sm" variant="outline" disabled={!!busy || !p.print_image} onClick={() => run("model", { modelId: p.model_id })}>
          {busy === "model" ? "合成中…" : "生成模特图"}
        </Button>
        <Button size="sm" disabled={!!busy || !p.print_image} onClick={() => run("all", { lang: p.lang, modelId: p.model_id })}>
          {busy === "all" ? "处理中…" : "全部重跑"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!!busy || !p.print_image}
          title="印花被裁掉或不完整时，让谷歌图片模型按原图补全修复"
          onClick={() => run("print-repair")}
        >
          {busy === "print-repair" ? "AI 修复中…" : "AI 修复印花"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!!busy || !p.print_image}
          title="让谷歌图片模型以这个印花为灵感重绘，结果单独建成一个新商品，不改动当前这条"
          aria-expanded={remixOpen}
          onClick={() => setRemixOpen((v) => !v)}
        >
          {busy === "print-remix-new" ? "AI 二创中…" : "AI 二次创作"}
        </Button>
        <Button
          size="sm"
          variant={p.qualified ? "secondary" : "default"}
          disabled={!!busy || !p.original_image || (!p.model_image && variants.length === 0)}
          title="确认原主图、印花和模特试穿图都合格后，把它们上传到图床"
          onClick={() => run("qualify")}
        >
          {busy === "qualify" ? "上传图床中…" : p.qualified ? "已合格并上传图床（重新上传）" : "合格，上传图床"}
        </Button>
        <Button size="sm" variant="ghost" disabled={gallery.length === 0} onClick={downloadAll}>
          一键下载（{gallery.length}）
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="ml-auto text-destructive"
          disabled={!!busy}
          onClick={async () => {
            if (!confirm("将这条商品移到垃圾箱？")) return
            await call(`/api/products/${p.id}`, "DELETE")
            onChange()
          }}
        >
          移到垃圾箱
        </Button>
      </div>

      {remixOpen && (
        <div className="flex flex-col gap-2 rounded-lg border border-border bg-muted/40 p-3">
          <label htmlFor={`remix-${p.id}`} className="text-xs font-medium">
            二创要求（可不填，不填就按原印花风格自由重绘）
          </label>
          <textarea
            id={`remix-${p.id}`}
            value={remixText}
            onChange={(e) => setRemixText(e.target.value)}
            disabled={!!busy}
            rows={2}
            placeholder="例如：换成复古海报风，主色改成红蓝，文字改成 CHAMPION 88"
            className="resize-y rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <div className="flex items-center gap-2">
            <Button size="sm" disabled={!!busy} onClick={remixAsNew}>
              {busy === "print-remix-new" ? "AI 二创中，请稍候…" : "生成为新商品"}
            </Button>
            <Button size="sm" variant="ghost" disabled={!!busy} onClick={() => setRemixOpen(false)}>
              取消
            </Button>
          </div>
        </div>
      )}
      {remixNote && (
        <p role="status" className="text-xs text-muted-foreground">
          {remixNote}
        </p>
      )}
    </article>
  )
}
