import { generateText, Output } from "ai"
import { z } from "zod"
import sharp from "./sharp-lazy"
import { imageProvider, type ImageProvider } from "./ai-image"
import { explainAiError, textModel } from "./ai-model"
import { recordUsage } from "./ai-usage"
import { readFileRel } from "./files"
import { cloudTitle } from "./providers/cloud"
import type { Product } from "./db"
import { getTitleBank, stripBanned, type TitleBank } from "./title-bank"

function bankAsText(b: TitleBank): string {
  const dims = b.dimensions
    .map((d) => `- ${d.dimension}（${d.priority || "可选"}）：${d.keywords.join("、")}`)
    .join("\n")
  const hot = b.hot.map((d) => `- ${d.dimension}：${d.keywords.join("、")}${d.note ? `（${d.note}）` : ""}`).join("\n")
  const rules = b.rules.map((r) => `- ${r.name}：${r.text}`).join("\n")
  const banned = b.banned.length ? `\n\n【禁用词（标题中绝对不能出现，含各语种同义表达）】\n${b.banned.join("、")}` : ""
  return `【各维度关键词（中文）】\n${dims}\n\n【可塞标题热搜词（中文）】\n${hot}\n\n【标题优化公式与经验】\n${rules}${banned}`
}

const titleSchema = z.object({
  design: z.string().describe("用中文一句话描述印花图案的内容、主题、风格，例如：狼头剪影 + 复古字母，哥特摇滚风"),
  title: z.string().describe("目标语种的最终商品标题"),
  titleZh: z.string().describe("该标题对应的中文参考译文"),
  keywords: z
    .array(z.string())
    .describe("8-12 个目标语种的搜索关键词（单个词或短语，来自图案内容、风格、场景、人群），按搜索热度从高到低排列"),
})

export type TitleResult = z.infer<typeof titleSchema>

async function flattenOnGrey(rel: string): Promise<Buffer> {
  const buf = await readFileRel(rel)
  return sharp(buf)
    .resize({ width: 768, height: 768, fit: "inside" })
    .flatten({ background: "#8a8a8a" })
    .jpeg({ quality: 85 })
    .toBuffer()
}

export async function generateTitle(p: Product, lang: string, tone: "black" | "white", provider: ImageProvider = imageProvider()): Promise<TitleResult> {
  const colorWord = tone === "black" ? "黑色" : "白色"
  const { bank } = getTitleBank()

  const imagePath = p.print_image || p.original_image
  const image = imagePath ? await flattenOnGrey(imagePath) : null

  const system = `你是跨境电商 POD 男士印花 T 恤的标题优化专家。根据图片中识别出的印花内容、原标题和关键词库，写出一个新的商品标题。

${bankAsText(bank)}

硬性要求：
1. 标题语种必须是「${lang}」，写成该站点买家会自然搜索的表达，不要生硬直译；英文使用 Title Case。
2. 按公式「人群 + 品类词 + 场景词 + 图案/功能 + 风格 + 季节/版型 + 颜色/面料/细节 + 节日」组织，至少覆盖 5-8 个维度。
3. 图案/主题词必须来自图片里识别到的真实印花内容，不能凭空编造；原标题里的核心图案词优先保留，只补充关键词，不要整句替换。
4. 颜色必须是${colorWord}（成品是${colorWord}T恤）。人群固定为男士（男装）。
5. 禁止促销词和夸大词，例如 free shipping、best seller、sale、hot、2024 新款等；禁止堆砌重复词。
6. 总长度控制在 80-150 个字符，不要标点堆叠，不要 emoji。
7. 节日词只在印花内容确实相关时才前置，否则不加。
8. 同时输出 8-12 个目标语种的搜索关键词，覆盖图案主题、风格、人群、场景，每个关键词不超过 4 个单词，不含禁用词。`

  const prompt = `原标题：${p.original_title || "（无）"}\n来源站点：${p.site}\n目标语种：${lang}\n成品颜色：${colorWord}T恤\n请先识别图片里的印花内容，再生成标题。`
  let output: TitleResult
  if (provider === "google") {
    const content: Array<{ type: "text"; text: string } | { type: "image"; image: Buffer }> = [
      { type: "text", text: prompt },
    ]
    if (image) content.push({ type: "image", image })
    let modelId = "Gemini"
    try {
      const model = textModel()
      modelId = typeof model === "string" ? model : model.modelId
      const result = await generateText({
        model,
        system,
        messages: [{ role: "user", content }],
        output: Output.object({ schema: titleSchema }),
      })
      output = result.output
      recordUsage({
        provider, model: modelId, kind: "生成标题", cost: 0,
        note: `输入 ${result.totalUsage.inputTokens ?? "未知"} / 输出 ${result.totalUsage.outputTokens ?? "未知"} token（费用见 Google 账单）`,
      })
    } catch (e) {
      const err = explainAiError(e)
      recordUsage({ provider, model: modelId, kind: "生成标题", cost: 0, ok: false, note: err.message })
      throw err
    }
  } else {
    const format = '只返回 JSON 对象，包含 design（中文印花描述）、title（目标语种标题）、titleZh（中文参考译文）、keywords（字符串数组）。'
    const raw = await cloudTitle(provider, `${system}\n\n${format}`, prompt, image)
    try {
      output = titleSchema.parse(JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/gi, "")))
    } catch {
      throw new Error(`${provider === "qwen" ? "阿里千问" : "豆包"}返回的标题格式无效，请重试`)
    }
  }
  const keywords = output.keywords.map((k) => stripBanned(k, bank.banned).trim()).filter(Boolean)
  return { ...output, keywords, title: stripBanned(output.title, bank.banned) }
}
