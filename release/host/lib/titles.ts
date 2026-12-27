import {createHash} from "node:crypto"
import {db,now} from "./db"
import { choice } from "./project-settings"
import { titleConfig, compatibleTitle } from "./title-provider"
import { getSetting } from "./db"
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

import {configuredPrompt,promptSetting} from "./prompt-settings"
import type {Selections} from "./api-projects"
export type TitleContext = { attributes: Record<string, string>; color: string; includeColor: boolean; campaign: string; cachedDesign?: string; titleProvider?: Selections["title"] }
export async function generateTitle(p: Product, lang: string, tone: "black" | "white", context?: TitleContext, titleProvider?: Selections["title"],campaign?:string): Promise<TitleResult> {
  const colorWord = tone === "black" ? "黑色" : "白色"
  const savedCfg = titleConfig()
  const cfg = { ...savedCfg, provider: titleProvider || context?.titleProvider || savedCfg.provider }
  const known = context ? JSON.stringify({ ...context.attributes, benefit: undefined, titleColor: undefined, ...(context.includeColor ? { 颜色: context.color } : {}) }) : ""
  const { bank } = getTitleBank()

  const rel=p.print_image||p.original_image
  const hash=!context&&rel?createHash("sha256").update(await readFileRel(rel)).digest("hex"):""
  const cached=hash?db().prepare("SELECT design FROM title_design_cache WHERE image_hash=?").get(hash) as {design:string}|undefined:undefined
  const description=context?.cachedDesign||cached?.design
  const image = description ? null : p.print_image
    ? await flattenOnGrey(p.print_image)
    : p.original_image
      ? await flattenOnGrey(p.original_image)
      : null

  const baseSystem = `你是跨境电商印花服饰的标题优化专家。根据图片中识别出的印花内容、原标题和关键词库，写出一个新的商品标题。

${bankAsText(bank)}

硬性要求：
1. 标题语种必须是「${lang}」，写成该站点买家会自然搜索的表达，不要生硬直译；英文使用 Title Case。
2. 按公式「人群 + 品类词 + 场景词 + 图案/功能 + 风格 + 季节/版型 + 颜色/面料/细节 + 节日」组织，至少覆盖 5-8 个维度。
3. 先明确识别印花中最有辨识度的主体和动作；英文标题必须自然写入确定的核心图案主题词（例如 guitar、eagle），不能仅写 generic graphic。图案词必须有图像证据，识别不清时保守描述，不能凭空编造。原标题作为参考，不要整句照抄。
4. 商品属性以用户确认的信息为准：${context ? `以本次选择的模特属性为准：${known}` : (cfg.attributes || `男士印花T恤，默认参考色为${colorWord}；未确认的面料、款式和工艺不可编造`)}。不要从印花图片推测衣服材质。
5. 禁止促销词和夸大词，例如 free shipping、best seller、sale、hot、2024 新款等；禁止堆砌重复词。
6. 总长度控制在 80-150 个字符，不要标点堆叠，不要 emoji。
7. 节日词只在印花内容确实相关时才前置，否则不加。
8. 同时输出 8-12 个目标语种的搜索关键词，覆盖图案主题、风格、人群、场景，每个关键词不超过 4 个单词，不含禁用词。`

  const chosenSystem = configuredPrompt("title", baseSystem, `目标标题语言：${lang}。商品属性：${context ? known : (cfg.attributes || `男士${colorWord}印花T恤`)}。请返回所需的结构化字段。`)
  const bankGuidance = promptSetting("title").trim() ? `\n【可编辑参考词与规则；商品已确认属性优先】\n${bankAsText(bank)}` : ""
  const cachedGuidance = description ? `\n【已保存的印花识别结果】${description}。本次不再发送图片，请仅依据该结果写图案内容；不要声称看到了未提供的图片。` : ""
  const modelGuidance = context ? `\n【本次明确选定的模特对应服装属性，优先于默认值】${known}。不得依据图片猜测缺失的衣服属性；不得默认男士、T恤或黑白色。${context.includeColor ? "可使用已确认颜色。" : "不要在标题里写服装颜色。"} 本次可选节日或活动：${context.campaign || "无"}。仅当真实适用时自然融入；优先真实、可读，不能为了覆盖维度编造。` : ""
  const guidance = cfg.keywords ? `\n用户建议使用的关键词：${cfg.keywords}。仅在符合真实商品及印花内容时自然融入英文标题，不必全部使用，不要编造商品属性。` : ''


  const system=chosenSystem + bankGuidance + guidance + modelGuidance + cachedGuidance + (campaign?" 可选活动词："+campaign.slice(0,300):"")
  const prompt=`原标题：${p.original_title || "无"}，站点：${p.site}，目标语种：${lang}。${context?.cachedDesign?"按已保存的识别结果撰写。":"请识别实际印花主题并撰写标题。"}`
  const config=cfg
  const selected=context?.titleProvider||choice("title")
  let provider:ImageProvider
  let output: TitleResult
  provider = selected==="compatible"?"relay":selected
  if (provider === "relay") {
    const model = selected === "compatible" ? config.model : getSetting("relayVisionModel")
    const entry = {provider:"relay" as const, model, kind:"生成标题", cost:0}
    try {
      output = titleSchema.parse(await compatibleTitle(system, prompt, image, selected))
      recordUsage({...entry, note:"金额未估算，请查服务商账单"})
    } catch (error) {
      recordUsage({...entry, ok:false, note:error instanceof Error ? error.message : "生成失败"})
      throw error
    }
  } else if (provider === "google") {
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
  if(hash&&!cached&&output.design.trim())db().prepare("INSERT OR IGNORE INTO title_design_cache(image_hash,design,updated_at) VALUES(?,?,?)").run(hash,output.design,now())
  if(description)output.design=description
  const keywords = output.keywords.map((k) => stripBanned(k, bank.banned).trim()).filter(Boolean)
  return { ...output, keywords, title: stripBanned(output.title, bank.banned) }
}
