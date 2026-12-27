const fs=require('fs'),p=require('path'),crypto=require('crypto'),assert=require('assert/strict'),{DatabaseSync}=require('node:sqlite')
const {db,root,cats}=require('./library.cjs'),cp=require('./cp.cjs')
const cat=new DatabaseSync(p.join(__dirname,'商品清单.db'),{readOnly:true})
async function run(){
 const rows=db.prepare('select * from files where cat in (?,?) order by name').all(cats[2],cats[3])
 for(const r of rows)if(r.cat===cats[2])await cp.register(r.hash)
 const links=new Map()
 for(const v of cat.prepare("select num,body from catalog join print_numbers using(ident) where json_extract(body,'$.images.model') is not null or length(json_extract(body,'$.images.variants'))>2").iterate()){
 const i=JSON.parse(v.body).images
 for(const [key,url] of Object.entries({'':i.model,...i.variants}))if(url){
 const hash=url.split('/').pop();links.set(v.num+':'+hash,[v.num,hash,key])
 }
 }
 for(const x of links.values())cp.enqueue(...x)
 await cp.start()
 assert.equal(db.prepare('select count(*) n from cp_errors').get().n,0)
 assert.equal(db.prepare('select count(*) n from cp_links').get().n,links.size)
 for(const r of rows)if(r.cat===cats[3])cp.pending(r.hash)
 const report=[]
 for(const r of rows){
 const t=db.prepare('select * from files where cat=? and hash=?').get(r.cat,r.hash)
 assert(t);const data=fs.readFileSync(p.join(root(),t.rel));assert.equal(crypto.createHash('sha256').update(data).digest('hex'),r.hash.split('.')[0])
 report.push([r.rel,t.rel,t.hash])
 }
 const models=db.prepare('select num,status,hint,(select count(*) from cp_links where mt=num) n from mt_features order by num').all()
 console.log(JSON.stringify(models),report.length)
 const target=process.argv[2]||__dirname
 fs.writeFileSync(p.join(target,'migration.csv'),'\ufeff旧路径,新路径,内容编号\r\n'+report.map(r=>r.join(',')).join('\r\n'))
 fs.writeFileSync(p.join(target,'models.json'),JSON.stringify(models,null,2))
}
run()
