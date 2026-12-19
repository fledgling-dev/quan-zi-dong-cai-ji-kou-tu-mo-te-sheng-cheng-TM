const {DatabaseSync}=require('node:sqlite'),p=require('node:path'),crypto=require('node:crypto')
const db=new DatabaseSync(p.join(__dirname,'商品清单.db'))
db.exec('PRAGMA busy_timeout=5000;PRAGMA journal_mode=WAL;CREATE TABLE IF NOT EXISTS catalog(rev INTEGER PRIMARY KEY AUTOINCREMENT, ident TEXT UNIQUE, body TEXT NOT NULL)')
db.exec(`BEGIN IMMEDIATE;
CREATE TABLE IF NOT EXISTS print_numbers(num INTEGER PRIMARY KEY AUTOINCREMENT,ident TEXT UNIQUE NOT NULL);
INSERT INTO print_numbers(ident) SELECT ident FROM catalog WHERE ident NOT IN (SELECT ident FROM print_numbers) ORDER BY rev;
CREATE TRIGGER IF NOT EXISTS assign_print AFTER INSERT ON catalog WHEN NOT EXISTS(SELECT 1 FROM print_numbers WHERE ident=NEW.ident)
BEGIN INSERT INTO print_numbers(ident) VALUES(NEW.ident); END;
CREATE TABLE IF NOT EXISTS gallery_dates(ident TEXT PRIMARY KEY,first_at TEXT NOT NULL);
CREATE TRIGGER IF NOT EXISTS gallery_date_insert AFTER INSERT ON catalog WHEN NOT EXISTS(SELECT 1 FROM gallery_dates WHERE ident=NEW.ident)
BEGIN INSERT INTO gallery_dates VALUES(NEW.ident,strftime('%Y-%m-%dT%H:%M:%fZ','now')); END;
INSERT OR IGNORE INTO gallery_dates SELECT ident,strftime('%Y-%m-%dT%H:%M:%fZ','now') FROM catalog;
COMMIT;`)
function first(key){return db.prepare('SELECT first_at FROM gallery_dates WHERE ident=?').get(key)?.first_at}
function number(key){return db.prepare('SELECT num FROM print_numbers WHERE ident=?').get(key)?.num}
function selectNumbers({keys,lo=1,hi=Number.MAX_SAFE_INTEGER,after=0,ids,preview=false}){
 if(Array.isArray(keys)&&keys.length<=1000)return {pairs:db.prepare('SELECT ident,num,first_at FROM print_numbers JOIN gallery_dates USING(ident) WHERE ident IN (SELECT value FROM json_each(?))').all(JSON.stringify(keys))}
 if(![lo,hi,after].every(Number.isSafeInteger)||lo<1||hi<lo||after<0)throw Error('编号范围无效')
 if(ids&&(!Array.isArray(ids)||ids.length>50000||!ids.every(Number.isSafeInteger)))throw Error('选择无效')
 const limit=preview?60:2
 const rows=db.prepare('SELECT num,rev,body,first_at FROM print_numbers JOIN catalog USING(ident) JOIN gallery_dates USING(ident) WHERE num BETWEEN ? AND ? AND num>? '+(ids?'AND num IN (SELECT value FROM json_each(?))':'')+' ORDER BY num LIMIT ?').all(lo,hi,after,...(ids?[JSON.stringify(ids)]:[]),limit+1)
 return {done:rows.length<=limit,items:rows.slice(0,limit).map(({num,rev,body,first_at})=>{const v=JSON.parse(body);return preview?{num,title:String(v.new_title_zh||v.original_title||v.new_title||'未命名').slice(0,56),pic:v.images.print}:{...v,rev,num,first_at}})}
}

