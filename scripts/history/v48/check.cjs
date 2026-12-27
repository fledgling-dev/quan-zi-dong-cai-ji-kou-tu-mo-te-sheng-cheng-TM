const fs=require('fs'),assert=require('assert/strict'),base='../v47/verify-VMAJPA/mt-releases-17/',old=require(base+fs.readdirSync(base).find(x=>x.startsWith('v1.9.47-'))+'/host/mt-ink.cjs'),now=require('./overlay/host/mt-ink.cjs')
function run(m,rgb,p,a=255,g=120){let o=[120,120,120];m.mix(o,[...rgb,a],1,[g],120,o,p);return o}
for(let i=0;i<256;i++)for(let a of [0,128,255])for(let p of [0,.5,1]){
let rgb=[i,i,i]; assert.deepEqual(run(now,rgb,p,a,i),run(old,rgb,p,a,i))
rgb=[i,255-i,57];assert.deepEqual(run(now,rgb,0,a,i),run(old,rgb,0,a,i))
assert.deepEqual(run(now,rgb,p,0,i),[120,120,120])
}
for(let rgb of [[255,0,0],[180,80,80],[129,128,128],[128,128,128]])console.log(rgb,...[0,.5,1].map(p=>run(now,rgb,p)))
assert.deepEqual(run(now,[255,0,0],1),[223,14,14])
