// Mirrors the five tabs of the in-page collector panel (and tm-'s desktop settings). Keys are the same `cfg` keys the script reads.
export type Field =
  | { t: "check"; k: string; d: boolean; label: string; hint?: string }
  | { t: "number"; k: string; d: number; label: string; min?: number; max?: number; hint?: string }
  | { t: "text" | "password"; k: string; d: string; label: string; placeholder?: string; hint?: string }
  | { t: "textarea"; k: string; d: string; label: string }
  | { t: "select"; k: string; d: string; label: string; options: [string, string][] }
  | { t: "row"; fields: (Field | null)[] }
  | { t: "head" | "hint"; text: string }
  | { t: "kwEditor" | "sites" | "resetWords" }

export type Group = { id: string; name: string; fields: Field[] }

export const CATS: Record<string, { name: string; look: string }> = {
  cotton: { name: "纯棉T", look: "纯色均匀、平整挺括的纯黑或纯白棉 T，没有褪色、斑驳或雪花纹理；标题带「水洗 / acid wash / 做旧」的会跳过。" },
  washed: { name: "水洗T", look: "水洗 / 做旧 T 恤：面料有明显褪色、斑驳、雪花或云朵纹理，颜色不均匀，常见炭灰、复古黑、褪色黑。" },
  vest: { name: "纯棉马甲背心", look: "纯棉无袖背心 / 马甲：没有袖子，肩带或宽肩无袖款，棉质面料，纯黑或纯白。" },
  puffer: { name: "黑色羽绒服", look: "黑色羽绒服 / 棉服：有明显绗缝格子或鼓起的填充感，面料多为尼龙、有光泽，整体为黑色。" },
}

const chk = (k: string, d: boolean, label: string, hint?: string): Field => ({ t: "check", k, d, label, hint })
const num = (k: string, d: number, label: string, extra: { min?: number; max?: number; hint?: string } = {}): Field => ({
  t: "number",
  k,
  d,
  label,
  min: 0,
  ...extra,
})
const txt = (k: string, d: string, label: string, extra: { placeholder?: string; hint?: string } = {}): Field => ({
  t: "text",
  k,
  d,
  label,
  ...extra,
})
const row = (...fields: (Field | null)[]): Field => ({ t: "row", fields })
const hint = (text: string): Field => ({ t: "hint", text })
const head = (text: string): Field => ({ t: "head", text })

