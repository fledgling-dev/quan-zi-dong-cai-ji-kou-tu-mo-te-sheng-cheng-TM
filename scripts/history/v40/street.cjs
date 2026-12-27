const a=require('assert/strict'),fs=require('fs'),db=new(require('node:sqlite').DatabaseSync)(':memory:'),root='verify-eIilLb/mt-releases-17/',dir=root+fs.readdirSync(root).find(x=>x.startsWith('v1.9.40-'))+'/',q=require('./'+dir+'host/mt-quality.cjs')
const obj={design:'[PASS] 哥特艺术字，无血腥暴力',title:'Gothic Lettering Graphic T-Shirt',titleZh:'哥特文字',keywords:['shit','style']}
const opts={attributes:{category:'T恤'}}
const finished=q.titleRules.finish(obj,'英文',opts,x=>x)
a.equal(finished.title.match(/T-Shirt/g).length,1);a(finished.title.includes('Gothic Lettering'))
const audit=o=>q.audit(db,{id:1},'p.png',o)
a.deepEqual(audit(finished).keywords,['style'])
const review={...obj,design:'[REVIEW] 哥特艺术字，宗教文化敏感'}
const pass=q.streetDraft(review);a.equal(pass.mtPrior,review.design);audit(pass)
a(db.prepare('select detail from mt_history order by rowid desc').get().detail.includes(review.design))
for(const text of ['模拟血迹','疑似毒品']){
 const risky=q.streetDraft({...review,design:review.design+'，'+text})
 a(risky.design.startsWith('[REVIEW]'));a.throws(()=>audit(risky),/需复核|已拦截/)
}
db.exec("insert into mt_manual values(1,'p.png','BLOCK')")
a.throws(()=>audit(pass),/人工拒绝/)
console.log('PASS street, short, keywords, prior, risks, manual')
const s=fs.readFileSync(dir+require('./manifest.json').files[2].file,'utf8'),body=s.slice(s.indexOf('const mtTextOnly='),s.indexOf('}function v(e)',s.indexOf('const mtTextOnly=')))
const run=new (Object.getPrototypeOf(async()=>{}).constructor)('c','r','l','mtReview','C','k','s','$','_','globalThis',body)
async function test(n){
 let calls=0,notes=[],tries=0
 const p=run({...obj,design:'[PASS] 飞鸟'},'英文',opts,x=>{if(++tries<=n)throw Error('需复核 · 文案待修订 · 印花通过，test');return x},'compatible',{model:'mock'},{y:async(z,l,img)=>{a.equal(img,undefined);calls++;return obj}},{parse:x=>x},{N:x=>notes.push(x)},{mtQuality:q})
 if(n>2)await a.rejects(p,/需复核/);else await p
 a.equal(calls,Math.min(n,2));a.equal(notes.length,calls);a(notes.every(x=>x.kind==='标题文案重写'&&x.note.includes('账单')))
 console.log('PASS mock rewrite',n,calls)
}
;(async()=>{for(let i=0;i<4;i++)await test(i)})()
