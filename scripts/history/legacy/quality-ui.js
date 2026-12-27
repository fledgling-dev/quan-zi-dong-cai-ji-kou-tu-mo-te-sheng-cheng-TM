;(()=>{
 if(typeof window==='undefined'||customElements.get('mt-quality'))return
 const labels={NONE:'待审核',WAIT:'审核未完成',PASS:'审核通过',REVIEW:'需人工复核',BLOCK:'已拦截'}
 class Quality extends HTMLElement{
  static observedAttributes=['item','revision']
  connectedCallback(){this.load()}
  attributeChangedCallback(){if(this.isConnected)this.load()}
  async load(body){
   const key=this.getAttribute('item'),seq=this.seq=(this.seq||0)+1
   try{
    const res=await fetch('/api/title-batch?quality='+key,body?{method:'POST',headers:{'Content-Type':'application/json','x-mt-quality':'1'},body:JSON.stringify(body)}:{cache:'no-store'})
    if(!res.ok)throw Error()
    const {token,strength,audit,history}=await res.json()
    if(this.seq!==seq)return
    const product=key.startsWith('p')
    const root=this.shadowRoot||this.attachShadow({mode:'open'})
    root.innerHTML=`<style>:host{display:block;font:13px/1.6 system-ui}summary{cursor:pointer}summary,section{padding:5px 0}span{font-weight:600}button{font:inherit;color:inherit;background:none;border:1px solid #9997;border-radius:6px;cursor:pointer;padding:2px 8px}input{vertical-align:middle;width:48%}small{display:block;opacity:.78;overflow-wrap:anywhere}</style><details><summary><span></span>智能融合 · <b></b></summary><section><small></small><input aria-label="融合强度" type="range" min="0" max="100"><output></output> <button>保存</button> <button></button><small>0 保留原色，强度越高越贴合布料。重新本机合成后生效。</small></section></details>`
    const find=s=>root.querySelector(s),bar=find('input'),value=find('output'),badge=find('span')
    if(this.hasAttribute('batch'))find('details').hidden=true
    if(audit){
     if(body?.decision)window.dispatchEvent(new CustomEvent('mt-decision',{detail:{id:Number(key.slice(1)),...audit}}))
     if(audit.status==='REVIEW'&&!audit.reason.startsWith('文案')){
      const panel=document.createElement('div')
      panel.textContent=audit.reason+' '
      for(const decision of ['PASS','BLOCK']){
       const button=document.createElement('button')
       button.type='button'
       button.textContent=decision==='PASS'?'确认印花通过':'拒绝印花'
       button.onclick=()=>{if(confirm(button.textContent+'？仅对当前印花生效。'))this.load({token,decision})}
       panel.append(button)
      }
      root.append(panel)
     }else if(this.hasAttribute('batch')||body?.decision){
      const note=document.createElement('div')
      note.textContent=labels[audit.status]+' · '+audit.reason
      root.append(note)
     }
     badge.textContent=labels[audit.status]+'　'
     badge.style.color=audit.status==='PASS'?'#159660':audit.status==='BLOCK'?'#db4141':'#bb801f'
     find('small').textContent=audit.reason+(audit.status==='PASS'?'':' · 各款式按对应标题核验')
    }
    for(const record of history||[]){
     const details=document.createElement('details'),summary=document.createElement('summary'),content=document.createElement('div')
     summary.textContent='审核记录 · '+labels[record.status]+' · '+new Date(record.created).toLocaleString()
     content.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere'
     content.textContent=record.reason+'\n'+record.detail
     details.append(summary,content)
     find('section').append(details)
    }
    find('b').textContent=(strength??(product?'跟随模特':50))+(strength===null&&product?'':'%')+(body?' · 已保存':'')
    bar.value=strength??50
    bar.oninput=()=>value.textContent=bar.value+'%'
    bar.oninput()
    find('section button').onclick=()=>this.load({strength:+bar.value})
    const reset=find('section button:last-of-type')
    reset.textContent=product?'跟随模特':'恢复默认'
    reset.onclick=()=>this.load({strength:null})
   }catch{
    const root=this.shadowRoot||this.attachShadow({mode:'open'})
    root.innerHTML='<button>融合与审核读取或保存失败，点击刷新</button>'
    root.querySelector('button').onclick=()=>this.load()
   }
  }
 }
 customElements.define('mt-quality',Quality)
 const orig=window.fetch
 window.fetch=async function(...args){
  const result=await orig.apply(this,args)
  if(String(args[0]).includes('/api/title-batch')&&args[1]?.method==='POST'&&!String(args[0]).includes('quality=')){
   try{const id=JSON.parse(args[1].body).id;document.querySelectorAll('mt-quality[item="p'+Number(id)+'"]').forEach(el=>el.load())}catch{}
  }
  return result
 }
})()
