const fs=require('fs'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),c=require('crypto'),vm=require('vm'),path=require('path')
const read=n=>fs.readFileSync(n,'utf8'),write=fs.writeFileSync,hash=b=>c.createHash('sha256').update(b).digest('hex'),base='../v44/verify-Ak3m8Q/mt-releases-17/',dir=base+fs.readdirSync(base).find(n=>n.startsWith('v1.9.44-'))+'/'
const old=require('../v44/app/src/updates.cjs').verify(fs.readFileSync('../v44/pending44.json')),map=new Map(old.files)
const route='host/next-host/server/chunks/_0cy8rsojuc2ud._.js',front='host/next-host/static/chunks/mt-miaoshou-1944a.js',next=front.replace('mt-miaoshou-1944a','mt-stock-1945a')
const changes=['app.asar'],added=[]
function put(n,b){
 if(map.has(n))assert.equal(hash(fs.readFileSync(dir+n)),map.get(n))
 else added.push(n)
 if(n.endsWith('js'))new vm.Script(b.toString())
 fs.mkdirSync(path.dirname('overlay/'+n),{recursive:true});write('overlay/'+n,b);changes.push(n)
}
const writer='host/mt-miaoshou.cjs'
assert.equal(hash(fs.readFileSync(dir+front)),map.get(front))
const out=read(dir+writer).replace("stock=String(opts.mtStock??'').trim()","stock=String(opts.mtStock??'').trim()||'1000'").replace('stock?Number(stock):null','Number(stock)').replace('或留空','，留空默认 1000')
assert(out.includes('v[19]=Number(stock)')&&out.includes("||'1000'"))
put(writer,out)
const ui=read(dir+front).replace('SKU库存（选填）','SKU库存（默认 1000）').replace('库存留空则不填','每个 SKU 库存留空默认 1000，填 0 则为 0').replace('value:o.mtStock??""','placeholder:"1000",value:o.mtStock??"1000"')
assert(ui.includes('placeholder:"1000"')&&ui.includes('默认 1000'))
put(next,ui)
const api=read(dir+route).replace('let E=v(l.price,', 'if(!/^\\d{1,9}$/.test(String(l.mtStock??"").trim()||"1000"))return t.NextResponse.json({error:"SKU库存请填写非负整数，留空默认1000"},{status:400});let E=v(l.price,')
assert(api.includes('SKU库存请填写'))
put(route,api)
for(const [n] of old.files)if(/^host\/next-host\/server\/(app|route-cache)\//.test(n)){
 const b=read(dir+n);if(b.includes(path.basename(front)))put(n,b.replaceAll(path.basename(front),path.basename(next)))
}
assert.equal(changes.length,13);assert.deepEqual(added,[next])
write('changes.json',JSON.stringify(changes));write('added.json',JSON.stringify(added))
fs.copyFileSync(dir+'app.asar','old.asar');assert.equal(hash(fs.readFileSync('old.asar')),map.get('app.asar'))
a.extractAll('old.asar','app')
const pkg=require('./app/package.json');pkg.version='1.9.45';write('app/package.json',JSON.stringify(pkg,null,2))
for(const f of ['stage','release','verify','posted','quick','export','mock']){
 const str=read('../v44/'+f+'.cjs').replaceAll('1.9.44','1.9.45').replaceAll('1.9.43','1.9.44').replaceAll('pending44','pending45').replaceAll('pending43','pending44').replaceAll('backup43','backup44').replaceAll('../v43/','../v44/').replaceAll('verify-8G2dfO','verify-Ak3m8Q').replaceAll('mt-miaoshou-1944a','mt-stock-1945a').replace(/m.notes=.+/,"m.notes='妙手导出每个 SKU 库存留空默认 1000，保留手填的 0 和其他非负整数。'")
 write(f+'.cjs',str)
}
a.createPackage('app','app.asar')
