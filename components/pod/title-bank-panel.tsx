"use client"

import { useEffect, useRef, useState } from "react"
import useSWR from "swr"
import { Button } from "@/components/ui/button"
import type { TitleBank } from "@/lib/title-bank"
import { call, fetcher } from "./api"

type Payload = { bank: TitleBank; custom: boolean; updatedAt: string | null; defaults: TitleBank }
type Section = "dimensions" | "hot" | "rules" | "banned"

const SECTIONS: { id: Section; label: string; hint: string }[] = [
  { id: "dimensions", label: "维度关键词", hint: "标题按维度组织：人群、品类、场景、图案、风格、季节、颜色面料等。AI 写标题时会从这里挑词。" },
  { id: "hot", label: "热搜词", hint: "买家高频搜索、值得塞进标题的词，按维度分组。" },
  { id: "rules", label: "公式与经验", hint: "标题结构公式和优化经验，会原样交给 AI 作为写作规则。" },
  { id: "banned", label: "禁用词", hint: "标题里绝对不能出现的词。除了提示 AI，生成后还会自动再删一遍。" },
]

const inputCls = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
const areaCls = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm leading-relaxed"
const splitWords = (text: string) => text.split(/[\n,，、]+/).map((w) => w.trim()).filter(Boolean)

export function TitleBankPanel() {
  const { data, mutate } = useSWR<Payload>("/api/title-bank", fetcher, { revalidateOnFocus: false })
  const [draft, setDraft] = useState<TitleBank | null>(null)
  const [dirty, setDirty] = useState(false)
  const [section, setSection] = useState<Section>("dimensions")
  const [query, setQuery] = useState("")
  const [msg, setMsg] = useState("")
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (data && !draft) setDraft(data.bank)
  }, [data, draft])

  if (!data || !draft) return <p className="py-16 text-center text-sm text-muted-foreground">加载中…</p>

  const edit = (next: TitleBank) => {
    setDraft(next)
    setDirty(true)
  }
  const flash = (text: string) => {
    setMsg(text)
    setTimeout(() => setMsg(""), 2500)
  }

  async function save() {
    await call("/api/title-bank", "PUT", draft)
    setDirty(false)
    flash("已保存，下一个生成的标题就会用新词库")
    mutate()
  }

  async function reset() {
    if (!confirm("恢复成内置默认词库？你自己加的词会丢失。")) return
    await call("/api/title-bank", "DELETE")
    setDraft(data!.defaults)
    setDirty(false)
    mutate()
  }

  function exportBank() {
    const a = document.createElement("a")
    a.href = URL.createObjectURL(new Blob([JSON.stringify(draft, null, 2)], { type: "application/json" }))
    a.download = `title-bank-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
  }

  async function importBank(file: File) {
    try {
      const parsed = JSON.parse(await file.text()) as Partial<TitleBank>
      if (!Array.isArray(parsed.dimensions)) throw new Error()
      edit({ dimensions: parsed.dimensions, hot: parsed.hot ?? [], rules: parsed.rules ?? [], banned: parsed.banned ?? [] })
      flash("已导入，检查后点「保存」生效")
    } catch {
      flash("文件格式不对，需要是从这里导出的词库 JSON")
    }
  }

  const q = query.trim().toLowerCase()
  const match = (words: string[], name: string) => !q || name.toLowerCase().includes(q) || words.some((w) => w.toLowerCase().includes(q))
  const count = (s: Section) => (s === "banned" ? draft.banned.length : draft[s].length)
  const totalWords = draft.dimensions.reduce((n, d) => n + d.keywords.length, 0) + draft.hot.reduce((n, d) => n + d.keywords.length, 0)

  const wordGroups = (kind: "dimensions" | "hot") => (
    <div className="flex flex-col gap-3">
      {draft[kind].map((d, i) =>
        match(d.keywords, d.dimension) ? (
          <div key={i} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                aria-label="维度名称"
                className={`${inputCls} max-w-48 font-medium`}
                value={d.dimension}
                onChange={(e) => edit({ ...draft, [kind]: draft[kind].map((x, j) => (j === i ? { ...x, dimension: e.target.value } : x)) })}
              />
              {kind === "dimensions" && (
                <select
                  aria-label="优先级"
                  className="h-9 rounded-md border border-input bg-background px-2 text-sm"
                  value={(d as TitleBank["dimensions"][number]).priority || "可选"}
                  onChange={(e) => edit({ ...draft, dimensions: draft.dimensions.map((x, j) => (j === i ? { ...x, priority: e.target.value } : x)) })}
                >
                  <option>必选</option>
                  <option>推荐</option>
                  <option>可选</option>
                </select>
              )}
              <input
                aria-label="备注"
                className={`${inputCls} min-w-40 flex-1`}
                placeholder="备注（给 AI 的使用提示，可选）"
                value={d.note || ""}
                onChange={(e) => edit({ ...draft, [kind]: draft[kind].map((x, j) => (j === i ? { ...x, note: e.target.value } : x)) })}
              />
              <span className="text-xs text-muted-foreground">{d.keywords.length} 个词</span>
              <Button size="sm" variant="ghost" className="text-destructive" onClick={() => edit({ ...draft, [kind]: draft[kind].filter((_, j) => j !== i) })}>
                删除
              </Button>
            </div>
            <textarea
              aria-label={`${d.dimension} 的关键词`}
              rows={3}
              className={areaCls}
              defaultValue={d.keywords.join("、")}
              onBlur={(e) => edit({ ...draft, [kind]: draft[kind].map((x, j) => (j === i ? { ...x, keywords: splitWords(e.target.value) } : x)) })}
              placeholder="用顿号、逗号或换行分隔多个词"
            />
          </div>
        ) : null,
      )}
      <Button
        variant="outline"
        className="self-start"
        onClick={() => edit({ ...draft, [kind]: [...draft[kind], { dimension: "新维度", keywords: [], note: "" }] as never })}
      >
        添加维度
      </Button>
    </div>
  )

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground text-pretty">
          这里的词库就是 AI 写标题时参考的「数据库」。改完点保存，之后新生成的标题立即使用；已有商品的标题要在商品库里点「重写标题」才会更新。
          当前 {draft.dimensions.length} 个维度、{totalWords} 个关键词、{draft.banned.length} 个禁用词{data.custom ? "（已自定义）" : "（内置默认）"}。
        </p>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {msg && <span className="text-xs text-emerald-700">{msg}</span>}
          <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && importBank(e.target.files[0])} />
          <Button variant="outline" size="sm" onClick={() => fileInput.current?.click()}>
            导入
          </Button>
          <Button variant="outline" size="sm" onClick={exportBank}>
            导出
          </Button>
          <Button variant="outline" size="sm" onClick={reset} disabled={!data.custom && !dirty}>
            恢复默认
          </Button>
          <Button size="sm" onClick={save} disabled={!dirty}>
            {dirty ? "保存修改" : "已保存"}
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <nav aria-label="词库分类" className="flex rounded-lg bg-secondary p-1">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSection(s.id)}
              aria-current={section === s.id ? "page" : undefined}
              className={`rounded-md px-3 py-1.5 text-sm transition-colors ${section === s.id ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            >
              {s.label} {count(s.id)}
            </button>
          ))}
        </nav>
        {(section === "dimensions" || section === "hot") && (
          <input className={`${inputCls} max-w-64`} placeholder="搜索词或维度" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="搜索关键词" />
        )}
      </div>
      <p className="text-xs text-muted-foreground">{SECTIONS.find((s) => s.id === section)?.hint}</p>

      {section === "dimensions" && wordGroups("dimensions")}
      {section === "hot" && wordGroups("hot")}

      {section === "rules" && (
        <div className="flex flex-col gap-3">
          {draft.rules.map((r, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-3">
              <div className="flex items-center gap-2">
                <input
                  aria-label="规则名称"
                  className={`${inputCls} max-w-64 font-medium`}
                  value={r.name}
                  onChange={(e) => edit({ ...draft, rules: draft.rules.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })}
                />
                <Button size="sm" variant="ghost" className="ml-auto text-destructive" onClick={() => edit({ ...draft, rules: draft.rules.filter((_, j) => j !== i) })}>
                  删除
                </Button>
              </div>
              <textarea
                aria-label={`${r.name} 内容`}
                rows={3}
                className={areaCls}
                value={r.text}
                onChange={(e) => edit({ ...draft, rules: draft.rules.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) })}
              />
            </div>
          ))}
          <Button variant="outline" className="self-start" onClick={() => edit({ ...draft, rules: [...draft.rules, { name: "新规则", text: "" }] })}>
            添加规则
          </Button>
        </div>
      )}

      {section === "banned" && (
        <div className="flex flex-col gap-2">
          <textarea
            aria-label="禁用词"
            rows={8}
            className={areaCls}
            defaultValue={draft.banned.join("\n")}
            onBlur={(e) => edit({ ...draft, banned: splitWords(e.target.value) })}
            placeholder="每行一个禁用词，例如 free shipping"
          />
          <p className="text-xs text-muted-foreground">不区分大小写；填英文原词即可，AI 还会自动避开它的其他语种说法。</p>
        </div>
      )}
    </section>
  )
}
