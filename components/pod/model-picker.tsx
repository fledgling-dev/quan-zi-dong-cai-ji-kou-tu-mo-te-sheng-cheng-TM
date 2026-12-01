"use client"

import type { BlankModel } from "@/lib/db"
import { colorOf, GARMENTS, modelColor } from "@/lib/garments"

// 按款式分组，每个款式下列出模特库里已有的颜色，可以一次勾多个款式、多个颜色；
// 同一个印花会按勾选的每个「款式+颜色」各合成一张试穿图。
export function ModelPicker({
  models,
  value,
  onChange,
}: {
  models: BlankModel[]
  value: number[]
  onChange: (ids: number[]) => void
}) {
  const chosen = new Set(value)
  const usable = models.filter((m) => m.enabled)

  function toggle(ids: number[], on: boolean) {
    const next = new Set(chosen)
    for (const id of ids) {
      if (on) next.add(id)
      else next.delete(id)
    }
    onChange([...next])
  }

  const groups = GARMENTS.map((g) => ({ garment: g, list: usable.filter((m) => m.garment === g.id) })).filter(
    (g) => g.list.length > 0,
  )

  if (groups.length === 0) {
    return <p className="text-xs text-muted-foreground">模特库里还没有可用的空白模特，先到「模特库」生成或上传。</p>
  }

  return (
    <div className="flex flex-col gap-3">
      {groups.map(({ garment, list }) => {
        const ids = list.map((m) => m.id)
        const all = ids.every((id) => chosen.has(id))
        return (
          <fieldset key={garment.id} className="flex flex-col gap-1.5">
            <legend className="flex w-full items-center gap-2 text-xs font-medium">
              {garment.name}
              <button
                type="button"
                onClick={() => toggle(ids, !all)}
                className="font-normal text-muted-foreground underline-offset-2 hover:underline"
              >
                {all ? "取消该款全部颜色" : "选该款全部颜色"}
              </button>
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {list.map((m) => {
                const color = modelColor(m)
                return (
                  <label
                    key={m.id}
                    title={`${garment.name} · ${color} · ${m.side === "back" ? "背面" : "正面"} #${m.id}`}
                    className="flex cursor-pointer items-center gap-1.5 rounded-md border border-input px-2 py-1 text-xs has-[:checked]:border-primary has-[:checked]:bg-primary/10"
                  >
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={chosen.has(m.id)}
                      onChange={(e) => toggle([m.id], e.target.checked)}
                    />
                    <span
                      aria-hidden
                      className="size-3 rounded-full border border-border"
                      style={{ backgroundColor: colorOf(color).hex }}
                    />
                    {color}
                    {m.side === "back" ? " · 背面" : ""}
                    <span className="text-muted-foreground">#{m.id}</span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        )
      })}
    </div>
  )
}
