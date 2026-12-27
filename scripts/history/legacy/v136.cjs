const fs=require('node:fs'),p=require('node:path')
module.exports=(name,data)=>{
 const file=name.replaceAll('\\','/').replace(/^next-host\//,'')
 let s=data
 function patch(target,edits){
  if(file!==target)return
  let text=data.toString()
  for(const [from,to] of edits){
   if(!text.includes(from))throw Error('Missing range hook: '+target)
   text=text.replaceAll(from,()=>to)
  }
  s=Buffer.from(text)
 }
patch('static/chunks/mt-sync-1932x.js',[['function mtScope',fs.readFileSync(p.join(__dirname,'card-range.js'),'utf8')+'\nfunction mtScope'],['ez>ey.length&&(0,c.jsx)(tR,{size:"sm",variant:"ghost",onClick:ev','(0,c.jsx)(mtCardRange,{query:W,apply:p},W),ez>ey.length&&(0,c.jsx)(tR,{size:"sm",variant:"ghost",onClick:ev']],'static/chunks/mt-sync-1936x.js')
patch('server/app/page_client-reference-manifest.js',[['mt-sync-1932x.js','mt-sync-1936x.js']])
patch('server/chunks/_18aaz4axmcbwj._.js',[['{allIds:(0,l.v)({...w,hasPrint:', '{cardRange:true,allIds:(0,l.v)({...w,cardMin:t.searchParams.get("cardMin"),cardMax:t.searchParams.get("cardMax"),hasPrint:']])
patch('server/chunks/lib_db_ts_1ttuckbd3em8v._.js',[['e.hasPrint&&t.push("print_image IS NOT NULL")','(e.cardMin!=null||e.cardMax!=null)&&(t.push("COALESCE(NULLIF(gallery_no,0),id) BETWEEN ? AND ?"),T.push(Number(e.cardMin),Number(e.cardMax))),e.hasPrint&&t.push("print_image IS NOT NULL")']])
 if(/\/index(\.html|\.rsc|\.segments\/.*\.rsc)$/.test(file))s=Buffer.from(data.toString().replaceAll('mt-sync-1932x.js','mt-sync-1936x.js'))
 return s
}
