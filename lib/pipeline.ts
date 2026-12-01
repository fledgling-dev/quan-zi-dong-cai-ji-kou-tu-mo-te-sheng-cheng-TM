import { db, getProduct, getSettings, updateProduct, type BlankModel, type Side, type Tone } from "./db"
import { composeOnModel, detectSide, detectTone, generateBlankModel, pickBlankModel } from "./compose"
import { readFileRel, saveFile } from "./files"
import { DEFAULT_GARMENT, garmentOf, modelColor, toneColor } from "./garments"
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

function readImages(raw: string | null): Record<string, string> {
  try {
    return raw ? (JSON.parse(raw) as Record<string, string>) : {}
  } catch {
    return {}
  }
}

function chosenModel(modelId: number | null | undefined): BlankModel | undefined {
  if (!modelId) return undefined
  return db().prepare("SELECT * FROM blank_models WHERE id = ?").get(modelId) as BlankModel | undefined
}

async function composeColor(id: number, garment: string, color: string, opts: { modelId?: number | null; chosen?: BlankModel } = {}) {
  const p = getProduct(id)
  if (!p?.print_image) throw new Error("还没有抠出的印花")
  const side: Side = opts.chosen
    ? opts.chosen.side
    : (garmentOf(garment).sides as Side[]).includes(p.print_side ?? "front")
      ? (p.print_side ?? (await runSide(id)))
      : "front"

  let blank = opts.chosen ?? pickBlankModel(garment, color, side, opts.modelId)
  if (!blank) blank = await generateBlankModel(garment, color, side)

  const jpg = await composeOnModel(blank, await readFileRel(p.print_image))
  const rel = await saveFile("model", id, jpg, "jpg")
  db().prepare("UPDATE blank_models SET uses = uses + 1 WHERE id = ?").run(blank.id)
  const images = { ...readImages(getProduct(id)?.model_images ?? null), [`${garment}:${color}`]: rel }
  updateProduct(id, { model_images: JSON.stringify(images) })
  return { rel, blankId: blank.id }
}

export async function runModel(id: number, opts: { modelId?: number | null } = {}) {
  const p = getProduct(id)
  if (!p?.print_image) throw new Error("还没有抠出的印花")
  // 指定了模特就严格按它的款式、颜色、正反面合成；没指定才按印花深浅自动选黑/白短袖
  const chosen = chosenModel(opts.modelId)
  if (chosen) {
    const { rel, blankId } = await composeColor(id, chosen.garment, modelColor(chosen), { chosen })
    updateProduct(id, { model_image: rel, model_id: blankId, pipeline_error: null })
    return
  }
  const tone = p.print_tone ?? (await runTone(id))
  const { rel, blankId } = await composeColor(id, DEFAULT_GARMENT, toneColor(tone), opts)
  updateProduct(id, { model_image: rel, model_id: blankId, pipeline_error: null })
}

// 导出表格用：取某个款式+颜色对应的模特图，没有就用该颜色的空白模特现合成（没有该颜色的模特会先让 AI 生成）。
export async function colorModelImage(id: number, garment: string, color: string, generate: boolean): Promise<string | null> {
  const p = getProduct(id)
  if (!p) return null
  const hit = readImages(p.model_images)[`${garment}:${color}`]
  if (hit && (await readFileRel(hit).then(() => true, () => false))) return hit
  // 老数据：自动流水线生成的默认主图，只算「短袖T恤 + 黑/白」这一种
  if (garment === DEFAULT_GARMENT && p.model_image && color === toneColor(p.print_tone)) return p.model_image
  if (!generate || !p.print_image) return null
  return (await composeColor(id, garment, color)).rel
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
