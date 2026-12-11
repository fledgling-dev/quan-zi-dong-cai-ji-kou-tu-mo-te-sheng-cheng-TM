"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import type { CustomGarmentSpec } from "@/lib/garments"
import { call } from "./api"

const inputCls = "h-9 rounded-md border border-input bg-background px-2 text-sm"

// 在模特库里添加自己的衣服类型（例如「卫衣」「Polo 衫」）。名称必填，英文描述可选，用来告诉 AI 这件衣服长什么样。
export function CustomGarmentForm({
  custom,
  onChanged,
  onCreated,
}: {
  custom: CustomGarmentSpec[]
  onChanged: () => void
  onCreated: (id: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [wear, setWear] = useState("")
  const [front, setFront] = useState(true)
  const [back, setBack] = useState(true)
  const [dual, setDual] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function add() {
    setBusy(true)
    setError(null)
    try {
      const res = await call<{ garment: CustomGarmentSpec }>("/api/garments", "POST", {
        name,
        wear,
        dual,
        sides: [front && "front", back && "back"].filter(Boolean),
      })
      setName("")
      setWear("")
      setDual(false)
      onChanged()
      onCreated(res.garment.id)
      setOpen(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : "添加失败")
    } finally {
      setBusy(false)
    }
  }

  async function remove(g: CustomGarmentSpec) {
    if (!confirm(`删除自定义类型「${g.name}」？`)) return
    setError(null)
    try {
      await call(`/api/garments?id=${g.id}`, "DELETE")
      onChanged()
    } catch (e) {
      setError(e instanceof Error ? e.message : "删除失败")
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Button size="sm" variant="outline" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "收起" : "添加服装款式"}
        </Button>
        {custom.length === 0 && !open && <span className="text-xs text-muted-foreground">内置款式不够用时，可以自己加，例如「卫衣」「Polo 衫」。</span>}
        {custom.map((g) => (
          <span key={g.id} className="flex items-center gap-1 rounded-full bg-secondary py-0.5 pl-3 pr-1 text-xs">
            {g.name}
            <button type="button" aria-label={`删除类型 ${g.name}`} className="rounded-full px-1.5 text-muted-foreground hover:text-destructive" onClick={() => remove(g)}>
              ×
            </button>
          </span>
        ))}
      </div>
      {open && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <input aria-label="类型名称" className={`${inputCls} w-48`} placeholder="款式名称，例如 水洗短袖 T" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} />
            <label className="flex items-center gap-1.5 text-xs">
              <input type="checkbox" checked={front} onChange={(e) => setFront(e.target.checked)} />
              可印正面
            </label>
            <label className="flex items-center gap-1.5 text-xs">
              <input type="checkbox" checked={back} onChange={(e) => setBack(e.target.checked)} />
              可印背面
            </label>
            <Button size="sm" disabled={busy || !name.trim() || (!front && !back) || (dual && (!front || !back))} onClick={add}>
              {busy ? "添加中…" : "添加"}
            </Button>
          </div>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={dual} onChange={e=>setDual(e.target.checked)} />双面印花（需选正面和背面）</label>
          <textarea
            aria-label="衣服描述（英文，可选）"
            className="min-h-16 rounded-md border border-input bg-background px-2 py-1.5 text-sm"
            placeholder="衣服描述（可选，英文更准）：例如 a plain {color} pullover hoodie with a kangaroo pocket。{color} 会替换成所选颜色；不填则按类型名称生成。"
            maxLength={400}
            value={wear}
            onChange={(e) => setWear(e.target.value)}
          />
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
