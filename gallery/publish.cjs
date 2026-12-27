const fs=require('node:fs'),p=require('node:path'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite')
const service='https://img.xbwlkj.xin',cat='贴了印花的模特图'
const hash=b=>crypto.createHash('sha256').update(b).digest('hex')
module.exports=async function publish(rels,localOnly=false){
 const data=process.env.POD_DATA_DIR||p.join(process.env.APPDATA,'爆款图案采集器','pod-data')
 const config=p.join(data,'storage.json'),cfg=fs.existsSync(config)?JSON.parse(fs.readFileSync(config,'utf8')):{}
 const dirs=[process.env.POD_FILES_DIR||cfg.filesDir||p.join(data,'files'),...cfg.legacy||[]]
 const root=fs.readFileSync(p.join(__dirname,'图库路径.txt'),'utf8').trim(),dest=p.join(root,cat)
 if(!fs.existsSync(dest)) throw Error('成品图库目录不可用')
 const db=new DatabaseSync(p.join(__dirname,'图库索引.db'),{open:true})
 db.exec('PRAGMA busy_timeout=5000')
 const urls=new Map()
 try{
 const save=db.prepare('INSERT OR REPLACE INTO files(rel,cat,name,hash,size,mtime,seen) VALUES(?,?,?,?,?,?,?)')
 for(let rel of new Set(rels)){
 const cat={orig:'原图',print:'印花',blank:'模特图',model:'贴了印花的模特图'}[rel.split('/')[0]]
 if(!cat)throw Error('未知图片分类')
 const dest=p.join(root,cat)
 if(!/^(?:orig|print|model|blank)\/[a-zA-Z0-9_.-]+\.(jpe?g|png|webp|gif)$/i.test(rel))throw Error('无法识别的成品图路径')
 const src=dirs.map(d=>p.resolve(d,rel)).find(f=>fs.existsSync(f))
 if(!src)throw Error('缺少成品图 '+rel)
 const b=await fs.promises.readFile(src)
 const ext=b.readUInt16BE(0)===0xffd8?'jpg':b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':b.toString('ascii',8,12)==='WEBP'?'webp':/^GIF8[79]a/.test(b.toString('ascii',0,6))?'gif':null
 if(!ext)throw Error('图片格式无效 '+rel)
 const digest=hash(b),id=digest+'.'+ext
 const name=p.parse(rel).name+'-'+digest.slice(0,12)+'.'+ext,target=p.join(dest,name)
 if(!fs.existsSync(target)){
 const tmp=p.join(dest,'.'+crypto.randomUUID()+'.tmp')
 await fs.promises.writeFile(tmp,b,{flag:'wx'})
 await fs.promises.rename(tmp,target)
 }else if(hash(await fs.promises.readFile(target))!==digest)throw Error('图库文件内容异常 '+name)
 const st=fs.statSync(target)
 save.run(p.relative(root,target),cat,name,id,st.size,st.mtimeMs,'export')
 if(cat==='模特图')await require('./number-print.cjs').blank(id)
 urls.set(rel,service+'/i/'+id)
 }
 }finally{db.close()}
 const queue=[...new Set(urls.values())]
 async function check(url){
 const r=await fetch(url,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(12000)})
 if(!r.ok||!r.headers.get('content-type')?.startsWith('image/'))throw Error('图床未返回图片 HTTP '+r.status)
 }
 await Promise.all(Array.from({length:4},async()=>{while(queue.length){const u=queue.shift();await check(u.replace(service,'http://127.0.0.1:17890'))}}))
 if(!localOnly&&urls.size)await check(urls.values().next().value)
 return rel=>{const url=urls.get(rel);if(!url)throw Error('缺少公网图片地址');return url}
}
