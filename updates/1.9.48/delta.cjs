// Apply to 1.9.47 text in memory. Caller supplies edit(source, transform, destination).
const {mix}=require('./fusion.cjs')
module.exports=function apply(edit){
const prev='mt-print-faith-46b.js',next='mt-print-faith-48a.js',ui='host/next-host/static/chunks/'+prev
edit('host/mt-ink.cjs',s=>s.replace(/function mix[\s\S]*?\n\}/,()=>mix.toString()))
edit('host/mt-quality.cjs',s=>s.replace("get(ctx.db,'m'+id)??0","get(ctx.db,'m'+id)??50").replace('strength:get(db,k)??null',"strength:get(db,k)??(k.startsWith('m')?50:null)"))
edit(ui,s=>s.replace("product?'跟随模特':0","product?'跟随模特':50").replace('bar.value=strength??0','bar.value=strength??50').replaceAll(prev,next),ui.replace(prev,next))
}
