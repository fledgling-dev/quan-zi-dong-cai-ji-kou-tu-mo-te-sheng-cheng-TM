import type { Side } from "./db"

export type Garment = {
  id: string
  code: string
  name: string
  // 供应商标注的最大设计区域，仅用于展示和写进表格的自定义属性
  area: string
  // 生成空白模特时对衣服的描述
  wear: string
  // 拉链类外套：生成模特时必须拉到领口、双手不遮挡胸前
  zipped?: boolean
  // 默认印花水平中心（占画面宽度比例），拉链外套要避开中间门襟，默认 0.5
  px?: number
  sides: Side[]
  // 默认印花落点：顶部位置、宽度占画面比例、最大高度占画面比例
  front: { py: number; pw: number; maxH: number }
  back: { py: number; pw: number; maxH: number }
  // 双面款：试穿主图以背面模特的大印花为主，右下角叠一张正面模特的圆形小图（也带印花）。
  // crop：圆形小图从正面模特图顶部往下裁掉的比例（去掉头部），只留躯干。
  dual?: { back: Spot; front: Spot; crop: number }
  // 用户在模特库里自己添加的类型
  custom?: boolean
}

export type Spot = { px?: number; py: number; pw: number; maxH: number }

// 用户自定义类型只存这几个字段，落点用通用的 T 恤默认值。
export type CustomGarmentSpec = { id: string; name: string; wear: string; sides: Side[]; dual?: boolean }

const BUILTIN_GARMENTS: Garment[] = [
  {
    id: "tee",
    code: "",
    name: "男士短袖T恤",
    area: "",
    wear: "a plain {color} short-sleeve crew-neck cotton T-shirt, regular fit",
    sides: ["front", "back"],
    front: { py: 0.42, pw: 0.32, maxH: 0.3 },
    back: { py: 0.25, pw: 0.42, maxH: 0.42 },
  },
  {
    id: "ls",
    code: "D12",
    name: "男士长袖T恤（双面）",
    area: "26*20",
    wear: "a plain {color} long-sleeve crew-neck cotton T-shirt, regular fit, sleeves down to the wrists",
    sides: ["front", "back"],
    front: { py: 0.42, pw: 0.3, maxH: 0.3 },
    back: { py: 0.25, pw: 0.4, maxH: 0.4 },
    dual: {
      back: { px: 0.5, py: 0.24, pw: 0.5, maxH: 0.4 },
      front: { px: 0.42, py: 0.38, pw: 0.2, maxH: 0.14 },
      crop: 0.2,
    },
  },
  {
    id: "ls-milk",
    code: "KJ012",
    name: "男士牛奶丝长袖T恤",
    area: "26*20",
    wear: "a plain {color} long-sleeve crew-neck T-shirt made of smooth soft milk-silk fabric with a subtle sheen, close regular fit",
    sides: ["front", "back"],
    front: { py: 0.42, pw: 0.3, maxH: 0.3 },
    back: { py: 0.25, pw: 0.4, maxH: 0.4 },
  },
  {
    id: "tank",
    code: "KJ022",
    name: "男士背心",
    area: "26*20",
    wear: "a plain {color} sleeveless crew-neck tank top (vest), athletic fit, bare shoulders and arms",
    sides: ["front", "back"],
    front: { py: 0.4, pw: 0.34, maxH: 0.32 },
    back: { py: 0.25, pw: 0.4, maxH: 0.4 },
  },
  {
    id: "ls-fade",
    code: "D228",
    name: "男士渐变长袖T恤",
    area: "35*55",
    wear: "a long-sleeve crew-neck athletic T-shirt in {color} that fades smoothly from solid {color} at the shoulders and sleeves into a much lighter tint of the same colour at the hem, with small reflective strips on the shoulders",
    sides: ["front", "back"],
    front: { py: 0.36, pw: 0.4, maxH: 0.46 },
    back: { py: 0.22, pw: 0.44, maxH: 0.5 },
  },
  {
    id: "tee-2s",
    code: "DII",
    name: "男士短袖T恤（双面）",
    area: "26*20",
    wear: "a plain {color} short-sleeve crew-neck athletic T-shirt, regular fit",
    sides: ["front", "back"],
    front: { py: 0.42, pw: 0.3, maxH: 0.3 },
    back: { py: 0.25, pw: 0.4, maxH: 0.4 },
    dual: {
      back: { px: 0.5, py: 0.24, pw: 0.5, maxH: 0.4 },
      front: { px: 0.42, py: 0.38, pw: 0.2, maxH: 0.14 },
      crop: 0.2,
    },
  },
  {
    id: "tee-washed",
    code: "",
    name: "男士水洗T恤",
    area: "",
    wear: "a vintage acid-washed heavy cotton short-sleeve crew-neck T-shirt in faded {color}, relaxed regular fit, ribbed crew neck, mottled stone-washed texture with soft faded patches and slightly distressed hem",
    sides: ["front", "back"],
    front: { py: 0.4, pw: 0.34, maxH: 0.34 },
    back: { py: 0.24, pw: 0.44, maxH: 0.44 },
  },
  {
    id: "tee-wash",
    code: "红标",
    name: "红标复古水洗落肩短袖T恤",
    area: "正面53*59 背面53*70.5",
    wear: "an oversized vintage acid-washed heavy cotton short-sleeve T-shirt in faded {color}, boxy fit with dropped shoulders, thick ribbed crew neck, slightly distressed washed texture",
    sides: ["front", "back"],
    front: { py: 0.34, pw: 0.5, maxH: 0.44 },
    back: { py: 0.2, pw: 0.5, maxH: 0.5 },
  },
  {
    id: "puffer",
    code: "",
    name: "连帽棉服",
    area: "",
    wear: "a {color} short hip-length hooded puffer jacket with wide horizontal channel-quilted padded panels, stand-up collar, detachable hood resting up behind the neck, full-length zipper completely closed up to the chin and covered by a snap-button storm flap, slanted welt hand pockets at the hips, elasticated cuffs, worn over a thin white ribbed-knit inner top whose cuffs show at the wrists",
    zipped: true,
    px: 0.6,
    sides: ["front"],
    front: { py: 0.4, pw: 0.26, maxH: 0.2 },
    back: { py: 0.25, pw: 0.3, maxH: 0.3 },
  },
  {
    id: "vest",
    code: "",
    name: "五色棉服",
    area: "",
    wear: "a {color} lightweight sleeveless puffer vest (padded gilet) with horizontal channel quilting, stand-up collar, full-length front zipper completely closed up to the chin, piping trim along the armholes, hip length, worn over a long-sleeve dark brown ribbed-knit turtleneck sweater",
    zipped: true,
    px: 0.6,
    sides: ["front"],
    front: { py: 0.42, pw: 0.22, maxH: 0.14 },
    back: { py: 0.25, pw: 0.3, maxH: 0.3 },
  },
]

