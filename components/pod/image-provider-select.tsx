"use client"

import { useSyncExternalStore } from "react"
import useSWR from "swr"
import { fetcher } from "./api"

export type ProviderChoice = "" | "google" | "qwen" | "relay" | "seedream"

const LABELS: Record<Exclude<ProviderChoice, "">, string> = {
  google: "Google Gemini",
  qwen: "通义千问",
  relay: "AI 中转站",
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

// local = true：生成模特图的场景，留空表示本机合成（不调用 AI）；选了模型才会调用对应 API 生成。
export function ImageProviderSelect({ className = "", local = false }: { className?: string; local?: boolean }) {
  const value = useSyncExternalStore(subscribe, () => choice, () => "" as ProviderChoice)
  const { data } = useSWR<{ imageProvider: Exclude<ProviderChoice, ""> }>("/api/ai/providers", fetcher)
  const followLabel = data ? `跟随设置（${LABELS[data.imageProvider]}）` : "跟随设置"

  return (
    <select
      aria-label="生图模型"
      title={
        local
          ? "选一个 AI 模型，生成模特图时就调用它的 API 把印花穿到模特身上；选「本机合成」则不调用 AI，在本机直接贴图"
          : "生成模特时调用的 AI 模型，默认跟随「图像服务商」设置"
      }
      className={`h-9 rounded-md border border-input bg-background px-2 text-sm ${className}`}
      value={value}
      onChange={(e) => setChoice(e.target.value as ProviderChoice)}
    >
      <option value="">{local ? "本机合成（不调用 AI）" : followLabel}</option>
      {(Object.keys(LABELS) as (keyof typeof LABELS)[]).map((k) => (
        <option key={k} value={k}>
          {LABELS[k]}
        </option>
      ))}
    </select>
  )
}
