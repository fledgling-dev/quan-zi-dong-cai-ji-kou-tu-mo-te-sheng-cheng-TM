const fs=require('fs'),assert=require('assert/strict'),a=require('D:/temu/desktop/node_modules/@electron/asar'),c=require('crypto'),vm=require('vm'),path=require('path')
const read=n=>fs.readFileSync(n,'utf8'),write=fs.writeFileSync,hash=b=>c.createHash('sha256').update(b).digest('hex'),base='../v47/verify-VMAJPA/mt-releases-17/',dir=base+fs.readdirSync(base).find(n=>n.startsWith('v1.9.47-'))+'/'
const old=require('../v47/app/src/updates.cjs').verify(fs.readFileSync('../v47/pending47.json')),map=new Map(old.files)
const dst='local/mt-releases-17/v1.9.48-test/',changes=['app.asar','host/mt-ink.cjs'],prev='mt-print-faith-46b.js',next='mt-print-faith-48a.js',ui='host/next-host/static/chunks/'+prev
function edit(f,fn,out=f){
 const s=read(dir+f);assert.equal(hash(s),map.get(f));const t=fn(s);assert.notEqual(t,s)
 if(out.endsWith('.js')||out.endsWith('.cjs'))new vm.Script(t)
 fs.mkdirSync(path.dirname('overlay/'+out),{recursive:true});write('overlay/'+out,t);write(dst+out,t);changes.push(out)
}
edit('host/mt-quality.cjs',s=>s.replace("get(ctx.db,'m'+id)??0","get(ctx.db,'m'+id)??50").replace('strength:get(db,k)??null',"strength:get(db,k)??(k.startsWith('m')?50:null)"))
edit(ui,s=>s.replace("product?'跟随模特':0","product?'跟随模特':50").replace('bar.value=strength??0','bar.value=strength??50').replaceAll(prev,next),ui.replace(prev,next))
for(const f of map.keys())if(f.startsWith('host/next-host/server/')&&fs.readFileSync(dir+f).includes(prev))edit(f,s=>s.replaceAll(prev,next))
assert.equal(changes.length,13);write('changes.json',JSON.stringify(changes));write('added.json',JSON.stringify([changes[3]]))
write('default-test.cjs',read('blend-test.cjs').replace('[0,25,100]','[0,50,100]').replace('results.push(made)','assert.equal(original.equals(made),strength===50);assert(made.equals(preview));results.push(made)').replace("await set('m1',100)","await set('p'+id,null);await set('m1',0);assert(results[0].equals(await prev(id)));await set('m1',null);assert(original.equals(await make(id,true)));await set('m1',100)"))
