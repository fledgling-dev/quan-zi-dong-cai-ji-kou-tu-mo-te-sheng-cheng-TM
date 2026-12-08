"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import useSWR, { mutate as mutateGlobal } from "swr"
import { Button } from "@/components/ui/button"
import type { EngineHealth, MattingPrefs } from "@/lib/engine"
import { call, fetcher } from "./api"

type Config = {
  hasGoogleKey: boolean
  googleKeyTail: string
  proxy: string
  prefs: MattingPrefs
  engineUrl: string
  builtin: boolean
  engine: EngineHealth
}

type Item = {
  id: number
  file: File
  origUrl: string
  status: "wait" | "work" | "done" | "fail"
  blob?: Blob
  resultUrl?: string
  method?: string
  confidence?: number
  shirt?: string
  message?: string
  seconds?: number
  cost?: number
  error?: string
  saved?: boolean
}

const checker: React.CSSProperties = {
  backgroundImage: "conic-gradient(#e5e7eb 25%, #fff 0 50%, #e5e7eb 0 75%, #fff 0)",
  backgroundSize: "16px 16px",
}

const inputCls = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
let nextId = 1

function toQuery(p: MattingPrefs) {
  return new URLSearchParams({
    mode: p.mode,
    shirt: p.shirt,
    sensitivity: String(p.sensitivity),
    feather: String(p.feather),
    keepAll: p.keepAll ? "1" : "0",
    keepSmall: p.keepSmall ? "1" : "0",
    knockout: p.knockout ? "1" : "0",
    complete: p.complete ? "1" : "0",
    threshold: String(p.threshold),
    size: p.size,
    longSide: String(p.longSide),
    canvas: p.canvas,
    align: p.align,
    padding: String(p.padding),
  }).toString()
}

function EngineBanner({ cfg }: { cfg: Config }) {
  const e = cfg.engine
  if (!e.online) {
    return (
      <p role="status" className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        抠图引擎未就绪：{e.error}
        {!cfg.builtin && "。网页版没有内置引擎，请使用 Windows 桌面版，或在本机运行 python sub_machine.py --serve 3211 后在下方「引擎与 Google AI」填入地址。"}
      </p>
    )
  }
  const light = e.model === "u2netp.onnx"
  return (
    <p role="status" className="rounded-lg border border-border bg-secondary/60 px-4 py-3 text-sm text-muted-foreground">
      引擎在线 · 当前模型 {e.model}
      {light && e.upgrade === "downloading" && "（轻量版，正在后台下载完整 U2-Net，约 170MB，完成后自动切换）"}
      {light && e.upgrade === "failed" && `（轻量版；完整模型下载失败：${e.upgradeError}。模型下载走本机网络，可稍后重试）`}
      {light && (!e.upgrade || e.upgrade === "idle") && "（轻量版，精度略低）"}
      {!light && "（完整版）"} · Google AI {cfg.hasGoogleKey ? `已开通（…${cfg.googleKeyTail}）` : "未填 Key，仅本地抠图"}
    </p>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      <span>{label}</span>
      {children}
    </label>
  )
}

