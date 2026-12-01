"use client"

import { useState } from "react"
import useSWR from "swr"
import { Button } from "@/components/ui/button"
import { fetcher } from "./api"

type Info = {
  filesDir: string
  defaultDir: string
  dataDir: string
  legacy: string[]
  locked: boolean
  online: boolean
  freeBytes: number | null
}

const gb = (n: number) => `${(n / 1024 ** 3).toFixed(1)} GB`

export function StoragePanel() {
  const { data, mutate } = useSWR<Info>("/api/storage", fetcher)
  const [dir, setDir] = useState("")
  const [migrate, setMigrate] = useState(true)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function save() {
    setBusy(true)
    setMessage(null)
    try {
      const res = await fetch("/api/storage", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ filesDir: dir, migrate }),
      })
      const body = (await res.json().catch(() => ({}))) as { error?: string }
      if (!res.ok) throw new Error(body.error || "切换失败")
      setMessage("已切换，之后新图片都会存到新位置")
      setDir("")
      mutate()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "切换失败")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
      <h2 className="text-base font-semibold">商品图片存放位置</h2>
      <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
        商品库图片（主图、印花、模特图）都存在这个目录，数据库里只记文件名，所以上百万商品也不会让数据库变大。可以指向一块大硬盘，或局域网共享盘（Windows 写法如 \\NAS\pod\files）。
      </p>
      {data && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">当前位置</dt>
          <dd className="break-all">
            {data.filesDir}
            {!data.online && <span className="ml-2 text-red-700">（当前打不开，检查盘是否已连接）</span>}
          </dd>
          <dt className="text-muted-foreground">剩余空间</dt>
          <dd>{data.freeBytes === null ? "未知" : gb(data.freeBytes)}</dd>
          {data.legacy.length > 0 && (
            <>
              <dt className="text-muted-foreground">旧位置</dt>
              <dd className="break-all text-xs">{data.legacy.join("；")}（新位置找不到图片时仍会去旧位置找）</dd>
            </>
          )}
        </dl>
      )}
      {data?.locked ? (
        <p className="text-xs text-muted-foreground">图片目录由环境变量 POD_FILES_DIR 指定，这里不能修改。</p>
      ) : (
        <div className="flex flex-col gap-2">
          <input
            aria-label="新的图片目录"
            placeholder="例如 D:\pod-files 或 \\NAS\pod\files"
            value={dir}
            onChange={(e) => setDir(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={migrate} onChange={(e) => setMigrate(e.target.checked)} />
              把现有图片复制到新位置（旧文件保留）
            </label>
            <Button size="sm" disabled={busy || !dir.trim()} onClick={save}>
              {busy ? "切换中…" : "切换存放位置"}
            </Button>
            {message && (
              <span role="status" className="text-sm text-muted-foreground">
                {message}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
