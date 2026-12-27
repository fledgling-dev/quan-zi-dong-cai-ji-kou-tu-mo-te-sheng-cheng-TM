const fs=require('fs'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),c=require('crypto'),vm=require('vm'),path=require('path')
const read=n=>fs.readFileSync(n,'utf8'),write=fs.writeFileSync,hash=b=>c.createHash('sha256').update(b).digest('hex'),base='../v45/verify-y8hq8K/mt-releases-17/',dir=base+fs.readdirSync(base).find(n=>n.startsWith('v1.9.45-'))+'/'
const old=require('../v45/app/src/updates.cjs').verify(fs.readFileSync('../v45/pending45.json')),map=new Map(old.files)
const route='host/next-host/server/chunks/_0cy8rsojuc2ud._.js',front='host/next-host/static/chunks/mt-stock-1945a.js',next=front.replace('mt-stock-1945a','mt-temu-1946a')
const changes=['app.asar'],added=[]
function put(n,b){
 if(map.has(n))assert.equal(hash(fs.readFileSync(dir+n)),map.get(n))
 else added.push(n)
 if(n.endsWith('js'))new vm.Script(b.toString())
 fs.mkdirSync(path.dirname('overlay/'+n),{recursive:true});write('overlay/'+n,b);changes.push(n)
}
const root43='../v43/verify-8G2dfO/mt-releases-17/',dir43=root43+fs.readdirSync(root43).find(x=>x.startsWith('v1.9.43-'))+'/'
const original=new Map(require('../v43/app/src/updates.cjs').verify(fs.readFileSync('../v43/pending43.json')).files)
const ui43=front.replace('mt-stock-1945a','mt-quick-1941a')
for(const n of [route,ui43,'host/public/templates/miaoshou-temu.xlsx'])assert.equal(hash(fs.readFileSync(dir43+n)),original.get(n))
assert.equal(map.get('host/public/templates/miaoshou-temu.xlsx'),original.get('host/public/templates/miaoshou-temu.xlsx'))
const src=read(dir43+route)
.replace('let e=mtCode||f(n,a.id),','const mtPrintNo=n.gallery_no;let e=mtCode||f(n,a.id),')
.replace('f[16]=l,f[18]=','f[16]=l,f[17]=String(mtPrintNo),f[18]=')
.replace('[18,20,21,22,23].includes(r)','[17,18,20,21,22,23].includes(r)')
.replace('let A=new Set;for(let e of T.filter','if(T.some(row=>row.variants.length&&(!Number.isSafeInteger(row.product.gallery_no)||row.product.gallery_no<1)))return t.NextResponse.json({error:"主货号需要正式印花编号，请先同步图库"},{status:400});let A=new Set;for(let e of T.filter')
assert(src.includes('const mtPrintNo=')&&src.includes('f[17]=String(mtPrintNo)')&&src.includes('[17,18,20,21,22,23]')&&src.includes('主货号需要正式'))
put(route,src)
const ui=read(dir43+ui43).replace('新版模板使用人民币供货价，不含库存列；产品标题优先中文参考标题，英文标题优先新标题。请核实产地和商品属性。','TEMU 49 列表格（.xlsx），主货号为图库印花编号，同款各颜色尺码共用。使用人民币供货价，不含库存列。')
assert(ui.includes('主货号为图库印花编号'))
put(next,ui)
for(const [n] of old.files)if(/^host\/next-host\/server\/(app|route-cache)\//.test(n)){
 const b=read(dir+n);if(b.includes(path.basename(front)))put(n,b.replaceAll(path.basename(front),path.basename(next)))
}
assert.equal(changes.length,12);assert.deepEqual(added,[next])
write('changes.json',JSON.stringify(changes));write('added.json',JSON.stringify(added))
fs.copyFileSync(dir+'app.asar','old.asar');assert.equal(hash(fs.readFileSync('old.asar')),map.get('app.asar'))
a.extractAll('old.asar','app')
const pkg=require('./app/package.json');pkg.version='1.9.46';write('app/package.json',JSON.stringify(pkg,null,2))
for(const f of ['stage','release','verify','posted','quick','export','mock']){
 const str=read('../v45/'+f+'.cjs').replaceAll('1.9.45','1.9.46').replaceAll('1.9.44','1.9.45').replaceAll('pending45','pending46').replaceAll('pending44','pending45').replaceAll('backup44','backup45').replaceAll('../v44/','../v45/').replaceAll('verify-Ak3m8Q','verify-y8hq8K').replaceAll('mt-stock-1945a','mt-temu-1946a').replace(/m.notes=.+/,"m.notes='恢复 TEMU 49 列 XLSX，R 列主货号填写正式印花数字编号。'").replaceAll('.xls\'','.xlsx\'')
 write(f+'.cjs',str)
}
a.createPackage('app','app.asar')
