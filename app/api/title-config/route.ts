import { NextResponse } from 'next/server'
import { saveTitleConfig, titleConfig } from '@/lib/title-provider'
export const dynamic='force-dynamic'
export async function GET(){const {key,...rest}=titleConfig();return NextResponse.json({...rest,hasKey:!!key,keyTail:key.slice(-4)})}
export async function POST(req:Request){try{const p=await req.json();saveTitleConfig(p);return NextResponse.json({ok:true})}catch(e){return NextResponse.json({error:e instanceof Error?e.message:'保存失败'},{status:400})}}
