"use client"

import { useState } from "react"
import useSWR from "swr"
import { Button } from "@/components/ui/button"
import type { ProviderSummary, UsageRow, Prices } from "@/lib/ai-usage"
import { call, fetcher } from "./api"

type Snapshot = {
  imageProvider: "google" | "qwen" | "seedream"
  keys: Record<"qwen" | "ark" | "volcAk" | "volcSk", { set: boolean; tail: string }>
  qwenModel: string
  qwenBase: string
  seedreamModel: string
  defaults: { qwenModel: string; qwenBase: string; seedreamModel: string; prices: Prices }
  prices: Prices
  usage: { providers: ProviderSummary[]; recent: UsageRow[]; total: number; today: number }
}

const inputCls = "h-8 w-full rounded-md border border-input bg-background px-2 text-xs"
const yuan = (v: number) => `¥${v.toFixed(Math.abs(v) > 0 && Math.abs(v) < 0.001 ? 6 : Math.abs(v) < 1 ? 3 : 2)}`

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted-foreground">
      <span>{label}</span>
      {children}
    </label>
  )
}

const KIND: Record<Snapshot["imageProvider"], string> = {
  google: "Google Gemini（需代理，按你的 Google 账单计费）",
  qwen: "阿里千问 Qwen-Image（国内直连，支持参考图）",
  seedream: "豆包 Seedream（国内直连，支持参考图）",
}

