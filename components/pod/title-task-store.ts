"use client"
import { useSyncExternalStore } from 'react'

type Product = { id:number; print:string|null; title:string; newTitle:string; titleZh:string; titleLang:string; designDesc:string; keywords:string }
export type TitleTask = Product & {status:'queued'|'running'|'done'|'skipped'|'failed'; error?:string}
type Options = {modelId:number;includeColor:boolean;campaign:string;titleProvider:string}
type State = {options?:Options;items:TitleTask[]; running:boolean; preparing:boolean; paused:boolean; message:string; mode:'missing'|'overwrite'}
let state:State={items:[],running:false,preparing:false,paused:false,message:'',mode:'missing'}
let stop=false
const listeners=new Set<()=>void>()
function patch(p:Partial<State>){state={...state,...p};listeners.forEach(fn=>fn())}
function update(id:number,p:Partial<TitleTask>){patch({items:state.items.map(x=>x.id===id?{...x,...p}:x)})}
export function useTitleTasks(){return useSyncExternalStore(fn=>{listeners.add(fn);return()=>listeners.delete(fn)},()=>state,()=>state)}
async function json(url:string){const r=await fetch(url,{cache:'no-store'});const d=await r.json();if(!r.ok)throw new Error(d.error||'读取失败');return d}
export async function prepareTitleTasks(selectedIds:number[], onlyKeep:boolean, mode:'missing'|'overwrite'='missing', options?:Options){
  if(state.running||state.preparing)return
  patch({preparing:true,message:'正在读取商品…'})
  try {
    const q=options?`?modelId=${options.modelId}&includeColor=${options.includeColor}`:'';const data=await json('/api/title-batch'+q);let products:Product[]=data.items
    if(selectedIds.length){const chosen=new Set(selectedIds);products=products.filter(p=>chosen.has(p.id))}
    if(onlyKeep){const reviews=await json('/api/review');const keep=new Set<number>(reviews.items.filter((x:{status:string})=>x.status==='keep').map((x:{id:number})=>x.id));products=products.filter(p=>keep.has(p.id))}
    const items:TitleTask[]=products.map(p=>({...p,status:mode==='missing'&&p.newTitle.trim()?'skipped':'queued'}))
    patch({items,mode,options,preparing:false,paused:false,message:items.length?`已准备 ${items.length} 件，请检查图片和范围后开始。`:'没有符合条件的商品'})
  } catch(e){patch({preparing:false,message:e instanceof Error?e.message:'读取失败'})}
}
export function pauseTitleTasks(){stop=true;patch({message:'当前商品完成后暂停…'})}
export function retryTitleTask(id:number){if(state.running)return;update(id,{status:'queued',error:undefined});patch({paused:true,message:'已加入待处理，点击继续生成。'})}
export async function runTitleTasks(){
  if(state.running||!state.items.some(x=>x.status==='queued'))return
  stop=false;patch({running:true,paused:false,message:'正在逐件生成，切换页签后会继续；退出应用会中断。'})
  const before=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue=''};window.addEventListener('beforeunload',before)
  try {
    while(!stop){const item=state.items.find(x=>x.status==='queued');if(!item)break;update(item.id,{status:'running',error:undefined})
      try {const r=await fetch('/api/title-batch',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id:item.id,mode:state.mode,...state.options})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'生成失败');update(item.id,{status:d.skipped?'skipped':'done',title:d.title||'',titleZh:d.titleZh||'',designDesc:d.designDesc||'',keywords:d.keywords||''})}
      catch(e){update(item.id,{status:'failed',error:e instanceof Error?e.message:'生成失败'});stop=true;patch({message:`商品 #${item.id} 生成失败，已暂停；请查看原因后重试。`})}
    }
  } finally {window.removeEventListener('beforeunload',before);const waiting=state.items.some(x=>x.status==='queued');const hasFailed=state.items.some(x=>x.status==='failed');patch({running:false,paused:waiting||hasFailed,message:hasFailed?'有商品生成失败，已暂停。可重试该商品或继续剩余商品。':waiting?'已暂停，可以继续剩余商品。':'本次任务已完成。'})}
}
export async function editTitleTask(id:number,title:string){
  if(state.running)throw new Error('请先暂停批量任务')
  const value=title.trim();if(!value)throw new Error('标题不能为空')
  if(!state.options)throw new Error('请先选择模特并预览任务')
  const r=await fetch('/api/title-batch',{method:'PATCH',headers:{'content-type':'application/json'},body:JSON.stringify({id,title:value,...state.options})})
  if(!r.ok)throw new Error('保存标题失败')
  update(id,{title:value,status:'done',error:undefined})
}
