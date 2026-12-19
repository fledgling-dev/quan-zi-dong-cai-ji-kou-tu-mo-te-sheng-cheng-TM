const fs=require('fs'),p=require('path'),{DatabaseSync}=require('node:sqlite'),crypto=require('crypto')
process.chdir(__dirname)
const cats=['原图','印花','模特图','贴了印花的模特图']
const root=()=>p.resolve(fs.readFileSync('图库路径.txt','utf8').trim())
const db=new DatabaseSync('图库索引.db')
db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS files(rel TEXT PRIMARY KEY,cat TEXT,name TEXT,hash TEXT,size INTEGER,mtime REAL,seen TEXT); CREATE INDEX IF NOT EXISTS byhash ON files(hash); CREATE INDEX IF NOT EXISTS bycat ON files(cat,name)')
const safe=(r,file)=>{const f=p.resolve(r,file);if(!f.startsWith(r+p.sep)||!fs.realpathSync(f).startsWith(fs.realpathSync(r)+p.sep))throw Error('非法路径');return f}
function fmt(b){
 if(b.subarray(0,8).toString('hex')==='89504e470d0a1a0a')return 'png'
 if(b.subarray(0,3).toString('hex')==='ffd8ff')return 'jpg'
 if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return 'webp'
 if(/^GIF8[79]a/.test(b.toString('ascii',0,6)))return 'gif'
}
async function scan(){
 const r=root(),tag=crypto.randomUUID()
 const old=db.prepare('SELECT * FROM files WHERE rel=?'),put=db.prepare('INSERT OR REPLACE INTO files VALUES(?,?,?,?,?,?,?)')
 const before=db.prepare('SELECT rel,seen FROM files').all();let batch=[],kept=new Set()
 function commit(){db.exec('BEGIN');try{for(let row of batch)put.run(...row);db.exec('COMMIT');batch=[]}catch(e){db.exec('ROLLBACK');throw e}}
 async function walk(dir,cat){
 for(const e of await fs.promises.readdir(dir,{withFileTypes:true})){
 if(e.isSymbolicLink()||e.name.startsWith('.'))continue
 const f=p.join(dir,e.name)
 if(e.isDirectory()){await walk(f,cat);continue}
 if(!e.isFile()||! /\.(jpe?g|png|webp|gif)$/i.test(e.name))continue
 const rel=p.relative(r,f),st=await fs.promises.stat(f),prev=old.get(rel)
 kept.add(rel);let hash=prev?.hash; if(hash&&prev.size===st.size&&prev.mtime===st.mtimeMs)continue
 if(!hash||prev.size!==st.size||prev.mtime!==st.mtimeMs){
 const h=crypto.createHash('sha256');let ext
 for await(const block of fs.createReadStream(f)){ext??=fmt(block);if(!ext)break;h.update(block)}
 if(!ext)continue
 const end=await fs.promises.stat(f);if(end.size!==st.size||end.mtimeMs!==st.mtimeMs)continue
 hash=h.digest('hex')+'.'+ext
 }
 batch.push([rel,cat,e.name,hash,st.size,st.mtimeMs,tag]);if(batch.length>=500)commit()
 }}
 for(const cat of [...cats,'旧版测试']){let dir=p.join(r,cat);if(!fs.existsSync(dir)&&cat==='旧版测试')continue;await walk(safe(r,cat),cat)}
 commit();if(root()===r){const del=db.prepare('DELETE FROM files WHERE rel=? AND seen=?');for(const row of before)if(!kept.has(row.rel))del.run(row.rel,row.seen)}
}
module.exports={db,root,cats,safe,scan}
if(require.main===module)scan().then(()=>console.log(db.prepare('select cat,count(*) n from files group by cat').all()))

