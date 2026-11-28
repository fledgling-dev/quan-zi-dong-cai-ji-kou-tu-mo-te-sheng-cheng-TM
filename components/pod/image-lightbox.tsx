"use client"

import { useEffect, useRef } from "react"

export type LightboxImage = { src: string; label: string; checker?: boolean }

export function ImageLightbox({
  images,
  index,
  onIndex,
  onClose,
}: {
  images: LightboxImage[]
  index: number
  onIndex: (i: number) => void
  onClose: () => void
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const current = images[index]

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose()
      else if (e.key === "ArrowLeft") onIndex((index + images.length - 1) % images.length)
      else if (e.key === "ArrowRight") onIndex((index + 1) % images.length)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [index, images.length, onClose, onIndex])

  if (!current) return null

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${current.label}大图`}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/80 p-6"
      onClick={onClose}
    >
      <div
        className={`flex max-h-[80vh] max-w-[92vw] items-center justify-center overflow-hidden rounded-lg ${
          current.checker ? "bg-[repeating-conic-gradient(#d4d4d4_0%_25%,#fff_0%_50%)] bg-[length:20px_20px]" : "bg-black"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={current.src} alt={current.label} className="max-h-[80vh] max-w-[92vw] object-contain" />
      </div>
      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
        {images.map((img, i) => (
          <button
            key={img.label}
            type="button"
            onClick={() => onIndex(i)}
            aria-current={i === index}
            className={`rounded-md px-3 py-1.5 text-sm ${
              i === index ? "bg-white text-black" : "bg-white/15 text-white hover:bg-white/25"
            }`}
          >
            {img.label}
          </button>
        ))}
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="ml-2 rounded-md bg-white/15 px-3 py-1.5 text-sm text-white hover:bg-white/25"
        >
          关闭
        </button>
      </div>
    </div>
  )
}
