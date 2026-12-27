const fs=require('fs'),c=require('crypto'),p=require('path'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),api=require('./app/src/updates.cjs')
process.chdir(__dirname)
const home='D:/MT更新服务器/',file=home+'public/latest.json',old=fs.readFileSync(file),m=api.verify(old)
assert.equal(m.version,'1.9.46')
const hash=b=>c.createHash('sha256').update(b).digest('hex')
assert.equal(hash(fs.readFileSync('old.asar')),m.files.find(x=>x[0]==='app.asar')[1])
assert.deepEqual(a.listPackage('app.asar').sort(),a.listPackage('old.asar').sort())
for(const path of a.listPackage('old.asar')){
 const n=path.slice(1)
 if(!a.statFile('old.asar',n).files&&!['package.json','src/central.cjs'].includes(n.replaceAll('\\','/')))assert(a.extractFile('old.asar',n).equals(a.extractFile('app.asar',n)),n)
}
assert.equal(hash(a.extractFile('app.asar','src/central.cjs')),'d3a32f84dc08be2c14b998935a98a4e0a0ff2ebdc6e358de6e714084d38196ea')
const changes=require('./changes.json')
assert(old.equals(fs.readFileSync('../v46/pending46.json')))
const source=n=>fs.readFileSync(n==='app.asar'?n:n===require('./patch.json').file?'patched.js':'overlay/'+n)

for(const n of require('./added.json')){assert(!m.files.some(x=>x[0]===n));m.files.push([n,'',0])}m.version='1.9.47'
m.notes='保留印花原色和透明度，新增贴图检测、筛选与确认重做，检测面板重做时保留旧图及备份记录。'
for(const name of changes){
 const b=source(name),entry=m.files.find(x=>x[0]===name)
 entry[1]=hash(b);entry[2]=b.length
}
const data=JSON.stringify(m)
if(process.argv.includes('--publish')){
 const pending=fs.readFileSync('pending47.json');assert.deepEqual(api.verify(pending),m)
 for(const name of changes){
 const b=source(name),dest=home+'public/'+hash(b)
 if(!fs.existsSync(dest))fs.writeFileSync(dest,b,{flag:'wx'})
 assert(fs.readFileSync(dest).equals(b))
 }
 const id=c.randomUUID(),tmp=file+'.'+id
 fs.writeFileSync(home+'private/backup46-'+id+'.json',old,{flag:'wx'})
 fs.writeFileSync(home+'private/1.9.47.json',pending,{flag:'wx'})
 fs.writeFileSync(tmp,pending,{flag:'wx'})
 assert(fs.readFileSync(file).equals(old))
 fs.renameSync(tmp,file);assert.deepEqual(api.verify(fs.readFileSync(file)),m)
 console.log('published',m.version)
}else{
 const raw=JSON.stringify({data,sig:c.sign(null,Buffer.from(data),fs.readFileSync(home+'private/sign.pem')).toString('base64')})
 assert.deepEqual(api.verify(raw),m)
 fs.writeFileSync('pending47.json',raw)
 console.log('signed, unpublished',m.version,m.files.length)
}


