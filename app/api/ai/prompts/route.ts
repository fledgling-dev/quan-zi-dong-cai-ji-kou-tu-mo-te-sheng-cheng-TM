import { NextResponse } from 'next/server'
import { PROMPT_TYPES, promptSetting, setPromptSetting, type PromptType } from '@/lib/prompt-settings'
export const dynamic='force-dynamic'
export async function GET(){return NextResponse.json({prompts:Object.fromEntries(PROMPT_TYPES.map(k=>[k,promptSetting(k)]))})}
export async function POST(req:Request){const b=await req.json().catch(()=>({})) as {type?:string;text?:string};if(!PROMPT_TYPES.includes(b.type as PromptType)||typeof b.text!=='string'||b.text.length>20000)return NextResponse.json({error:'提示词无效或超过 20000 字符'},{status:400});setPromptSetting(b.type as PromptType,b.text);return NextResponse.json({ok:true})}
