import {NextResponse} from 'next/server'
import {db,getProduct,now} from '@/lib/db'
import {parseImageProvider, type ImageProvider} from '@/lib/ai-image'
import {createRemixProduct} from '@/lib/pipeline'
export const dynamic='force-dynamic'
export const maxDuration=300
const active = globalThis as typeof globalThis & { mtRemixActive?: Set<number> }
const running = active.mtRemixActive ??= new Set<number>()
function table(){db().exec(`CREATE TABLE IF NOT EXISTS review_remix_jobs (product_id INTEGER PRIMARY KEY, status TEXT NOT NULL, result_id INTEGER, error TEXT, updated_at TEXT NOT NULL)`)}
export async function GET(){table();return NextResponse.json({jobs:db().prepare('SELECT product_id,status,result_id,error FROM review_remix_jobs').all()})}
export async function POST(req:Request){
 table();const b=await req.json().catch(()=>({}));const id=Number(b.id);if(!Number.isSafeInteger(id)||id<=0)return NextResponse.json({error:'商品编号无效'},{status:400})
 const product=getProduct(id);const review=db().prepare('SELECT status FROM product_reviews WHERE product_id=?').get(id) as {status:string}|undefined
 if(!product?.print_image||review?.status!=='ai')return NextResponse.json({error:'商品不存在、没有印花或不再标记为 AI 二创'},{status:400})
 if(b.reset===true){if(running.has(id))return NextResponse.json({error:'该商品仍在处理中，请等待当前请求结束'},{status:409});const job=db().prepare('SELECT status FROM review_remix_jobs WHERE product_id=?').get(id) as {status:string}|undefined;if(job?.status==='done')return NextResponse.json({error:'已完成的商品不能重置'},{status:409});db().prepare('DELETE FROM review_remix_jobs WHERE product_id=?').run(id);return NextResponse.json({ok:true})}
 const claim=db().prepare("INSERT OR IGNORE INTO review_remix_jobs (product_id,status,updated_at) VALUES (?,'running',?)").run(id,now())
 if(!claim.changes)return NextResponse.json({error:'该商品已有二创记录或仍在处理；请刷新查看'},{status:409})
 running.add(id)
 try{const result=await createRemixProduct(id,{instruction:typeof b.instruction==='string'?b.instruction.slice(0,5000):undefined,printOnly:true});db().prepare("UPDATE review_remix_jobs SET status='done',result_id=?,updated_at=? WHERE product_id=?").run(result,now(),id);return NextResponse.json({ok:true,id:result})}
 catch(e){const message=e instanceof Error?e.message:'生成失败';db().prepare("UPDATE review_remix_jobs SET status='failed',error=?,updated_at=? WHERE product_id=?").run(message.slice(0,500),now(),id);return NextResponse.json({error:message},{status:500})}finally{running.delete(id)}
}
