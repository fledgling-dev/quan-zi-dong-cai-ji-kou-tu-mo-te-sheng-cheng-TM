import { NextResponse } from 'next/server'
import fs from 'node:fs/promises'
import sharp from 'sharp'
import { db, now, minimumWidth } from '@/lib/db'
import { filesDir } from '@/lib/storage'
import { resolveExisting } from '@/lib/files'
export const dynamic='force-dynamic'
export const maxDuration=300
function counts(req:Request){return db().prepare(`SELECT COUNT(*) total, SUM(CASE WHEN r.image=p.print_image AND r.error IS NULL AND r.effective_width<${minimumWidth(Number(new URL(req.url).searchParams.get("minWidth")))} THEN 1 ELSE 0 END) low, SUM(CASE WHEN r.image=p.print_image AND r.error IS NULL AND r.effective_width>=${minimumWidth(Number(new URL(req.url).searchParams.get("minWidth")))} THEN 1 ELSE 0 END) high, SUM(CASE WHEN r.image=p.print_image AND r.error IS NOT NULL THEN 1 ELSE 0 END) failed, SUM(CASE WHEN r.image IS NULL OR r.image!=p.print_image THEN 1 ELSE 0 END) pending FROM products p LEFT JOIN print_resolution r ON r.product_id=p.id WHERE p.print_image IS NOT NULL AND p.trashed_at IS NULL`).get()}
export async function GET(req:Request){return NextResponse.json(counts(req))}
export async function POST(req:Request){
 const reset=new URL(req.url).searchParams.get("reset")
 if(reset==="all"||reset==="failed") db().prepare("DELETE FROM print_resolution WHERE product_id IN (SELECT id FROM products WHERE trashed_at IS NULL)"+(reset==="failed"?" AND error IS NOT NULL":"")).run()

 try{await fs.access(filesDir())}catch{return NextResponse.json({error:'图片存储位置不可用，请先连接外接硬盘'},{status:400})}
 const d=db();const items=d.prepare(`SELECT p.id,p.print_image image FROM products p LEFT JOIN print_resolution r ON r.product_id=p.id WHERE p.print_image IS NOT NULL AND p.trashed_at IS NULL AND (r.image IS NULL OR r.image!=p.print_image) ORDER BY p.id LIMIT 20`).all() as {id:number;image:string}[]
 const put=d.prepare(`INSERT INTO print_resolution(product_id,image,width,height,effective_width,error,checked_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(product_id) DO UPDATE SET image=excluded.image,width=excluded.width,height=excluded.height,effective_width=excluded.effective_width,error=excluded.error,checked_at=excluded.checked_at`)
 for(const item of items){try{const file=await resolveExisting(item.image);const img=sharp(file,{limitInputPixels:100000000}).rotate();const meta=await img.metadata();if(!meta.width||!meta.height)throw new Error('无法获取像素尺寸');const {data,info}=await img.ensureAlpha().raw().toBuffer({resolveWithObject:true});let left=info.width,right=-1;for(let y=0;y<info.height;y++)for(let x=0;x<info.width;x++){if(data[(y*info.width+x)*info.channels+info.channels-1]>0){left=Math.min(left,x);right=Math.max(right,x)}}if(right<left)throw new Error('图片完全透明');put.run(item.id,item.image,info.width,info.height,right-left+1,null,now())}catch(e){put.run(item.id,item.image,null,null,null,(e instanceof Error?e.message:'读取失败').slice(0,200),now())}}
 return NextResponse.json({processed:items.length,...counts(req) as object})
}
