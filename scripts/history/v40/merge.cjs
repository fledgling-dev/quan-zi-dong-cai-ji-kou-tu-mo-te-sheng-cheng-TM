const fs=require('fs'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),c=require('crypto'),vm=require('vm')
const read=n=>fs.readFileSync(n,'utf8'),write=fs.writeFileSync,m=require('./manifest.json'),hash=b=>c.createHash('sha256').update(b).digest('hex'),base='../v39/verify-imXRCu/mt-releases-17/',dir=base+fs.readdirSync(base).find(n=>n.startsWith('v1.9.39-'))+'/'
const old=require('../v39/app/src/updates.cjs').verify(fs.readFileSync('../v39/pending39.json')),map=new Map(old.files)
assert.equal(m.base,old.version);assert.equal(old.version,'1.9.39');assert.equal(m.files.length,3)
for(const x of m.files){
 const n=x.file,b=fs.readFileSync('overlay/'+n)
 assert(map.has(n)&&n.startsWith('host/'))
 assert.equal(hash(b),x.sha256);assert.equal(b.length,x.bytes);assert.equal(map.get(n),x.baseSha256)
 assert.equal(hash(fs.readFileSync(dir+n)),x.baseSha256)
 new vm.Script(b.toString())
}
console.log('3 verified')
write('changes.json',JSON.stringify(['app.asar',...m.files.map(x=>x.file)]))
fs.copyFileSync(dir+'app.asar','old.asar')
assert.equal(hash(fs.readFileSync('old.asar')),map.get('app.asar'))
a.extractAll('old.asar','app')
const pkg=require('./app/package.json');pkg.version='1.9.40';write('app/package.json',JSON.stringify(pkg,null,2))
for(const f of ['stage','release','review','sample','verify','posted']){
 let s=read('../v39/'+f+'.cjs').replaceAll('1.9.39','1.9.40').replaceAll('1.9.38','1.9.39').replaceAll('pending39','pending40').replaceAll('pending38','pending39').replaceAll('backup38','backup39').replaceAll('../v38/','../v39/').replace('verify-Dym5Ra','verify-imXRCu').replace(/m.notes=.+/,"m.notes='优化街头印花复核、短主题及英文标题，过滤风险关键词。符合条件的文案错误最多追加两次文字重写，可能产生 API 费用。'").replace(/^for\(const x of require\('.\/manifest.json'.+$/m,'').replaceAll('mt-picker-1937-1','mt-title-1937a')
 write(f+'.cjs',s)
}
a.createPackage('app','app.asar')
