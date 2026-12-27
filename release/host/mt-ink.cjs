'use strict'
const hash=b=>require('node:crypto').createHash('sha256').update(b).digest('hex')
function bounds(t,w,h){
 let left=w,top=h,right=-1,bottom=-1,visible=0,semi=0
 for(let y=0,k=3;y<h;y++)for(let x=0;x<w;x++,k+=4){
  if(!t[k])continue
  visible++;if(t[k]<255)semi++
  if(x<left)left=x;if(x>right)right=x;if(y<top)top=y;bottom=y
 }
 if(!visible)throw Error('空白印花，请复核原文件')
 return {rect:{left,top,width:right-left+1,height:bottom-top+1},visible,semi}
}
async function trim(input,sharp){
 const {data,info}=await sharp(input).toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const {rect}=bounds(data,info.width,info.height)
 if(rect.width===info.width&&rect.height===info.height)return input
 return sharp(input).extract(rect).png().toBuffer()
}
function mix(cloth,ink,w,gray,mean,out,power){
 for(let i=0;i<gray.length;i++){
  const a=i*4,b=i*3,alpha=ink[a+3]/255
  if(!alpha)continue
  let delta=0,soften=0,lum=0
  if(power>0){
   const local=i>=w&&i+w<gray.length&&i%w&&i%w<w-1?(gray[i-w]+gray[i+w]+gray[i-1]+gray[i+1]+4*gray[i])/8:gray[i]
   const r=ink[a],g=ink[a+1],blue=ink[a+2]
   soften=power*.18*(Math.max(r,g,blue)-Math.min(r,g,blue))/255
   lum=.299*ink[a]+.587*ink[a+1]+.114*ink[a+2]
   const protect=Math.min(1,(255-lum)/60,lum/60)
   delta=Math.max(-18,Math.min(18,(local-mean)*.32+(gray[i]-local)*.8))*power*protect
  }
  for(let j=0;j<3;j++)out[b+j]=Math.round(cloth[b+j]*(1-alpha)+Math.max(0,Math.min(255,ink[a+j]+(lum-ink[a+j])*soften+delta))*alpha)
 }
}
function init(db){
 db.exec('CREATE TABLE IF NOT EXISTS mt_print_qa (id INTEGER PRIMARY KEY, stamp TEXT, report TEXT, scanned INTEGER)')
}
const token=(p,m)=>hash(JSON.stringify([p.print_image,p.model_image,p.model_id,p.model_images,m?.image,m?.side,m?.px,m?.py,m?.pw,m?.dpx,m?.dpy,m?.dpw,m?.garment,m?.color]))
function model(db,p){return db.prepare('SELECT * FROM blank_models WHERE id=?').get(p.model_id??null)}
function result(db,p,m){
 const stamp=token(p,m),prev=db.prepare('SELECT stamp,report FROM mt_print_qa WHERE id=?').get(p.id)
 return {id:p.id,no:p.gallery_no,print:p.print_image,image:p.model_image,modelId:p.model_id,stamp,flags:prev?.stamp===stamp?JSON.parse(prev.report):['未检测']}
}
function grid(t,w,h){
 // Require repeated, alternating near-neutral opaque tiles in several neighboring rows.
 let votes=0
 for(let y=0;y<h;y+=Math.max(1,Math.floor(h/26))){
  let last=-1,run=0,seq=[],matched=false
  for(let x=0;x<w;x++){
   const k=(y*w+x)*4,v=t[k],neutral=t[k+3]>245&&v>142&&Math.abs(v-t[k+1])+Math.abs(v-t[k+2])<9
   if(!neutral){last=-1;seq=[];run=0;continue}
   if(last<0||Math.abs(last-v)<9){last=v;run++;continue}
   if(run>=4&&run<=160&&Math.abs(last-v)>12)seq.push([run,last]);else seq=[]
   if(seq.length>=7&&seq.slice(-7).every(([len,col],j,a)=>Math.abs(len-run)<=2&&Math.abs(col-a[j%2][1])<8)){matched=true;break}
   last=v;run=1
  }
  if(matched)votes++
 }
 return votes>=3
}
async function inspect(p,m,read,garment,sharp){
 const flags=[]
 if(!p.print_image||!p.model_image||!m)return ['缺图或模特']
 const b=await read(p.print_image),digest=hash(b)
 const named=p.print_image.match(/mt-([a-f0-9]{64})\./i),num=p.model_image.match(/^model\/(\d+)-/)
 if((named&&named[1]!==digest)||(num&&+num[1]!==p.id))flags.push('文件关联异常')
 const {data:t,info:{width:w,height:h}}=await sharp(b).toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true})
 const {rect,visible,semi}=bounds(t,w,h)
 if(visible===w*h&&semi===0)flags.push('不透明背景待复核')
 if(grid(t,w,h))flags.push('疑似棋盘格')
 const g=garment(m.garment)
 if(m.side==='dual'||g.dual)return flags.concat('双面需对照')
 const [base,photo]=await Promise.all([read(m.image),read(p.model_image)])
 const meta=await sharp(base).metadata(),actual=await sharp(photo).metadata()
 if(meta.width!==actual.width||meta.height!==actual.height)return flags.concat('尺寸不符')
 const {data:ink,info}=await sharp(t,{raw:{width:w,height:h,channels:4}}).extract(rect).resize({width:Math.max(40,Math.round(m.pw*meta.width)),height:Math.round(meta.height*g[m.side].maxH),fit:'inside',kernel:'lanczos3'}).raw().toBuffer({resolveWithObject:true})
 const {width,height}=info
 const box={width,height,left:Math.max(0,Math.min(meta.width-width,Math.round(m.px*meta.width-width/2))),top:Math.max(0,Math.min(meta.height-height,Math.round(m.py*meta.height)))}
 const roi=b=>sharp(b).extract(box).toColourspace('srgb').removeAlpha().raw().toBuffer()
 const [dst,cloth]=await Promise.all([roi(photo),roi(base)])
 let darkSum=0,light=0,dark=0,wl=0,bl=0,vis=0,low=0,err=0,bad=0,edge=0,lost=0,change=0,fade=0
 for(let i=0;i<width*height;i++){
  const k=i*4,l=i*3,a=ink[k+3]/255
  if(a<.27)continue
  let distance=0,contrast=0,expected=0
  for(let j=0;j<3;j++){
   const d=dst[l+j]-cloth[l+j],e=(ink[k+j]-cloth[l+j])*a
   distance+=Math.abs(d-e)/3;contrast+=Math.abs(d)/3;expected+=Math.abs(e)/3
  }
  vis++;err+=distance;if(distance>65)bad++;if(contrast<14)low++
  if(expected>45){
   change++;if(contrast<expected*.25)fade++
   if(i%width===0||i%width===width-1||i<width||i>=width*(height-1)||[4,-4,width*4,-width*4].some(j=>ink[k+j+3]<75)){
    edge++;if(contrast<expected*.3)lost++
   }
  }
  if(a<.9)continue
  const lum=(dst[l]+dst[l+1]+dst[l+2])/3
  if(Math.min(ink[k],ink[k+1],ink[k+2])>=225){light++;if(lum<110)wl++}
  if(Math.max(ink[k],ink[k+1],ink[k+2])<=35){dark++;darkSum+=lum;if(lum>110)bl++}
 }
 if(!vis)return flags.concat('印花覆盖不足')
 if(light>100&&wl>light*.1)flags.push('疑似白色丢失')
 if(dark>100&&(bl>dark*.1||(dark/vis>.06&&darkSum/dark>39&&err/vis>19)))flags.push('黑色异常')
 if(bad>vis*.30||err/vis>65)flags.push('颜色或位置异常')
 if(change>100&&fade>change*.12)flags.push('疑似透底')
 if(edge>60&&lost>edge*.25&&bad>vis*.05)flags.push('疑似轮廓缺失')
 if(low>vis*.7)flags.push('对比度低')
 return flags
}
let scanning=false
async function api(req,o,db,lookup,read,garment,sharp){
 if(req.headers.get('x-mt-print-qa')!=='1')return Response.json({error:'请求无效'},{status:403})
 init(db)
 if(o.qa==='list'){
  const rows=db.prepare('SELECT id,gallery_no,model_id,model_image,model_images,print_image FROM products WHERE trashed_at IS NULL ORDER BY gallery_no DESC,id DESC').all()
  return Response.json({items:rows.map(p=>result(db,p,model(db,p)))})
 }
 if(o.qa!=='scan'||!Number.isSafeInteger(o.id))return Response.json({error:'检测参数无效'},{status:400})
 if(scanning)return Response.json({error:'另一个检测进行中'},{status:409})
 scanning=true
 try{
  const p=lookup(o.id)
  if(!p||p.trashed_at)return Response.json({error:'商品已变更'},{status:409})
  const m=model(db,p),stamp=token(p,m)
  let flags
  try{flags=await inspect(p,m,read,garment,sharp)}catch(e){flags=[e.message.startsWith('空白印花')?'空白印花':'文件读取或检测失败']}
  const now=lookup(p.id)
  if(!now||now.trashed_at||token(now,model(db,now))!==stamp)return Response.json({error:'商品已变更'},{status:409})
  db.prepare('INSERT OR REPLACE INTO mt_print_qa VALUES(?,?,?,?)').run(p.id,stamp,JSON.stringify(flags),Date.now())
  return Response.json(result(db,p,m))
 }finally{scanning=false}
}
module.exports={api,trim,mix,inspect,token,model}


module.exports.archive=function(db,p,next){
 db.exec('CREATE TABLE IF NOT EXISTS mt_print_backups (id INTEGER, saved INTEGER, original TEXT, variants TEXT, model_id INTEGER, replacement TEXT)')
 db.prepare('INSERT INTO mt_print_backups VALUES(?,?,?,?,?,?)').run(p.id,Date.now(),p.model_image,p.model_images,p.model_id,next)
}
