"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import type { BlankModel } from "@/lib/db"
import { call, fileUrl } from "./api"

function ModelItem({ m, onChange }: { m: BlankModel; onChange: () => void }) {
  const [px, setPx] = useState(m.px)
  const [py, setPy] = useState(m.py)
  const [pw, setPw] = useState(m.pw)

  const save = () => call("/api/models", "PATCH", { id: m.id, px, py, pw }).then(onChange)

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3">
      <div className="relative aspect-[3/4] overflow-hidden rounded-md bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={fileUrl(m.image) ?? ""} alt={`空白${m.tone === "black" ? "黑" : "白"}T恤模特 ${m.id}`} className="size-full object-cover" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute border border-dashed border-sky-500 bg-sky-500/10"
          style={{ left: `${(px - pw / 2) * 100}%`, top: `${py * 100}%`, width: `${pw * 100}%`, aspectRatio: "1" }}
        />
      </div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium">
          #{m.id} · {m.tone === "black" ? "黑 T 恤" : "白 T 恤"}
        </span>
        <span className="text-muted-foreground">已用 {m.uses} 次</span>
      </div>
      {(
        [
          ["水平位置", px, setPx, 0.2, 0.8],
          ["印花顶部", py, setPy, 0.1, 0.7],
          ["印花宽度", pw, setPw, 0.1, 0.7],
        ] as const
      ).map(([label, value, set, min, max]) => (
        <label key={label} className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="w-14 shrink-0">{label}</span>
          <input
            type="range"
            min={min}
            max={max}
            step={0.005}
            value={value}
            onChange={(e) => set(Number(e.target.value))}
            onPointerUp={save}
            onKeyUp={save}
            className="w-full"
          />
        </label>
      ))}
      <Button
        size="sm"
        variant="ghost"
        className="self-end text-destructive"
        onClick={async () => {
          if (!confirm("删除这个空白模特？")) return
          await call(`/api/models?id=${m.id}`, "DELETE")
          onChange()
        }}
      >
        删除
      </Button>
    </div>
  )
}

export function ModelsPanel({ models, onChange }: { models: BlankModel[]; onChange: () => void }) {
  const [busy, setBusy] = useState<"black" | "white" | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function generate(tone: "black" | "white") {
    setBusy(tone)
    setError(null)
    try {
      await call("/api/models", "POST", { tone })
    } catch (e) {
      setError(e instanceof Error ? e.message : "生成失败")
    } finally {
      setBusy(null)
      onChange()
    }
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <p className="max-w-xl text-sm text-muted-foreground text-pretty">
          先生成不带印花的空白欧美男模，之后每个商品只需把抠出的印花合成到对应颜色的模特胸前，不用每次重新生成人物。虚线框是印花落点，可拖动滑块微调。
        </p>
        <div className="ml-auto flex gap-2">
          <Button disabled={!!busy} onClick={() => generate("black")}>
            {busy === "black" ? "生成中（约 30 秒）…" : "生成黑 T 恤模特"}
          </Button>
          <Button variant="outline" disabled={!!busy} onClick={() => generate("white")}>
            {busy === "white" ? "生成中（约 30 秒）…" : "生成白 T 恤模特"}
          </Button>
        </div>
      </div>
      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {models.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border py-16 text-center text-sm text-muted-foreground">
          还没有空白模特，先各生成一个黑色和白色的。
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
          {models.map((m) => (
            <ModelItem key={`${m.id}-${m.px}-${m.py}-${m.pw}`} m={m} onChange={onChange} />
          ))}
        </div>
      )}
    </section>
  )
}
