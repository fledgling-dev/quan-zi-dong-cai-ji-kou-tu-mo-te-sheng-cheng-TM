import { db, getProduct, getSettings, updateProduct, type Side, type Tone } from "./db"
import { composeOnModel, detectSide, detectTone, generateBlankModel, pickBlankModel } from "./compose"
import { readFileRel, saveFile } from "./files"
import { aiPrint, type PrintAiMode } from "./print-ai"
import { generateTitle } from "./titles"

function message(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}

export function resolveLang(site: string, productLang: string): string {
  const s = getSettings()
  return s.langMode === "fixed" ? s.fixedLang : productLang
}

export async function runTone(id: number): Promise<Tone> {
  const p = getProduct(id)
  if (!p?.print_image) throw new Error("还没有抠出的印花")
  const tone = await detectTone(await readFileRel(p.print_image))
  updateProduct(id, { print_tone: tone })
  return tone
}

export async function runSide(id: number): Promise<Side> {
  const p = getProduct(id)
  if (!p) throw new Error("商品不存在")
  const side = p.original_image ? await detectSide(await readFileRel(p.original_image)) : "front"
  updateProduct(id, { print_side: side })
  return side
}

export async function runModel(id: number, opts: { modelId?: number | null } = {}) {
  const p = getProduct(id)
  if (!p?.print_image) throw new Error("还没有抠出的印花")
  const tone = p.print_tone ?? (await runTone(id))
  const side = p.print_side ?? (await runSide(id))

  let blank = pickBlankModel(tone, side, opts.modelId)
  if (!blank) blank = await generateBlankModel(tone, side)

  const jpg = await composeOnModel(blank, await readFileRel(p.print_image))
  const rel = await saveFile("model", id, jpg, "jpg")
  db().prepare("UPDATE blank_models SET uses = uses + 1 WHERE id = ?").run(blank.id)
  updateProduct(id, { model_image: rel, model_id: blank.id, pipeline_error: null })
}

// Lets the Google image model repair a broken cutout, or draw a new variation of it, then re-composes the model photo.
export async function runPrintAi(id: number, mode: PrintAiMode, opts: { lang?: string } = {}) {
  const p = getProduct(id)
  if (!p?.print_image) throw new Error("还没有抠出的印花")
  const tone = p.print_tone ?? (await runTone(id))
  const png = await aiPrint({
    mode,
    tone,
    print: await readFileRel(p.print_image),
    original: p.original_image ? await readFileRel(p.original_image) : null,
  })
  const rel = await saveFile("print", id, png, "png")
  updateProduct(id, { print_image: rel, print_tone: await detectTone(png), cut_by: mode === "repair" ? "AI 修复" : "AI 二创", pipeline_error: null })
  if (mode === "remix") await runTitle(id, opts.lang)
  await runModel(id, { modelId: p.model_id })
}

export async function runTitle(id: number, langOverride?: string) {
  const p = getProduct(id)
  if (!p) throw new Error("商品不存在")
  const tone = p.print_tone ?? (p.print_image ? await runTone(id) : "black")
  const lang = langOverride || resolveLang(p.site, p.lang)
  const r = await generateTitle(p, lang, tone)
  updateProduct(id, {
    design_desc: r.design,
    new_title: r.title.trim(),
    new_title_zh: r.titleZh.trim(),
    title_lang: lang,
    keywords: r.keywords.join("\n"),
    pipeline_error: null,
  })
}

// Runs after a sub machine uploads a cutout: tone -> title -> model image, per the auto switches.
export async function runAfterCut(id: number) {
  const s = getSettings()
  try {
    if (!getProduct(id)?.print_tone) await runTone(id)
    if (s.autoTitle) await runTitle(id)
    if (s.autoModel) await runModel(id)
  } catch (e) {
    updateProduct(id, { pipeline_error: message(e) })
  }
}
