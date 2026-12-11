import { NextResponse } from 'next/server'
import { getProduct } from '@/lib/db'
import { resolveExisting } from '@/lib/files'
import { stat } from 'node:fs/promises'
export const dynamic='force-dynamic'
export async function GET(req:Request){
 const id=Number(new URL(req.url).searchParams.get('id'))
 if(!Number.isSafeInteger(id)||id<=0)return NextResponse.json({error:'商品编号无效'},{status:400})
 const product=getProduct(id);if(!product?.print_image)return NextResponse.json({error:'商品没有印花文件'},{status:404})
 try{const path=await resolveExisting(product.print_image);if(!(await stat(path)).isFile())throw new Error();return NextResponse.json({path})}catch{return NextResponse.json({error:'本地印花文件不存在，请检查外接硬盘是否已连接'},{status:404})}
}
