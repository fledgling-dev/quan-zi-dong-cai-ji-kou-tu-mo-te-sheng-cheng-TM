export const MODEL_ATTRIBUTE_FIELDS = [
  { key: "audience", label: "适用人群", options: ["男士", "女士", "男女通用", "儿童"] },
  { key: "category", label: "商品品类", options: ["T恤", "背心", "卫衣", "衬衫", "外套"] },
  { key: "neckline", label: "领型", options: ["圆领", "V领", "翻领", "连帽", "高领"] },
  { key: "sleeve", label: "袖长", options: ["短袖", "长袖", "无袖", "七分袖"] },
  { key: "fit", label: "版型", options: ["宽松", "常规", "修身", "落肩", "超宽松"] },
  { key: "fabric", label: "面料", options: ["纯棉", "棉混纺", "聚酯纤维", "针织面料"] },
  { key: "finish", label: "工艺与细节", options: ["水洗做旧", "矿物水洗", "落肩", "罗纹领口"] },
  { key: "style", label: "服装风格", options: ["休闲", "街头", "复古", "美式", "运动", "嘻哈", "摇滚", "简约", "潮流", "户外", "学院风", "工装风"] },
  { key: "season", label: "适用季节", options: ["春季", "夏季", "秋季", "冬季", "四季"] },
  { key: "occasion", label: "适用场景", options: ["日常", "街头", "旅行", "聚会", "运动", "居家", "通勤", "约会", "音乐节", "演唱会", "度假", "户外休闲", "健身"] },
  { key: "feature", label: "功能特性", options: ["透气", "弹力", "吸湿", "轻薄", "柔软", "速干", "保暖", "耐磨", "易护理", "抗皱", "防晒"] },
] as const
export type ModelAttributes = Record<string, string>
export function parseModelAttributes(value: unknown): ModelAttributes {
  try {
    const parsed = typeof value === "string" ? JSON.parse(value) : value
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {}
    const result: ModelAttributes = {}
    for (const field of MODEL_ATTRIBUTE_FIELDS) {
      const v = (parsed as Record<string, unknown>)[field.key]
      if (typeof v === "string" && v.trim()) result[field.key] = v.trim().slice(0, 120)
    }
    // Preserve the old optional field even though it is no longer displayed.
    const old = (parsed as Record<string, unknown>).benefit
    if (typeof old === "string" && old.trim()) result.benefit = old.trim().slice(0, 120)
    const oldColor = (parsed as Record<string, unknown>).titleColor
    if (typeof oldColor === "string" && oldColor.trim()) result.titleColor = oldColor.trim().slice(0, 120)
    return result
  } catch { return {} }
}
