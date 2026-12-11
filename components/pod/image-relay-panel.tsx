'use client'
import {useEffect,useState} from 'react'
import {Button} from '@/components/ui/button'
type Config={name:string;baseUrl:string;model:string;hasKey:boolean;keyTail:string}
const cls='h-9 w-full rounded border border-input bg-background px-2'
export function ImageRelayPanel(){
 const [cfg,setCfg]=useState<Config>({name:'',baseUrl:'',model:'',hasKey:false,keyTail:''}),[key,setKey]=useState(''),[note,setNote]=useState('')
 useEffect(()=>{fetch('/api/ai/image-relay').then(r=>r.json()).then(setCfg).catch(()=>setNote('读取失败'))},[])
 async function save(){try{const r=await fetch('/api/ai/image-relay',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...cfg,key})}),d=await r.json();if(!r.ok)throw new Error(d.error||'保存失败');setCfg(d);setKey('');setNote('已保存，请在项目表中选择“API 中转站”')}catch(e){setNote(e instanceof Error?e.message:'保存失败')}}
 return <section className="space-y-3 rounded-xl border bg-card p-4 text-sm"><h2 className="font-semibold">自定义生图服务</h2><p className="text-muted-foreground">支持 OpenAI Images 兼容接口。生图和标题密钥分开保存。账本记录调用次数，实际费用请查服务商账单。</p><label className="block">服务名称<input className={cls} value={cfg.name} onChange={e=>setCfg({...cfg,name:e.target.value})} placeholder="自行填写服务名称"/></label><label className="block">API 基础地址<input className={cls} value={cfg.baseUrl} onChange={e=>setCfg({...cfg,baseUrl:e.target.value})} placeholder="https://xxapi.ai/v1"/></label><label className="block">生图模型名称<input className={cls} value={cfg.model} onChange={e=>setCfg({...cfg,model:e.target.value})} placeholder="例如 gpt-image-2；以服务商提供的模型名为准"/></label><label className="block">API Key {cfg.hasKey?`（已保存 …${cfg.keyTail}，留空不变）`:''}<input type="password" autoComplete="off" className={cls} value={key} onChange={e=>setKey(e.target.value)}/></label><Button onClick={()=>void save()}>保存生图服务</Button><span role="status" className="ml-2">{note}</span><p className="text-xs text-muted-foreground">重绘提取请求 2048×2048，请选择支持这个尺寸的模型。参考图走 /images/edits，无参考图走 /images/generations；其他平台格式不同需单独适配。超时时先查看服务商记录，避免重复扣费。</p></section>
}
