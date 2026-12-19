'use strict'
const fs=process.versions.electron?require('original-fs'):require('fs'),p=require('path'),crypto=require('crypto')
const pub=require('fs').readFileSync(p.join(__dirname,'update-public.pem'))
const hash=b=>crypto.createHash('sha256').update(b).digest('hex')
const valid=v=>typeof v==='string'&&/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(v)
const newer=(a,b)=>a.localeCompare(b,'en',{numeric:true})>0
function verify(raw,key=pub){
 const {data,sig}=JSON.parse(raw)
 if(typeof data!=='string'||!crypto.verify(null,Buffer.from(data),key,Buffer.from(sig,'base64')))throw Error('更新签名无效')
 const m=JSON.parse(data)
 if(m.channel!=='mt-windows-x64-17'||!valid(m.version)||!Array.isArray(m.files))throw Error('更新版本不兼容')
 const names=new Set()
 for(const [name,digest,size] of m.files){
 if(!/^(app\.asar|(host|engine|extensions)\/.+)$/.test(name)||/[\\:\x00-\x1f]/.test(name)||name.split('/').some(x=>!x||/[. ]$/.test(x))||names.has(name.toLowerCase())||!/^[a-f0-9]{64}$/.test(digest)||!Number.isSafeInteger(size)||size<0||size>100000000)throw Error('更新文件清单无效')
 names.add(name.toLowerCase())
 }
 if(!names.has('app.asar')||!names.has('host/server.js'))throw Error('更新不完整')
 return m
}
function match(file,digest,size){
 try{const st=fs.lstatSync(file);return st.isFile()&&st.size===size&&hash(fs.readFileSync(file))===digest}catch{return false}
}
function atomic(file,data){
 const tmp=file+'.'+crypto.randomUUID()
 fs.writeFileSync(tmp,data,{flag:'wx'});fs.renameSync(tmp,file)
}
function read(file){try{return fs.readFileSync(file,'utf8')}catch{return ''}}
function manager(home,base,current,key=pub){
 const root=p.join(home,'mt-releases-17'),pointer=p.join(root,'current.json')
 function state(){try{return JSON.parse(read(pointer))}catch{return {}}}
 function resolve(id){
 if(!id||!/^v[0-9.]+-[a-f0-9-]{36}$/.test(id))return null
 const dir=p.join(root,id),m=verify(read(p.join(dir,'signed.json')),key)
 if(!newer(m.version,base.version))return null
 for(const [name,digest,size] of m.files)if(!match(p.join(dir,name),digest,size))throw Error('更新校验失败 '+name)
 return {dir,version:m.version,id}
 }
 function boot(){
 const s=state()
 if(!s.active)return base
 if(!s.starting)try{
 const next=resolve(s.active)
 if(next){if(s.pending)atomic(pointer,JSON.stringify({...s,starting:true}));return next}
 }catch{}
 let back
 try{back=resolve(s.previous)}catch{}
 atomic(pointer,JSON.stringify({active:back?.id,failed:s.active}))
 return {...(back||base),rollback:true}
 }
 function healthy(){
 const s=state()
 if(s.starting&&s.active===current.id)atomic(pointer,JSON.stringify({active:s.active,previous:s.previous}))
 }
 function plan(raw){
 const m=verify(raw,key)
 if(!newer(m.version,current.version))return null
 const files=m.files.map(([name,digest,size])=>{
 const src=[...new Set([current.dir,base.dir])].map(d=>p.join(d,name)).find(f=>match(f,digest,size))
 return {name,digest,size,src}
 })
 return {version:m.version,notes:String(m.notes||'').slice(0,1500),bytes:files.reduce((n,f)=>n+(f.src?0:f.size),0),files}
 }
 async function stage(raw,get,progress){
 const planInfo=plan(raw)
 if(!planInfo)throw Error('当前已是最新版本')
 const id='v'+planInfo.version+'-'+crypto.randomUUID(),dir=p.join(root,id)
 fs.mkdirSync(dir,{recursive:true})
 let got=0
 try{
 for(const {name,digest,size,src} of planInfo.files){
 const dest=p.join(dir,name)
 fs.mkdirSync(p.dirname(dest),{recursive:true})
 if(src)fs.copyFileSync(src,dest)
 else{
 const bytes=await get(digest,size)
 if(bytes.length!==size||hash(bytes)!==digest)throw Error('下载校验失败 '+name)
 fs.writeFileSync(dest,bytes,{flag:'wx'});got+=size;progress?.(got/Math.max(1,planInfo.bytes))
 }
 }
 fs.writeFileSync(p.join(dir,'signed.json'),raw)
 resolve(id)
 return ()=>atomic(pointer,JSON.stringify({active:id,previous:current.id,pending:true}))
 }catch(e){fs.rmSync(dir,{recursive:true,force:true});throw e}
 }
 return {plan,stage,boot,healthy}
}
module.exports={manager,verify,newer}
