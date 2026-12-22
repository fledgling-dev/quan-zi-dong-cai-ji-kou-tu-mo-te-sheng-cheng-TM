const fs=require('fs'),p=require('path'),assert=require('assert/strict'),api=require('./app/src/updates.cjs')
process.chdir(__dirname)
const root='../v36/verify-vtyqK7/mt-releases-17',current={dir:p.resolve(root,fs.readdirSync(root).find(n=>n.startsWith('v1.9.36-'))),version:'1.9.36'}
const raw=fs.readFileSync('pending37.json'),temp=fs.mkdtempSync('verify-'),manager=api.manager(temp,current,current)
const parts=manager.plan(raw).files.filter(x=>!x.src)
console.log(parts.length,parts.slice(0,3).map(x=>x.name))
assert.deepEqual(parts.map(f=>f.name).sort(),require('./changes.json').sort())
manager.stage(raw,async digest=>fs.readFileSync((n=>n==='app.asar'?n:'overlay/'+n)(parts.find(x=>x.digest===digest).name))).then(activate=>{activate();console.log('stage verified',temp)})


