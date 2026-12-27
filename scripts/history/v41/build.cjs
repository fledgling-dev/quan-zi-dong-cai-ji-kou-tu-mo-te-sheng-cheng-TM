const fs=require('fs'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),c=require('crypto'),vm=require('vm'),path=require('path')
const read=n=>fs.readFileSync(n,'utf8'),write=fs.writeFileSync,hash=b=>c.createHash('sha256').update(b).digest('hex'),base='../v40/verify-GUQfn5/mt-releases-17/',dir=base+fs.readdirSync(base).find(n=>n.startsWith('v1.9.40-'))+'/'
const old=require('../v40/app/src/updates.cjs').verify(fs.readFileSync('../v40/pending40.json')),map=new Map(old.files)
const front='host/next-host/static/chunks/mt-title-1937a.js',s=read(dir+front),i=s.indexOf('跳转筛图位置')
const changed=['app.asar'],next=front.replace('mt-title-1937a','mt-quick-1941a')
function put(n,b){
 if(map.has(n))assert.equal(hash(fs.readFileSync(dir+n)),map.get(n))
 if(n.endsWith('.js'))new vm.Script(b)
 fs.mkdirSync(path.dirname('overlay/'+n),{recursive:true});write('overlay/'+n,b);changed.push(n)
}
assert(!map.has(next));assert.equal(hash(fs.readFileSync(dir+front)),map.get(front))
let start=s.lastIndexOf('(0,c.jsxs)("form"',i),end=s.indexOf('(0,c.jsx)("strong",{children:rl[p.status]',i)
assert(start>0&&end>start&&end-start<1200)
let code=(s.slice(0,start)+'(0,c.jsx)(mtQuickNav,{rows:x,index:s,busy:n,move:l},a),(0,c.jsxs)("p",{children:['+s.slice(end)).replace('function rd(){',()=>read('nav.js')+'\nfunction rd(){')
put(next,code)
const api='host/next-host/server/chunks/_1lavan-5kb-gr._.js',v=read(dir+api),w=v.replace('id:t.id,status:e.get(t.id)','id:t.id,gallery_no:t.gallery_no??null,status:e.get(t.id)')
assert.notEqual(v,w);put(api,w)
for(const [n] of old.files)if(/^host\/next-host\/server\/(app|route-cache)\//.test(n)){
 const b=read(dir+n);if(b.includes('mt-title-1937a.js'))put(n,b.replaceAll('mt-title-1937a.js','mt-quick-1941a.js'))
}
console.log(changed.length);assert.equal(changed.length,12)
write('changes.json',JSON.stringify(changed))
fs.copyFileSync(dir+'app.asar','old.asar');assert.equal(hash(fs.readFileSync('old.asar')),map.get('app.asar'))
a.extractAll('old.asar','app')
const pkg=require('./app/package.json');pkg.version='1.9.41';write('app/package.json',JSON.stringify(pkg,null,2))
for(const f of ['stage','release','review','sample','verify','posted','check-picker']){
 let t=read('../v40/'+f+'.cjs').replaceAll('1.9.40','1.9.41').replaceAll('1.9.39','1.9.40').replaceAll('pending40','pending41').replaceAll('pending39','pending40').replaceAll('backup39','backup40').replaceAll('../v39/','../v40/').replace('verify-imXRCu','verify-GUQfn5').replace(/m.notes=.+/,"m.notes='快速筛图按图库编号滑动和跳转，临时号用 T 加数字，单独显示筛选进度。'").replace("m.version='1.9.41'","m.files.push(['"+next+"','',0]);m.version='1.9.41'")
 if(['sample','review','check-picker'].includes(f))t=t.replaceAll('mt-title-1937a','mt-quick-1941a')
 write(f+'.cjs',t)
}
a.createPackage('app','app.asar')

