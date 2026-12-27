'use strict'
const fs=require('fs'),p=require('path'),crypto=require('crypto'),sharp=require('sharp')
const {db,root,cats,safe}=require('./library.cjs')
const blank=cats[2],cp=cats[3]
db.exec(`CREATE TABLE IF NOT EXISTS blank_numbers(num INTEGER PRIMARY KEY AUTOINCREMENT,hash TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS mt_features(num INTEGER PRIMARY KEY, sig BLOB NOT NULL, sample TEXT, status TEXT, hint TEXT);
CREATE TABLE IF NOT EXISTS cp_links(print INTEGER,mt INTEGER,hash TEXT,rel TEXT UNIQUE,PRIMARY KEY(print,hash));
CREATE INDEX IF NOT EXISTS cp_byhash ON cp_links(hash);
CREATE INDEX IF NOT EXISTS cp_bymt ON cp_links(mt,print);
CREATE TABLE IF NOT EXISTS cp_errors(print INTEGER,hash TEXT,hint TEXT,error TEXT,PRIMARY KEY(print,hash));
CREATE TABLE IF NOT EXISTS cp_queue(print INTEGER,hash TEXT,hint TEXT,PRIMARY KEY(print,hash));`)
const row=(cat,id)=>db.prepare('SELECT * FROM files WHERE cat=? AND hash=?').get(cat,id)
const idOK=id=>/^[a-f0-9]{64}\.(jpg|png|webp|gif)$/.test(id)
function tx(fn){db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result}catch(e){db.exec('ROLLBACK');throw e}}
async function signature(f){
 const b=await sharp(f,{limitInputPixels:80000000}).resize(96,96,{fit:'fill'}).removeAlpha().toColourspace('srgb').raw().toBuffer()
 const a=[]
 for(let y=0;y<96;y++)for(let x=0;x<96;x++)if(y<13||y>=83||x<10||x>=86){
 const i=(y*96+x)*3;a.push(b[i],b[i+1],b[i+2])
 }
 return Buffer.from(a)
}
function match(sig,pendingOnly=false){
 const ranks=[]
 for(const v of db.prepare('select num,sig,status from mt_features').iterate()){
 if(pendingOnly&&v.status!=='待补底图')continue
 let d=0;for(let i=0;i<sig.length;i++)d+=Math.abs(sig[i]-v.sig[i])
 ranks.push([d/sig.length,v.num])
 }
 ranks.sort((a,b)=>a[0]-b[0])
 if(ranks.length&&ranks[0][0]<1.6&&(!ranks[1]||ranks[1][0]-ranks[0][0]>1.5))return ranks[0][1]
}
function place(r,rel,copy=false){
 const base=root(),src=safe(base,r.rel),dst=p.join(base,rel)
 let dir=base
 for(const seg of p.dirname(rel).split(p.sep)){dir=p.join(dir,seg);if(!fs.existsSync(dir))fs.mkdirSync(dir);if(fs.realpathSync(dir)!==dir)throw Error('invalid directory')}
 if(r.rel!==rel){
 if(r.rel.toLowerCase()===rel.toLowerCase())fs.renameSync(src,dst)
 else if(fs.existsSync(dst)){
 const digest=crypto.createHash('sha256').update(fs.readFileSync(safe(base,rel))).digest('hex')
 if(digest!==r.hash.split('.')[0])throw Error('编号冲突 '+rel)
 if(!copy)fs.unlinkSync(src)
 }else if(copy)fs.copyFileSync(src,dst,fs.constants.COPYFILE_EXCL)
 else fs.renameSync(src,dst)
 if(!copy)db.prepare('delete from files where rel=?').run(r.rel)
 }
 const st=fs.statSync(dst)
 db.prepare('insert or replace into files values(?,?,?,?,?,?,?)').run(rel,r.cat,p.basename(rel),r.hash,st.size,st.mtimeMs,'MT35')
}
async function register(id,hint=''){
 const r=row(blank,id);if(!r||!idOK(id))throw Error('未找到底图')
 const sig=await signature(safe(root(),r.rel))
 return tx(()=>{
 let num=db.prepare('select num from blank_numbers where hash=?').get(id)?.num
 if(!num){
 num=match(sig,true)
 if(num)db.prepare('update blank_numbers set hash=? where num=?').run(id,num)
 else num=Number(db.prepare('insert into blank_numbers(hash) values(?)').run(id).lastInsertRowid)
 }
 const prev=db.prepare('select hint from mt_features where num=?').get(num)
 db.prepare('insert or replace into mt_features values(?,?,?,?,?)').run(num,sig,id,'已入库',hint||prev?.hint||'')
 place(row(blank,id),p.join(blank,'MT'+num+p.extname(id)))
 return num
 })
}
function enqueue(num,id,hint=''){
 if(!Number.isSafeInteger(num)||num<=0||!idOK(id))throw Error('无效编号')
 db.prepare('insert or ignore into cp_queue values(?,?,?)').run(num,id,String(hint).slice(0,128))
}
function product(images,num){
 const keys=new Map()
 if(images.model)keys.set(images.model,'')
 for(const [k,v] of Object.entries(images.variants||{}))if(v)keys.set(v,k)
 for(const [v,k] of keys)enqueue(num,v.split('/').pop(),k)
 start()
}
async function assign(n,id,hint){
 const existing=db.prepare('select rel from cp_links where print=? and hash=?').get(n,id)
 if(existing&&fs.existsSync(p.join(root(),existing.rel)))return
 const r=row(cp,id);if(!r)throw Error('缺少成品 '+id)
 const sig=await signature(safe(root(),r.rel))
 tx(()=>{
 let mt=match(sig)
 if(!mt){
 mt=Number(db.prepare('insert into blank_numbers(hash) values(?)').run('pending:'+id).lastInsertRowid)
 db.prepare('insert into mt_features values(?,?,?,?,?)').run(mt,sig,id,'待补底图',hint)
 }
 const lo=Math.floor((n-1)/10000)*10000+1,dir=p.join(cp,'MT'+mt,lo+'-'+(lo+9999)),stem='CP'+n+'-'+mt
 const prev=db.prepare('select * from cp_links where print=? and mt=?').all(n,mt)
 for(const v of prev){
 if(p.dirname(v.rel)!==dir||v.hash===id)continue
 const old=db.prepare('select * from files where rel=?').get(v.rel)
 if(!old)throw Error('缺少历史文件')
 const archive=p.join(dir,'历史版本',stem+'-'+v.hash)
 place(old,archive)
 db.prepare('update cp_links set rel=? where rel=?').run(archive,v.rel)
 }
 const rel=p.join(dir,stem+p.extname(id))
 const src=row(cp,id)
 place(src,rel,!!db.prepare('select 1 from cp_links where rel=?').get(src.rel))
 db.prepare('insert or replace into cp_links values(?,?,?,?)').run(n,mt,id,rel)
 })
}
let active
function start(){
 if(!active)active=Promise.resolve().then(async()=>{
 while(true){
 const x=db.prepare('select * from cp_queue order by rowid limit 1').get()
 if(!x)break
 try{
 await assign(x.print,x.hash,x.hint)
 db.prepare('delete from cp_errors where print=? and hash=?').run(x.print,x.hash)
 }catch(e){
 db.prepare('insert or replace into cp_errors values(?,?,?,?)').run(x.print,x.hash,x.hint,e.message)
 console.error('CP failed',x.print,x.hash,e.message)
 }
 db.prepare('delete from cp_queue where print=? and hash=?').run(x.print,x.hash)
 }
 }).finally(()=>{active=null})
 active.catch(e=>console.error('CP',e.message))
 return active
}
function pending(id){
 const r=row(cp,id)
 if(r&&p.dirname(r.rel)===cp&&!db.prepare('select 1 from cp_links where hash=?').get(id))tx(()=>place(r,p.join(cp,'待关联',id)))
}
module.exports={register,enqueue,product,start,pending}
