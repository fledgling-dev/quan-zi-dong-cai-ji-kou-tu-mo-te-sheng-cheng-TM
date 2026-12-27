const images = {google:"Gemini", qwen:"Qwen 千问", seedream:"豆包 Seedream", relay:"API 中转站"}
const vision = {...images, seedream:"豆包视觉", compatible:"OpenAI 兼容视觉接口"}
export const projects = {
  blank: ["空白模特", images],
  title: ["标题", vision],
  repair: ["印花修复", images],
  remix: ["AI 二创", images],
  tryon: ["生成模特图", {local:"本机合成", ...images}],
  matte: ["印花抠图", {local:"本机 U2-Net", auto:"Gemini + 本机兜底", ai:"Gemini", qwen:"Qwen 千问", seedream:"豆包 Seedream", relay:"API 中转站", volc:"火山抠图"}],
  side: ["印花正反面识别", {front:"不调用接口，默认正面", ...vision}],
  hosting: ["图片上传", {auto:"自动（优先聚合图床）", license:"内置图床", superbed:"聚合图床 Superbed"}],
} as const
export type Project = keyof typeof projects
export type Selections = { [P in Project]: keyof (typeof projects)[P][1] & string }
export const projectIds = Object.keys(projects) as Project[]
export function validChoice<P extends Project>(id:P, value:unknown): value is Selections[P] {
  return typeof value === "string" && Object.hasOwn(projects[id][1], value)
}
