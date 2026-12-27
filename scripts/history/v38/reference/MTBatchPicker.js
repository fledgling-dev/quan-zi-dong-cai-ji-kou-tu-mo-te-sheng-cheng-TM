function MTBatchPicker({models,value,onChange,disabled}){
 const h=c.jsx, enabled=models.filter(m=>m.enabled), key=m=>t3(m.garment,tV(m))
 const selected=new Map(); for(const v of value){if(typeof v==="string")selected.set(v,v);else{const m=enabled.find(m=>m.id===v);if(m)selected.set(key(m),v)}}
 function choose(k,v){
   const next=new Map(selected)
   if(next.get(k)===v)next.delete(k)
   else next.set(k,v)
   onChange([...next.values()])
 }
 const groups=tF.map(g=>{
   const colors=tq.filter(color=>enabled.some(m=>key(m)===t3(g.id,color.name)))
   if(!colors.length)return null
   const keys=colors.map(color=>t3(g.id,color.name)),all=keys.every(k=>selected.has(k))
   return h("fieldset",{className:"flex flex-col gap-2",children:[
    h("legend",{className:"text-xs font-medium",children:[g.name," · 已选 "+keys.filter(k=>selected.has(k)).length+" 色　",
    h("button",{type:"button",disabled,className:"underline",onClick:()=>{
      const next=new Map(selected)
      for(const k of keys)if(all)next.delete(k);else if(!next.has(k))next.set(k,k)
      onChange([...next.values()])
    },children:all?"取消该款全部颜色":"选该款全部颜色"},"toggle")]}, "heading"),
    ...colors.map(color=>{
      const k=t3(g.id,color.name)
      function card(m){
        const v=m?m.id:k,checked=selected.get(k)===v
        const label=m?"#"+m.id+" · "+(m.side==="dual"?"双面":m.side==="back"?"背面":"正面"):"自动选用"
        return h("label",{className:"flex items-center gap-2 rounded-md border px-2 py-1 text-xs",style:{cursor:disabled?"default":"pointer",borderColor:checked?"#1671ce":undefined,background:checked?"rgba(22,113,206,.09)":undefined},children:[
          h("input",{type:"checkbox",checked,disabled,onChange:()=>choose(k,v)},"check"),
          m&&h("img",{src:tX(m.image),alt:"",loading:"lazy",style:{width:50,height:66,objectFit:"contain",borderRadius:4}},"pic"),
          h("span",{children:[label,h("small",{className:"block text-muted-foreground",children:m?(m.name||m.note||"未命名")+" · 已用 "+(m.uses||0)+" 次":"按方向和使用次数匹配"},"info")]},"name")
        ]},v)
      }
      return h("div",{className:"flex flex-wrap items-center gap-2",children:[h("strong",{className:"text-xs",children:color.name},"color"),card(null),...enabled.filter(m=>key(m)===k).map(card)]},k)
    })
   ]},g.id)
 }).filter(Boolean)
 return h("div",{className:"flex flex-col gap-3",children:[h("p",{className:"text-xs text-muted-foreground",children:groups.length?"每个款式颜色选一个模特或自动选用，再点取消。第一项成功的试穿图作为主图。仅显示参与自动选用的模特。":"请先在模特库启用模特。"},"help"),selected.size!==value.length&&h("button",{type:"button",disabled,onClick:()=>onChange([...selected.values()]),children:"清除已失效模特"},"clear"),...groups]})
}

