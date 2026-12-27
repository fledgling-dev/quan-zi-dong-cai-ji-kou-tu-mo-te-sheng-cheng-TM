const fs=require('fs'),p=require('path'),c=require('crypto'),assert=require('assert/strict')
const home=__dirname,priv=p.join(home,'private'),pub=p.join(home,'public'),root=p.resolve(process.argv[2]),version=process.argv[3],notes=process.argv[4]
assert(/^\d+\.\d+\.\d+$/.test(version)&&notes)
const key=fs.readFileSync(p.join(priv,'sign.pem')),hash=b=>c.createHash('sha256').update(b).digest('hex')
const baseline=p.join(priv,'baseline.json'),latest=p.join(pub,'latest.json')
const init=!fs.existsSync(baseline)
if(init)assert.equal(version,'1.9.17')
if(fs.existsSync(latest)){
 const old=JSON.parse(JSON.parse(fs.readFileSync(latest)).data)
 assert(version.localeCompare(old.version,'en',{numeric:true})>0,'version must increase')
}
const base=new Map(init?[]:JSON.parse(fs.readFileSync(baseline)).map(([name,digest])=>[name,digest]))
const list=['app.asar']
for(const dir of ['engine','host','extensions']){
 for(const f of fs.readdirSync(p.join(root,dir),{recursive:true})){
 const name=dir+'/'+f.replaceAll('\\','/'),st=fs.lstatSync(p.join(root,name))
 assert(!st.isSymbolicLink())
 if(!st.isFile())continue
 assert((name==='engine/_internal/certifi/cacert.pem'&&!fs.readFileSync(p.join(root,name),'utf8').includes('PRIVATE KEY'))||!/\.(pem|key|token|sqlite|db|log)$|(?:^|\/)\.env$|local-accounts\.enabled/i.test(name),'private data '+name)
 list.push(name)
 }
}
let bytes=0
const files=list.sort().map(name=>{
 const b=fs.readFileSync(p.join(root,name)),digest=hash(b)
 assert(b.length<=100000000)
 if(!init&&base.get(name)!==digest){
 const path=p.join(pub,digest)
 if(!fs.existsSync(path))fs.writeFileSync(path,b,{flag:'wx'})
 assert.equal(hash(fs.readFileSync(path)),digest)
 bytes+=b.length
 }
 return [name,digest,b.length]
})
const data=JSON.stringify({channel:'mt-windows-x64-17',version,notes,files})
const raw=JSON.stringify({data,sig:c.sign(null,Buffer.from(data),key).toString('base64')})
assert(Buffer.byteLength(raw)<4000000)
if(init)fs.writeFileSync(baseline,JSON.stringify(files),{flag:'wx'})
fs.writeFileSync(p.join(priv,version+'.json'),raw,{flag:'wx'})
const tmp=latest+'.'+c.randomUUID()
fs.writeFileSync(tmp,raw)
fs.renameSync(tmp,latest)
console.log({version,files:files.length,bytes})

