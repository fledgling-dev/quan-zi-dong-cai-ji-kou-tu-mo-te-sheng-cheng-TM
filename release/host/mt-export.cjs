const fs=require('node:fs'),p=require('node:path'),crypto=require('node:crypto')
const {modelRequest}=require('./mt-gallery-bridge.cjs')(()=>null,false)
const jobs=new Map()
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))
async function publish(b,hash,ext,send=modelRequest,wait=sleep){
 const path='/i/'+hash+'.'+ext
 const url='https://direct.xbwlkj.xin:8443'+path
 const legacy='https://img.xbwlkj.xin'+path
 // The desktop transport already retries /sync/upload three times.
 const request=async payload=>{
  try{return await send(payload)}catch(error){throw Object.assign(new Error(error.message),{transport:true})}
 }
 let uploaded=false
 for(let attempt=0;;attempt++){
  try{
   let response=await fetch(url,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(8000)})
   if(response.status===404&&!uploaded){
    const existing=await request({hash})
    if(!existing.url){
     const result=await request({hash,bytes:b.toString('base64')})
     if(result.url!==url&&result.url!==legacy)throw Error('图库返回的链接与文件不一致')
     uploaded=true
    }
    response=await fetch(url,{method:'HEAD',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)})
   }
   if(!response.ok||!response.headers.get('content-type')?.startsWith('image/'))
    throw Error('公网直连图片验证失败 HTTP '+response.status)
   return {url,uploaded}
  }catch(err){
   if(err.transport||attempt>=3)throw err
   await wait(500*2**attempt)
  }
 }
}
function plan(rows){
 const id=crypto.randomUUID(),refs=new Map(),links=new Map()
 for(const row of rows)for(const {rel} of row.variants){
  if(!refs.has(rel))refs.set(rel,new Map())
  const n=row.product.gallery_no,k=row.product.image_hash||(row.product.source_url?crypto.createHash('sha256').update(row.product.source_url).digest('hex'):'')
  if(Number.isSafeInteger(n)&&n>0&&/^[a-f0-9]{32,64}$/.test(k)){
   if(!links.has(rel))links.set(rel,new Map())
   links.get(rel).set(n,k)
  }
  refs.get(rel).set(row.product.id,row.product.gallery_no||row.product.id)
 }
 const data=process.env.POD_DATA_DIR,config=p.join(data,'storage.json')
 const cfg=fs.existsSync(config)?JSON.parse(fs.readFileSync(config,'utf8')):{}
 const dirs=[process.env.POD_FILES_DIR||cfg.filesDir||p.join(data,'files'),...cfg.legacy||[]]
 const job={refs,links,dirs,pending:[...refs.keys()],urls:new Map(),hashes:new Map(),uploaded:0,reused:0,failed:[]}
 job.timer=setTimeout(()=>jobs.delete(id),1800000)
 job.timer.unref()
 jobs.set(id,job)
 return {id,total:refs.size}
}
async function step(id){
 const j=jobs.get(id)
 if(!j||j.busy)throw Error('上传任务已失效或正在执行，请重新导出')
 j.timer.refresh()
 j.busy=true
 try{
  await Promise.all(j.pending.splice(0,4).map(async rel=>{
   try{
    if(!/^model\/[\w.-]+\.(jpe?g|png|webp)$/i.test(rel))throw Error('无效成品图路径')
    const file=j.dirs.map(d=>p.join(d,rel)).find(f=>fs.existsSync(f))
    if(!file)throw Error('本地成品图缺失，请重新生成或同步')
    if(fs.statSync(file).size>67108864)throw Error('图片超过64MB')
    const b=await fs.promises.readFile(file)
    const ext=b.subarray(0,3).toString('hex')==='ffd8ff'?'jpg':b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'?'webp':''
    if(!ext)throw Error('图片格式无效')
    const hash=crypto.createHash('sha256').update(b).digest('hex')
    const first=!j.hashes.has(hash)
    if(first)j.hashes.set(hash,publish(b,hash,ext))
    const result=await j.hashes.get(hash)
    for(const [num,key] of j.links.get(rel)||[]){
     const cpLink={num,key,id:hash+'.'+ext}
     const info=await modelRequest({cpLink})
     if(!info?.mt)throw Error('图库成品编号未确认')
    }
    j.urls.set(rel,result.url)
    if(first&&result.uploaded)j.uploaded++
    else j.reused++
   }catch(err){
    j.failed.push({rel,ids:[...j.refs.get(rel).keys()],message:'商品 '+[...j.refs.get(rel).values()].map(n=>'#'+n).join('、')+' · '+rel+' · '+err.message})
   }
  }))
  return {done:j.refs.size-j.pending.length,uploaded:j.uploaded,reused:j.reused,failed:j.failed.length,details:j.pending.length?undefined:j.failed}
 }finally{j.busy=false}
}
async function finish(rows,id,notes){
 if(!id){
  id=plan(rows).id
  while(jobs.get(id).pending.length)await step(id)
 }
 const j=jobs.get(id)
 if(!j||j.busy||j.pending.length)throw Error('图片任务未完成或已过期，请重新导出')
 clearTimeout(j.timer)
 jobs.delete(id)
 for(const row of rows){
  if(row.variants.some(v=>!j.refs.get(v.rel)?.has(row.product.id)))throw Error('导出内容已变化，请重新导出')
  if(row.variants.some(v=>!j.urls.has(v.rel))){
   notes.push('#'+(row.product.gallery_no||row.product.id)+' 成品图不可用')
   row.variants=[]
  }
 }
 if(j.failed.length&&!rows.some(x=>x.variants.length))throw Error(j.failed[0].message)
 return {failed:j.failed.length,get:rel=>{
  if(!j.urls.has(rel))throw Error('图片尚未发布')
  return j.urls.get(rel)
 }}
}
module.exports={plan,step,finish,publish}
