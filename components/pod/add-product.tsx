"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { call } from "./api"

const SITES = [
  ["us", "Temu 美国"],
  ["uk", "Temu 英国"],
  ["de", "Temu 德国"],
  ["fr", "Temu 法国"],
  ["it", "Temu 意大利"],
  ["es", "Temu 西班牙"],
  ["jp", "Temu 日本"],
  ["amazon", "亚马逊"],
  ["other", "其他"],
]

function toBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

export function AddProduct({ onAdded }: { onAdded: () => void }) {
  const [title, setTitle] = useState("")
  const [imageUrl, setImageUrl] = useState("")
  const [site, setSite] = useState("us")
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await call("/api/products", "POST", {
        site,
        title,
        imageUrl: file ? undefined : imageUrl,
        imageBase64: file ? await toBase64(file) : undefined,
      })
      setTitle("")
      setImageUrl("")
      setFile(null)
      onAdded()
    } catch (err) {
      setError(err instanceof Error ? err.message : "添加失败")
    } finally {
      setBusy(false)
    }
  }

  const field =
    "h-9 rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
      <h2 className="text-sm font-semibold">手动添加商品</h2>
      <div className="grid gap-3 md:grid-cols-[1fr_1fr_160px_auto]">
        <input
          required
          aria-label="原标题"
          placeholder="原标题"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={field}
        />
        <div className="flex gap-2">
          <input
            aria-label="主图链接"
            placeholder="主图链接（或右侧选择文件）"
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
            disabled={!!file}
            className={`${field} min-w-0 flex-1`}
          />
          <label className="flex h-9 cursor-pointer items-center rounded-md border border-input px-3 text-sm hover:bg-accent">
            {file ? "已选图片" : "选择文件"}
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>
        <select aria-label="来源站点" value={site} onChange={(e) => setSite(e.target.value)} className={field}>
          {SITES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <Button type="submit" disabled={busy || !title || (!file && !imageUrl)}>
          {busy ? "添加中…" : "添加"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-700">
          {error}
        </p>
      )}
    </form>
  )
}
