"use client"

import { useState } from "react"
import useSWR from "swr"
import { Button } from "@/components/ui/button"
import { fetcher } from "./api"

type Info = { provider: "superbed" | "license" | "none"; hasToken: boolean; tokenTail: string; fromEnv: boolean }
type TestResult = { ok: boolean; url?: string; reachable?: boolean; contentType?: string; error?: string }

const PROVIDER_TEXT: Record<Info["provider"], string> = {
  superbed: "聚合图床（Superbed）",
  license: "卡密服务器公网存储",
  none: "未配置：导出表格里的图片仍是本机地址，妙手读不到",
}

export function ImageHostPanel() {
  const { data, mutate } = useSWR<Info>("/api/imagehost", fetcher)
  const [token, setToken] = useState("")
  const [busy, setBusy] = useState<"save" | "test" | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [result, setResult] = useState<TestResult | null>(null)

  async function save(value: string) {
    setBusy("save")
    setMessage(null)
    try {
      const res = await fetch("/api/imagehost", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: value }),
      })
      if (!res.ok) throw new Error("保存失败")
      setToken("")
      setResult(null)
      setMessage(value ? "令牌已保存" : "令牌已清除")
      mutate()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "保存失败")
    } finally {
      setBusy(null)
    }
  }

  async function test() {
    setBusy("test")
    setMessage(null)
    setResult(null)
    try {
      const res = await fetch("/api/imagehost", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token }),
      })
      setResult((await res.json()) as TestResult)
    } catch (e) {
      setResult({ ok: false, error: e instanceof Error ? e.message : "测试失败" })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5">
      <h2 className="text-base font-semibold">发布用图床（妙手 / TEMU 抓图）</h2>
      <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
        妙手要从公网下载图片，本机地址（127.0.0.1）它访问不到。填上聚合图床 superbed.cn 的令牌后，导出 TEMU 表格时会把用到的图片自动传到图床，并把表格里的地址换成公网链接；同一张图不会重复上传。
      </p>
      {data && (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted-foreground">当前使用</dt>
          <dd>{PROVIDER_TEXT[data.provider]}</dd>
          {data.hasToken && (
            <>
              <dt className="text-muted-foreground">令牌</dt>
              <dd>
                已保存（…{data.tokenTail}）{data.fromEnv && "，来自环境变量 SUPERBED_TOKEN"}
              </dd>
            </>
          )}
        </dl>
      )}
      <input
        type="password"
        autoComplete="off"
        aria-label="Superbed 令牌"
        placeholder={data?.hasToken ? "重新填写会覆盖已保存的令牌" : "粘贴 Superbed 令牌"}
        value={token}
        onChange={(e) => setToken(e.target.value)}
        className="h-9 rounded-md border border-input bg-background px-3 text-sm"
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button size="sm" disabled={busy !== null || !token.trim()} onClick={() => save(token)}>
          {busy === "save" ? "保存中…" : "保存令牌"}
        </Button>
        <Button size="sm" variant="outline" disabled={busy !== null || (!token.trim() && !data?.hasToken)} onClick={test}>
          {busy === "test" ? "测试中…" : "测试上传"}
        </Button>
        {data?.hasToken && !data.fromEnv && (
          <Button size="sm" variant="ghost" disabled={busy !== null} onClick={() => save("")}>
            清除令牌
          </Button>
        )}
        {message && (
          <span role="status" className="text-sm text-muted-foreground">
            {message}
          </span>
        )}
      </div>
      {result && (
        <div role="status" className="flex flex-col gap-2 rounded-md bg-muted px-3 py-2 text-sm">
          {result.ok ? (
            <>
              <span className="font-medium text-emerald-700">
                上传成功{result.reachable ? "，公网可直接打开" : "，但本机暂时打不开这条链接，请稍后再试"}
              </span>
              <a href={result.url} target="_blank" rel="noreferrer" className="break-all text-xs underline">
                {result.url}
              </a>
              {result.contentType && <span className="text-xs text-muted-foreground">类型：{result.contentType}</span>}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={result.url || "/placeholder.svg"} alt="图床测试图" className="size-16 rounded border border-border" />
            </>
          ) : (
            <span className="text-red-700">上传失败：{result.error}</span>
          )}
        </div>
      )}
    </div>
  )
}
