const fs=require('fs'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),c=require('crypto')
const m=require('./manifest.json'),old=require('../v37/app/src/updates.cjs').verify(fs.readFileSync('../v37/pending37.json')),map=new Map(old.files),hash=b=>c.createHash('sha256').update(b).digest('hex'),base='../v37/unpacked/resources/'
assert.equal(old.version,m.base);assert.equal(m.files.length,10)
for(const {file,baseFile,bytes,sha256,baseSha256} of m.files){
 assert(file.startsWith('host/next-host/')&&!file.includes('..')&&(file===baseFile||file===m.frontend&&!map.has(file)))
 const b=fs.readFileSync('overlay/'+file),orig=fs.readFileSync(base+baseFile)
 assert.equal(hash(b),sha256);assert.equal(bytes,b.length);assert.equal(map.get(baseFile),baseSha256);assert.equal(hash(orig),baseSha256)
 if(file.endsWith('.js'))new(require('vm').Script)(b.toString())
 if(file!==m.frontend)assert.equal(orig.toString().replaceAll('mt-sync-1936e','mt-picker-1937-1'),b.toString(),file)
}
const write=fs.writeFileSync
write('changes.json',JSON.stringify(['app.asar',...m.files.map(x=>x.file)]))
fs.copyFileSync(base+'app.asar','old.asar')
assert.equal(hash(fs.readFileSync('old.asar')),map.get('app.asar'))
a.extractAll('old.asar','app')
const pkg=require('./app/package.json');pkg.version='1.9.38';write('app/package.json',JSON.stringify(pkg,null,2))
for(const f of ['stage','release','test']){
 let s=fs.readFileSync('../v37/'+f+'.cjs','utf8').replaceAll('1.9.37','1.9.38').replaceAll('1.9.36','1.9.37').replaceAll('pending37','pending38').replaceAll('pending36','pending37').replaceAll('backup36','backup37').replaceAll('../v36/','../v37/').replace('verify-vtyqK7','verify-OiyFXE').replace('x.baseSha256===null','x.file!==x.baseFile').replace(/m.notes=.+/,"m.notes='批量多色试穿支持按款式、颜色指定已启用的模特，也可自动选用或再次点击取消。'").replaceAll('mt-sync-1936e','mt-picker-1937-1')
 write(f+'.cjs',s)
}
a.createPackage('app','app.asar')
