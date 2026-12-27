const fs=require('fs'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),c=require('crypto'),vm=require('vm'),path=require('path')
const read=n=>fs.readFileSync(n,'utf8'),write=fs.writeFileSync,hash=b=>c.createHash('sha256').update(b).digest('hex'),base='../v43/verify-8G2dfO/mt-releases-17/',dir=base+fs.readdirSync(base).find(n=>n.startsWith('v1.9.43-'))+'/'
const old=require('../v43/app/src/updates.cjs').verify(fs.readFileSync('../v43/pending43.json')),map=new Map(old.files)
const route='host/next-host/server/chunks/_0cy8rsojuc2ud._.js',front='host/next-host/static/chunks/mt-quick-1941a.js',next=front.replace('mt-quick-1941a','mt-miaoshou-1944a')
const changes=['app.asar'],added=[]
function put(n,b){
 if(map.has(n))assert.equal(hash(fs.readFileSync(dir+n)),map.get(n))
 else added.push(n)
 if(n.endsWith('js'))new vm.Script(b.toString())
 fs.mkdirSync(path.dirname('overlay/'+n),{recursive:true});write('overlay/'+n,b);changes.push(n)
}
for(const [name,file] of [['mt-biff8.cjs','package/dist/xlsx.full.min.js'],['mt-biff8-LICENSE.txt','package/LICENSE'],['mt-miaoshou.json','spec.json'],['mt-miaoshou.cjs','miaoshou.cjs']])put('host/'+name,fs.readFileSync(file))
const s=read(dir+route),start=s.indexOf('a={"TEMU上传表格.xlsx":['),rows=s.indexOf('function(e,t,r){let i=[];for(let{code:mtCode'),end=s.indexOf(')),{level:0}]};if(t.withImages)')
assert(start>0&&rows>start&&end>rows)
let src=s.slice(0,start)+'a=mtRequire("./mt-miaoshou.cjs")('+s.slice(rows,end+1)+',t);'+s.slice(end+15)
src=src.replace('stock:v(l.stock,"1000")','mtStock:String(l.mtStock??"").trim()').replace('供货价必须','SKU售价必须')
assert(src.includes(',t);if(t.withImages)'))
put(route,src)
const t=read(dir+front)
const ui=t.replace('供货价（CNY）','SKU售价（CNY）').replace('(0,c.jsx)(a5,{label:"SKU 尺寸 (CM)"','(0,c.jsx)(a5,{label:"SKU库存（选填）",children:(0,c.jsx)("input",{className:a4,value:o.mtStock??"",onChange:e=>u("mtStock",e.target.value)})}),(0,c.jsx)(a5,{label:"SKU 尺寸 (CM)"').replace('新版模板使用人民币供货价，不含库存列；产品标题优先中文参考标题，英文标题优先新标题。请核实产地和商品属性。','妙手导入产品模板（.xls）：中文标题优先，每个 SKU 一行。库存留空则不填，重量按千克导出。解压后导入表格。')
assert(ui.includes('SKU库存（选填）')&&ui.includes('中文标题优先'))
put(next,ui)
for(const [n] of old.files)if(/^host\/next-host\/server\/(app|route-cache)\//.test(n)){
 const b=read(dir+n);if(b.includes(path.basename(front)))put(n,b.replaceAll(path.basename(front),path.basename(next)))
}
console.log(changes.length,added.length)
write('changes.json',JSON.stringify(changes));write('added.json',JSON.stringify(added))
fs.copyFileSync(dir+'app.asar','old.asar');assert.equal(hash(fs.readFileSync('old.asar')),map.get('app.asar'))
a.extractAll('old.asar','app')
const pkg=require('./app/package.json');pkg.version='1.9.44';write('app/package.json',JSON.stringify(pkg,null,2))
for(const f of ['stage','release','verify','posted','quick']){
 let str=read('../v43/'+f+'.cjs').replaceAll('1.9.43','1.9.44').replaceAll('1.9.42','1.9.43').replaceAll('pending43','pending44').replaceAll('pending42','pending43').replaceAll('backup42','backup43').replaceAll('../v42/','../v43/').replace('verify-ydP3GB','verify-8G2dfO').replace(/m.notes=.+/,"m.notes='TEMU 导出适配妙手 22 列 XLS 模板，中文标题优先，按颜色尺码生成 SKU。'").replace("m.version='1.9.44'","for(const n of require('./added.json')){assert(!m.files.some(x=>x[0]===n));m.files.push([n,'',0])}m.version='1.9.44'").replace('if(!changed.includes(n)','if(!after&&require("./added.json").includes(n))continue;if(!changed.includes(n)')
 if(f==='quick')str=str.replaceAll('mt-quick-1941a','mt-miaoshou-1944a')
 write(f+'.cjs',str)
}
a.createPackage('app','app.asar')
