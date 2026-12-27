const fs=require('fs'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),c=require('crypto'),vm=require('vm'),path=require('path')
const read=n=>fs.readFileSync(n,'utf8'),write=fs.writeFileSync,hash=b=>c.createHash('sha256').update(b).digest('hex'),base='../v46/verify-MyjXZb/mt-releases-17/',dir=base+fs.readdirSync(base).find(n=>n.startsWith('v1.9.46-'))+'/'
const old=require('../v46/app/src/updates.cjs').verify(fs.readFileSync('../v46/pending46.json')),map=new Map(old.files)
const m=require('./manifest.json'),fix=require('./patch.json'),next=require('../v46/app/src/updates.cjs').verify(fs.readFileSync('pending47.json')),nm=new Map(next.files)
assert.equal(next.version,'1.9.47');assert.equal(nm.size,old.files.length+2)
for(const x of m.files){
 assert.equal(nm.get(x.file),x.file===fix.file?fix.final:x.sha256)
 if(x.baseFile)assert.equal(map.get(x.baseFile),x.baseSha256)
}
for(const [n,h] of old.files)if(!require('./changes.json').includes(n))assert.equal(nm.get(n),h,n)
const root=process.argv[2]+'/mt-releases-17/',folder=root+fs.readdirSync(root).find(n=>n.startsWith('v1.9.47-'))+'/'
for(const [n,h,size] of next.files){const b=fs.readFileSync(folder+n);assert.equal(b.length,size);assert.equal(hash(b),h,n)}
console.log('PASS all',nm.size,'unchanged',old.files.length-16)
