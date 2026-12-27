const fs=require('fs'),c=require('crypto'),p=require('path'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),api=require('./app/src/updates.cjs')
process.chdir(__dirname)
const home='D:/MT更新服务器/',file=home+'public/latest.json',old=fs.readFileSync(file),m=api.verify(old)
assert.equal(m.version,'1.9.36')
const hash=b=>c.createHash('sha256').update(b).digest('hex')
assert.equal(hash(fs.readFileSync('old.asar')),m.files.find(x=>x[0]==='app.asar')[1])
assert.deepEqual(a.listPackage('app.asar').sort(),a.listPackage('old.asar').sort())
for(const path of a.listPackage('old.asar')){
 const n=path.slice(1)
 if(!a.statFile('old.asar',n).files&&!['package.json'].includes(n.replaceAll('\\','/')))assert(a.extractFile('old.asar',n).equals(a.extractFile('app.asar',n)),n)
}
const changes=require('./changes.json')
assert(old.equals(fs.readFileSync('../v36/pending36.json')))
const source=n=>fs.readFileSync(n==='app.asar'?n:'overlay/'+n)
for(const x of require('./manifest.json').files)if(x.baseSha256===null)m.files.push([x.file,x.sha256,x.bytes])
m.version='1.9.37'
m.notes='整合 API 设置与模型列表，优化印花批量审核、标题属性和主图匹配，支持双面模特双落点、黑白试穿颜色同步及导出确认。'
for(const name of changes){
 const b=source(name),entry=m.files.find(x=>x[0]===name)
 entry[1]=hash(b);entry[2]=b.length
}
const data=JSON.stringify(m)
if(process.argv.includes('--publish')){
 const pending=fs.readFileSync('pending37.json');assert.deepEqual(api.verify(pending),m)
 for(const name of changes){
 const b=source(name),dest=home+'public/'+hash(b)
 if(!fs.existsSync(dest))fs.writeFileSync(dest,b,{flag:'wx'})
 assert(fs.readFileSync(dest).equals(b))
 }
 const id=c.randomUUID(),tmp=file+'.'+id
 fs.writeFileSync(home+'private/backup36-'+id+'.json',old,{flag:'wx'})
 fs.writeFileSync(home+'private/1.9.37.json',pending,{flag:'wx'})
 fs.writeFileSync(tmp,pending,{flag:'wx'})
 assert(fs.readFileSync(file).equals(old))
 fs.renameSync(tmp,file);assert.deepEqual(api.verify(fs.readFileSync(file)),m)
 console.log('published',m.version)
}else{
 const raw=JSON.stringify({data,sig:c.sign(null,Buffer.from(data),fs.readFileSync(home+'private/sign.pem')).toString('base64')})
 assert.deepEqual(api.verify(raw),m)
 fs.writeFileSync('pending37.json',raw)
 console.log('signed, unpublished',m.version,m.files.length)
}


