const fs=require('node:fs'),p=require('node:path'),crypto=require('node:crypto')
module.exports=async function publish(rels){
 const data=process.env.POD_DATA_DIR,config=p.join(data,'storage.json')
 const cfg=fs.existsSync(config)?JSON.parse(fs.readFileSync(config,'utf8')):{}
 const dirs=[process.env.POD_FILES_DIR||cfg.filesDir||p.join(data,'files'),...cfg.legacy||[]]
 const urls=new Map(),pending=[...new Set(rels)]
 async function check(){
 while(pending.length){
 const rel=pending.shift()
 if(!/^model\/[\w.-]+\.(jpe?g|png|webp)$/i.test(rel))throw Error('无效成品图路径')
 const file=dirs.map(d=>p.join(d,rel)).find(f=>fs.existsSync(f))
 if(!file)throw Error('请重新同步缺失的成品图')
 const b=await fs.promises.readFile(file)
 const ext=b.readUInt16BE(0)===0xffd8?'jpg':b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':b.toString('ascii',8,12)==='WEBP'?'webp':''
 if(!ext)throw Error('图片格式无效')
 const url='https://img.xbwlkj.xin/i/'+crypto.createHash('sha256').update(b).digest('hex')+'.'+ext
 const r=await fetch(url,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(20000)})
 if(!r.ok||!r.headers.get('content-type')?.startsWith('image/'))throw Error('请在图库主机发布该成品图后重新同步：'+rel)
 urls.set(rel,url)
 }}
 await Promise.all(Array.from({length:4},check))
 return rel=>{if(!urls.has(rel))throw Error('图片尚未发布');return urls.get(rel)}
}
