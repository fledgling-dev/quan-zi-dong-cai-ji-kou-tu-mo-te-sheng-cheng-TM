"use client"

import type { BlankModel } from "@/lib/db"
import { COLORS, GARMENTS, modelColor } from "@/lib/garments"

export const targetKey = (garment: string, color: string) => `${garment}:${color}`

// 老数据里存的是模特 id，转成「款式:颜色」；新数据本来就是字符串。
export function readTargets(raw: string | null | undefined, models: BlankModel[]): string[] {
  try {
    const arr = raw ? (JSON.parse(raw) as unknown[]) : []
    const out = new Set<string>()
    for (const v of Array.isArray(arr) ? arr : []) {
      if (typeof v === "string" && v.includes(":")) out.add(v)
      else {
        const m = models.find((x) => x.id === Number(v))
        if (m) out.add(targetKey(m.garment, modelColor(m)))
      }
    }
    return [...out]
  } catch {
    return []
  }
}

// 款式只列模特库里已有的；颜色给全（13 色），模特库里还没有的颜色会在合成时自动生成对应模特。
export function StyleColorPicker({
  models,
  value,
  onChange,
}: {
  models: BlankModel[]
  value: string[]
  onChange: (keys: string[]) => void
}) {
  const chosen = new Set(value)
  const usable = models.filter((m) => m.enabled)
  const have = new Set(usable.map((m) => targetKey(m.garment, modelColor(m))))
  const garments = GARMENTS.filter((g) => usable.some((m) => m.garment === g.id))

  function toggle(keys: string[], on: boolean) {
    const next = new Set(chosen)
    for (const k of keys) {
      if (on) next.add(k)
      else next.delete(k)
    }
    onChange([...next])
  }

  if (garments.length === 0) {
    return <p className="text-xs text-muted-foreground">模特库里还没有可用的空白模特，先到「模特库」生成或上传。</p>
  }

  return (
    <div className="flex flex-col gap-3">
      {garments.map((g) => {
        const keys = COLORS.map((c) => targetKey(g.id, c.name))
        const all = keys.every((k) => chosen.has(k))
        const count = keys.filter((k) => chosen.has(k)).length
        return (
          <fieldset key={g.id} className="flex flex-col gap-1.5">
            <legend className="flex w-full items-center gap-2 text-xs font-medium">
              {g.name}
              {count > 0 && <span className="font-normal text-muted-foreground">已选 {count} 色</span>}
              <button
                type="button"
                onClick={() => toggle(keys, !all)}
                className="font-normal text-muted-foreground underline-offset-2 hover:underline"
              >
                {all ? "取消该款全部颜色" : "选该款全部颜色"}
              </button>
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {COLORS.map((c) => {
                const key = targetKey(g.id, c.name)
                const exists = have.has(key)
                return (
                  <label
                    key={key}
                    title={exists ? `${g.name} · ${c.name}` : `${g.name} · ${c.name}：模特库里还没有，合成时会自动生成`}
                    className="flex cursor-pointer items-center gap-1.5 rounded-md border border-input px-2 py-1 text-xs has-[:checked]:border-primary has-[:checked]:bg-primary/10"
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={chosen.has(key)}
                      onChange={(e) => toggle([key], e.target.checked)}
                    />
                    <span
                      aria-hidden
                      className="size-3 rounded-full border border-border"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.name}
                    {!exists && <span className="text-[10px] text-muted-foreground">新</span>}
                  </label>
                )
              })}
            </div>
          </fieldset>
        )
      })}
      <p className="text-[11px] text-muted-foreground">带「新」的颜色在模特库里还没有，第一次用时会自动生成该色空白模特，之后复用。</p>
    </div>
  )
}
