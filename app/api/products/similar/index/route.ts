import { NextResponse } from "next/server"
import { indexPending, indexStatus } from "@/lib/similar"

export const dynamic = "force-dynamic"
export const maxDuration = 60

export async function GET() {
  return NextResponse.json(indexStatus())
}

// 给还没有指纹的商品补指纹，一次最多跑 20 秒；界面会在有待处理商品时连续调用，直到补完。
export async function POST() {
  const done = await indexPending(20_000)
  return NextResponse.json({ done, ...indexStatus() })
}
