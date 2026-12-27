const fs=require('fs'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),c=require('crypto'),vm=require('vm'),path=require('path')
const read=n=>fs.readFileSync(n,'utf8'),write=fs.writeFileSync,hash=b=>c.createHash('sha256').update(b).digest('hex'),base='../v46/verify-MyjXZb/mt-releases-17/',dir=base+fs.readdirSync(base).find(n=>n.startsWith('v1.9.46-'))+'/'
const old=require('../v46/app/src/updates.cjs').verify(fs.readFileSync('../v46/pending46.json')),map=new Map(old.files)
const m=require('./manifest.json');assert.equal(m.base,old.version)
for(const x of m.files){
 const n=x.file;assert(n.startsWith('host/')&&!n.includes('..')&&!n.includes('\\'))
 const b=fs.readFileSync('overlay/'+n)
 assert.equal(hash(b),x.sha256,n);assert.equal(b.length,x.bytes)
 if(n!==x.baseFile)assert(!map.has(n))
 if(x.baseFile){if(map.get(x.baseFile)!==x.baseSha256)console.log('DIFF',n);assert.equal(hash(fs.readFileSync('backup-1.9.46/'+x.baseFile)),map.get(x.baseFile))}
 if(n.endsWith('js'))new vm.Script(b.toString())
}
console.log('targets',m.files.length)
for(const x of m.files){
 if(x.baseFile)assert.equal(map.get(x.baseFile),x.baseSha256)
 else assert.equal(x.baseSha256,null)
 if(x.file.endsWith('.rsc')||x.file.endsWith('index.html')||x.file.endsWith('manifest.js'))assert(read('overlay/'+x.file).includes('mt-print-faith-46b.js'),x.file)
}
const added=m.files.filter(x=>!map.has(x.file)).map(x=>x.file)
assert.deepEqual(added.sort(),['host/mt-ink.cjs',m.frontend].sort())
write('changes.json',JSON.stringify(['app.asar',...m.files.map(x=>x.file)]));write('added.json',JSON.stringify(added))
fs.copyFileSync(dir+'app.asar','old.asar');a.extractAll('old.asar','app')
const pkg=require('./app/package.json');pkg.version='1.9.47';write('app/package.json',JSON.stringify(pkg,null,2))
for(const f of ['stage','release','verify','posted','quick','export','mock']){
 const str=read('../v46/'+f+'.cjs').replaceAll('1.9.46','1.9.47').replaceAll('1.9.45','1.9.46').replaceAll('pending46','pending47').replaceAll('pending45','pending46').replaceAll('backup45','backup46').replaceAll('../v45/','../v46/').replaceAll('verify-y8hq8K','verify-MyjXZb').replaceAll('mt-temu-1946a','mt-print-faith-46b').replace(/m.notes=.+/,"m.notes='保留印花原色和透明度，新增贴图检测、筛选与确认重做，检测面板重做时保留旧图及备份记录。'")
 write(f+'.cjs',str)
}
a.createPackage('app','app.asar')
const dest='local/mt-releases-17/v1.9.47-test'
fs.cpSync('backup-1.9.46/host',dest+'/host',{recursive:true})
fs.cpSync('overlay/host',dest+'/host',{recursive:true})
for(const x of m.files)assert.equal(hash(fs.readFileSync(dest+'/'+x.file)),x.sha256)
