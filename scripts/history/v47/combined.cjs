const fs=require('fs'),p=require('path'),assert=require('assert/strict'),cp=require('child_process')
const root=process.argv[2]+'/mt-releases-17',host=p.resolve(root,fs.readdirSync(root).find(n=>n.startsWith('v1.9.47-')),'host'),data=p.resolve(fs.mkdtempSync('test-'))
const port='39836',base='http://127.0.0.1:'+port
const child=cp.fork(host+'/server.js',[],{cwd:host,execArgv:["--require",p.resolve("mock.cjs")],env:{...process.env,HOSTNAME:'127.0.0.1',PORT:port,MT_LOCAL_ACCOUNTS:'1',POD_DATA_DIR:data},windowsHide:true})
const crypto=require('crypto'),hash=b=>crypto.createHash('sha256').update(b).digest('hex'),dir=p.join(data,'files'),sharp=require(host+'/node_modules/sharp')
const nos=[831,889,911,934]
const pairs=[]
child.on('message',m=>{if(m.type==='mt-catalog')child.send({type:'mt-result',id:m.id,data:m.upload?.selection?{pairs}:{mt:2}})})
async function test(){
 await new Promise(r=>setTimeout(r,2200))
 const html=await(await fetch(base)).text(),src=html.match(/src="([^"]*mt-print-faith-46b.js[^"]*)"/)[1],code=await(await fetch(new URL(src,base))).text()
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
 const api='/api/models/preview'
 const call=(url,body)=>fetch(new URL(url,base),{method:'POST',headers:{'x-mt-print-qa':'1',Origin:base,'Content-Type':'application/json'},body:JSON.stringify(body)})
 const list=async()=> (await(await call(api,{qa:'list'})).json()).items
 assert.equal(db.prepare("select count(*) n from sqlite_master where name='mt_print_qa'").get().n,0)
 const initial=await list();assert.equal(initial.length,4)
 let confirmRun=false,calls=0,stop=true
 const el=()=>({style:{},kids:[],append(...v){this.kids.push(...v)},setAttribute(){},replaceChildren(...v){this.kids=v}})
 const nodes={},sel=k=>nodes[k]??=el(),root={querySelector:sel,querySelectorAll:()=>[]}
 const start=code.indexOf("customElements.define('mt-print-scan'"),end=code.indexOf("customElements.define('mt-print-review-bar'",start)
 let cls
 const mockFetch=async(url,o)=>{
 calls++
 const res=await fetch(new URL(url,base),{...o,headers:{...o.headers,Origin:base}})
 if(stop&&JSON.parse(o.body).qa==='scan'){sel('#stop').onclick();stop=false}
 return res
 }
 new Function('customElements','HTMLElement','document','Option','fetch','confirm',code.slice(start,end))({define(k,v){cls=v}},class{attachShadow(){return root}},{createElement:el},class{},mockFetch,()=>confirmRun)
 const panel=new cls();panel.isConnected=true;panel.connectedCallback()
 await sel('#load').onclick();await sel('#all').onclick()
 console.log('stop',sel('output').textContent)
 assert.equal((await list()).filter(x=>x.flags.includes('未检测')).length,3)
 await sel('#todo').onclick()
 const scanned=await list();console.log('damaged controls',scanned.map(x=>[x.id,x.flags]))
 assert(scanned.find(x=>x.id===889).flags.includes('疑似白色丢失'))
 const filter=t=>{sel('#type').value=t;sel('#type').onchange()}
 filter('疑似白色丢失');assert.equal(sel('#rows').kids.length,scanned.filter(x=>x.flags.includes('疑似白色丢失')).length)
 filter('全部商品');sel('#select').onclick();const before=calls;await sel('#run').onclick();assert.equal(before,calls)
 confirmRun=true;await sel('#run').onclick();console.log(sel('output').textContent)
 const final=await list();console.log('after',final.map(x=>[x.id,x.flags]))
 const backups=db.prepare('select * from mt_print_backups').all();assert.equal(backups.length,4)
 for(const [j,id] of nos.entries()){
 const v=get(id),bk=backups.find(x=>x.id===id),variants=JSON.parse(v.model_images)
 assert.equal(bk.replacement,v.model_image);assert.equal(bk.original,'model/'+id+'-test.jpg');assert(img(bk.original).equals(model))
 assert.equal(variants['tee:黑色'],v.model_image);assert.equal(variants['tee:白色'],'model/other.jpg')
 assert.equal(v.qualified,0);assert.equal(hash(img(v.print_image)),prints[j])
 const b=img(v.model_image);assert.equal((await sharp(b).metadata()).chromaSubsampling,'4:4:4')
 fs.writeFileSync('result'+id+'.jpg',b)
 }
 const stale=await call('/api/products/889/run',{step:'model',modelId:1,localOnly:true,qaStamp:initial.find(x=>x.id===889).stamp})
 assert.equal(stale.status,409)
 assert.equal(db.prepare('select count(*) n from mt_print_backups').get().n,4)
 console.log('PASS originals, backup, selection, stale, variants')
 const q=require(host+'/mt-quality.cjs')
 const links={}
 for(const id of nos){
 const v=get(id),ident=hash(img(v.print_image)),title='Cotton Tee',titleZh='纯棉短袖'
 pairs.push({ident,num:id,first_at:new Date().toISOString()})
 db.prepare("update products set image_hash=?,new_title=?,new_title_zh=?,keywords='' where id=?").run(ident,title,titleZh,id)
 q.audit(db,{id},ident,{design:'[PASS] 测试印花',title,titleZh,keywords:[]})
 links[id]='https://direct.xbwlkj.xin:8443/i/'+hash(img(v.model_image))+'.jpg'
 }
 fs.writeFileSync('links.json',JSON.stringify(links))
 const post=async body=>{const r=await call('/api/export/temu',body);if(!r.ok)throw Error((await r.text()).slice(0,180));return r}
 const body={ids:nos,garments:['tee'],colors:['黑色'],origin:'中国-福建省',customProduct:'否',sensitive:'否',withImages:false,price:'22',sizes:'S,M,L',baseWeight:0.25,weightStep:0.01,dimensions:'35*25*1'}
 const job=await(await post({...body,plan:true})).json();assert.equal(job.total,4)
 const step=await(await post({mtStep:job.id})).json();assert.equal(step.failed,0)
 const buf=await(await post({...body,mtJob:job.id})).arrayBuffer()
 fs.writeFileSync('checked.xlsx',require('D:/temu/node_modules/fflate').unzipSync(new Uint8Array(buf))['TEMU上传表格.xlsx'])
 db.close()
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>child.kill())

