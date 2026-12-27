const sharp=require('./local/mt-releases-17/v1.9.47-test/host/node_modules/sharp'),ink=require('./overlay/host/mt-ink.cjs'),fs=require('fs'),a=require('assert/strict')
async function run(){
 const png=async data=>sharp(Buffer.from(data),{raw:{width:data.length/4,height:1,channels:4}}).png().toBuffer()
 const raw=[255,255,255,255,0,0,0,255,255,65,22,128,80,75,80,0,1,2,3,1]
 const src=await png([0,0,0,0,...raw,0,0,0,0])
 a.deepEqual([...(await sharp(await ink.trim(src,sharp)).raw().toBuffer())],raw)
 await a.rejects(ink.trim(await png([255,255,255,0]),sharp),/空白印花/)
 let opaque=await png([255,255,255,255,0,0,0,255]);a.equal(await ink.trim(opaque,sharp),opaque)
 for(const power of [0,.25,1]){
 const out=Buffer.alloc(15,50);ink.mix(Buffer.alloc(15,50),Buffer.from(raw),5,[5,255,1,80,1],128,out,power)
 a.deepEqual([...out.subarray(0,6)],[255,255,255,0,0,0]);a.equal(out[9],50)
 if(!power)a.deepEqual([...out.subarray(6,9)],[153,58,36])
 }
 const parts=[]
 for(const [i,id] of [831,889,911,934].entries()){
 const left=220*i
 const b=await ink.trim(fs.readFileSync('inputs/'+id+'.png'),sharp)
 parts.push({input:await sharp(b).resize(215,180,{fit:'contain',background:'#444'}).png().toBuffer(),left,top:0})
 parts.push({input:await sharp('result'+id+'.jpg').extract({left:395,top:335,width:524,height:575}).resize(215).png().toBuffer(),left,top:186})
 }
 await sharp({create:{width:880,height:430,channels:3,background:'#eee'}}).composite(parts).png().toFile('../../outputs/MT-1.9.47-check.png')
 console.log('PASS trim, alpha, opaque, transparent, black white, mix')
}
run().catch(e=>{console.error(e);process.exitCode=1})
