'use strict'
// Keep assigned positions permanent across platforms. Never derive codes from UI order.
const styles=['tee','ls','ls-milk','tank','ls-fade','tee-2s','tee-wash','puffer','vest','tee-washed']
const colors=['黑色','白色','紫色','蓝色','藏青色','绿色','橙色','灰色','深灰色','雾霾蓝','卡其色','红色','粉色']
const sizes=['S','M','L','XL','XXL','XXXL','4XL','5XL','6XL','7XL','8XL','9XL','10XL','XS','XXS','XXXS','ONE SIZE']
const norm=x=>String(x??'').normalize('NFKC').trim().replace(/\s+/g,' ').toUpperCase()
function field(list,value){
 const key=norm(value)
 if(!key)throw Error('款式、颜色或尺码为空')
 const pos=list.indexOf(key)
 return pos<0?'X'+Buffer.from(key).toString('hex').toUpperCase()+'Z':String(pos+1).padStart(2,'0')
}
function master(product,garment){
 const id=product.gallery_no
 if(!Number.isSafeInteger(id)||id<1||id>99999999999)throw Error('请先同步图库取得正式商品编号')
 const idx=styles.indexOf(garment.id)
 const style=idx<0?field([],garment.name):String(idx+1).padStart(2,'0')
 return '52'+String(id).padStart(11,'0')+style
}
function sku(code,color,size){
 const key=norm(size).replace(/^([23])XL$/,(_,n)=>'X'.repeat(+n)+'L')
 return code+field(colors,color)+field(sizes,key)
}
async function prepare(db,rows,options,lookup){
 const active=rows.filter(row=>row.variants.length)
 const products=[...new Map(active.map(row=>[row.product.id,row.product])).values()]
 if(!products.length)return
 const keys=[...new Set(products.map(p=>p.image_hash).filter(Boolean))]
 const pairs=new Map()
 for(let i=0;i<keys.length;i+=1000){
  const batch=keys.slice(i,i+1000)
  const result=await lookup(batch)
  if(!Array.isArray(result?.pairs))throw Error('图库未返回商品编号，请检查连接')
  for(const v of result.pairs){
   if(!Number.isSafeInteger(v.num)||v.num<1||!batch.includes(v.ident)||pairs.has(v.ident))throw Error('图库编号响应异常')
   pairs.set(v.ident,v)
  }
 }
 const missing=[],used=new Map()
 for(const p of products){
  const pair=pairs.get(p.image_hash)
  if(!pair){missing.push('临时 #'+p.id);continue}
  if(p.gallery_no!=null&&p.gallery_no!==pair.num)throw Error('编号冲突：本机 #'+p.gallery_no+' 与图库 #'+pair.num+' 不一致，请核对图库来源')
  if(used.has(pair.num)&&used.get(pair.num)!==p.image_hash)throw Error('图库存在重复编号 #'+pair.num)
  used.set(pair.num,p.image_hash)
 }
 if(missing.length)throw Error(missing.length+' 件未取得图库编号，请先上传同步后再导出：'+missing.slice(0,10).join('、'))
 const update=db.prepare('UPDATE products SET gallery_no=?,gallery_first_at=coalesce(?,gallery_first_at) WHERE id=? AND image_hash=? AND trashed_at IS NULL AND (gallery_no IS NULL OR gallery_no=?)')
 const collision=db.prepare('SELECT id FROM products WHERE gallery_no=? AND image_hash IS NOT ? AND trashed_at IS NULL LIMIT 1')
 db.exec('BEGIN IMMEDIATE')
 try{
  for(const p of products){
   const v=pairs.get(p.image_hash)
   if(collision.get(v.num,p.image_hash))throw Error('本机编号 #'+v.num+' 对应多个商品，请核对图库')
   if(!update.run(v.num,v.first_at??null,p.id,p.image_hash,v.num).changes)throw Error('商品状态已变化，请刷新重试')
   p.gallery_no=v.num
  }
  db.exec('COMMIT')
 }catch(err){db.exec('ROLLBACK');throw err}
 const seen=new Set()
 for(const row of active){
  row.code=master(row.product,row.garment)
  for(const variant of row.variants)for(const size of options.sizes){
   const key=sku(row.code,variant.color,size)
   if(seen.has(key))throw Error('重复 SKU，请核对商品、颜色或尺码：'+key)
   seen.add(key)
  }
 }
}
module.exports={master,sku,prepare}