export const GROUPS: Group[] = [
  {
    id: "main",
    name: "采集",
    fields: [
      row(num("minSales", 20, "最低销量 / 评价数"), num("target", 60, "每次搜索采集", { min: 1 })),
      row(
        { t: "select", k: "gender", d: "men", label: "卖", options: [["men", "男装"], ["women", "女装"]] },
        num("storeCount", 3, "进店数量", { min: 1 }),
      ),
      row(num("storeTarget", 30, "每家店采集", { min: 1 }), num("maxPages", 5, "最多翻页", { min: 1 })),
      chk("userFirst", false, "把我当前搜索框里的关键词排在第一个（也会先重新搜索再采）"),
      chk("enterStore", true, "高销量商品自动进店铺采集，采完退出店铺继续"),
      row(num("storeMinSales", 500, "进店销量门槛（≥）"), null),
      head("服饰品类"),
      { t: "select", k: "category", d: "cotton", label: "品类", options: Object.entries(CATS).map(([v, c]) => [v, c.name]) },
      chk("blackOnly", true, "只要指定颜色款（按品类 / 颜色模式过滤）"),
      {
        t: "select",
        k: "colorMode",
        d: "black",
        label: "颜色模式（所有品类通用）",
        options: [["black", "只采黑色"], ["white", "只采白色"], ["rotate", "轮换：先黑色再白色"]],
      },
      row(num("blackCount", 30, "每站黑 T 采集（张）"), num("whiteCount", 30, "每站白 T 采集（张）")),
      hint("轮换模式：每个站点先用黑 T 关键词采够设定张数，再自动换成白 T 关键词（自动把 black / schwarz / noir / 黑 等换成 white / weiß / blanc / 白）。0 = 不限。"),
      hint("Etsy / Amazon 卡片不显示销量，用评价数代替；SHEIN 没有销量也没有评价时照样采，按黑色优先排序。"),
    ],
  },
  {
    id: "sites",
    name: "站点 / 关键词",
    fields: [
      { t: "kwEditor" },
      chk("kwTranslate", true, "搜索前自动把关键词翻译成该站点当地语言再搜索（用 Gemini）"),
      chk("kwAutoRand", false, "每次「开始多站点采集」前自动追加一批新随机词"),
      chk("autoPick", true, "勾选站点后自动打开该站并输入关键词开始采集"),
      row(
        { t: "select", k: "kwRandColor", d: "both", label: "随机词颜色", options: [["both", "黑白各半"], ["black", "只要黑 T"], ["white", "只要白 T"]] },
        num("kwRandCount", 10, "随机词个数", { min: 1, max: 100 }),
      ),
      hint("随机词在本地组合（颜色 + 主题 + 印花 + T 恤 + 男女），不花灵豆也不花 Gemini 费用；翻译结果会缓存，同一个词只翻译一次。「Gemini 帮我想更多词」「预览各站搜索词」需在采集页面里点。"),
      { t: "sites" },
    ],
  },
  {
    id: "filter",
    name: "过滤",
    fields: [
      chk("noPlain", true, "不采纯色款（纯黑 / 纯白 / 素色），必须有印花图案"),
      row(num("printMin", 3, "印花占比下限 %（低于算纯色）", { max: 100 }), null),
      head("印花数量（可多选）"),
      chk("printOne", true, "单个印花（只有前面或只有后面一个印花）"),
      chk("printTwo", false, "两个印花（前 + 后，或 一面 + 袖子）"),
      chk("printMulti", false, "多印花（3 个及以上，如后背 + 左右袖）"),
      hint("正面、背面、左袖、右袖各算一个印花面，用 Gemini 看图判断（需开启「审核时看图」）。都不勾 = 不限。"),
      chk("pixelCheck", true, "检测图片：颜色不对 / 印花太满的不要"),
      row(num("darkMin", 40, "黑色占比下限 %", { max: 100 }), num("lightMin", 35, "白色占比下限 %", { max: 100 })),
      { t: "textarea", k: "mustWords", d: "", label: "必含词（标题至少含一个才采，留空 = 不限）" },
      { t: "textarea", k: "skipWords", d: "", label: "跳过词（标题出现就不采）" },
      { t: "textarea", k: "removeWords", d: "", label: "标题删除词（上架标题里去掉）" },
      hint("另外会自动：删除所有尺码；秋季 / 冬季 / 秋冬 → 四季；卖男装删女性词，卖女装删男性词。"),
      { t: "resetWords" },
    ],
  },
  {
    id: "auto",
    name: "自动",
    fields: [
      txt("schedule", "", "定时开工（多个用逗号隔开，如 09:00,20:00）", { placeholder: "留空 = 不定时" }),
      row(num("dailyCap", 0, "每日最多同步（0 = 不限）"), txt("reportTime", "22:00", "日报推送时间")),
      row(num("restEvery", 30, "每采几张休息一次"), num("restMin", 3, "每次休息分钟")),
      chk("autoResume", true, "遇到验证码 / 要登录 / 国家不对：提醒我，处理好后自动继续"),
      chk("beep", true, "需要处理时电脑响提示音"),
      {
        t: "select",
        k: "pushType",
        d: "none",
        label: "微信提醒",
        options: [["none", "不推送"], ["serverchan", "Server 酱"], ["pushplus", "PushPlus"]],
      },
      { t: "password", k: "pushKey", d: "", label: "推送 SendKey / Token" },
      hint("定时开工需要浏览器开着，并至少打开一个平台网页。页面刷新或崩溃后会自动从中断处续采。"),
    ],
  },
  {
    id: "api",
    name: "AI / 去重 / 同步",
    fields: [
      head("Gemini 审核"),
      chk("useAi", true, "启用 Gemini（总开关）", "不勾选 = 所有功能都不用 Gemini：不审核、不翻译关键词，不产生任何 Gemini 费用。随机词、像素颜色判断、去重照常工作。"),
      { t: "password", k: "gemKey", d: "", label: "Gemini API Key（Google AI Studio）" },
      txt("gemModel", "gemini-4-hydrogen", "模型 / 接入点 ID", { hint: "在 aistudio.google.com/apikey 免费创建 Key；更省钱可填 gemini-3.5-flash-lite。" }),
      chk("aiCheck", true, "用 Gemini 审核每个商品（违规 / IP 侵权）"),
      chk("aiVision", true, "审核时看图（双面 / 满印 / 颜色）"),
      head("审核通过后"),
      {
        t: "select",
        k: "handoff",
        d: "host",
        label: "处理方式",
        options: [
          ["host", "发到主机（抠图 / 标题 / 模特图）"],
          ["both", "发到主机 + 同时按灵图 Alt+1 同步"],
          ["alt1", "只按灵图 Alt+1 同步（不发主机）"],
          ["click", "只自动点灵图「采集并同步」按钮"],
          ["mark", "只标绿框，我自己按 Alt+1"],
        ],
      },
      num("clickGap", 3, "每次采集间隔（秒）", { min: 1, hint: "Alt+1 没反应时，改选「自动点按钮」。" }),
      chk("saveOriginal", false, "同时把原图和标题保存到电脑"),
      head("去重（防止重复花灵豆）"),
      hint("同一个商品 ID 永远只同步一次；灵图按钮显示「再次采集」的也会跳过；主机侧以商品链接去重。"),
      chk("imgDedupe", true, "图案相似去重：不同卖家的同款图也不重复采"),
    ],
  },
]
