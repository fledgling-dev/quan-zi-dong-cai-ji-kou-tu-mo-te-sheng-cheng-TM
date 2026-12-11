'use client'
import { useEffect,useState } from 'react'
import { Button } from '@/components/ui/button'
type C={name:string;baseUrl:string;visionModel:string;hasKey:boolean;keyTail:string}
const cls='h-9 w-full rounded border border-input bg-background px-2'
export function TitleRelayPanel(){
 const [cfg,setCfg]=useState<C>({name:'',baseUrl:'',visionModel:'',hasKey:false,keyTail:''}),[key,setKey]=useState(''),[message,setMessage]=useState('')
 useEffect(()=>{fetch('/api/ai/relay').then(r=>r.json()).then(setCfg).catch(()=>setMessage('读取中转站设置失败'))},[])
 async function save(){try{const r=await fetch('/api/ai/relay',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...cfg,key})}),d=await r.json();if(!r.ok)throw new Error(d.error||'保存失败');setCfg(d);setKey('');setMessage('已保存，请在项目表的标题行选择“API 中转站”并保存设置')}catch(e){setMessage(e instanceof Error?e.message:'保存失败')}}
 return <div className="space-y-4"><section className="space-y-3 rounded-xl border bg-card p-4 text-sm"><h2 className="font-semibold">自定义标题视觉服务</h2><p className="text-muted-foreground">填写 OpenAI 兼容视觉对话接口。标题和生图可以使用不同的服务及密钥。</p><label className="block">服务名称<input className={cls} value={cfg.name} placeholder="自行填写服务名称" onChange={e=>setCfg({...cfg,name:e.target.value})}/></label><label className="block">API 基础地址<input className={cls} value={cfg.baseUrl} onChange={e=>setCfg({...cfg,baseUrl:e.target.value})} placeholder="https://xxapi.ai/v1"/></label><label className="block">视觉模型名称<input className={cls} value={cfg.visionModel} onChange={e=>setCfg({...cfg,visionModel:e.target.value})} placeholder="填写服务商提供的视觉模型名"/></label><label className="block">API Key {cfg.hasKey?`（已保存 …${cfg.keyTail}，留空不变）`:''}<input className={cls} type="password" autoComplete="off" value={key} onChange={e=>setKey(e.target.value)}/></label><Button onClick={()=>void save()}>保存中转站</Button><span role="status" className="ml-2">{message}</span></section></div>
}
