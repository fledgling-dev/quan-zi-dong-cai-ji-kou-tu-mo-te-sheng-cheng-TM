const fs=require('fs'),a=require('assert/strict'),c=require('crypto'),api=require('./app/src/updates.cjs'),base='D:/MT更新服务器/public/'
const raw=fs.readFileSync(base+'latest.json'),m=api.verify(raw),after=process.argv.includes('--after')
a(raw.equals(fs.readFileSync(after?'pending48.json':'../v47/pending47.json')))
const root='../v47/verify-VMAJPA/mt-releases-17/',prev=root+fs.readdirSync(root).find(s=>s.startsWith('v1.9.47-'))+'/';const changed=require('./changes.json')
for(const [n,h,size] of m.files){
 a(/^[0-9a-f]{64}$/.test(h));if(!after&&require("./added.json").includes(n))continue;if(!changed.includes(n)&&!n.endsWith('mt-title-1937a.js'))continue; const file=!after&&!fs.existsSync(base+h)?prev+n:base+h;a.equal(fs.statSync(file).size,size,n)
 if(changed.includes(n)||n.endsWith('mt-title-1937a.js'))a.equal(c.createHash('sha256').update(fs.readFileSync(file)).digest('hex'),h,n)
}
console.log('verified signed manifest and delta',m.version,m.files.length)