function page(since=0,limit=0){
 const meta=db.prepare('SELECT count(*) total,coalesce(max(rev),0) maxRev FROM catalog').get()
 return {...meta,items:db.prepare('SELECT rev,body FROM catalog WHERE rev>? ORDER BY rev LIMIT ?').all(since,limit).map(x=>({...JSON.parse(x.body),rev:x.rev,first_at:first(JSON.parse(x.body).key),num:number(JSON.parse(x.body).key)}))}
}
const ready="trashed_at IS NULL AND cut_status='done' AND print_image IS NOT NULL"
async function push(d,after=0,ids,blanksWanted){
 const rows=d.prepare('SELECT * FROM products WHERE '+ready+' AND id>? AND id IN (SELECT value FROM json_each(?)) ORDER BY id LIMIT 5').all(after,JSON.stringify(ids))
 const publish=require('./publish.cjs')
 const warnings=[],failures=[]
 async function sendImage(rel,optional,tag){
 if(!rel){if(!optional)throw Error('缺少印花');return null}
 try{
 const get=await publish([rel],true)
 return get(rel)
 }catch(e){
 if(!optional||(!/^(缺少图片 |缺少成品图 )/.test(e.message)&&!(['ENOENT','ENOTDIR'].includes(e.code)&&e.syscall==='open'&&String(e.path).replaceAll('\\','/').endsWith('/'+rel))))throw Error(rel+' · '+e.message)
 warnings.push(tag+' '+rel)
 return null
 }
 }
 let pushed=0,failed=0,error=null
 if(blanksWanted){
 const blanks=d.prepare("SELECT image FROM blank_models WHERE image LIKE 'blank/%'").all()
 for(const x of blanks)try{await sendImage(x.image,true,'空白模特')}catch(e){warnings.push(x.image+' '+e.message)}
 }
 for(const v of rows)try{
 const variants=JSON.parse(v.model_images||'{}')||{}
 const images={print:await sendImage(v.print_image,false),original:null,model:null,variants:Object.create(null)}
 const cache=new Map()
 async function optional(rel,label){
 if(!cache.has(rel))cache.set(rel,await sendImage(rel,true,'商品 #'+(v.gallery_no||v.id)+' '+label))
 return cache.get(rel)
 }
 images.original=await optional(v.original_image,'原图')
 images.model=await optional(v.model_image,'模特')
 for(const [key,rel] of Object.entries(variants)){
 const url=await optional(rel,'颜色图')
 if(url)images.variants[key]=url
 }

 const titles=d.prepare('SELECT garment,color_scope,title,title_zh,keywords,design_desc,updated_at FROM product_variant_titles WHERE product_id=? ORDER BY garment,color_scope').all(v.id)
 const key=v.image_hash||crypto.createHash('sha256').update(v.source_url||images.print).digest('hex')
 const item={key,images,titles}
 for(const k of ['site','lang','source_url','image_hash','original_title','new_title','new_title_zh','title_lang','keywords','design_desc','print_tone','print_side','qualified','updated_at'])item[k]=v[k]
 const result=storeProduct(item)
 d.prepare("UPDATE products SET gallery_no=?,gallery_first_at=? WHERE id=?").run(result.num,result.first_at,v.id);pushed+=result.added
 }catch(e){failed++;const message='商品 #'+(v.gallery_no||v.id)+' · '+e.message;failures.push({id:v.id,message});error??=message}
 return {next:rows.at(-1)?.id||after,scanned:rows.length,pushed,failed,error,warnings,failures,done:rows.length<5}
}
function storeProduct(item){
 const key=item.key
 db.exec('BEGIN IMMEDIATE')
 try{
 const row=db.prepare('SELECT body FROM catalog WHERE ident=?').get(key)
 if(row){
 const prev=JSON.parse(row.body)
 const [main,other]=Date.parse(prev.updated_at)>=Date.parse(item.updated_at)?[prev,item]:[item,prev]
 const a=main.images,b=other.images
 const variants={...a.variants}
 for(const [k,v] of Object.entries(b.variants||{}))if(!Object.hasOwn(variants,k))Object.defineProperty(variants,k,{value:v,enumerable:true})
 item={...main,images:{...a,original:a.original||b.original||null,model:a.model||b.model||null,variants}}
 }
 const body=JSON.stringify(item)
 const added=Number(row?.body!==body)
 if(added)db.prepare('INSERT OR REPLACE INTO catalog(ident,body) VALUES(?,?)').run(key,body)
 const num=number(key),first_at=first(key)
 require('./number-print.cjs')(item.images,num)
 db.exec('COMMIT')
 return {added,num,first_at}
 }catch(e){db.exec('ROLLBACK');throw e}
}

module.exports={storeProduct,page,push,number,selectNumbers,first}
