const fs=require('fs'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),c=require('crypto'),vm=require('vm')
const read=n=>fs.readFileSync(n,'utf8'),write=fs.writeFileSync,m=require('./manifest.json'),hash=b=>c.createHash('sha256').update(b).digest('hex'),base='../v38/verify-Dym5Ra/mt-releases-17/',dir=base+fs.readdirSync(base).find(n=>n.startsWith('v1.9.38-'))+'/'
const verify=require('../v38/app/src/updates.cjs').verify,old=verify(fs.readFileSync('../v38/pending38.json')),map=new Map(old.files),orig=new Map(verify(fs.readFileSync('../v37/pending37.json')).files)
assert.equal(m.files.length,12);assert.equal(old.version,'1.9.38');assert(!map.has(m.frontend))
const picker='host/next-host/static/chunks/mt-picker-1937-1.js'
let front=read(dir+picker)
function change(x,y){assert(front.includes(x),x);front=front.replace(x,()=>y)}
for(const l of read('reference/title-changes.inc').split('\n').filter(x=>x.startsWith('change('))){
 const args=vm.runInNewContext(l,{ui:read('reference/mt-view-title.js'),change:(...args)=>args});change(...args)
}
for(const x of m.files){
 const n=x.file,b=fs.readFileSync('overlay/'+n)
 assert(n.startsWith('host/')&&!n.includes('..')&&(n===x.baseFile||n===m.frontend))
 assert.equal(hash(b),x.sha256);assert.equal(b.length,x.bytes);assert.equal(orig.get(x.baseFile),x.baseSha256)
 assert.equal(hash(fs.readFileSync('../v37/unpacked/resources/'+x.baseFile)),x.baseSha256)
 const cur=n===m.frontend?picker:n
 assert.equal(hash(fs.readFileSync(dir+cur)),map.get(cur))
 let target=read(dir+cur)
 if(n===m.frontend)target=front
 else if(n.endsWith('.cjs'))target=target.replace(" if(!chosen)return {...obj,mtIssue:'印花主题过长，请简化后重试'}",()=>read('reference/mt-short.inc'))
 else if(n.includes('/server/chunks/'))target=target.replace('id:e.id,print:e.print_image||e.original_image','id:e.id,gallery_no:e.gallery_no,printOriginal:e.print_image,print:e.print_image||e.original_image')
 else target=target.replaceAll('mt-picker-1937-1','mt-title-1937a')
 assert(Buffer.from(target).equals(b),n+' delta mismatch')
 if(n.endsWith('js'))new vm.Script(target)
}
console.log('12 merged exact')
write('changes.json',JSON.stringify(['app.asar',...m.files.map(x=>x.file)]))
fs.copyFileSync(dir+'app.asar','old.asar')
assert.equal(hash(fs.readFileSync('old.asar')),map.get('app.asar'))
a.extractAll('old.asar','app')
const pkg=require('./app/package.json');pkg.version='1.9.39';write('app/package.json',JSON.stringify(pkg,null,2))
for(const f of ['stage','release','test','sample','verify']){
 let s=read('../v38/'+f+'.cjs').replaceAll('1.9.38','1.9.39').replaceAll('1.9.37','1.9.38').replaceAll('pending38','pending39').replaceAll('pending37','pending38').replaceAll('backup37','backup38').replaceAll('../v37/','../v38/').replace('verify-OiyFXE','verify-Dym5Ra').replace(/m.notes=.+/,"m.notes='标题任务显示图库编号或临时编号，需复核商品可缩放查看印花原图，优化英文长标题提炼并保留批量选模特。'").replaceAll('mt-picker-1937-1','mt-title-1937a').replaceAll('mt-sync-1936e','mt-picker-1937-1')
 write(f+'.cjs',s)
}
a.createPackage('app','app.asar')
