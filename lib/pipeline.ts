import { choice } from "./project-settings"
import { db, getProduct, getSettings, now, updateProduct, type BlankModel, type Side, type Tone } from "./db"
import { aiApplier, composeDualOnModels, composeOnModel, detectOriginalShirtTone, detectSide, detectTone, generateBlankModel, pickBlankModel } from "./compose"
import type { ImageProvider } from "./ai-image"
import { hashBuffer, readFileRel, removeFileRel, saveFile } from "./files"
import { COLOR_NAMES, DEFAULT_GARMENT, garmentOf, modelColor, toneColor } from "./garments"
import { aiPrint, type PrintAiMode } from "./print-ai"
import { generateTitle } from "./titles"

// 双面款合成图的文件名标记：没有它的是老的单面图。
const DUAL_TAG = "2s"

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
  const originalTone = p.original_image
    ? await readFileRel(p.original_image).then(detectOriginalShirtTone).catch(() => undefined)
    : undefined
  const tone = originalTone ?? await detectTone(await readFileRel(p.print_image))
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

async function composeColor(
  id: number,
  garment: string,
  color: string,
  opts: { modelId?: number | null; chosen?: BlankModel; provider?: ImageProvider; localOnly?: boolean } = {},
) {
  const p = getProduct(id)
  if (!p?.print_image) throw new Error("还没有抠出的印花")
  const print = await readFileRel(p.print_image)
  let blank: BlankModel
  let jpg: Buffer
  let usedIds: number[]
  const selected = opts.localOnly ? "local" : opts.provider ?? choice("tryon")
  const apply = selected==="local" ? composeOnModel : aiApplier(selected)
  const pick = async (side: Side) => {
    const model = (opts.chosen?.side === side ? opts.chosen : undefined) ?? pickBlankModel(garment, color, side, opts.modelId)
    if (model) return model
    if (selected==="local") throw new Error(`本机合成缺少${color}${side === "front" ? "正面" : "背面"}的空白模特，请先在模特库添加照片。`)
    return generateBlankModel(garment, color, side, "male", choice("blank"))
  }
  if (garmentOf(garment).dual) {
    // 双面款：背面模特放大印花，右下角圆形小图是正面模特 + 小印花；两个面缺哪个就先生成哪个。
    const back = await pick("back")
    const front = await pick("front")
    blank = back
    jpg = await composeDualOnModels(back, front, print, apply)
    usedIds = [back.id, front.id]
  } else {
    const side: Side = opts.chosen
      ? opts.chosen.side
      : (garmentOf(garment).sides as Side[]).includes(p.print_side ?? "front")
        ? (p.print_side ?? (selected==="local" ? "front" : await runSide(id)))
        : "front"
    blank = await pick(side)
    jpg = await apply(blank, print)
    usedIds = [blank.id]
  }
  const rel = await saveFile("model", id, jpg, "jpg", garmentOf(garment).dual ? DUAL_TAG : undefined)
  db().prepare("INSERT OR REPLACE INTO image_origins(image,source,model_ids,created_at) VALUES (?,'local',?,?)").run(rel,JSON.stringify(usedIds),now())
  for (const used of usedIds) db().prepare("UPDATE blank_models SET uses = uses + 1 WHERE id = ?").run(used)
  const key = `${garment}:${color}`
  const prev = readImages(getProduct(id)?.model_images ?? null)
  const images = { ...prev, [key]: rel }
  updateProduct(id, { model_images: JSON.stringify(images), qualified: 0 })
  return { rel, blankId: blank.id, replaced: prev[key] }
}

// 同一个款式颜色重新合成后，旧的试穿图（和被替换的旧主图/旧印花）不再被引用，直接删掉，图库里不留重复。
function dropUnused(id: number, rels: (string | null | undefined)[]) {
  const p = getProduct(id)
  if (!p) return
  const used = new Set<string>(
    [p.original_image, p.print_image, p.model_image, ...Object.values(readImages(p.model_images))].filter(
      (r): r is string => !!r,
    ),
  )
  for (const rel of new Set(rels)) if (rel && !used.has(rel)) void removeFileRel(rel)
}

export async function runModel(id: number, opts: { modelId?: number | null; provider?: ImageProvider; localOnly?: boolean } = {}) {
  const p = getProduct(id)
  if (!p?.print_image) throw new Error("还没有抠出的印花")
  // 指定了模特就严格按它的款式、颜色、正反面合成；没指定才按印花深浅自动选黑/白短袖
  const chosen = chosenModel(opts.modelId)
  if (chosen) {
    const { rel, blankId, replaced } = await composeColor(id, chosen.garment, modelColor(chosen), { ...opts, chosen })
    updateProduct(id, { model_image: rel, model_id: blankId, pipeline_error: null })
    dropUnused(id, [replaced, p.model_image])
    return
  }
  const tone = p.print_tone ?? (await runTone(id))
  const { rel, blankId, replaced } = await composeColor(id, DEFAULT_GARMENT, toneColor(tone), opts)
  updateProduct(id, { model_image: rel, model_id: blankId, pipeline_error: null })
  dropUnused(id, [replaced, p.model_image])
}

// 目标可以是「款式:颜色」（如 tee:紫色，没有该色模特时自动生成），也兼容老数据里的模特 id。
export type Target = string | number

