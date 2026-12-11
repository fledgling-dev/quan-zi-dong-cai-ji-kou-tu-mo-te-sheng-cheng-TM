import { after, NextResponse } from "next/server"
import { kickAuto, prepareCloudRecut } from "@/lib/auto"
import { parseImageProvider } from "@/lib/ai-image"
import { getProduct, updateProduct } from "@/lib/db"
import { qualifyProduct } from "@/lib/qualify"
import { createRemixProduct, parseTargets, runModel, runModels, runPrintAi, runTitle, runTone } from "@/lib/pipeline"

export const maxDuration = 300

type Step = "tone" | "title" | "model" | "models" | "recut" | "all" | "print-repair" | "print-remix" | "print-remix-new" | "qualify"

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id)
  const p = getProduct(id)
  if (!p) return NextResponse.json({ error: "商品不存在" }, { status: 404 })
  const body = (await req.json()) as {
    step: Step
    lang?: string
    modelId?: number | null
    modelIds?: number[]
    targets?: string[]
    instruction?: string
    provider?: string
    localOnly?: boolean
  }
  const provider = parseImageProvider(body.provider)

  try {
    if (body.step === "print-remix-new") {
      const newId = await createRemixProduct(id, { instruction: body.instruction })
      return NextResponse.json({ ok: true, id: newId })
    }
    if (body.step === "qualify") {
      await qualifyProduct(id)
    } else if (body.step === "recut") {
      const runCloudRecut = prepareCloudRecut(id)
      if (runCloudRecut) after(runCloudRecut)
      else {
        updateProduct(id, { cut_status: "pending", cut_error: null, cut_by: null, print_tone: null, qualified: 0 })
        kickAuto()
      }
    } else if (body.step === "tone") {
      await runTone(id)
    } else if (body.step === "title") {
      await runTitle(id, body.lang, provider)
    } else if (body.step === "model") {
      await runModel(id, { modelId: body.modelId, provider, localOnly: body.localOnly === true })
    } else if (body.step === "models") {
      const targets = parseTargets(JSON.stringify([...(body.targets ?? []), ...(body.modelIds ?? [])]))
      if (!targets.length) throw new Error("请至少选一个款式颜色")
      updateProduct(id, { target_models: JSON.stringify(targets) })
      await runModels(id, targets, { provider })
    } else if (body.step === "print-repair" || body.step === "print-remix") {
      await runPrintAi(id, body.step === "print-repair" ? "repair" : "remix", { lang: body.lang })
    } else if (body.step === "all") {
      await runTone(id)
      await runTitle(id, body.lang, provider)
      await runModel(id, { modelId: body.modelId, provider })
    }
    return NextResponse.json({ ok: true })
  } catch (e) {
    const message = e instanceof Error ? e.message : "处理失败"
    updateProduct(id, { pipeline_error: message })
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
