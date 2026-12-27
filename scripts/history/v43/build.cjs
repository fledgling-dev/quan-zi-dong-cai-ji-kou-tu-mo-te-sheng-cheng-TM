const fs=require('fs'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),c=require('crypto'),vm=require('vm'),path=require('path')
const read=n=>fs.readFileSync(n,'utf8'),write=fs.writeFileSync,hash=b=>c.createHash('sha256').update(b).digest('hex'),base='../v42/verify-ydP3GB/mt-releases-17/',dir=base+fs.readdirSync(base).find(n=>n.startsWith('v1.9.42-'))+'/'
const old=require('../v42/app/src/updates.cjs').verify(fs.readFileSync('../v42/pending42.json')),map=new Map(old.files)
const exp='host/mt-export.cjs',bridge='host/mt-gallery-bridge.cjs'
const prior='../v41/verify-rGYy50/mt-releases-17/',prev=prior+fs.readdirSync(prior).find(x=>x.startsWith('v1.9.41-'))+'/'
const orig=read(prev+exp)
assert.equal(hash(fs.readFileSync(prev+exp)),new Map(require('../v41/app/src/updates.cjs').verify(fs.readFileSync('../v41/pending41.json')).files).get(exp))
for(const name of ['app.asar',exp,bridge])assert.equal(hash(fs.readFileSync(dir+name)),map.get(name))
const direct="https://direct.xbwlkj.xin:8443"
const patch=s=>{
 const start=s.indexOf('let retryMT'),end=s.indexOf('\n}',start)
 assert(start>0&&end>start)
 return s.slice(0,start)+'function mtRoute(endpoint,options){\n if(endpoint.startsWith(base+"/"))endpoint=directMT+endpoint.slice(base.length)\n if(!endpoint.startsWith(directMT+"/")&&!endpoint.startsWith("http://127.0.0.1:17890/i/"))throw Error("无效图库地址")\n return fetch(endpoint,options)'+s.slice(end)
}
const out=orig.replace('AbortSignal.timeout(15000)','AbortSignal.timeout(8000)').replace('公网图片验证失败','公网直连图片验证失败')
const b=patch(read(dir+bridge)).replace("url!==base+'/i/'+id","(url!==base+'/i/'+id&&url!==directMT+'/i/'+id)")
assert(out.includes(direct)&&b.includes('url!==directMT'))
fs.mkdirSync('overlay/host',{recursive:true})
for(const [n,s] of [[exp,out],[bridge,b]]){new vm.Script(s);write('overlay/'+n,s)}
write('changes.json',JSON.stringify(['app.asar',exp,bridge]))
fs.copyFileSync(dir+'app.asar','old.asar');a.extractAll('old.asar','app')
const central=patch(read('app/src/central.cjs')).replace('origin:base','origin:directMT')
new vm.Script(central);write('app/src/central.cjs',central)
const pkg=require('./app/package.json');pkg.version='1.9.43';write('app/package.json',JSON.stringify(pkg,null,2))
for(const f of ['stage','release','verify','posted','quick']){
 let t=read('../v42/'+f+'.cjs').replaceAll('1.9.42','1.9.43').replaceAll('1.9.41','1.9.42').replaceAll('pending42','pending43').replaceAll('pending41','pending42').replaceAll('backup41','backup42').replaceAll('../v41/','../v42/').replace('verify-rGYy50','verify-ydP3GB').replace(/m.notes=.+/,"m.notes='图库上传、同步和 TEMU 导出统一走公网 IPv4 直连，停用自动回退隧道。'").replace("!['package.json']","!['package.json','src/central.cjs']").replace("const changes=require","assert.equal(hash(a.extractFile('app.asar','src/central.cjs')),'"+hash(central)+"')\nconst changes=require")
 write(f+'.cjs',t)
}
a.createPackage('app','app.asar')
const qual='host/mt-quality.cjs',api='host/next-host/server/chunks/_0trierbhzf8my._.js',profile='host/next-host/server/chunks/_06bwq_norwtr4._.js'
const extra=[qual,api,profile]
for(const n of extra)assert.equal(hash(fs.readFileSync(dir+n)),map.get(n))
const changed=read('overlay/'+bridge)
.replace('function bridge(getDb,host){',()=>read('shared.txt')+'\nfunction bridge(getDb,host){')
.replace('let mappedOnce=false;',`async function styles(){return local?styleList(d()):syncStyles(d(),payload=>page(0,0,payload))}
 let mappedOnce=false;`)
.replace('return {status,push,pull,start,','return {styles,status,push,pull,start,')
.replace('if(opt.plan){','if(opt.plan){await styles();')
.replace('if(opt.selection){','if(!since&&!opt.since)await styles();if(opt.selection){')
.replace('const db=d(),key=item.key','const db=d(),key=item.key;item=localStyleItem(db,item)')
.replace('module.exports=bridge','module.exports=bridge;bridge.syncStyles=syncStyles;bridge.localStyleItem=localStyleItem')
const q=read(dir+qual)+`
globalThis.mtStyleSync=async function(db){
 if(!process.send||!process.connected)return
 try{return await require('./mt-gallery-bridge.cjs')(()=>db,false).styles()}catch(e){console.warn('品类同步稍后重试',e.message)}
}
`
const g=read(dir+api).replace('return(0,r.r)(),t.NextResponse.json({custom:(0,n.N)()})','const list=await globalThis.mtStyleSync((0,r.r)());if(list)(0,n.w)(list);return t.NextResponse.json({custom:(0,n.N)()})').replace('s([...l,u]),t.NextResponse','s([...l,u]),await globalThis.mtStyleSync((0,r.r)()),t.NextResponse')
const pr=read(dir+profile).replace('JSON.stringify((0,n.f)(i.attributes)),(0,r.l)()),t.NextResponse','JSON.stringify((0,n.f)(i.attributes)),(0,r.l)()),await globalThis.mtStyleSync((0,r.r)()),t.NextResponse')
assert(g.match(/mtStyleSync/g).length===2&&pr.includes('mtStyleSync')&&changed.includes('item=localStyleItem'))
for(const [n,src] of [[bridge,changed],[qual,q],[api,g],[profile,pr]]){new vm.Script(src);fs.mkdirSync(path.dirname('overlay/'+n),{recursive:true});write('overlay/'+n,src)}
write('changes.json',JSON.stringify(['app.asar',exp,bridge,...extra]))
write('release.cjs',read('release.cjs').replace('图库上传、同步','新增自定义品类及款式属性跨电脑同步，图库上传、同步'))

