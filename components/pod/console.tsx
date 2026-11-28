"use client"

import { useState } from "react"
import useSWR from "swr"
import { Button } from "@/components/ui/button"
import { call, fetcher, LANGS, type Overview } from "./api"
import { AddProduct } from "./add-product"
import { CollectorControl, CollectorData } from "./collector-control"
import { CollectorSettings } from "./collector-settings"
import { MattingTool } from "./matting-tool"
import { ModelsPanel } from "./models-panel"
import { ProductCard } from "./product-card"
import { SetupPanel } from "./setup-panel"
import { TemuExport } from "./temu-export"
import { TitleBankPanel } from "./title-bank-panel"

type Tab = "products" | "matting" | "titles" | "models" | "collect" | "control" | "data" | "setup"

const TABS: { id: Tab; label: string }[] = [
  { id: "products", label: "商品库" },
  { id: "matting", label: "抠图工具" },
  { id: "titles", label: "标题库" },
  { id: "models", label: "模特库" },
  { id: "collect", label: "采集设置" },
  { id: "control", label: "任务控制" },
  { id: "data", label: "采集数据" },
  { id: "setup", label: "分机与安装" },
]

export function Console() {
  const [tab, setTab] = useState<Tab>("products")
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const { data, mutate } = useSWR<Overview>("/api/products", fetcher, { refreshInterval: 3000 })

  async function removeProducts(scope: { ids?: number[]; status?: "failed" | "all" }, question: string) {
    if (!confirm(question)) return
    await call("/api/products", "DELETE", scope)
    setSelected(new Set())
    mutate()
  }

  if (!data) {
    return <p className="py-24 text-center text-sm text-muted-foreground">加载中…</p>
  }

  const { products, devices, blankModels, settings, accessKey } = data
  const pending = products.filter((p) => p.cut_status === "pending" || p.cut_status === "cutting").length
  const onlineSubs = devices.filter((d) => d.role === "sub" && Date.now() - new Date(d.last_seen).getTime() < 30000).length

  const saveSettings = async (patch: Partial<typeof settings>) => {
    await call("/api/settings", "PUT", patch)
    mutate()
  }

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 md:px-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight text-balance">POD 印花主机控制台</h1>
          <p className="text-sm text-muted-foreground">
            共 {products.length} 个商品 · 待抠图 {pending} · 在线分机 {onlineSubs} · 空白模特 {blankModels.length}
          </p>
        </div>
        <nav aria-label="功能" className="flex rounded-lg bg-secondary p-1">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              aria-current={tab === t.id ? "page" : undefined}
              className={`rounded-md px-4 py-1.5 text-sm transition-colors ${
                tab === t.id ? "bg-background font-medium shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </header>

      {tab === "products" && (
        <>
          <AddProduct onAdded={() => mutate()} />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-border bg-card px-4 py-3 text-sm">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.autoCut}
                onChange={(e) => saveSettings({ autoCut: e.target.checked })}
              />
              采集入库后自动抠图
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.autoTitle}
                onChange={(e) => saveSettings({ autoTitle: e.target.checked })}
              />
              抠图后自动生成标题
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.autoModel}
                onChange={(e) => saveSettings({ autoModel: e.target.checked })}
              />
              自动合成模特图
            </label>
            <label className="flex items-center gap-2">
              标题语种
              <select
                value={settings.langMode}
                onChange={(e) => saveSettings({ langMode: e.target.value as "site" | "fixed" })}
                className="h-8 rounded-md border border-input bg-background px-2"
              >
                <option value="site">跟随采集站点</option>
                <option value="fixed">固定语种</option>
              </select>
              {settings.langMode === "fixed" && (
                <select
                  value={settings.fixedLang}
                  onChange={(e) => saveSettings({ fixedLang: e.target.value })}
                  aria-label="固定语种"
                  className="h-8 rounded-md border border-input bg-background px-2"
                >
                  {LANGS.map((l) => (
                    <option key={l}>{l}</option>
                  ))}
                </select>
              )}
            </label>
          </div>

          {products.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border py-20 text-center text-sm text-muted-foreground">
              还没有商品。用采集脚本从 Temu / 亚马逊发送，或在上方手动添加。
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selected.size > 0 && selected.size === products.length}
                    onChange={(e) => setSelected(e.target.checked ? new Set(products.map((p) => p.id)) : new Set())}
                  />
                  全选（已选 {selected.size}）
                </label>
                <Button
                  size="sm"
                  variant="outline"
                  className="text-destructive"
                  disabled={selected.size === 0}
                  onClick={() => removeProducts({ ids: [...selected] }, `确定删除选中的 ${selected.size} 条商品？`)}
                >
                  删除选中
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!products.some((p) => p.cut_status === "failed")}
                  onClick={() => removeProducts({ status: "failed" }, "确定清理所有抠图失败的商品？")}
                >
                  清理失败项
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => removeProducts({ status: "all" }, `确定清空整个商品库（${products.length} 条）？`)}
                >
                  清空商品库
                </Button>
              </div>
              <TemuExport selectedIds={[...selected]} total={products.length} />
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {products.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    models={blankModels}
                    selected={selected.has(p.id)}
                    onSelect={(checked) =>
                      setSelected((prev) => {
                        const next = new Set(prev)
                        if (checked) next.add(p.id)
                        else next.delete(p.id)
                        return next
                      })
                    }
                    onChange={() => mutate()}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}

      {tab === "matting" && <MattingTool onSaved={() => mutate()} />}
      {tab === "titles" && <TitleBankPanel />}
      {tab === "models" && <ModelsPanel models={blankModels} products={products} onChange={() => mutate()} />}
      {tab === "collect" && <CollectorSettings />}
      {tab === "control" && <CollectorControl />}
      {tab === "data" && <CollectorData onImported={() => mutate()} />}
      {tab === "setup" && <SetupPanel devices={devices} accessKey={accessKey} />}
    </div>
  )
}
