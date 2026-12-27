const fs=require('fs'),p=require('path'),assert=require('assert/strict'),cp=require('child_process')
const root=process.argv[2]+'/mt-releases-17',host=p.resolve(root,fs.readdirSync(root).find(n=>n.startsWith('v1.9.48-')),'host'),data=p.resolve(fs.mkdtempSync('test-'))
const port='39836',base='http://127.0.0.1:'+port
const child=cp.fork(host+'/server.js',[],{cwd:host,execArgv:["--require",p.resolve("mock.cjs")],env:{...process.env,HOSTNAME:'127.0.0.1',PORT:port,MT_LOCAL_ACCOUNTS:'1',POD_DATA_DIR:data},windowsHide:true})
const crypto=require('crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),dir=p.join(data,'files'),sharp=require(host+'/node_modules/sharp')
const nos=[831,889,911,934]
async function test(){
 await new Promise(r=>setTimeout(r,2200))
 const html=await(await fetch(base)).text(),src=html.match(/src="([^"]*mt-print-faith-48a.js[^"]*)"/)[1],code=await(await fetch(new URL(src,base))).text()
 assert(code.includes('贴图检测筛选')&&code.includes('mt-print-scan'))
 await fetch(base+'/api/products?size=1')
 const db=new(require('node:sqlite').DatabaseSync)(p.join(data,'pod.db'))
 const img=f=>fs.readFileSync(p.join(dir,f))
 const model=fs.readFileSync('inputs/MT2.jpeg')
 for(const n of ['blank','print','model'])fs.mkdirSync(p.join(dir,n),{recursive:true})
 fs.writeFileSync(p.join(dir,'blank/base.jpg'),model)
 db.prepare("insert into blank_models(id,tone,image,side,px,py,pw,color,created_at) values(1,'black','blank/base.jpg','front',0.49,0.20,0.34,'黑色',datetime('now'))").run()
 const prints=[]
 const get=id=>db.prepare('select * from products where id=?').get(id)
 for(const id of nos){
 const b=fs.readFileSync('inputs/'+id+'.png'),pr='print/'+id+'.png',prev='model/'+id+'-test.jpg'
 fs.writeFileSync(p.join(dir,pr),b);prints.push(hash(b))
 fs.writeFileSync(p.join(dir,prev),model)
 db.prepare("insert into products(id,site,source_url,original_title,created_at,updated_at,print_image,model_image,model_images,model_id,gallery_no,cut_status,qualified) values(?,'other',?,'test',datetime('now'),datetime('now'),?,?,?,1,?,'done',1)").run(id,'test/'+id,pr,prev,JSON.stringify({'tee:黑色':prev,'tee:白色':'model/other.jpg'}),id)
 }
 const post=async(url,body)=>{
 const res=await fetch(base+url,{method:'POST',headers:{'x-mt-quality':'1',Origin:base,'content-type':'application/json'},body:JSON.stringify(body)})
 if(!res.ok)throw Error(url+' '+(await res.text()).slice(0,150))
 return res
 }
 const set=async(k,strength)=>{await post('/api/title-batch?quality='+k,{strength});assert.equal(db.prepare('SELECT strength FROM mt_fusion WHERE k=?').get(k)?.strength??null,strength)}
 const prev=async id=>Buffer.from(await(await post('/api/models/preview',{productId:id,modelId:1})).arrayBuffer())
 const make=async(id,multi=false)=>{await post('/api/products/'+id+'/run',multi?{step:'models',targets:[1],provider:'local'}:{step:'model',modelId:1,localOnly:true});return img(get(id).model_image)}
 const roi=b=>sharp(b).extract({left:429,top:357,width:456,height:445}).removeAlpha().raw().toBuffer()
 for(const id of [934,889]){
 await set('m1',null);const original=await prev(id)
 const results=[]
 for(const strength of [0,50,100]){
 await set('p'+id,strength)
 const preview=await prev(id),made=await make(id)
 console.log(id,strength,hash(made).slice(0,10),'preview match',made.equals(preview),'default match',original.equals(made))
 assert.equal(original.equals(made),strength===50);assert(made.equals(preview));results.push(made)
 }
 const ref=await roi(results[0])
 for(const b of results.slice(1)){
 const raw=await roi(b);let sum=0,n=0,max=0
 for(let i=0;i<raw.length;i+=3){let m=0;for(let j=i;j<i+3;j++){const d=Math.abs(raw[j]-ref[j]);sum+=d;m=Math.max(m,d)}if(m)n++;max=Math.max(max,m)}
 console.log('diff pixels',n,'of',raw.length/3,'mean',sum/raw.length,'max',max)
 }
 await set('p'+id,null);await set('m1',0);assert(results[0].equals(await prev(id)));await set('m1',null);assert(original.equals(await make(id,true)));await set('m1',100);await set('p'+id,0)
 console.log('override',results[0].equals(await prev(id)));await set('p'+id,null)
 console.log('inherit',results[2].equals(await prev(id)),'multi',results[2].equals(await make(id,true)))
 }
 db.close()
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>child.kill())


