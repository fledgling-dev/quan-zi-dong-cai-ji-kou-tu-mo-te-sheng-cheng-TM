'use strict'
const XLSX=require('./mt-biff8.cjs')
const [instructions,headers]=require('./mt-miaoshou.json')
function sheets(rows,opts){
 const books={},groups=new Map(),stock=String(opts.mtStock??'').trim()||'1000'
 if(stock&&!/^\d{1,9}$/.test(stock))throw Error('SKU 库存请填非负整数，留空默认 1000')
 for(const r of rows){
 const id=String(r[3])
 if(!groups.has(id))groups.set(id,[])
 groups.get(id).push(r)
 }
 let data=[],part=0
 function flush(){
 if(!data.length)return
 const sheet=XLSX.utils.aoa_to_sheet([[instructions],[],[],[],[],[],[],[],headers,...data])
 sheet['!merges']=[XLSX.utils.decode_range('A1:L8')]
 sheet['!cols']=[22,48,12,44,22,13,15,30,28,18,28,18,18,18,14,14,32,14,45,12,17,18].map(wch=>({wch}))
 const book=XLSX.utils.book_new()
 XLSX.utils.book_append_sheet(book,sheet,'模版')
 const buf=XLSX.write(book,{type:'buffer',bookType:'biff8',bookSST:true})
 const filename='TEMU上传表格'+(part?'-'+(part+1):'')+'.xls'
 books[filename]=[new Uint8Array(buf),{level:6}]
 data=[];part++
 }
 for(const [id,group] of groups){
 if(group.length>65527)throw Error('单款超出 XLS 行数限制')
 if(data.length+group.length>20000)flush()
 const images=[...new Set(group.map(r=>r[16]).filter(Boolean))].join('，')
 if(images.length>32767)throw Error('商品主图链接过多，请分颜色导出')
 group.forEach((r,index)=>{
 const v=Array(22).fill(null)
 v[0]=id
 if(!index){
 v[1]=String(r[4]||'').trim()||String(r[5]||'').trim()
 if(!v[1])throw Error('缺少产品名称 '+id)
 v[2]='CNY';v[3]=images
 v[10]=[opts.origin?'产地:'+opts.origin:'',opts.customProduct?'是否定制品:'+opts.customProduct:''].filter(Boolean).join('；')||null
 }
 v[14]=String(r[13]);v[15]=String(r[15]);v[16]=String(r[25]);v[17]=Number(r[18]);v[18]=r[16];v[19]=Number(stock)
 v[20]=Number(r[23])/1000;v[21]=r.slice(20,23).join('X')
 if(!v[0]||!v[18]||!Number.isFinite(v[17])||v[17]<=0||!Number.isFinite(v[20]))throw Error('请检查商品编号、图片、价格和重量 '+id)
 data.push(v)
 })
 }
 flush()
 return books
}
module.exports=sheets