function ProviderCard({ p, onSetBalance }: { p: ProviderSummary; onSetBalance: (amount: number) => Promise<void> }) {
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const free = p.id === "google"
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3">
      <p className="flex items-baseline justify-between gap-2 text-sm font-medium">
        <span>{p.label}</span>
        <span className="text-xs font-normal text-muted-foreground">{p.calls} 次{p.failed ? `（失败 ${p.failed}）` : ""}</span>
      </p>
      {free ? (
        <p className="text-xs text-muted-foreground text-pretty">Google 的费用不在这里统计，请到 Google AI Studio 的账单页查看。</p>
      ) : (
        <>
          <dl className="grid grid-cols-3 gap-2 text-xs">
            <div>
              <dt className="text-muted-foreground">总消耗</dt>
              <dd className="text-sm font-medium tabular-nums">{yuan(p.total)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">今日</dt>
              <dd className="text-sm font-medium tabular-nums">{yuan(p.today)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">余额</dt>
              <dd className={`text-sm font-medium tabular-nums ${p.remaining !== null && p.remaining < 5 ? "text-red-700" : ""}`}>
                {p.remaining === null ? "未设置" : yuan(p.remaining)}
              </dd>
            </div>
          </dl>
          <form
            className="flex items-center gap-1.5"
            onSubmit={async (e) => {
              e.preventDefault()
              const n = Number(draft)
              if (!Number.isFinite(n) || n < 0 || draft === "") return
              setBusy(true)
              try {
                await onSetBalance(n)
                setDraft("")
              } finally {
                setBusy(false)
              }
            }}
          >
            <input aria-label={`${p.label} 当前余额`} className={inputCls} type="number" min={0} step="0.01" placeholder="填平台当前余额（元）" value={draft} onChange={(e) => setDraft(e.target.value)} />
            <Button size="sm" variant="outline" type="submit" disabled={busy || draft === ""}>
              更新
            </Button>
          </form>
        </>
      )}
    </div>
  )
}

export function AiProvidersPanel() {
  const { data, mutate } = useSWR<Snapshot>("/api/ai/providers", fetcher, { refreshInterval: 15000 })
  const [qwenKey, setQwenKey] = useState("")
  const [arkKey, setArkKey] = useState("")
  const [volcAk, setVolcAk] = useState("")
  const [volcSk, setVolcSk] = useState("")
  const [qwenModel, setQwenModel] = useState<string | null>(null)
  const [seedreamModel, setSeedreamModel] = useState<string | null>(null)
  const [prices, setPrices] = useState<Partial<Record<keyof Prices, string>>>({})
  const [note, setNote] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!data) return <p className="text-sm text-muted-foreground">正在读取 AI 模型设置…</p>

  async function save(body: Record<string, unknown>, ok = "已保存") {
    setError(null)
    setNote(null)
    try {
      await call("/api/ai/providers", "PUT", body)
      await mutate()
      setNote(ok)
      setTimeout(() => setNote(null), 2500)
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存失败")
    }
  }

  const saveKeys = async () => {
    await save({ qwenKey, arkKey, volcAk, volcSk, qwenModel: qwenModel ?? undefined, seedreamModel: seedreamModel ?? undefined }, "Key 已保存在本机")
    setQwenKey("")
    setArkKey("")
    setVolcAk("")
    setVolcSk("")
  }

  const priceField = (k: keyof Prices, label: string) => (
    <Field key={k} label={label}>
      <input
        className={inputCls}
        type="number"
        min={0}
        step="0.001"
        value={prices[k] ?? String(data.prices[k])}
        onChange={(e) => setPrices((s) => ({ ...s, [k]: e.target.value }))}
        onBlur={() => prices[k] !== undefined && prices[k] !== "" && save({ prices: { [k]: Number(prices[k]) } }, "单价已更新")}
      />
    </Field>
  )

  const keyHint = (k: Snapshot["keys"][keyof Snapshot["keys"]]) => (k.set ? `已保存 …${k.tail}，重新填写会覆盖` : "尚未填写")

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-medium">AI 模型与费用</h2>
        <p className="text-xs text-muted-foreground">
          累计消耗 <strong className="text-foreground tabular-nums">{yuan(data.usage.total)}</strong> · 今日 <span className="tabular-nums">{yuan(data.usage.today)}</span>
        </p>
      </div>

      <Field label="AI 模特图 / 商品标题 / 印花修复 / 二创的默认服务商">
        <select className="h-9 w-full max-w-md rounded-md border border-input bg-background px-2 text-sm" value={data.imageProvider} onChange={(e) => save({ imageProvider: e.target.value }, "已切换模型")}>
          {(Object.keys(KIND) as (keyof typeof KIND)[]).map((k) => (
            <option key={k} value={k}>
              {KIND[k]}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {data.usage.providers.map((p) => (
          <ProviderCard key={p.id} p={p} onSetBalance={(amount) => save({ balance: { provider: p.id, amount } }, "余额已更新")} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground text-pretty">
        平台接口不会返回账户金额，所以这里按「调用次数 x 单价」累计，余额 = 你填写的余额 - 填写之后的花费。每次到平台充值或核对后，把余额重新填一次即可。失败的调用不计费。
      </p>

      <details className="rounded-lg border border-border p-3" open={!data.keys.qwen.set && !data.keys.ark.set && !data.keys.volcAk.set}>
        <summary className="cursor-pointer text-sm font-medium">接口 Key 与模型名</summary>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <Field label={`阿里百炼 API Key（${keyHint(data.keys.qwen)}）`}>
            <input className={inputCls} type="password" autoComplete="off" value={qwenKey} onChange={(e) => setQwenKey(e.target.value)} placeholder="sk-…（bailian.console.aliyun.com 获取）" />
          </Field>
          <Field label="千问模型名">
            <input className={inputCls} value={qwenModel ?? data.qwenModel} onChange={(e) => setQwenModel(e.target.value)} placeholder={data.defaults.qwenModel} />
          </Field>
          <Field label={`火山方舟 API Key（Seedream 用，${keyHint(data.keys.ark)}）`}>
            <input className={inputCls} type="password" autoComplete="off" value={arkKey} onChange={(e) => setArkKey(e.target.value)} placeholder="console.volcengine.com/ark 获取" />
          </Field>
          <Field label="Seedream 模型名">
            <input className={inputCls} value={seedreamModel ?? data.seedreamModel} onChange={(e) => setSeedreamModel(e.target.value)} placeholder={data.defaults.seedreamModel} />
          </Field>
          <Field label={`火山 Access Key ID（抠图用，${keyHint(data.keys.volcAk)}）`}>
            <input className={inputCls} type="password" autoComplete="off" value={volcAk} onChange={(e) => setVolcAk(e.target.value)} placeholder="AK…" />
          </Field>
          <Field label={`火山 Secret Access Key（${keyHint(data.keys.volcSk)}）`}>
            <input className={inputCls} type="password" autoComplete="off" value={volcSk} onChange={(e) => setVolcSk(e.target.value)} />
          </Field>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <Button size="sm" onClick={saveKeys}>
            保存
          </Button>
          {note && <span role="status" className="text-xs text-emerald-700">{note}</span>}
          {error && <span role="alert" className="text-xs text-red-700">{error}</span>}
        </div>
        <p className="mt-2 text-xs text-muted-foreground text-pretty">Key 只保存在本机，页面不会再显示原文。千问、豆包、火山都是国内服务，直连本机网络，不走 Google 的代理。</p>
      </details>

      <details className="rounded-lg border border-border p-3">
        <summary className="cursor-pointer text-sm font-medium">单价（元，可按你的实际套餐修改）</summary>
        <div className="mt-3 grid gap-3 md:grid-cols-4">
          {priceField("qwenOut", "千问：每张生成")}
          {priceField("qwenIn", "千问：每张参考图")}
          {priceField("seedream", "Seedream：每张")}
          {priceField("volc", "火山抠图：每次")}
          {priceField("qwenTitleIn", "千问标题：每百万输入 token")}
          {priceField("qwenTitleOut", "千问标题：每百万输出 token")}
          {priceField("arkTitleIn", "豆包标题：每百万输入 token")}
          {priceField("arkTitleOut", "豆包标题：每百万输出 token")}
        </div>
      </details>

      <details className="rounded-lg border border-border p-3" open={data.usage.recent.length > 0}>
        <summary className="cursor-pointer text-sm font-medium">最近的调用与每次费用</summary>
        {data.usage.recent.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">还没有调用记录。</p>
        ) : (
          <table className="mt-2 w-full text-xs">
            <thead className="text-left text-muted-foreground">
              <tr>
                <th className="py-1 font-normal">时间</th>
                <th className="font-normal">用途</th>
                <th className="font-normal">模型</th>
                <th className="text-right font-normal">费用</th>
              </tr>
            </thead>
            <tbody>
              {data.usage.recent.map((r) => (
                <tr key={r.id} className="border-t border-border">
                  <td className="py-1 tabular-nums">{new Date(r.created_at).toLocaleString("zh-CN", { hour12: false })}</td>
                  <td>{r.kind}</td>
                  <td className="max-w-40 truncate" title={r.model}>{r.model}</td>
                  <td className={`text-right tabular-nums ${r.ok ? "" : "text-red-700"}`} title={r.note}>
                    {r.ok
                      ? r.provider === "google" || r.note.includes("未设置标题单价") || r.note.includes("用量不完整")
                        ? "—"
                        : yuan(r.cost)
                      : "失败"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </details>
    </div>
  )
}
