const fs=require('fs'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),c=require('crypto'),vm=require('vm'),path=require('path')
const read=n=>fs.readFileSync(n,'utf8'),write=fs.writeFileSync,hash=b=>c.createHash('sha256').update(b).digest('hex'),base='../v41/verify-rGYy50/mt-releases-17/',dir=base+fs.readdirSync(base).find(n=>n.startsWith('v1.9.41-'))+'/'
const old=require('../v41/app/src/updates.cjs').verify(fs.readFileSync('../v41/pending41.json')),map=new Map(old.files)

const n='host/mt-export.cjs',s=read(dir+n)
assert.equal(hash(fs.readFileSync(dir+n)),map.get(n))
const out=s.slice(0,s.indexOf('async function publish'))+read('publish.txt')+'\n'+s.slice(s.indexOf('function plan('))
new vm.Script(out)
fs.mkdirSync('overlay/host',{recursive:true});write('overlay/'+n,out)
write('changes.json',JSON.stringify(['app.asar',n]))
fs.copyFileSync(dir+'app.asar','old.asar');assert.equal(hash(fs.readFileSync('old.asar')),map.get('app.asar'))
a.extractAll('old.asar','app')
const pkg=require('./app/package.json');pkg.version='1.9.42';write('app/package.json',JSON.stringify(pkg,null,2))
for(const f of ['stage','release','verify','posted','quick']){
 let t=read('../v41/'+f+'.cjs').replaceAll('1.9.41','1.9.42').replaceAll('1.9.40','1.9.41').replaceAll('pending41','pending42').replaceAll('pending40','pending41').replaceAll('backup40','backup41').replaceAll('../v40/','../v41/').replace('verify-GUQfn5','verify-rGYy50').replace(/m.notes=.+/,"m.notes='TEMU 成品图优先直连，故障时自动验证并导出备用隧道链接。'").replace(/m.files.push\(\[.*?\]\);/,'')
 write(f+'.cjs',t)
}
a.createPackage('app','app.asar')
