const fs=require('fs'),p=require('path'),assert=require('assert/strict'),cp=require('child_process')
const root=process.argv[2]+'/mt-releases-17',host=p.resolve(root,fs.readdirSync(root).find(n=>n.startsWith('v1.9.47-')),'host'),data=p.resolve(fs.mkdtempSync('test-'))
const port='39836',base='http://127.0.0.1:'+port
const child=cp.fork(host+'/server.js',[],{cwd:host,execArgv:["--require",p.resolve("mock.cjs")],env:{...process.env,HOSTNAME:'127.0.0.1',PORT:port,MT_LOCAL_ACCOUNTS:'1',POD_DATA_DIR:data},windowsHide:true})
const key='a'.repeat(64)
child.on('message',m=>{if(m.type==='mt-catalog')child.send({type:'mt-result',id:m.id,data:m.upload?.selection?{pairs:[{ident:key,num:13000,first_at:new Date().toISOString()}]}:{mt:15}})})
async function test(){
 await new Promise(r=>setTimeout(r,2300))
 const html=await(await fetch(base)).text();assert(html.includes('mt-print-faith-46b.js'))
 await fetch(base+'/api/products?size=1')
 const db=new(require('node:sqlite').DatabaseSync)(p.join(data,'pod.db'))
 const root=p.join(data,'files');fs.mkdirSync(p.join(root,'model'),{recursive:true})
 const files={}
 for(const color of ['黑色','白色']){
 const img='model/'+(color==='黑色'?'a':'b')+'.jpg'
 fs.writeFileSync(p.join(root,img),Buffer.from([255,216,255,0,color.length,color.charCodeAt(0)%255]))
 files['tee:'+color]=img
 }
 const title='男士纯棉短袖T恤',en='Cotton T-Shirt'
 db.prepare("insert into products(id,site,source_url,original_title,new_title,new_title_zh,keywords,created_at,updated_at,gallery_no,image_hash,print_image,model_image,model_images,cut_status) values(1,'other','test','原始标题',?,?, '',datetime('now'),datetime('now'),13000,?,'model/a.jpg','model/a.jpg',?,'done')").run(en,title,key,JSON.stringify(files))
 require(host+'/mt-quality.cjs').audit(db,{id:1},require('crypto').createHash('sha256').update(fs.readFileSync(p.join(root,'model/a.jpg'))).digest('hex'),{design:'[PASS] 星空图案',title:en,titleZh:title,keywords:[]})
  const opts={headers:{'x-mt-quality':'1',Origin:base,'content-type':'application/json'},method:'POST'}
 for(const strength of [25,0]){
 const r=await fetch(base+'/api/title-batch?quality=p1',{...opts,body:JSON.stringify({strength})})
 assert(r.ok,'fusion '+r.status)
 assert.equal(db.prepare("select strength from mt_fusion where k='p1'").get().strength,strength)
 }
 db.close()
 const body={ids:[1],garments:['tee'],colors:['黑色','白色'],origin:'中国-福建省',customProduct:'否',sensitive:'否',withImages:false,price:'23.50',sizes:'S,M,L',mtStock:'80',baseWeight:0.25,weightStep:0.01,dimensions:'35*25*1'}
 const post=async x=>{const res=await fetch(base+'/api/export/temu',{method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify(x)});if(!res.ok)throw Error(res.status+' '+(await res.text()).slice(0,200));return res}
 const job=await(await post({...body,plan:true})).json();assert.equal(job.total,2)
 const step=await(await post({mtStep:job.id})).json();assert.equal(step.failed,0)
 const zip=Buffer.from(await(await post({...body,mtJob:job.id})).arrayBuffer())
 const members=require('D:/temu/node_modules/fflate').unzipSync(zip)
 console.log(Object.keys(members))
 fs.writeFileSync('test.xlsx',members['TEMU上传表格.xlsx'])
}
test().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>child.kill())

