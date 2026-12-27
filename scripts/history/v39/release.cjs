const fs=require('fs'),c=require('crypto'),p=require('path'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),api=require('./app/src/updates.cjs')
process.chdir(__dirname)
const home='D:/MT更新服务器/',file=home+'public/latest.json',old=fs.readFileSync(file),m=api.verify(old)
assert.equal(m.version,'1.9.38')
const hash=b=>c.createHash('sha256').update(b).digest('hex')
assert.equal(hash(fs.readFileSync('old.asar')),m.files.find(x=>x[0]==='app.asar')[1])
assert.deepEqual(a.listPackage('app.asar').sort(),a.listPackage('old.asar').sort())
for(const path of a.listPackage('old.asar')){
 const n=path.slice(1)
 if(!a.statFile('old.asar',n).files&&!['package.json'].includes(n.replaceAll('\\','/')))assert(a.extractFile('old.asar',n).equals(a.extractFile('app.asar',n)),n)
}
const changes=require('./changes.json')
assert(old.equals(fs.readFileSync('../v38/pending38.json')))
const source=n=>fs.readFileSync(n==='app.asar'?n:'overlay/'+n)
for(const x of require('./manifest.json').files)if(x.file!==x.baseFile)m.files.push([x.file,x.sha256,x.bytes])
m.version='1.9.39'
m.notes='标题任务显示图库编号或临时编号，需复核商品可缩放查看印花原图，优化英文长标题提炼并保留批量选模特。'
for(const name of changes){
 const b=source(name),entry=m.files.find(x=>x[0]===name)
 entry[1]=hash(b);entry[2]=b.length
}
const data=JSON.stringify(m)
if(process.argv.includes('--publish')){
 const pending=fs.readFileSync('pending39.json');assert.deepEqual(api.verify(pending),m)
 for(const name of changes){
 const b=source(name),dest=home+'public/'+hash(b)
 if(!fs.existsSync(dest))fs.writeFileSync(dest,b,{flag:'wx'})
 assert(fs.readFileSync(dest).equals(b))
 }
 const id=c.randomUUID(),tmp=file+'.'+id
 fs.writeFileSync(home+'private/backup38-'+id+'.json',old,{flag:'wx'})
 fs.writeFileSync(home+'private/1.9.39.json',pending,{flag:'wx'})
 fs.writeFileSync(tmp,pending,{flag:'wx'})
 assert(fs.readFileSync(file).equals(old))
 fs.renameSync(tmp,file);assert.deepEqual(api.verify(fs.readFileSync(file)),m)
 console.log('published',m.version)
}else{
 const raw=JSON.stringify({data,sig:c.sign(null,Buffer.from(data),fs.readFileSync(home+'private/sign.pem')).toString('base64')})
 assert.deepEqual(api.verify(raw),m)
 fs.writeFileSync('pending39.json',raw)
 console.log('signed, unpublished',m.version,m.files.length)
}