export function MattingTool({ onSaved }: { onSaved: () => void }) {
  const { data: cfg, mutate: mutateCfg } = useSWR<Config>("/api/matting/config", fetcher, {
    refreshInterval: (d) => (d?.engine.online && d.engine.upgrade !== "downloading" ? 15000 : 3000),
  })
  const [prefs, setPrefs] = useState<MattingPrefs | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [running, setRunning] = useState(false)
  const [drag, setDrag] = useState(false)
  const [googleKey, setGoogleKey] = useState("")
  const [proxy, setProxy] = useState<string | null>(null)
  const [engineUrl, setEngineUrl] = useState<string | null>(null)
  const [note, setNote] = useState("")
  const stop = useRef(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const loaded = useRef(false)

  useEffect(() => {
    if (cfg && !prefs) setPrefs(cfg.prefs)
  }, [cfg, prefs])

  useEffect(() => {
    if (!prefs) return
    if (!loaded.current) {
      loaded.current = true
      return
    }
    const t = setTimeout(() => call("/api/matting/config", "PUT", { prefs }).catch(() => {}), 500)
    return () => clearTimeout(t)
  }, [prefs])

  const patch = (p: Partial<MattingPrefs>) => setPrefs((cur) => (cur ? { ...cur, ...p } : cur))

  const addFiles = useCallback((files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => f.type.startsWith("image/"))
    setItems((cur) => [
      ...list.map((file) => ({ id: nextId++, file, origUrl: URL.createObjectURL(file), status: "wait" as const })),
      ...cur,
    ])
  }, [])

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      if (e.clipboardData?.files.length) addFiles(e.clipboardData.files)
    }
    window.addEventListener("paste", onPaste)
    return () => window.removeEventListener("paste", onPaste)
  }, [addFiles])

  const update = (id: number, p: Partial<Item>) => setItems((cur) => cur.map((i) => (i.id === id ? { ...i, ...p } : i)))

  async function processOne(item: Item, p: MattingPrefs) {
    update(item.id, { status: "work", error: undefined })
    try {
      const res = await fetch(`/api/matting?${toQuery(p)}`, { method: "POST", body: item.file })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || `抠图失败 ${res.status}`)
      }
      const blob = await res.blob()
      update(item.id, {
        status: "done",
        blob,
        resultUrl: URL.createObjectURL(blob),
        method: decodeURIComponent(res.headers.get("x-method") || ""),
        confidence: Number(res.headers.get("x-confidence") || 0),
        shirt: res.headers.get("x-shirt") || "",
        message: decodeURIComponent(res.headers.get("x-message") || ""),
        seconds: Number(res.headers.get("x-seconds") || 0),
        cost: Number(res.headers.get("x-cost") || 0),
      })
      void mutateGlobal("/api/ai/providers")
    } catch (e) {
      update(item.id, { status: "fail", error: e instanceof Error ? e.message : "抠图失败" })
    }
  }

  async function run(only?: number) {
    if (!prefs || running) return
    setRunning(true)
    stop.current = false
    const queue = items.filter((i) => (only ? i.id === only : i.status === "wait" || i.status === "fail")).reverse()
    for (const item of queue) {
      if (stop.current) break
      await processOne(item, prefs)
    }
    setRunning(false)
  }

  async function saveToLibrary(item: Item) {
    if (!item.blob) return
    const title = item.file.name.replace(/\.[^.]+$/, "")
    const res = await fetch(`/api/matting/save?title=${encodeURIComponent(title)}`, { method: "POST", body: item.blob })
    if (res.ok) {
      update(item.id, { saved: true })
      onSaved()
    } else {
      update(item.id, { error: "发送失败" })
    }
  }

  function download(item: Item) {
    if (!item.resultUrl) return
    const a = document.createElement("a")
    a.href = item.resultUrl
    a.download = `${item.file.name.replace(/\.[^.]+$/, "")}-print.png`
    a.click()
  }

  async function downloadAll() {
    for (const item of items.filter((i) => i.status === "done")) {
      download(item)
      await new Promise((r) => setTimeout(r, 300))
    }
  }

  async function saveEngine() {
    await call("/api/matting/config", "PUT", {
      ...(googleKey ? { googleKey } : {}),
      ...(proxy !== null ? { proxy } : {}),
      ...(engineUrl !== null ? { engineUrl } : {}),
    })
    setGoogleKey("")
    setNote("已保存")
    mutateCfg()
    setTimeout(() => setNote(""), 2000)
  }

  async function retryModelDownload() {
    await saveEngine()
    await fetch("/api/matting/upgrade", { method: "POST" }).catch(() => {})
    mutateCfg()
  }

  if (!cfg || !prefs) return <p className="py-16 text-center text-sm text-muted-foreground">加载中…</p>

  const waiting = items.filter((i) => i.status === "wait" || i.status === "fail").length
  const done = items.filter((i) => i.status === "done").length

  return (
    <section className="flex flex-col gap-4">
      <EngineBanner cfg={cfg} />

      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <aside className="flex flex-col gap-4">
          <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
            <h2 className="text-sm font-medium">抠图设置</h2>
            <Field label="抠图方式">
              <select className={inputCls} value={prefs.mode} onChange={(e) => patch({ mode: e.target.value as MattingPrefs["mode"] })}>
                <option value="auto">Google AI + 本地兜底（推荐）</option>
                <option value="local">仅本地 U2-Net（免费、离线）</option>
                <option value="ai">仅 Google AI</option>
                <option value="qwen">阿里千问 Qwen-Image 重绘提取（按张收费）</option>
                <option value="seedream">豆包 Seedream 重绘提取（按张收费）</option>
                <option value="volc">火山抠图 API（按次收费，最便宜）</option>
              </select>
            </Field>
            <Field label="衣服颜色">
              <select className={inputCls} value={prefs.shirt} onChange={(e) => patch({ shirt: e.target.value as MattingPrefs["shirt"] })}>
                <option value="auto">自动识别</option>
                <option value="black">黑色衣服</option>
                <option value="white">白色衣服</option>
              </select>
            </Field>
            <Field label={`灵敏度 ${prefs.sensitivity}（越高越能抠出淡色细节，过高会带入褶皱）`}>
              <input type="range" min={0} max={100} value={prefs.sensitivity} onChange={(e) => patch({ sensitivity: Number(e.target.value) })} />
            </Field>
            <Field label={`边缘柔化 ${prefs.feather}`}>
              <input type="range" min={0} max={5} value={prefs.feather} onChange={(e) => patch({ feather: Number(e.target.value) })} />
            </Field>
            {(
              [
                ["keepAll", "保留衣服之外的区域（默认只取衣服上被包围的印花）"],
                ["keepSmall", "保留领标、吊牌等小杂块"],
                ["complete", "AI 补全：抠完后再让 Google AI 对照原图补上缺失部分（白T上的白色高光、额头、白字等，多调用一次）"],
                ["knockout", "斑驳做旧印花：把露出的布料挖成透明（需要 Google AI）"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-start gap-2 text-xs text-muted-foreground">
                <input type="checkbox" className="mt-0.5" checked={prefs[key]} onChange={(e) => patch({ [key]: e.target.checked })} />
                {label}
              </label>
            ))}
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
            <h2 className="text-sm font-medium">导出设置</h2>
            <Field label="图片大小">
              <select className={inputCls} value={prefs.size} onChange={(e) => patch({ size: e.target.value as MattingPrefs["size"] })}>
                <option value="crop">原始大小，裁掉四周留白</option>
                <option value="long">按长边放大</option>
                <option value="canvas">放入固定画布</option>
              </select>
            </Field>
            {prefs.size === "long" && (
              <Field label="长边像素">
                <input className={inputCls} type="number" min={500} max={12000} value={prefs.longSide} onChange={(e) => patch({ longSide: Number(e.target.value) })} />
              </Field>
            )}
            {prefs.size === "canvas" && (
              <>
                <Field label="画布（宽x高）">
                  <input className={inputCls} value={prefs.canvas} onChange={(e) => patch({ canvas: e.target.value })} placeholder="4500x5400" />
                </Field>
                <Field label="对齐">
                  <select className={inputCls} value={prefs.align} onChange={(e) => patch({ align: e.target.value as MattingPrefs["align"] })}>
                    <option value="center">居中</option>
                    <option value="top">靠上</option>
                  </select>
                </Field>
              </>
            )}
            <Field label="印花四周边距（像素）">
              <input className={inputCls} type="number" min={0} max={500} value={prefs.padding} onChange={(e) => patch({ padding: Number(e.target.value) })} />
            </Field>
          </div>

          <details className="rounded-xl border border-border bg-card p-4 text-sm" open={!cfg.hasGoogleKey}>
            <summary className="cursor-pointer font-medium">引擎与 Google AI</summary>
            <div className="mt-3 flex flex-col gap-3">
              <Field label={cfg.hasGoogleKey ? `Google API Key（已保存 …${cfg.googleKeyTail}，重新填写会覆盖）` : "Google API Key（AIza 开头，到 aistudio.google.com 免费申请）"}>
                <input className={inputCls} type="password" autoComplete="off" value={googleKey} onChange={(e) => setGoogleKey(e.target.value)} placeholder="AIza…" />
              </Field>
              <Field label="访问 Google AI 的代理（可选，例如 http://127.0.0.1:7890；只有谷歌模型走它，其他功能一律走本机网络）">
                <input className={inputCls} value={proxy ?? cfg.proxy} onChange={(e) => setProxy(e.target.value)} placeholder="不用代理就留空" />
              </Field>
              {!cfg.builtin && (
                <Field label="抠图引擎地址（本机运行 sub_machine.py --serve 3211 时填 http://127.0.0.1:3211）">
                  <input className={inputCls} value={engineUrl ?? cfg.engineUrl} onChange={(e) => setEngineUrl(e.target.value)} placeholder="http://127.0.0.1:3211" />
                </Field>
              )}
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={saveEngine}>
                  保存
                </Button>
                {cfg.engine.online && cfg.engine.model === "u2netp.onnx" && cfg.engine.upgrade !== "downloading" && (
                  <Button size="sm" variant="outline" onClick={retryModelDownload}>
                    下载完整模型
                  </Button>
                )}
                {note && <span className="text-xs text-emerald-700">{note}</span>}
              </div>
              <p className="text-xs text-muted-foreground text-pretty">
                Key 只保存在本机，用于「自动」模式在本地抠不干净时调用 Google 图片模型出轮廓遮罩；印花颜色始终取自原图像素，不会被 AI 重画。
              </p>
            </div>
          </details>
        </aside>

        <div className="flex min-w-0 flex-col gap-4">
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDrag(false)
              addFiles(e.dataTransfer.files)
            }}
            className={`flex flex-col items-center gap-3 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors ${
              drag ? "border-primary bg-primary/5" : "border-border"
            }`}
          >
            <p className="text-sm text-muted-foreground">把穿着印花 T 恤的商品图拖到这里，也可以直接 Ctrl+V 粘贴截图</p>
            <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files && addFiles(e.target.files)} />
            <Button variant="outline" onClick={() => fileInput.current?.click()}>
              选择图片
            </Button>
          </div>

          {items.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Button disabled={running || !cfg.engine.online || waiting === 0} onClick={() => run()}>
                {running ? "抠图中…" : `开始抠图（${waiting}）`}
              </Button>
              {running && (
                <Button variant="outline" onClick={() => (stop.current = true)}>
                  处理完当前这张就停止
                </Button>
              )}
              <Button variant="outline" disabled={done === 0} onClick={downloadAll}>
                全部下载（{done}）
              </Button>
              <Button variant="ghost" disabled={running} onClick={() => setItems([])}>
                清空
              </Button>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <article key={item.id} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="aspect-square overflow-hidden rounded-md bg-muted">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.origUrl} alt={`原图 ${item.file.name}`} className="size-full object-contain" />
                  </div>
                  <div className="relative aspect-square overflow-hidden rounded-md" style={checker}>
                    {item.resultUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.resultUrl} alt={`抠图结果 ${item.file.name}`} className="size-full object-contain" />
                    ) : (
                      <span className="absolute inset-0 flex items-center justify-center bg-background/70 px-2 text-center text-xs text-muted-foreground">
                        {item.status === "work" ? "抠图中…" : item.status === "fail" ? "失败" : "等待中"}
                      </span>
                    )}
                  </div>
                </div>
                <p className="truncate text-xs font-medium" title={item.file.name}>
                  {item.file.name}
                </p>
                {item.status === "done" && (
                  <p className="text-xs text-muted-foreground">
                    {item.method} · 可信度 {Math.round((item.confidence ?? 0) * 100)}% · {item.shirt === "black" ? "黑衣" : item.shirt === "white" ? "白衣" : "—"} · {item.seconds}s{item.cost ? ` · 本次 ¥${item.cost.toFixed(3)}` : ""}
                  </p>
                )}
                {item.message && <p className="text-xs text-amber-800 text-pretty">{item.message}</p>}
                {item.error && (
                  <p role="alert" className="text-xs text-red-700 text-pretty">
                    {item.error}
                  </p>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {item.status === "done" && (
                    <>
                      <Button size="sm" onClick={() => download(item)}>
                        下载 PNG
                      </Button>
                      <Button size="sm" variant="outline" disabled={item.saved} onClick={() => saveToLibrary(item)}>
                        {item.saved ? "已进商品库" : "发送到商品库"}
                      </Button>
                    </>
                  )}
                  {item.status !== "work" && (
                    <Button size="sm" variant="ghost" disabled={running || !cfg.engine.online} onClick={() => run(item.id)}>
                      {item.status === "wait" ? "单独抠图" : "重新抠"}
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" className="text-destructive" disabled={item.status === "work"} onClick={() => setItems((cur) => cur.filter((i) => i.id !== item.id))}>
                    移除
                  </Button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
