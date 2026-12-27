import {configuredPrompt} from "./prompt-settings"
import { choice } from "./project-settings"
import sharp from "./sharp-lazy"
import { generateImageBuffer, type ImageProvider } from "./ai-image"
import { extractInk } from "./compose"
import type { Tone } from "./db"

export type PrintAiMode = "repair" | "remix" | "extract"

const EXTRACT_PROMPT = `输入是从原主图局部提取的印花参考图，图案外的均匀灰色只用于显示透明区域。以参考图为依据，在新的输出画布上按以下要求重绘印花。不要直接裁切、复制或放大参考图中的像素，不保留衣身和灰色衬底。重绘后的完整印花应尽可能占用画布可用区域，保持原始宽高比并留少量透明边距。

1、忠实保留原设计的构图、比例、轮廓、颜色、文字及元素之间的位置关系，不重新设计，不添加内容。
2、区分设计本身的视觉效果与产品、拍摄造成的影响：保留属于原设计的纹理、渐变、明暗及透明效果；去除产品材质、褶皱、反光、环境光照、投影和透视变形。
3、原设计中的均匀色块还原为均匀颜色，不将产品表面的明暗变化带入图案，不新增渐变或阴影。如果出现透明镂空的部分保留，不填充其他颜色。
4、未被印花覆盖、露出产品底色的位置设为透明，包括图案外围及内部空隙；属于印花自身的颜色应保留，不根据某一种颜色统一删除。
5、边缘忠实于原设计，不新增描边、色带、光晕、倒角或厚度。仅保留必要的抗锯齿过渡，不将产品底色混入边缘。
6、图案中的文字只在能够辨认时忠实保留；无法辨认时不要编造。

输出要求：
1、只保留独立的印花图形，移除衣服、吊牌、背景、页面上的品牌标志和其他文字。图案以独立平面设计呈现，最终图不允许出现衣身、领口、袖子、下摆、缝线或服装轮廓。把整件衣服从背景中抠出来不算完成。
2、图案居中，完整显示，四周保留少量透明留白。
3、使用真正的透明背景，输出带 Alpha 通道的 PNG；不要绘制棋盘格背景。
4、边缘清楚自然，无黑边、灰色杂边、阴影、发光、立体效果或衣服材质。
5、优先返回真正透明的 PNG。仅当无法输出透明通道时，用完全均匀的纯洋红色 #FF00FF 标记所有应透明的区域，四个画布角也必须是该色。洋红色底块仅是后处理标记，不要增加洋红描边，不要改变原有印花颜色。`

async function removeMarkedBackground(image: Buffer): Promise<Buffer | undefined> {
  const { data, info } = await sharp(image).toColourspace("srgb").ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width, height } = info
  const count = width * height
  const marked = (i: number) => data[i * 4] >= 220 && data[i * 4 + 1] <= 35 && data[i * 4 + 2] >= 220
  if (![0, width - 1, count - width, count - 1].every(marked)) return undefined
  const queue = new Uint32Array(count)
  let end = 0
  const add = (i: number) => {
    if (data[i * 4 + 3] === 0 || !marked(i)) return
    data[i * 4 + 3] = 0
    queue[end++] = i
  }
  add(0)
  for (let start = 0; start < end; start++) {
    const i = queue[start]
    if (i % width !== 0) add(i - 1)
    if (i % width !== width - 1) add(i + 1)
    if (i >= width) add(i - width)
    if (i < count - width) add(i + width)
  }
  if (end < count * 0.05 || end === count || data[count * 4 - 1] !== 0) return undefined
  return sharp(data, { raw: { width, height, channels: 4 } }).png().toBuffer()
}

async function assertNoShirtSilhouette(image: Buffer): Promise<void> {
  const size = 128
  const pixels = await sharp(image).resize(size, size, { fit: "fill" })
    .toColourspace("srgb").ensureAlpha().raw().toBuffer()
  const rows = Array.from({ length: size }, (_, y) => {
    let left = size
    let right = -1
    let count = 0
    for (let x = 0; x < size; x++) {
      if (pixels[(y * size + x) * 4 + 3] <= 128) continue
      left = Math.min(left, x)
      right = x
      count++
    }
    return { left, right, count, width: Math.max(0, right - left + 1) }
  })
  const top = rows.findIndex((r) => r.count >= 3)
  const bottom = rows.findLastIndex((r) => r.count >= 3)
  if (top < 0 || bottom - top < 40) return
  const row = (fraction: number) => rows[top + Math.round((bottom - top) * fraction)]
  const shoulder = [.18, .25, .32, .39].map(row).reduce((a, b) => a.width > b.width ? a : b)
  const body = [.53, .65, .77, .89, .96].map(row)
  const bodyWidth = body[2].width
  const neck = row(.05)
  const hasSleeves = shoulder.width >= bodyWidth * 1.24 && shoulder.width >= 55
    && body[2].left - shoulder.left >= 6 && shoulder.right - body[2].right >= 6
  const filledTorso = bodyWidth >= 35 && body.every((r) =>
    Math.abs(r.width - bodyWidth) <= bodyWidth * .10 && r.count >= r.width * .88
      && Math.abs(r.left - body[2].left) <= bodyWidth * .08)
  if (hasSleeves && filledTorso && neck.width < shoulder.width * .75) {
    throw new Error("云端返回了整件 T 恤（有袖子和衣身），没有分离出印花。已保留商品之前的印花。")
  }
}

