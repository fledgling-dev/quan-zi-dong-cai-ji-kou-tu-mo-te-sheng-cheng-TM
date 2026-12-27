const fs=require('fs'),a=require('assert/strict'),c=require('crypto'),api=require('./app/src/updates.cjs'),base='D:/MT更新服务器/public/'
const raw=fs.readFileSync(base+'latest.json'),m=api.verify(raw),after=process.argv.includes('--after')
a(raw.equals(fs.readFileSync(after?'pending39.json':'../v38/pending38.json')))
const changed=require('./changes.json')
for(const [n,h,size] of m.files){
 a(/^[0-9a-f]{64}$/.test(h));if(!changed.includes(n)&&!n.endsWith('mt-picker-1937-1.js'))continue; a.equal(fs.statSync(base+h).size,size,n)
 if(changed.includes(n)||n.endsWith('mt-picker-1937-1.js'))a.equal(c.createHash('sha256').update(fs.readFileSync(base+h)).digest('hex'),h,n)
}
console.log('verified signed manifest and delta',m.version,m.files.length)

