'use strict'
const words={
 男士:"Men's",女士:"Women's",男女通用:'Unisex',儿童:"Kids'",T恤:'T-Shirt',背心:'Tank Top',卫衣:'Sweatshirt',衬衫:'Shirt',外套:'Jacket',
 圆领:'Crew Neck',V领:'V-Neck',翻领:'Turn-Down Collar',连帽:'Hooded',高领:'High Neck',短袖:'Short Sleeve',长袖:'Long Sleeve',无袖:'Sleeveless',七分袖:'3/4 Sleeve',
 宽松:'Loose Fit',常规:'Regular Fit',修身:'Slim Fit',落肩:'Drop Shoulder',超宽松:'Oversized',纯棉:'100% Cotton',棉混纺:'Cotton Blend',聚酯纤维:'Polyester',针织面料:'Knit',
 水洗做旧:'Vintage Washed',矿物水洗:'Mineral Wash',罗纹领口:'Ribbed Neckline',
 休闲:'Casual',街头:'Streetwear',复古:'Retro',美式:'American Style',运动:'Sporty',嘻哈:'Hip Hop',摇滚:'Rock',简约:'Minimalist',潮流:'Trendy',户外:'Outdoor',学院风:'Preppy',工装风:'Utility',
 透气:'Breathable',弹力:'Stretch',吸湿:'Moisture Absorbing',轻薄:'Lightweight',柔软:'Soft',速干:'Quick Dry',保暖:'Warm',耐磨:'Durable',易护理:'Easy Care',抗皱:'Wrinkle Resistant',防晒:'Sun Protective',
 日常:'Everyday Wear',健身:'Gym Workouts',户外休闲:'Outdoor Activities',旅行:'Travel',聚会:'Parties',居家:'Lounging',通勤:'Commuting',约会:'Dates',音乐节:'Music Festivals',演唱会:'Concerts',度假:'Vacations',春季:'Spring',夏季:'Summer',秋季:'Fall',冬季:'Winter',四季:'All Seasons',
 黑色:'Black',白色:'White',灰色:'Gray',蓝色:'Blue',红色:'Red',绿色:'Green'
}
const core=['audience','category','finish','fabric','fit','neckline','sleeve']
const split=v=>String(v||'').split(/[、,，]/).map(x=>x.trim()).filter(Boolean)
const entries=(a,keys)=>[...new Set(keys.flatMap(k=>split(a[k])))]
const get=o=>({...o.attributes,color:o.includeColor?o.color:''})
const mapped=(a,keys)=>entries(a,keys).map(x=>words[x]).filter(Boolean)
const norm=v=>v.toLowerCase().replace(/[’']/g,'').replace(/[-,.:;|()\s]+/g,' ').trim()
const has=(s,w)=>(' '+norm(s)+' ').includes(' '+norm(w)+' ')
exports.prompt=(lang,o)=>{
 if(lang!=='英文')return ''
 const a=o?get(o):{}
 return '\n【英文标题排序与校验】目标130–150个英文字符（含空格），最多150。优先真实准确，不为凑字数重复品类或虚构属性。'+
 (o?'必须保留印花核心主体及动作。用双中括号标记英文标题中的具体图案短语，格式 [[图案英文名]]，仅标出主体与动作，不含衣服属性、Graphic、Print或品类。程序会移除括号。'+
 '人群、品类、工艺、面料、版型、领型、袖长凡已填写必须全部出现，英文逐字采用：'+mapped(a,core).join(' / ')+'。中文标题也要包含所有上述已填属性。优先再写风格、功能和允许的颜色：'+mapped(a,['style','feature','color']).join(' / ')+'。最后选适用场景、季节和活动。若超长先删低优先级词，禁止删核心属性。':'')+
 '只在印花审核通过时生成标题，其他审核规则照常执行。'
}
exports.finish=(obj,lang,o,clean)=>{
 if(!o||lang!=='英文'||!/^\s*(?:\[|【|\()\s*(?:PASS|通过)/i.test(obj.design)||!obj.title.trim())return obj
 const a=get(o),required=entries(a,core),en=mapped(a,core)
 const marker=obj.title.match(/\[\[([^\[\]]{2,80})\]\]/)
 const subject=marker?.[1].trim()
 let title=clean(obj.title.replace(/\[\[|\]\]/g,'')).replace(/\s+/g,' ').trim()
 const missing=t=>en.filter(w=>!has(t,w))
 const join=arr=>[...new Set(arr.filter(Boolean))].join(' ')
 if(subject&&required.every(k=>words[k])&&a.category&&(missing(title).length||title.length>150||title.length<130)){
  const base=join([...mapped(a,['audience','finish','fabric']),subject,'Graphic',...mapped(a,['category'])])
  const detail=mapped(a,['fit','neckline','sleeve'])
  const make=()=>base+(detail.length?', '+join(detail):'')
  const extras=mapped(a,['color','feature','style'])
  for(const x of extras)if(!has(make(),x)&&make().length+8+x.length<=150)detail.push(x==='Stretch'?'with Stretch':x==='Casual'?'for Casual Wear':x)
  let candidate=make()
  for(const x of mapped(a,['occasion','season'])){
   if(candidate.length>=130)break
   if(has(candidate,x)||x==='Everyday Wear'&&candidate.includes('Casual Wear'))continue
   const next=candidate+(candidate.includes(' for ')?' and ':' for ')+x
   if(next.length<=150)candidate=next
  }
  if(candidate.length<=150&&(missing(title).length||title.length>150||candidate.length>title.length))title=clean(candidate).trim()
 }
 if(en.includes('100% Cotton')&&!has(title,'100% Cotton')&&!/\d+\s*%|blend/i.test(title))title=title.replace(/\bcotton\b/i,'100% Cotton')
 const omitted=missing(title)
 if(omitted.length&&title.length+2+omitted.join(' ').length<=150)title=clean(title+', '+omitted.join(' ')).trim()
 const problems=missing(title)
 if(title.length>150)problems.push('超过150字符')
 let titleZh=obj.titleZh.replace(/[【】]/g,'').replace(/\[\[|\]\]/g,'').trim()
 const zh=required.filter(x=>!titleZh.includes(x)&&!(x==='水洗做旧'&&titleZh.includes('水洗')&&titleZh.includes('做旧')))
 if(titleZh&&zh.length)titleZh+=' · '+zh.join('、')
 return {...obj,title,titleZh,mtIssue:problems.length?'请核对核心属性或长度：'+problems.join('、'):''}
}




const originalPrompt=exports.prompt,originalFinish=exports.finish
function structured(lang,o){
 if(lang!=='英文'||!o)return false
 const a=get(o)
 return !!a.category&&entries(a,core).every(k=>Object.hasOwn(words,k))
}
exports.prompt=(lang,o)=>{
 if(!structured(lang,o))return originalPrompt(lang,o)+(lang==='英文'?'\n中英文标题按自然短语分段，用逗号分隔：人群及穿着场景与品类、印花主题、面料工艺、版型领型袖长。避免孤立关键词。多元素或超长时用一个简短的整体主题概括，禁止逐个列举。':'')
 return '\n【本次标题拼接规则，优先于前面的标题格式要求】仅在印花通过时，程序自动拼入人群、品类、服装属性和场景。为使标题不超过150字符，title 字段只返回英文印花主题，titleZh 只返回对应中文印花主题。两者格式均为 具体主题|精简主题，分隔符用半角竖线。英文具体主题2到6词，精简主题2到4词且不超过26字符，中文分别不超过16和10字。保留有辨识度的主题或动作。多角色、多元素直接概括为一个整体主题，不逐个列举人物、动物、物件；仅有一两个明确主体可以保留名字。不要写服装属性、人群、品类、Graphic、Print、印花、图案、括号或解释。关键词、design审核标记和风险判断仍按原要求。'
}
exports.finish=(obj,lang,o,clean)=>{
 if(!structured(lang,o)||!/^\s*(?:\[|【|\()\s*(?:PASS|通过)/i.test(obj.design)||!obj.title.trim())return originalFinish(obj,lang,o,clean)
 const a=get(o)
 const parse=v=>v.split(/[|｜]/).map(x=>x.replace(/[\[\]【】]/g,'').replace(/\s+/g,' ').trim())
 const en=parse(obj.title).map(x=>x.replace(/\s+(?:(?:graphic|print|design|tee|t[- ]?shirt|hoodie)\s*)+$/i,'').trim()),zh=parse(obj.titleZh||'').map(x=>x.replace(/(?:印花|图案|T恤|短袖|卫衣)+$/i,'').trim())
 const slang=/\b(?:shit|fuck(?:ing|ers?|ed)?)\b/i
 if(slang.test(obj.title)&&/文字|标语|字母|字体|短语|俚语/.test(obj.design)){
  en.splice(0,en.length,'Streetwear Slogan');zh.splice(0,zh.length,'街头标语')
 }
 const list=/[,，、;；\n]|(?:\band\b.*\band\b)/i
 const pair=i=>{
  const theme=clean(en[i]||'').replace(/\s+(?:graphic|print|design)$/i,'').trim()
  const cn=(zh[i]||zh[0]||'').replace(/(?:印花|图案)$/,'').trim()
  if(!theme||!cn||!/[\u3400-\u9fff]/.test(cn)||list.test(theme)||list.test(cn)||theme.length>42||theme.split(/\s+/).length>6||cn.length>18||/\b(?:t[- ]?shirt|tee|hoodie|men's|women's)\b/i.test(theme)||/T恤|男士|女士/i.test(cn))return null
  return {cn,theme}
 }
 const choices=[pair(0),pair(1)].filter(Boolean)
 const pick=k=>split(a[k]).find(x=>Object.hasOwn(words,x))
 const form=(item,level)=>{
  const {cn,theme}=item
  const style=level>=2?pick('style'):null
  const street=level>=4&&split(a.occasion).includes('街头')
  const color=level>=1?pick('color'):null
  const feature=level>=3?pick('feature'):null
  const join=(...v)=>[...new Set(v.filter(Boolean))].join(' ')
  const head=join(...mapped(a,['audience']),words[color],!street&&style!=='街头'&&words[style],...mapped(a,['category']))
  const occasion=level>=4?pick('occasion'):null
  const use=street||style==='街头'?join('for',style!=='街头'&&words[style],'Streetwear'):occasion&&occasion!=='运动'?'for '+words[occasion]:''
  const zhHead=entries(a,['audience']).join('')+[...new Set([color,style,street?'街头':use&&occasion||''].filter(Boolean))].join('')+entries(a,['category']).join('')
  const material=join(...mapped(a,['finish']),feature!=='弹力'&&words[feature],...mapped(a,['fabric']),feature==='弹力'&&(a.fabric?'with Stretch':'Stretch Fabric')).replace('Vintage Washed','Vintage-Washed')
  const shape=join(...mapped(a,['fit','sleeve','neckline'])).replace(/\b(Loose|Regular|Slim) Fit\b/,'$1-Fit').replace(/\b(Short|Long) Sleeve\b/,'$1-Sleeve')
  const zhFabric=entries(a,['fabric']).join('')+(feature||'')
  const finish=entries(a,['finish']).join('')
  const zhMaterial=feature?(finish?finish+'的':'')+feature+entries(a,['fabric']).join('')+'面料':zhFabric+finish
  const zhShape=entries(a,['fit','neckline','sleeve']).join('')
  const title=[join(head,use),theme+' Graphic',material,shape].filter(Boolean).join(', ')
  const titleZh=[zhHead,cn+'印花',zhMaterial,zhShape].filter(Boolean).join('，')
  return {title,titleZh,theme}
 }
 let chosen
 for(let level=4;level>=0&&!chosen;level--){
  chosen=choices.map(item=>form(item,level)).find(x=>x.title.length<=150)
 }
 if(!chosen){
  // Only reached for a passed design after both original candidates failed.
  const eng=en.join(' '), chinese=zh.join(' ')
  const ideas=[]
  function addTheme(enText,cnText){
   const theme=clean(enText).trim()
   if(theme&&cnText&&/[\u3400-\u9fff]/.test(cnText)&&theme.length<=42&&cnText.length<=18&&!list.test(theme)&&!list.test(cnText))ideas.push({theme,cn:cnText})
  }
  const parts=v=>v.split(/[,，、;；:：]|\s+(?:with|featuring|and)\s+|以及|和|与/i).map(t=>t.trim()).filter(Boolean)
  const animalCount=['cat','dog','bear','wolf','tiger','lion','fox','owl','bird','rabbit','frog','butterfly','horse','puppy','kitten'].filter(w=>new RegExp('\\b'+w+'(?:s|es)?\\b','i').test(eng)).length
  if(animalCount>=2&&(chinese.match(/[猫狗熊狼虎狮狐鸟兔蛙蝶马犬]/g)||[]).length>=2)addTheme('Animal Group','动物组合')
  if(/cartoon|anime/i.test(eng)&&/卡通|动漫/.test(chinese)&&list.test(eng))addTheme(/anime/i.test(eng)?'Anime Ensemble':'Cartoon Ensemble',/动漫/.test(chinese)?'动漫群像':'卡通群像')
  for(let j=en.length-1;j>=0;j--){
   const text=parts(en[j]).find(t=>!/\b(?:shirt|tee|hoodie|men|women|cotton|sleeve|neck|fit|washed|unisex)\b/i.test(t))
   const cn=parts(zh[j]||zh[0]||'').find(t=>!/T恤|男士|女士|短袖|纯棉|圆领|宽松|水洗/.test(t))
   if(text&&cn){
    const a=text.replace(/\s+(?:graphic|design|print)$/i,'').trim(),b=cn.replace(/(?:印花|图案)$/,'').trim()
    if(a.split(/\s+/).length<=6&&/^[a-z0-9]/i.test(a)&&! /\b(?:the|a|of|in|on|an|for|to|wearing)$/i.test(a)&&b.length>=2&&!/[的和与及在]$/.test(b))addTheme(a,b)
   }
  }
  const subjects=[['Cat','猫'],['Kitten','小猫'],['Dog','狗'],['Bear','熊'],['Wolf','狼'],['Tiger','老虎'],['Dragon','龙'],['Butterfly','蝴蝶'],['Bird','鸟'],['Flower','花卉'],['Rose','玫瑰'],['Mountain','山峰'],['Ocean','海洋'],['Wave','海浪'],['Sunset','日落'],['Desert','沙漠'],['Forest','森林'],['Truck','卡车'],['Car','汽车'],['Motorcycle','摩托车'],['Skull','骷髅'],['Skeleton','骷髅'],['Anime','动漫'],['Cartoon','卡通'],['Character','角色'],['Landscape','风景'],['Geometric','几何'],['Abstract','抽象'],['Typography','文字'],['Quote','语录'],['Floral','花卉'],['Animal','动物']]
  for(const [term,cn] of subjects)if(new RegExp('\\b'+term+'s?\\b','i').test(eng)&&chinese.includes(cn))addTheme(term,cn)
  if(/文字印花|纯文字|字体|英文语句|手写体|字母组合/.test(obj.design))addTheme('Statement Lettering','个性文字')
  for(const item of ideas){
   for(let level=4;level>=0;level--){
    const x=form(item,level)
    if(x.title.length<=150){chosen=x;break}
   }
   if(chosen)break
  }
 }
 if(!chosen)return {...obj,mtIssue:'未能提取可靠的中英文短主题或核心属性超限，请检查文案'}


 const {titleZh,theme}=chosen
 const title=clean(chosen.title).trim()


 const missing=mapped(a,core).filter(w=>!has(title,w))
 const mtIssue=missing.length||!title.includes(theme)||title.length>150?'请核对印花主题和核心属性：'+missing.join('、'):''
 return {...obj,title,titleZh,mtIssue}
}

