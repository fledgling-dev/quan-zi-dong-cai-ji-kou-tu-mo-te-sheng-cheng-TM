const {db,root,cats,safe,scan}=require('./library.cjs')
const fs=require('fs'),http=require('http'),crypto=require('crypto'),{DatabaseSync}=require('node:sqlite'),{promisify}=require('util')
const accounts=process.env.APPDATA+'/爆款图案采集器/pod-data/local-accounts.db'
const sessions=new Map,attempts=new Map
const now=()=>Date.now()
let busy=0,running=false
async function refresh(){if(running)return;running=true;try{await scan()}catch(e){console.error(new Date(),e.message)}finally{running=false}}
fs.watch(__dirname,(event,name)=>{if(name==="图库路径.txt")setTimeout(refresh,1000)});const tick=()=>{refresh();for(let [k,v] of sessions)if(v.until<now())sessions.delete(k);for(let [k,v] of attempts)if(v.until<now())attempts.delete(k)}
const getAccount=u=>{let a=new DatabaseSync(accounts,{readOnly:true});try{return a.prepare('SELECT password_hash FROM accounts WHERE username=?').get(u)?.password_hash}finally{a.close()}}
require('./cp.cjs').start()
const server=http.createServer({requestTimeout:180000},async(req,res)=>{
 const send=(s,b='',t='text/plain;charset=utf-8')=>{res.writeHead(s,{'Content-Type':t});res.end(b)}
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
 try{
 const url=new URL(req.url,'http://localhost'),path=url.pathname
 const m=path.match(/^\/i\/([a-f0-9]{64}\.(jpg|png|webp|gif))$/)
 if(m&&['GET','HEAD'].includes(req.method)){
 const rows=db.prepare('SELECT rel,size,mtime FROM files WHERE hash=?').iterate(m[1])
 for(const row of rows){
 let file;try{file=safe(root(),row.rel);let st=fs.statSync(file);if(st.size!==row.size||st.mtimeMs!==row.mtime){refresh();continue}}catch{continue}
 res.writeHead(200,{'Content-Type':'image/'+(m[2]==='jpg'?'jpeg':m[2]),'Cache-Control':'public,max-age=31536000,immutable','Content-Length':row.size,'Access-Control-Allow-Origin':'*'})
 if(req.method==='HEAD')return res.end()
 const stream=fs.createReadStream(file);res.on('close',()=>stream.destroy());stream.on('error',()=>res.destroy());return stream.pipe(res)
 }return send(404)
 }
 if(path==='/'&&req.method==='GET')return send(200,fs.readFileSync('index.html'),'text/html;charset=utf-8')
 const sid=(req.headers.cookie||'').match(/(?:^|; *)mtgallery=([a-f0-9]{64})/)?.[1]
 if(req.method==='POST'){
 if(req.headers.origin!=='https://img.xbwlkj.xin'||(req.headers['content-type']!=='application/json'&&!(path==='/sync/upload'&&req.headers['content-type']==='application/octet-stream')))return send(403)
 if(path==='/sync/upload'){
 const s=sessions.get(sid),valid=()=>s&&sessions.get(sid)===s&&s.until>now()&&getAccount(s.u)===s.stored
 if(!valid())return send(401)
 const started=Date.now()
 function record(status,code){
 try{
 const log='upload-events.log'
 if(fs.existsSync(log)&&fs.statSync(log).size>5242880)fs.renameSync(log,log+'.1')
 fs.appendFileSync(log,JSON.stringify({at:new Date().toISOString(),type:req.mtKind||'receive',status,code,bytes:Number(req.headers['content-length']),ms:Date.now()-started})+'\n')
 }catch{}
 }
 try{
 const result=await require('./upload.cjs')(req,valid)
 if(req.mtKind==='item')record(200,result.added?'saved':'unchanged')
 return send(200,JSON.stringify(result),'application/json')
 }catch(e){
 const code=e.reason||({ENOSPC:'DISK',ECONNRESET:'INTERRUPTED'})[e.code]||(e.errcode===5?'BUSY':'UPLOAD')
 const status=!valid()?401:code==='BUSY'?503:code==='DISK'?507:code==='INTERRUPTED'?408:400
 record(status,code)
 return send(status,JSON.stringify({code}),'application/json')
 }
 }
 if(path==='/logout'){sessions.delete(sid);return send(204)}
 if(path==='/session'){
  const record=sessions.get(sid)
  if(!record||record.until<=now()||getAccount(record.u)!==record.stored){sessions.delete(sid);return send(401)}
  
  return send(200,JSON.stringify({user:record.u,expires:record.until}),'application/json;charset=utf-8')
 }
 if(path!=='/login')return send(404)
 let ip=req.headers['cf-connecting-ip']||'local',a=attempts.get(ip)
 if(!a||a.until<now())attempts.set(ip,a={n:0,until:now()+600000})
 if(++a.n>12||busy>=4)return send(429)
 if(!(+req.headers['content-length']>0&&+req.headers['content-length']<2048))return send(400)
 let data=[];for await(let b of req)data.push(b)
 const {user,password}=JSON.parse(Buffer.concat(data))
 if(typeof user!=='string'||typeof password!=='string'||password.length>128)return send(400)
 const u=user.trim().toLowerCase(),stored=getAccount(u)
 const [salt,hash]=(stored||'00000000000000000000000000000000:'+ '0'.repeat(128)).split(':')
 busy++;let key;try{key=await promisify(crypto.scrypt)(password,salt,64)}finally{busy--}
 if(!stored||!crypto.timingSafeEqual(key,Buffer.from(hash,'hex')))return send(401)
 attempts.delete(ip);const token=crypto.randomBytes(32).toString('hex')
 if(getAccount(u)!==stored)return send(401)
 for(const [id,session] of sessions)if(session.u===u)sessions.delete(id)
 sessions.set(token,{u,stored,until:now()+72*3600000})
 res.setHeader('Set-Cookie','mtgallery='+token+'; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=259200')
 return send(204)
 }
 const release=path.match(/^\/updates\/(latest\.json|[a-f0-9]{64})$/)
 if(!release&&!['/list','/sync/products'].includes(path)||req.method!=='GET')return send(404)
 const s=sessions.get(sid)
 if(!s||s.until<now()||getAccount(s.u)!==s.stored)return send(401)
 if(release){
 const file='D:/MT更新服务器/public/'+release[1]
 if(!fs.existsSync(file))return send(404)
 const stream=fs.createReadStream(file)
 stream.on('error',()=>res.destroy())
 stream.on('open',fd=>{
 const size=fs.fstatSync(fd).size
 res.writeHead(200,{'Content-Type':release[1]==='latest.json'?'application/json':'application/octet-stream','Content-Length':size,'Cache-Control':'private, no-store'})
 stream.pipe(res)
 })
 res.on('close',()=>stream.destroy())
 return
 }
 if(path==='/sync/products'){
   const since=Math.max(0,parseInt(url.searchParams.get('since'))||0)
   const limit=Math.min(20,Math.max(0,parseInt(url.searchParams.get('limit'))||0))
   return send(200,JSON.stringify(require('./catalog.cjs').page(since,limit)),'application/json;charset=utf-8')
 }
 const q=url.searchParams,cat=cats[Number(q.get('cat'))]||cats[0],word=(q.get('q')||'').slice(0,100),offset=Math.max(0,parseInt(q.get('offset'))||0)
 const mt=cat===cats[3]&&/^MT([1-9]\d*)$/i.exec(word),pn=cat===cats[3]&&/^(?:CP)?([1-9]\d*)$/i.exec(word)
 const items=mt||pn?db.prepare('select f.name,f.hash,f.rel from cp_links c join files f on f.rel=c.rel where '+(mt?'c.mt':'c.print')+'=? order by c.print,c.mt,f.rel limit 49 offset ?').all(Number((mt||pn)[1]),offset):db.prepare('SELECT name,hash,rel FROM files WHERE cat=? AND instr(lower(name),lower(?))>0 ORDER BY name,rel LIMIT 49 OFFSET ?').all(cat,word,offset)
 return send(200,JSON.stringify({cats,items:items.map(({name,hash,rel})=>{
 if(cat===cats[2]){
 const meta=db.prepare('select hint from mt_features where sample=?').get(hash)?.hint
 if(meta?.startsWith('{'))try{const v=JSON.parse(meta);name+=' · '+[v.garment,v.color,v.side].filter(Boolean).join(' / ')}catch{}
 }
 if(cat===cats[3]){
 const v=db.prepare('select status from cp_links join mt_features on mt=num where rel=?').get(rel)
 if(rel.includes('待关联'))name='待关联 · '+name
 else if(v?.status==='待补底图')name+=' · 待补底图'
 if(rel.includes('历史版本'))name='历史版本 · '+name
 }
 return {name,hash}
 }),user:s.u}),'application/json;charset=utf-8')
 }catch(e){if(!res.headersSent)send(400);else res.destroy()}
})
server.listen(Number(process.argv[2]||17890),'127.0.0.1',()=>{tick();setInterval(tick,60000)})

