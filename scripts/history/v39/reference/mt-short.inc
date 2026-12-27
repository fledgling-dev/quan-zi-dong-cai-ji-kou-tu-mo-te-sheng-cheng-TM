 if(!chosen){
  // Only reached for a passed design after both original candidates failed.
  const eng=en.join(' '), chinese=zh.join(' ')
  const ideas=[]
  function addTheme(enText,cnText){
   const theme=clean(enText).trim()
   if(theme&&cnText&&theme.length<=42&&cnText.length<=18&&!list.test(theme)&&!list.test(cnText))ideas.push({theme,cn:cnText})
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
  for(const item of ideas){
   for(let level=4;level>=0;level--){
    const x=form(item,level)
    if(x.title.length<=150){chosen=x;break}
   }
   if(chosen)break
  }
 }
 if(!chosen)return {...obj,mtIssue:'未能提取可靠的中英文短主题或核心属性超限，请检查文案'}

