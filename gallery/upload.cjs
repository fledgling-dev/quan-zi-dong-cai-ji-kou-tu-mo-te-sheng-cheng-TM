const fs=require('fs'),p=require('path'),crypto=require('crypto'),{db,root,cats}=require('./library.cjs')
const catalog=new (require('node:sqlite').DatabaseSync)(p.join(__dirname,'商品清单.db'))
require('./catalog.cjs')
catalog.exec('pragma busy_timeout=5000')
const base='https://img.xbwlkj.xin/i/'
function check(ok,reason='META'){if(!ok)throw Object.assign(Error(reason),{reason})}
function image(url,cat){
 check(typeof url==='string'&&url.startsWith(base)&&/^[a-f0-9]{64}\.(jpg|png|webp|gif)$/.test(url.slice(base.length)))
 check(db.prepare('select 1 from files where hash=? and cat=?').get(url.slice(base.length),cats[cat]),'INDEX')
}
module.exports=async function(req,valid){
 const n=Number(req.headers['content-length'])
 check(n>0&&n<90*1024*1024,'SIZE')
 const binary=req.headers['content-type']==='application/octet-stream'
 if(binary)check(n<=67108864,'SIZE')
 const parts=[]
 for await(const part of req)parts.push(part)
 check(valid())
 const data=Buffer.concat(parts,n)
 const {styleSync,item,kind,hash,bytes,selection,lookup,cpLink,blankInfo}=binary?{kind:req.headers['x-mt-kind'],hash:req.headers['x-mt-hash'],bytes:data}:JSON.parse(data.toString('utf8'))
 const cp=require('./cp.cjs')
 if(!binary){

 if(styleSync){check(n<1048576);return require('./mt-styles.cjs')(catalog,styleSync,check)}
 if(cpLink){
 const {num,id,key}=cpLink
 check(Number.isSafeInteger(num)&&num>0&&typeof id==='string'&&/^[a-f0-9]{64}\.(jpg|png|webp|gif)$/.test(id))
 const rec=catalog.prepare('select ident from print_numbers join catalog using(ident) where num=?').get(num)
 check(rec&&rec.ident===key)
 check(db.prepare('select 1 from files where cat=? and hash=?').get(cats[3],id),'INDEX')
 cp.enqueue(num,id);await cp.start()
 const v=db.prepare('select mt,rel from cp_links where print=? and hash=?').get(num,id)
 return {mt:v?.mt,name:v&&p.basename(v.rel)}
 }
 if(blankInfo){
 const {id,garment,color,side}=blankInfo
 check(typeof id==='string'&&/^[a-f0-9]{64}\.(jpg|png|webp|gif)$/.test(id)&&[garment,color,side].every(v=>typeof v==='string'&&v.length<=64))
 const mt=await cp.register(id,JSON.stringify({garment,color,side}))
 return {mt}
 }
 }
 if(lookup){
 check(Array.isArray(lookup)&&lookup.length<=128)
 const find=db.prepare('select hash,rel from files where cat=? and hash in (?,?,?,?)')
 return {urls:lookup.map(v=>{
 const cat=cats[['orig','print','blank','model'].indexOf(v.kind)],h=v.hash
 check(cat&&typeof h==='string'&&/^[a-f0-9]{64}$/.test(h))
 const r=find.get(cat,h+'.jpg',h+'.png',h+'.webp',h+'.gif')
 return r&&fs.existsSync(p.join(root(),r.rel))?base+r.hash:null
 })}
 }
 req.mtKind=item?'item':selection?'selection':['print','blank','model','orig'].includes(kind)?kind:'unknown';if(selection)return require('./catalog.cjs').selectNumbers(selection)
 if(item){
 check(n<512000&&/^[a-f0-9]{32,64}$/.test(item.key)&&(!item.image_hash||item.key===item.image_hash))
 const scalar=v=>v===null||typeof v==='string'||typeof v==='number'
 check(Object.entries(item).every(([k,v])=>['images','titles'].includes(k)||scalar(v)))
 check(typeof item.site==='string'&&typeof item.lang==='string'&&Number.isFinite(Date.parse(item.updated_at)))
 check(Array.isArray(item.titles)&&item.titles.every(t=>t&&typeof t.garment==='string'&&typeof t.color_scope==='string'&&Object.values(t).every(scalar)))
 const i=item.images
 image(i.print,1);if(i.original)image(i.original,0);if(i.model)image(i.model,3)
 for(const u of Object.values(i.variants))image(u,3)
 return require('./catalog.cjs').storeProduct(item)
 }
 const cat=cats[['orig','print','blank','model'].indexOf(kind)]
 check(cat&&/^[a-f0-9]{64}$/.test(hash))
 const row=db.prepare('select hash,rel from files where cat=? and hash in (?,?,?,?)').get(cat,hash+'.jpg',hash+'.png',hash+'.webp',hash+'.gif')
 if(row&&fs.existsSync(p.join(root(),row.rel)))return {url:base+row.hash}
 if(!bytes)return {url:null}
 const b=binary?bytes:Buffer.from(bytes,'base64')
 check(b.length<=67108864&&crypto.createHash('sha256').update(b).digest('hex')===hash,'HASH')
 const ext=b.subarray(0,3).toString('hex')==='ffd8ff'?'jpg':b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'?'png':b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP'?'webp':/^GIF8[79]a/.test(b.toString('ascii',0,6))?'gif':null
 check(ext,'FORMAT')
 const id=hash+'.'+ext,rel=p.join(cat,id),file=p.join(root(),rel)
 fs.mkdirSync(p.dirname(file),{recursive:true})
 const tmp=file+'.tmp'
 fs.writeFileSync(tmp,b);fs.renameSync(tmp,file)
 const st=fs.statSync(file)
 db.prepare('insert or replace into files values(?,?,?,?,?,?,?)').run(rel,cat,id,id,st.size,st.mtimeMs,'upload')
 if(kind==='blank')await cp.register(id)
 if(kind==='model')cp.pending(id)
 return {url:base+id}
}
