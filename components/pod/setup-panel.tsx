"use client"

import { useState } from "react"
import { Button, buttonVariants } from "@/components/ui/button"
import type { Device } from "@/lib/db"

import { StoragePanel } from "./storage-panel"

function CopyBlock({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="flex items-start gap-2">
        <code className="min-w-0 flex-1 rounded-md bg-muted px-3 py-2 text-xs leading-relaxed break-all">{value}</code>
        <Button
          size="sm"
          variant="outline"
          onClick={async () => {
            await navigator.clipboard.writeText(value)
            setCopied(true)
            setTimeout(() => setCopied(false), 1500)
          }}
        >
          {copied ? "已复制" : "复制"}
        </Button>
      </div>
    </div>
  )
}

function ago(iso: string) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return `${s} 秒前`
  if (s < 3600) return `${Math.round(s / 60)} 分钟前`
  return `${Math.round(s / 3600)} 小时前`
}

export function SetupPanel({ devices, accessKey, openApi }: { openApi:()=>void; devices: Device[]; accessKey: string }) {
  const [origin] = useState(() => (typeof window === "undefined" ? "" : window.location.origin))
  const isLocal = /localhost|127\.0\.0\.1/.test(origin)

  return (
    <section className="grid gap-6 lg:grid-cols-2">
      <div className="lg:col-span-2">
        <StoragePanel />
      </div>
      <div className="lg:col-span-2">
        <Button variant="outline" onClick={openApi}>API 设置 · 图床令牌与测试上传 →</Button>
      </div>
      <div className="flex flex-col gap-5 rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">主机连接信息</h2>
        {isLocal && (
          <p className="rounded-md bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
            你现在是用 localhost 打开的。分机无法访问 localhost，请在主机上查到局域网 IP（Windows 用 ipconfig，Mac 用 ifconfig），把下面地址里的 localhost 换成该 IP，例如 http://192.168.1.10:3000。
          </p>
        )}
        <CopyBlock label="主机地址" value={origin} />
        <CopyBlock label="访问密钥（分机与采集脚本使用）" value={accessKey} />

        <h3 className="pt-2 text-sm font-semibold">1. 采集端：安装油猴脚本</h3>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
          在浏览器用 Tampermonkey 安装下面的脚本，它已内置主机地址和密钥。在 Temu、亚马逊等站点采集并审核通过的商品，会把原标题和原主图直接发送到主机数据库。
        </p>
        <a href="/collector.user.js" className={`${buttonVariants({ size: "lg" })} self-start`}>
          安装采集脚本
        </a>

        <h3 className="pt-2 text-sm font-semibold">2. 分机：启动抠图程序</h3>
        <p className="text-sm leading-relaxed text-muted-foreground text-pretty">
          在需要抠图的电脑上安装 Python 3.10+，下载并解压分机程序包，然后运行命令。可以同时开多台分机，任务自动分配，抠好的印花都会汇总到主机。
          抠图算法与「Temu POD 印花提取」一致：填了 Google Key 就由 Google AI 图片模型抠图并补全白色部分，本地 U2-Net 负责识别黑/白衣服、对齐校对和兜底。
        </p>
        <a
          href="/api/worker/files/pod-worker.zip"
          className={`${buttonVariants({ size: "sm", variant: "outline" })} self-start`}
        >
          下载分机程序包 pod-worker.zip
        </a>
        <CopyBlock label="安装依赖（在解压目录内）" value="pip install -r requirements.txt" />
        <CopyBlock
          label="启动分机（仅本地抠图）"
          value={`python sub_machine.py --host ${origin} --key ${accessKey} --name 分机A`}
        />
        <CopyBlock
          label="启动分机（本地 + Google AI 兜底，国内加 --proxy）"
          value={`python sub_machine.py --host ${origin} --key ${accessKey} --name 分机A --google-key 你的GoogleAPIKey`}
        />
      </div>

      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5">
        <h2 className="text-base font-semibold">在线设备</h2>
        {devices.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">还没有设备连接。</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border">
            {devices.map((d) => {
              const online = Date.now() - new Date(d.last_seen).getTime() < 30000
              return (
                <li key={d.name} className="flex items-center gap-3 py-3 text-sm">
                  <span
                    aria-label={online ? "在线" : "离线"}
                    className={`size-2 rounded-full ${online ? "bg-emerald-500" : "bg-zinc-300"}`}
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate font-medium">{d.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {d.role === "sub" ? "抠图分机" : "采集端"} · {d.ip || "未知 IP"} · {ago(d.last_seen)}
                    </span>
                  </div>
                  {d.role === "sub" && (
                    <span className="text-xs text-muted-foreground">
                      {d.current_job ? `处理 #${d.current_job}` : "空闲"} · 累计 {d.done_count}
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