function prompt(mode: PrintAiMode, tone: Tone, hasOriginal: boolean, hasPrint: boolean, instruction?: string): string {
  if (mode === "extract") return EXTRACT_PROMPT
  const bg = tone === "black" ? "pure solid black (#000000)" : "pure solid white (#FFFFFF)"
  const refs =
    hasOriginal && hasPrint
      ? "Image 1 is the original product photo of a T-shirt that carries the print; image 2 is a rough, partly broken cutout of that print."
      : hasOriginal
        ? "The image is a product photo of a T-shirt that carries a printed graphic."
        : "The image is a rough, partly broken cutout of a T-shirt print."
  const layout = [
    `Output ONLY the flat artwork, as it would be sent to a printing factory: centered, complete, fully visible and uncropped, on a ${bg} background that fills the whole canvas.`,
    "No T-shirt, no fabric, no wrinkles, no hanger, no model, no mockup, no shadow, no frame, no watermark, no border, no checkerboard.",
    "Keep the colours vivid and the edges clean and sharp.",
  ].join(" ")
  if (mode === "repair") {
    return [
      refs,
      "Restore the print exactly as designed: redraw the complete artwork, fill in every part that is missing, cut off or damaged in the cutout, remove any leftover fabric, folds or background, and fix blur and jagged edges.",
      "Stay faithful to the original: keep the same subject, composition, lettering, spelling, colours and halftone or line style. Do not add or change anything.",
      layout,
    ].join(" ")
  }
  return [
    refs,
    "Create a fresh, original new artwork inspired by this print: keep the same theme, mood, colour palette and print style (for example halftone, line art, vintage or streetwear), but redraw it with its own composition and details so it is clearly a new design and not a copy.",
    "Any text in the artwork must be short, correctly spelled and cleanly drawn.",
    ...(instruction ? [`Follow these extra requirements from the user (they take priority over the defaults above): ${instruction}`] : []),
    layout,
  ].join(" ")
}

// Extraction requires native transparency. Repair and remix retain their existing colour-key workflow.
export async function aiPrint(opts: {
  mode: PrintAiMode
  tone: Tone
  print: Buffer | null
  original: Buffer | null
  instruction?: string
  provider?: ImageProvider
  meter?: { cost: number }
}): Promise<Buffer> {
  const png = async (b: Buffer, flatten: boolean) => {
    let s = sharp(b).resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
    if (flatten) s = s.flatten({ background: opts.tone === "black" ? "#000000" : "#ffffff" })
    return s.png().toBuffer()
  }
  const images: Buffer[] = []
  if (opts.original) images.push(await sharp(opts.original).resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer())
  if (opts.print) images.push(await png(opts.print, true))

  const result = await generateImageBuffer({
    prompt: configuredPrompt(`print-${opts.mode}`, prompt(opts.mode, opts.tone, Boolean(opts.original), Boolean(opts.print), opts.instruction?.trim() || undefined), [opts.mode==="extract"?"Output only the print, transparent PNG with alpha.":"Shirt tone: "+opts.tone,opts.instruction].filter(Boolean).join(" ")),
    images,
    aspect: "1:1",
    resolution: opts.mode === "extract" ? "2K" : undefined,
    kind: opts.mode === "repair" ? "印花修复" : opts.mode === "remix" ? "印花二创" : "印花提取",
    provider: opts.mode==="extract" ? opts.provider : choice(opts.mode),
  })
  if (opts.meter) opts.meter.cost += result.cost
  const output = sharp(result.image)
  if (opts.mode !== "extract") return extractInk(await output.png().toBuffer())

  const meta = await output.metadata()
  const { channels } = await output.stats()
  const alpha = meta.hasAlpha ? channels.at(-1) : undefined
  if (!alpha || alpha.min > 16) {
    const transparent = await removeMarkedBackground(result.image)
    if (transparent) {
      await assertNoShirtSilhouette(transparent)
      return transparent
    }
    throw new Error("云端抠图没有返回透明背景或可安全去除的洋红色背景，请重试。")
  }
  if (alpha.max <= 24) throw new Error("云端抠图返回了空白透明图，请重试。")
  await assertNoShirtSilhouette(result.image)
  return output.png().toBuffer()
}
