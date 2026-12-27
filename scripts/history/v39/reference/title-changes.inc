const ui=fs.readFileSync('work/mt-view-title.js','utf8')
change('function rh(e,t){',ui+'\nfunction rh(e,t){')
change('"正在处理：商品 #",J.id','"正在处理：",mtProductNo(J)')
change('"商品 #",e.id," · ",rk[e.status]', 'mtProductNo(e)," · ",rk[e.status], "review"===e.status&&(0,c.jsx)(tR,{size:"sm",variant:"outline",className:"ml-2",disabled:!e.printOriginal,onClick:()=>mtViewPrint(e),children:e.printOriginal?"查看印花原图":"暂无印花原图"})')
change('商品 ${e.id} 的印花或原图','${mtProductNo(e)} 的印花或原图')
const route='host/next-host/server/chunks/_1m7l9935a5_2c._.js',rules='host/mt-title-priority.cjs'
const api=read(route).replace('id:e.id,print:e.print_image||e.original_image','id:e.id,gallery_no:e.gallery_no,printOriginal:e.print_image,print:e.print_image||e.original_image')
const fallback=fs.readFileSync('work/mt-short.inc','utf8')
const policy=read(rules).replace(" if(!chosen)return {...obj,mtIssue:'印花主题过长，请简化后重试'}",()=>fallback)
for(const [file,code] of [[route,api],[rules,policy]]){assert.notEqual(read(file),code);new vm.Script(code);add(file,code)}
