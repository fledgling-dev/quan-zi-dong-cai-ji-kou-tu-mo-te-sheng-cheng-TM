const fs=require('fs'),p=require('path'),{DatabaseSync}=require('node:sqlite')
let db
function file(url,num,cat,sub=''){
 const id=url.split('/').pop()
 if(!/^[a-f0-9]{64}\.(png|jpg|webp|gif)$/.test(id)||!Number.isSafeInteger(num)||num<1)throw Error('印花编号异常')
 db??=new DatabaseSync(p.join(__dirname,'图库索引.db'))
 db.exec('PRAGMA busy_timeout=5000;BEGIN IMMEDIATE')
 try{
 const root=fs.realpathSync(fs.readFileSync(p.join(__dirname,'图库路径.txt'),'utf8').trim()),dir=p.join(root,cat)
 if(fs.realpathSync(dir)!==dir)throw Error('图片路径异常')
 if(cat==='模特图'){
 db.exec('CREATE TABLE IF NOT EXISTS blank_numbers(num INTEGER PRIMARY KEY AUTOINCREMENT,hash TEXT UNIQUE)')
 const found=db.prepare('SELECT num FROM blank_numbers WHERE hash=?').get(id)
 num=found?.num??Number(db.prepare('INSERT INTO blank_numbers(hash) VALUES(?)').run(id).lastInsertRowid)
 }
 const prefix={"印花":"yh","原图":"yt","模特图":"mt","贴了印花的模特图":"mt"}[cat];const stem=prefix+String(num)+sub
 const name=stem+p.extname(id),rel=p.join(cat,name),dest=p.join(dir,name)
 const files=db.prepare('select rel,name,hash from files where cat=? and hash=?').all(cat,id)
 const save=db.prepare('insert or replace into files(rel,cat,name,hash,size,mtime,seen) values(?,?,?,?,?,?,?)')
 function record(f,h){const st=fs.statSync(f);save.run(p.relative(root,f),cat,p.basename(f),h,st.size,st.mtimeMs,'numbered')}
 const drop=db.prepare('delete from files where rel=?')
 for(const row of db.prepare('select rel,hash from files where cat=? and name in (?,?,?,?)').all(cat,...['.png','.jpg','.webp','.gif'].map(e=>stem+e))){
 if(row.hash===id||p.dirname(row.rel)!==cat)continue
 const old=p.join(root,row.rel)
 if(fs.existsSync(old)){
 const history=p.join(dir,'历史版本')
 fs.mkdirSync(history,{recursive:true})
 if(fs.realpathSync(history)!==history)throw Error('历史路径异常')
 const archive=p.join(history,stem+'-'+require('crypto').randomUUID()+p.extname(old))
 fs.renameSync(old,archive);record(archive,row.hash)
 }
 drop.run(row.rel)
 }
 const srcs=files.filter(x=>p.dirname(x.rel)===cat&&fs.existsSync(p.join(root,x.rel)))
 if(!srcs.length)throw Error('找不到图片文件')
 const src=srcs.find(x=>x.rel===rel)||srcs[0]
 if(src.rel!==rel){
 if(fs.existsSync(dest))throw Error('印花编号文件冲突')
 fs.copyFileSync(p.join(root,src.rel),dest,fs.constants.COPYFILE_EXCL)
 }
 record(dest,id)
 for(const x of srcs)if(x.rel!==rel&&!/^\d+(?:-\d+)?\./.test(x.name)&&(x.name===id||/-[a-f0-9]{12}\./.test(x.name))){
 fs.unlinkSync(p.join(root,x.rel));drop.run(x.rel)
 }
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
}

module.exports=function(images,num){
 file(images.print,num,'印花')
 if(images.original)file(images.original,num,'原图')
 const urls=[...new Set([images.model,...Object.values(images.variants||{})].filter(Boolean))]
 urls.forEach((url,i)=>file(url,num,'贴了印花的模特图','-'+(i+1)))
}
module.exports.blank=id=>file(id,1,'模特图')

