const fs=require('fs'),crypto=require('crypto'),assert=require('assert/strict'),patch=require('./patch.json')
for(const f of ['release.cjs','stage.cjs']){
 const s=fs.readFileSync(f,'utf8').replace("'overlay/'+n","n===require('./patch.json').file?'patched.js':'overlay/'+n")
 assert(s.includes('patched.js'))
 fs.writeFileSync(f,s)
}
