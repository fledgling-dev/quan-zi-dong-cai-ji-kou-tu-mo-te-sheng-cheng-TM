import { generateImage } from "ai"
import sharp from "./sharp-lazy"
import { explainAiError, imageModel } from "./ai-model"
import { extractInk } from "./compose"
import type { Tone } from "./db"

export type PrintAiMode = "repair" | "remix"

function prompt(mode: PrintAiMode, tone: Tone, hasOriginal: boolean, instruction?: string): string {
  const bg = tone === "black" ? "pure solid black (#000000)" : "pure solid white (#FFFFFF)"
  const refs = hasOriginal
    ? "Image 1 is the original product photo of a T-shirt that carries the print; image 2 is a rough, partly broken cutout of that print."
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

// Sends the original photo and the current cutout to the Google image model, asks for the artwork on a flat
// tee-coloured background, then keys that background out so only the ink stays.
export async function aiPrint(opts: {
  mode: PrintAiMode
  tone: Tone
  print: Buffer
  original: Buffer | null
  instruction?: string
}): Promise<Buffer> {
  const png = async (b: Buffer, flatten: boolean) => {
    let s = sharp(b).resize({ width: 1024, height: 1024, fit: "inside", withoutEnlargement: true })
    if (flatten) s = s.flatten({ background: opts.tone === "black" ? "#000000" : "#ffffff" })
    return s.png().toBuffer()
  }
  const images: Buffer[] = []
  if (opts.original) images.push(await sharp(opts.original).resize({ width: 1280, height: 1280, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 90 }).toBuffer())
  images.push(await png(opts.print, true))

  let result
  try {
    result = await generateImage({
      model: imageModel(),
      prompt: { text: prompt(opts.mode, opts.tone, Boolean(opts.original), opts.instruction?.trim() || undefined), images },
      aspectRatio: "1:1",
    })
  } catch (e) {
    throw explainAiError(e)
  }
  const flat = await sharp(Buffer.from(result.image.uint8Array)).png().toBuffer()
  return extractInk(flat)
}