export const DEFAULT_GARMENT = "tee"

// 自定义类型的列表放在 globalThis 上：Next 会把不同接口打成各自的模块副本，靠版本号让每个副本都能同步到最新列表。
const shared = globalThis as unknown as { __podCustomGarments?: { version: number; list: CustomGarmentSpec[] } }
const registry = () => (shared.__podCustomGarments ??= { version: 0, list: [] })

function buildCustom(spec: CustomGarmentSpec): Garment {
  return {
    id: spec.id,
    code: "",
    name: spec.name,
    area: "",
    wear: spec.wear || `a plain {color} ${spec.name}`,
    sides: spec.sides.length ? spec.sides : ["front", "back"],
    front: { py: 0.4, pw: 0.34, maxH: 0.34 },
    back: { py: 0.25, pw: 0.42, maxH: 0.42 },
    dual: spec.dual ? {back:{px:0.5,py:0.24,pw:0.5,maxH:0.4},front:{px:0.42,py:0.38,pw:0.2,maxH:0.14},crop:0.2} : undefined,
    custom: true,
  }
}

export const GARMENTS: Garment[] = [...BUILTIN_GARMENTS]

let seenVersion = -1
function sync() {
  const { version, list } = registry()
  if (seenVersion === version) return
  seenVersion = version
  GARMENTS.length = BUILTIN_GARMENTS.length
  GARMENTS.push(...list.filter((s) => !BUILTIN_GARMENTS.some((b) => b.id === s.id)).map(buildCustom))
}

export function setCustomGarments(list: CustomGarmentSpec[]) {
  const reg = registry()
  if (JSON.stringify(reg.list) !== JSON.stringify(list)) {
    reg.list = list
    reg.version++
  }
  sync()
}

export function customGarmentSpecs(): CustomGarmentSpec[] {
  return registry().list
}

export function allGarments(): Garment[] {
  sync()
  return GARMENTS
}

export function hasGarment(id: string | null | undefined): boolean {
  return allGarments().some((g) => g.id === id)
}

export function garmentOf(id: string | null | undefined): Garment {
  sync()
  return GARMENTS.find((g) => g.id === id) ?? GARMENTS[0]
}

sync()

export type PodColor = { name: string; en: string; hex: string; dark: boolean }

export const COLORS: PodColor[] = [
  { name: "黑色", en: "pure black", hex: "#111111", dark: true },
  { name: "白色", en: "pure white", hex: "#fafafa", dark: false },
  { name: "紫色", en: "purple", hex: "#7e57c2", dark: true },
  { name: "蓝色", en: "royal blue", hex: "#2f6fdb", dark: true },
  { name: "藏青色", en: "navy blue", hex: "#1b2a4a", dark: true },
  { name: "绿色", en: "forest green", hex: "#2e7d4f", dark: true },
  { name: "橙色", en: "bright orange", hex: "#f28c28", dark: false },
  { name: "灰色", en: "medium heather grey", hex: "#9a9da2", dark: false },
  { name: "深灰色", en: "dark charcoal grey", hex: "#4a4d52", dark: true },
  { name: "雾霾蓝", en: "muted dusty haze blue (grey-blue)", hex: "#8fa6b8", dark: false },
  { name: "卡其色", en: "khaki beige", hex: "#c3b091", dark: false },
  { name: "红色", en: "classic red", hex: "#c62828", dark: true },
  { name: "粉色", en: "soft pink", hex: "#f4a7b9", dark: false },
]

export const COLOR_NAMES = COLORS.map((c) => c.name)

export function colorOf(name: string): PodColor {
  return COLORS.find((c) => c.name === name) ?? COLORS[0]
}

// 印花分浅色（要放在深色衣服上）和深色两种：浅色印花对标黑色，深色印花对标白色。
export const toneColor = (tone: "black" | "white" | null | undefined) => (tone === "white" ? "白色" : "黑色")

export function modelColor(m: { color?: string | null; tone: "black" | "white" }): string {
  return m.color && COLOR_NAMES.includes(m.color) ? m.color : toneColor(m.tone)
}
