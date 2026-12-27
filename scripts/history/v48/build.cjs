const fs=require('fs'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),c=require('crypto'),vm=require('vm'),path=require('path')
const read=n=>fs.readFileSync(n,'utf8'),write=fs.writeFileSync,hash=b=>c.createHash('sha256').update(b).digest('hex'),base='../v47/verify-VMAJPA/mt-releases-17/',dir=base+fs.readdirSync(base).find(n=>n.startsWith('v1.9.47-'))+'/'
const old=require('../v47/app/src/updates.cjs').verify(fs.readFileSync('../v47/pending47.json')),map=new Map(old.files)
const f='host/mt-ink.cjs',s=read(dir+f)
assert.equal(hash(s),map.get(f))
const t=s.replace('let delta=0','let delta=0,soften=0,lum=0').replace('const lum=.299*ink[a]', 'const r=ink[a],g=ink[a+1],blue=ink[a+2]\n   soften=power*.18*(Math.max(r,g,blue)-Math.min(r,g,blue))/255\n   lum=.299*ink[a]').replace('ink[a+j]+delta','ink[a+j]+(lum-ink[a+j])*soften+delta')
assert(t.includes('soften=power')&&t.includes('*soften+delta'))
fs.mkdirSync('overlay/host',{recursive:true});write('overlay/'+f,t)
const dst='local/mt-releases-17/v1.9.48-test/'
fs.cpSync(dir+'host',dst+'host',{recursive:true});write(dst+f,t)
write('changes.json',JSON.stringify(['app.asar',f]));write('added.json','[]')
fs.copyFileSync(dir+'app.asar','old.asar');assert.equal(hash(fs.readFileSync('old.asar')),map.get('app.asar'));a.extractAll('old.asar','app');const pkg=require('./app/package.json');pkg.version='1.9.48';write('app/package.json',JSON.stringify(pkg,null,2));a.createPackage('app','app.asar')