export function parseTargets(raw: string | null | undefined): Target[] {
  try {
    const arr = raw ? (JSON.parse(raw) as unknown) : []
    if (!Array.isArray(arr)) return []
    return arr.flatMap((v): Target[] => {
      if (typeof v === "string" && v.includes(":")) return [v]
      const n = Number(v)
      return Number.isInteger(n) && n > 0 ? [n] : []
    })
  } catch {
    return []
  }
}

// 同一个印花一次穿到多个款式+颜色的模特上；第一个成功的做产品主图，其余存进 model_images 供导出表格按颜色取图。
export async function runModels(id: number, targets: Target[], opts: { provider?: ImageProvider } = {}) {
  const p = getProduct(id)
  if (!p?.print_image) throw new Error("还没有抠出的印花")
  const seen = new Set<string>()
  const errors: string[] = []
  let main = false
  let done = 0
  const replacedFiles: (string | undefined)[] = [p.model_image ?? undefined]
  for (const target of targets) {
    let garment: string
    let color: string
    let chosen: BlankModel | undefined
    if (typeof target === "number") {
      chosen = chosenModel(target)
      if (!chosen) continue
      garment = chosen.garment
      color = modelColor(chosen)
    } else {
      ;[garment, color] = target.split(":")
      if (!garment || !COLOR_NAMES.includes(color)) continue
    }
    const key = `${garment}:${color}`
    if (seen.has(key)) continue
    seen.add(key)
    try {
      const { rel, blankId, replaced } = await composeColor(id, garment, color, { chosen, provider: opts.provider })
      replacedFiles.push(replaced)
      if (!main) {
        updateProduct(id, { model_image: rel, model_id: blankId, pipeline_error: null })
        main = true
      }
      done++
    } catch (e) {
      errors.push(`${garmentOf(garment).name}·${color}：${message(e)}`)
    }
  }
  dropUnused(id, replacedFiles)
  if (!done) throw new Error(errors.join("；").slice(0, 300) || "选的模特已被删除，请重新选择")
  if (errors.length) updateProduct(id, { pipeline_error: `部分失败：${errors.join("；")}`.slice(0, 300) })
}

// 自动流水线用：商品选过「要印的款式+颜色」就全部合成，没选过就按印花深浅出默认黑/白短袖主图。
export async function runAutoModel(id: number) {
  const targets = parseTargets(getProduct(id)?.target_models)
  if (targets.length) await runModels(id, targets)
  else await runModel(id)
}

// 导出表格用：取某个款式+颜色对应的模特图，没有就用该颜色的空白模特现合成（没有该颜色的模特会先让 AI 生成）。
export async function colorModelImage(id: number, garment: string, color: string, generate: boolean): Promise<string | null> {
  const p = getProduct(id)
  if (!p) return null
  const hit = readImages(p.model_images)[`${garment}:${color}`]
  if (hit && (await readFileRel(hit).then(() => true, () => false))) {
    // 双面款的旧图只有一个印花位置（没有右下角的正面小圆图），需要重新合成；只读模式下仍沿用旧图
    const oldSingleSide = !!garmentOf(garment).dual && !hit.includes(`-${DUAL_TAG}.`)
    if (!oldSingleSide || !generate || !p.print_image) return hit
  }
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
  updateProduct(id, { print_image: rel, print_tone: p.original_image ? tone : await detectTone(png), cut_by: mode === "repair" ? "AI 修复" : "AI 二创", pipeline_error: null, qualified: 0 })
  dropUnused(id, [p.print_image])
  if (mode === "remix") await runTitle(id, opts.lang)
  await runModel(id, { modelId: p.model_id })
}

// AI 二创：按（可选的）二创要求重绘一个新印花，单独建成一个新商品，原商品和它的印花保持不变。
export async function createRemixProduct(id: number, opts: { instruction?: string;printOnly?:boolean } = {}): Promise<number> {
  const p = getProduct(id)
  if (!p?.print_image) throw new Error("还没有抠出的印花")
  const tone = p.print_tone ?? (await runTone(id))
  const png = await aiPrint({
    mode: "remix",
    tone,
    print: await readFileRel(p.print_image),
    original: !opts.printOnly && p.original_image ? await readFileRel(p.original_image) : null,
    instruction: opts.instruction,
  })

  const ts = now()
  const info = db()
    .prepare(
      `INSERT INTO products (site, lang, source_url, original_title, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(p.site, p.lang, null, p.original_title ?? "", "AI 二创", ts, ts)
  const newId = Number(info.lastInsertRowid)
  try {
    const rel = await saveFile("print", newId, png, "png")
    updateProduct(newId, {
      print_image: rel,
      print_tone: await detectTone(png),
      image_hash: hashBuffer(png),
      cut_status: "done",
      cut_error: null,
      cut_by: "AI 二创",
      target_models: p.target_models ?? undefined,
      model_id: p.model_id ?? undefined,
      qualified: 0,
      pipeline_error: null,
    })
  } catch (e) {
    db().prepare("DELETE FROM products WHERE id = ?").run(newId)
    throw e
  }
  if(!opts.printOnly) await runAfterCut(newId)
  return newId
}

export async function runTitle(id: number, langOverride?: string, provider?: ImageProvider, campaign?:string) {
  const p = getProduct(id)
  if (!p) throw new Error("商品不存在")
  const tone = p.print_tone ?? (p.print_image ? await runTone(id) : "black")
  const lang = langOverride || resolveLang(p.site, p.lang)
  const r = await generateTitle(p, lang, tone,undefined,undefined,campaign)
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
    if (s.autoModel) await runAutoModel(id)
  } catch (e) {
    updateProduct(id, { pipeline_error: message(e) })
  }
}
