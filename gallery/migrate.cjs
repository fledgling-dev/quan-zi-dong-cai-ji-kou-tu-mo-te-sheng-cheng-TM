const {db,root,cats}=require('./library.cjs'),fs=require('fs'),p=require('path'),crypto=require('crypto')
const src=root(),raw=(process.argv[2]||'').trim()
if(!/^[a-z]:[\\/].+/i.test(raw)||!fs.existsSync(p.parse(raw).root))throw Error('请输入已连接硬盘上的完整目录路径')
const dest=p.resolve(raw)
if([src,dest].some((v,i)=>[dest,src][i].toLowerCase().startsWith(v.toLowerCase())))throw Error('请选择独立的新目录')
if(fs.existsSync(dest)&&fs.readdirSync(dest).length)throw Error('新目录必须为空')
async function digest(f){let h=crypto.createHash('sha256');for await(const c of fs.createReadStream(f))h.update(c);return h.digest('hex')}
async function copy(from,to){
fs.mkdirSync(to,{recursive:true})
for(let e of fs.readdirSync(from,{withFileTypes:true})){
let a=p.join(from,e.name),b=p.join(to,e.name)
if(e.isSymbolicLink())throw Error('不能迁移链接 '+a)
if(e.isDirectory())await copy(a,b)
else {await fs.promises.copyFile(a,b,fs.constants.COPYFILE_EXCL);if(await digest(a)!==await digest(b))throw Error('校验失败 '+a)}
}}
;(async()=>{for(let c of cats)if(!fs.existsSync(p.join(src,c)))throw Error('旧盘缺少分类目录');await copy(src,dest)
if(root()!==src)throw Error('路径已发生变化')
fs.writeFileSync('原图库路径.txt',src);fs.writeFileSync('图库路径.tmp',dest);fs.renameSync('图库路径.tmp','图库路径.txt')
console.log('校验通过，已切换到 '+dest+'，旧文件仍保留。')
})()
