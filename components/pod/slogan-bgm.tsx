"use client"

import { useRef, useState } from "react"

// 只有用户点击这句话才会创建并播放音频；再点一次停止。页面加载时不会触发任何声音。
export function SloganBgm() {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState(false)

  function toggle() {
    if (!audio.current) {
      const a = new Audio("/audio/bgm.mp3")
      a.addEventListener("ended", () => setPlaying(false))
      a.addEventListener("pause", () => setPlaying(false))
      a.addEventListener("play", () => setPlaying(true))
      audio.current = a
    }
    const a = audio.current
    if (a.paused) {
      a.currentTime = 0
      void a.play().catch(() => setPlaying(false))
    } else {
      a.pause()
    }
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={playing}
      title={playing ? "点击停止音乐" : "点击播放音乐"}
      className={`mx-2 inline-flex items-center rounded-full border px-3 py-0.5 align-middle text-sm font-normal tracking-normal transition-colors ${
        playing
          ? "border-primary bg-primary/10 text-primary"
          : "border-border text-muted-foreground hover:border-primary hover:text-foreground"
      }`}
    >
      莫愁千里路，自有到来风
    </button>
  )
}
