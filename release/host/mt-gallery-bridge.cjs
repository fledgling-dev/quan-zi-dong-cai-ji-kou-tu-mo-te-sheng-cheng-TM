const fs=require('node:fs'),p=require('node:path'),crypto=require('node:crypto')
const base='https://img.xbwlkj.xin'
const directMT='https://direct.xbwlkj.xin:8443'
function mtRoute(endpoint,options){
 if(endpoint.startsWith(base+"/"))endpoint=directMT+endpoint.slice(base.length)
 if(!endpoint.startsWith(directMT+"/")&&!endpoint.startsWith("http://127.0.0.1:17890/i/"))throw Error("无效图库地址")
 return fetch(endpoint,options)
}

const digest=b=>crypto.createHash('sha256').update(b).digest('hex')
function styleList(db){return JSON.parse(db.prepare("SELECT value FROM settings WHERE key='customGarments'").get()?.value||'[]')}
const styleKey=s=>s.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()
async function syncStyles(db,send){
 const payload=styleList(db).map(g=>({...g,wear:g.wear||'',profile:db.prepare('SELECT name,attributes,updated_at FROM garment_profiles WHERE garment=?').get(g.id)}))
 const result=await send({styleSync:payload})
 if(!Array.isArray(result?.styles)||!Array.isArray(result.aliases))throw Error('图库未提供品类数据')
 const list=styleList(db),local=new Map()
 db.exec('BEGIN IMMEDIATE')
 try{
 const codes=new Set(db.prepare('select code from garment_export_codes').all().map(x=>x.code))
 for(const {profile,...g} of result.styles){
 let here=list.find(x=>styleKey(x.name)===styleKey(g.name))
 if(!here){
 if(list.some(x=>x.id===g.id))throw Error('款式编号冲突')
 const code=Array.from({length:90},(_,i)=>i+10).find(n=>!codes.has(n))
 if(!code)throw Error('自定义款式编码已用完')
 db.prepare('insert or ignore into garment_export_codes(garment,code) values(?,?)').run(g.id,code)
 codes.add(code);list.push(g);here=g
 }
 local.set(g.id,here.id)
 if(profile)db.prepare('INSERT INTO garment_profiles(garment,name,attributes,updated_at) VALUES(?,?,?,?) ON CONFLICT(garment) DO UPDATE SET name=excluded.name,attributes=excluded.attributes,updated_at=excluded.updated_at WHERE excluded.updated_at>garment_profiles.updated_at').run(here.id,profile.name,profile.attributes,profile.updated_at)
 }
 const aliases=result.aliases.map(x=>[x.id,local.get(x.canonical)]).filter(x=>x[1])
 const save=db.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE value<>excluded.value')
 save.run('customGarments',JSON.stringify(list));save.run('mtStyleAliases',JSON.stringify(aliases))
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 const reg=globalThis.__podCustomGarments
 if(reg&&JSON.stringify(reg.list)!==JSON.stringify(list)){reg.list=list;reg.version++}
 return list
}
function localStyleItem(db,item){
 const aliases=new Map(JSON.parse(db.prepare("SELECT value FROM settings WHERE key='mtStyleAliases'").get()?.value||'[]'))
 const variants=Object.create(null)
 for(const [key,url] of Object.entries(item.images.variants||{})){
 const [id,...rest]=key.split(':')
 variants[[aliases.get(id)||id,...rest].join(':')]=url
 }
 return {...item,images:{...item.images,variants},titles:(item.titles||[]).map(t=>({...t,garment:aliases.get(t.garment)||t.garment}))}
}

function bridge(getDb,host){
 const local=host?require('./catalog.cjs'):null
 const data=process.env.POD_DATA_DIR||p.join(process.env.APPDATA,'爆款图案采集器','pod-data')
 function d(){
 const db=getDb()
 db.exec('CREATE TABLE IF NOT EXISTS mt_gallery_state(k TEXT PRIMARY KEY,rev INTEGER NOT NULL)')
 return db
 }
 const rev=()=>d().prepare("SELECT rev FROM mt_gallery_state WHERE k='cursor'").get()?.rev||0
 async function page(since,limit,upload){
 if(local&&upload?.selection)return local.selectNumbers(upload.selection);if(local)return local.page(since,limit)
 if(!process.send||!process.connected)throw Error('请从 MT 统一登录客户端启动')
 return new Promise((resolve,reject)=>{
   const id=crypto.randomInt(1,2**46)
   function finish(error,data){clearTimeout(timer);process.off('message',receive);if(error)reject(new Error(error));else resolve(data)}
   function receive(m){if(m?.type==='mt-result'&&m.id===id)finish(m.error,m.data)}
   const timer=setTimeout(()=>finish('主机连接超时'),upload?740000:120000)
   process.on('message',receive)
   process.send({type:'mt-catalog',id,since,limit,upload},err=>{if(err)finish('请重新登录 MT')})
 })
 }
 async function styles(){return local?styleList(d()):syncStyles(d(),payload=>page(0,0,payload))}
 let mappedOnce=false;async function status(){
 const db=d(),counts=db.prepare("SELECT count(*) localTotal,count(CASE WHEN cut_status='done' AND print_image IS NOT NULL THEN 1 END) localReady FROM products WHERE trashed_at IS NULL").get()
 try{const info=await page(0,0);let mapped=0
 if(!mappedOnce){
 const keys=db.prepare('select image_hash k from products where gallery_first_at is null and image_hash is not null and trashed_at is null').all().map(v=>v.k)
 const mark=db.prepare('update products set gallery_no=?,gallery_first_at=? where image_hash=? and gallery_first_at is null')
 for(let i=0;i<keys.length;i+=1000){
 const {pairs}=await page(0,0,{selection:{keys:keys.slice(i,i+1000)}})
 for(const v of pairs)mapped+=mark.run(v.num,v.first_at??null,v.ident).changes
 }
 mappedOnce=true
 }
 return {mapped,...counts,configured:true,remoteTotal:info.total,remoteError:null,behind:!host&&info.maxRev>rev()}}
 catch(e){return {...counts,configured:false,remoteTotal:null,remoteError:e.message}}
 }
const ready="trashed_at IS NULL AND cut_status='done' AND print_image IS NOT NULL"
async function batch(d,after=0,ids,blanksWanted){
 const rows=d.prepare('SELECT * FROM products WHERE '+ready+' AND id>? AND id IN (SELECT value FROM json_each(?)) ORDER BY id LIMIT 5').all(after,JSON.stringify(ids))
 
 const warnings=[],failures=[]
 const known=new Map()
 async function precheck(rels){
 const pending=[]
 for(const rel of new Set(rels.filter(Boolean))){
 try{const info=await inspectFile(rel);pending.push({rel,kind:info.kind,hash:info.hash})}catch{}
 }
 for(let j=0;j<pending.length;j+=128){
 const group=pending.slice(j,j+128)
 const check=await page(0,0,{lookup:group.map(({kind,hash})=>({kind,hash}))})
 if(!Array.isArray(check.urls)||check.urls.length!==group.length)throw Error('图库查重返回异常')
 group.forEach((x,k)=>known.set(x.rel,{...x,url:check.urls[k]}))
 }
 }
 async function sendImage(rel,optional,tag){
 if(!rel){if(!optional)throw Error('缺少印花');return null}
 try{
 const get=await publish([rel],known)
 return get(rel)
 }catch(e){
 if(!optional||(!/^(缺少图片 |缺少成品图 )/.test(e.message)&&!(['ENOENT','ENOTDIR'].includes(e.code)&&e.syscall==='open'&&String(e.path).replaceAll('\\','/').endsWith('/'+rel))))throw Error(rel+' · '+e.message)
 warnings.push(tag+' '+rel)
 return null
 }
 }
 let pushed=0,failed=0,error=null
 if(blanksWanted){
 const blanks=d.prepare("SELECT image,garment,color,side FROM blank_models WHERE image LIKE 'blank/%'").all()
 try{await precheck(blanks.map(x=>x.image))}catch{};for(const x of blanks)try{const url=await sendImage(x.image,true,'空白模特')
 if(url)await page(0,0,{blankInfo:{id:url.split('/').pop(),garment:String(x.garment||''),color:String(x.color||''),side:String(x.side||'')}})}catch(e){warnings.push(x.image+' '+e.message)}
 }
 for(const v of rows)try{
 const variants=JSON.parse(v.model_images||'{}')||{}
 await precheck([v.print_image,v.original_image,v.model_image,...Object.values(variants)])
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
 const result=await page(0,0,{item})
 if(!Number.isSafeInteger(result.num))throw Error('主机未返回编号')
 if(!d.prepare('UPDATE products SET gallery_no=?,gallery_first_at=?,image_hash=coalesce(image_hash,?) WHERE id=? AND image_hash IS ? AND (gallery_no IS NULL OR gallery_no=?)').run(result.num,result.first_at??null,key,v.id,v.image_hash,result.num).changes)throw Error('编号或商品已变化，请核对后再同步')
 pushed+=result.added
 }catch(e){failed++;const message='商品 #'+(v.gallery_no||v.id)+' · '+e.message;failures.push({id:v.id,message});error??=message}
 return {next:rows.at(-1)?.id||after,scanned:rows.length,pushed,failed,error,warnings,failures,done:rows.length<5}
}

 async function inspectFile(rel){
 const config=p.join(data,'storage.json'),cfg=fs.existsSync(config)?JSON.parse(fs.readFileSync(config,'utf8')):{}
 const dirs=[process.env.POD_FILES_DIR||cfg.filesDir||p.join(data,'files'),...cfg.legacy||[]]

 if(!/^(orig|print|model|blank)\/[a-zA-Z0-9_.-]+\.(jpe?g|png|webp|gif)$/i.test(rel))throw Error('图片路径异常 '+rel)
 const src=dirs.map(dir=>p.join(dir,rel)).find(f=>fs.existsSync(f))
 if(!src)throw Error('缺少图片 '+rel)
 if(fs.statSync(src).size>64*1024*1024)throw Error('图片超过64MB')
 const buf=await fs.promises.readFile(src),kind=rel.split('/')[0],hash=digest(buf)
 return {buf,kind,hash}
 }
 async function publish(rels,known){
 const urls=new Map()
 for(const rel of new Set(rels)){
 const prev=known.get(rel)
 if(prev?.url){urls.set(rel,prev.url);continue}
 const {buf,kind,hash}=await inspectFile(rel)
 let r=prev?.hash===hash?prev:await page(0,0,{kind,hash})
 if(!r.url)r=await page(0,0,{kind,hash,bytes:buf.toString('base64')})
 urls.set(rel,r.url)
 }
 return rel=>urls.get(rel)
 }
 async function push(after=0,opt={}){
 const db=d()
 if(opt.plan){await styles();
 const {lo=1,hi=Number.MAX_SAFE_INTEGER,ids}=opt.plan
 if(![lo,hi].every(Number.isSafeInteger)||lo<1||hi<lo)throw Error('编号范围无效')
 return {ids:db.prepare('SELECT id FROM products WHERE '+ready+' AND coalesce(gallery_no,id) BETWEEN ? AND ? '+(ids?'AND id IN (SELECT value FROM json_each(?))':'')+' ORDER BY id').all(lo,hi,...(ids?[JSON.stringify(ids)]:[])).map(x=>x.id)}
 }
 const ids=opt.ids??(await push(0,{plan:{}})).ids
 return local?local.push(db,after,ids,opt.blanks):batch(db,after,ids,opt.blanks)
 }
 function start(full){return full||!d().prepare('SELECT 1 FROM products LIMIT 1').get()?0:rev()}
 async function apply(item,full,manual=false){
 const db=d(),key=item.key;item=localStyleItem(db,item)
 const old=db.prepare('SELECT * FROM products WHERE image_hash=? OR (image_hash IS NULL AND source_url=?) ORDER BY image_hash IS NULL,trashed_at IS NOT NULL LIMIT 1').get(item.image_hash||key,item.source_url||null)
 if(old?.gallery_no&&item.num&&old.gallery_no!==item.num)throw Error('图库商品编号冲突，请核对来源')
 const restore=!!(manual&&old?.trashed_at&&old.purged_at)
 if(old?.trashed_at&&!restore)return 'skipped'
 if(restore&&!item.images?.print)throw Error('图库缺少印花，无法重新拉取')
 const cfg=p.join(data,'storage.json')
 const root=process.env.POD_FILES_DIR||(fs.existsSync(cfg)&&JSON.parse(fs.readFileSync(cfg,'utf8')).filesDir)||p.join(data,'files')
 const remembered=db.prepare('SELECT rev FROM mt_gallery_state WHERE k=?').get('product:'+key)
 if(!restore&&old&&item.num&&(old.gallery_no!==item.num||old.gallery_first_at!==item.first_at))db.prepare('UPDATE products SET gallery_no=?,gallery_first_at=? WHERE id=?').run(item.num,item.first_at??null,old.id);if(!restore&&!full&&old&&remembered?.rev>=item.rev)return 'skipped'
 const seen=new Map()
 async function image(url,kind,have){
 if(!url)return have||null
 const id=url.split('/').pop()
 if(!/^[a-f0-9]{64}\.(jpg|webp|png|gif)$/.test(id)||(url!==base+'/i/'+id&&url!==directMT+'/i/'+id))throw Error('非法图片链接')
 if(seen.has(kind+id))return seen.get(kind+id)
 if(have&&have.startsWith(kind+'/')&&!have.includes('..')&&!have.includes('\\')&&fs.existsSync(p.join(root,have))&&digest(await fs.promises.readFile(p.join(root,have)))===id.slice(0,64)){seen.set(kind+id,have);return have}
 const rel=kind+'/mt-'+id,target=p.join(root,rel)
 if(!fs.existsSync(target)||digest(await fs.promises.readFile(target))!==id.slice(0,64)){
 const endpoint=host?'http://127.0.0.1:17890/i/'+id:url
 const r=await mtRoute(endpoint,{redirect:'error',signal:AbortSignal.timeout(90000)})
 if(!r.ok)throw Error('图片下载失败 '+r.status)
 const b=Buffer.from(await r.arrayBuffer())
 if(digest(b)!==id.slice(0,64))throw Error('图片校验失败')
 await fs.promises.mkdir(p.dirname(target),{recursive:true})
 const tmp=target+'.'+crypto.randomUUID()+'.tmp'
 await fs.promises.writeFile(tmp,b);await fs.promises.rename(tmp,target)
 }
 seen.set(kind+id,rel);return rel
 }
 const im=item.images,newer=!old||item.updated_at>=old.updated_at
 const fields=item.num?{gallery_no:item.num,gallery_first_at:item.first_at??null}:{},variants=Object.assign(Object.create(null),restore?{}:JSON.parse(old?.model_images||'{}'))
 if(old&&!old.image_hash)fields.image_hash=item.image_hash||key
 if(restore)Object.assign(fields,{trashed_at:null,purged_at:null,original_image:null,model_image:null,model_images:'{}',cut_status:'done',print_imported_at:new Date().toISOString()})
 for(const [k,kind,url] of [['print_image','print',im.print],['original_image','orig',im.original],['model_image','model',im.model]]){
 if(url&&(restore||newer||!old?.[k]||!fs.existsSync(p.join(root,old[k]))))fields[k]=await image(url,kind,restore?null:old?.[k])
 }
 for(const [k,url] of Object.entries(im.variants))if(newer||!variants[k]||!fs.existsSync(p.join(root,variants[k])))variants[k]=await image(url,'model',variants[k])
 if(Object.keys(variants).length)fields.model_images=JSON.stringify(variants)
 if(newer)for(const k of ['original_title','new_title','new_title_zh','title_lang','keywords','design_desc','print_tone','print_side','qualified','updated_at'])if(item[k]!=null)fields[k]=item[k]
 if(!old?.print_image)Object.assign(fields,{cut_status:'done',print_imported_at:new Date().toISOString()})
 for(const k of Object.keys(fields))if(old?.[k]===fields[k])delete fields[k]
 db.exec('BEGIN IMMEDIATE')
 try{
 let id=old?.id,changed=0
 if(!id)id=Number(db.prepare("INSERT INTO products(site,lang,source_url,image_hash,created_by,created_at,updated_at) VALUES(?,?,?,?,'图库同步',?,?)").run(item.site,item.lang,item.source_url,item.image_hash||key,new Date().toISOString(),item.updated_at).lastInsertRowid)
 else if(!db.prepare('SELECT 1 FROM products WHERE id=? AND updated_at IS ? AND trashed_at IS ? AND purged_at IS ?').get(id,old.updated_at,old.trashed_at,old.purged_at))throw Error('本地商品已变化')
 if(Object.keys(fields).length)changed+=db.prepare('UPDATE products SET '+Object.keys(fields).map(k=>k+'=?').join(',')+' WHERE id=?').run(...Object.values(fields),id).changes
 for(const v of item.titles||[])changed+=db.prepare('INSERT INTO product_variant_titles(product_id,garment,color_scope,title,title_zh,updated_at,keywords,design_desc) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(product_id,garment,color_scope) DO UPDATE SET title=excluded.title,title_zh=excluded.title_zh,keywords=excluded.keywords,design_desc=excluded.design_desc,updated_at=excluded.updated_at WHERE excluded.updated_at>product_variant_titles.updated_at').run(id,v.garment,v.color_scope,v.title,v.title_zh,v.updated_at,v.keywords,v.design_desc).changes
 db.prepare('INSERT OR REPLACE INTO mt_gallery_state VALUES(?,?)').run('product:'+key,item.rev)
 db.exec('COMMIT');return !old?'created':changed?'updated':'skipped'
 }catch(e){db.exec('ROLLBACK');throw e}
 }
 async function pull(since=0,limit=2,full=false,opt={}){
 if(!since&&!opt.since)await styles();if(opt.selection){
 const selection={...opt.selection,after:opt.since||0}
 const data=await page(0,0,{selection})
 if(selection.preview)return data
 const out={next:selection.after,done:data.done,got:data.items.length,created:0,updated:0,failed:0,skipped:0}
 for(const item of data.items){out[await apply(item,!!selection.force,true)]++;out.next=item.num}
 return out
 }
 limit=Math.min(limit,2)
 const r=await page(since,limit),out={next:since,got:r.items.length,total:r.total,done:r.items.length<limit,created:0,updated:0,failed:0,skipped:0}
 for(const item of r.items){out[await apply(item,full)]++;out.next=item.rev}
 d().prepare("INSERT INTO mt_gallery_state VALUES('cursor',?) ON CONFLICT(k) DO UPDATE SET rev=max(rev,excluded.rev)").run(out.next)
 return out
 }
 return {styles,status,push,pull,start,modelRequest:payload=>page(0,0,{...payload,kind:'model'}),numbers:keys=>page(0,0,{selection:{keys}})}
}
module.exports=bridge;bridge.syncStyles=syncStyles;bridge.localStyleItem=localStyleItem
