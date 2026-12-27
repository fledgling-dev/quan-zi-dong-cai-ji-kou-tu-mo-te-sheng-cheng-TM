const assert=require('node:assert/strict'),now=require('./fusion.cjs')
assert.equal(now.strength(null,null),50)
assert.equal(now.strength(null,0),0)
assert.equal(now.strength(0,85),0)
assert.equal(now.strength(undefined,25),25)
function run(m,rgb,p,a=255,g=120){let o=[120,120,120];m.mix(o,[...rgb,a],1,[g],120,o,p);return o}
for(let i=0;i<256;i++)for(let a of [0,128,255])for(let p of [0,.5,1]){
let rgb=[i,i,i]; assert.deepEqual(run(now,rgb,p,a,120),run(now,rgb,0,a,120))
rgb=[i,255-i,57];assert.deepEqual(run(now,rgb,0,a,i),rgb.map(v=>Math.round(120*(1-a/255)+v*(a/255))))
assert.deepEqual(run(now,rgb,p,0,i),[120,120,120])
}
for(let rgb of [[255,0,0],[180,80,80],[129,128,128],[128,128,128]])console.log(rgb,...[0,.5,1].map(p=>run(now,rgb,p)))
assert.deepEqual(run(now,[255,0,0],1),[223,14,14])

assert.deepEqual(run(now,[255,0,0],.5),[239,7,7])
