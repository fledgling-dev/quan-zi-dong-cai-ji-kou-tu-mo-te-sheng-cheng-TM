"use client"

import { useSyncExternalStore } from "react"
import useSWR from "swr"
import { fetcher } from "./api"

export type ProviderChoice = "" | "google" | "qwen" | "seedream"

const LABELS: Record<Exclude<ProviderChoice, "">, string> = {
  google: "Google Gemini",
  qwen: "通义千问",
  seedream: "即梦 Seedream",
}

// 整个页面共用同一个选择：「生成模特图」「批量试穿」「模特库」里改一次，其他地方同步。空字符串 = 跟随「图像服务商」设置。
let choice: ProviderChoice = ""
const listeners = new Set<() => void>()

function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export const currentProviderChoice = () => choice || undefined

function setChoice(v: ProviderChoice) {
  choice = v
  listeners.forEach((fn) => fn())
}

export function ImageProviderSelect({ className = "" }: { className?: string }) {
  const value = useSyncExternalStore(subscribe, () => choice, () => "" as ProviderChoice)
  const { data } = useSWR<{ imageProvider: Exclude<ProviderChoice, ""> }>("/api/ai/providers", fetcher)
  const followLabel = data ? `跟随设置（${LABELS[data.imageProvider]}）` : "跟随设置"

  return (
    <select
      aria-label="生图模型"
      title="生成模特图时调用的 AI 模型，默认跟随「图像服务商」设置"
      className={`h-9 rounded-md border border-input bg-background px-2 text-sm ${className}`}
      value={value}
      onChange={(e) => setChoice(e.target.value as ProviderChoice)}
    >
      <option value="">{followLabel}</option>
      {(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((k) => (
        <option key={k} value={k}>
          {LABELS[k]}
        </option>
      ))}
    </select>
  )
}
