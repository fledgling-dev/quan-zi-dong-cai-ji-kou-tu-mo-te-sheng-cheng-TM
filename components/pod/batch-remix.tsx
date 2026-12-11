"use client"
import {useEffect,useRef,useState} from "react"
import {Button} from "@/components/ui/button"
import useSWR from "swr"
import {fetcher} from "./api"
type Job={product_id:number;status:string;result_id:number|null;error:string|null}
const endpoint="/api/product-review/remix"
export function BatchRemix({ids,onFinish}:{ids:number[];onFinish:()=>void}){
 const {data,mutate}=useSWR<{jobs:Job[]}>(endpoint,fetcher)
 const [limit,setLimit]=useState(10),[instruction,setInstruction]=useState(""),[busy,setBusy]=useState(false),[note,setNote]=useState("")
 const stop=useRef(false)
 useEffect(()=>()=>{stop.current=true},[])
 const jobs=new Map(data?.jobs.map(j=>[j.product_id,j]))
 const queue=ids.filter(id=>!jobs.has(id))
 async function post(body:object){
   const r=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})
   const d=await r.json()
   if(!r.ok)throw Error(d.error||"二创失败")
   return d
 }
 async function start(){
   const batch=queue.slice(0,limit)
   if(!batch.length||!confirm("将调用 AI 二创接口生成 "+batch.length+" 件新商品，可能收费。原商品保留，是否继续？"))return
   stop.current=false;setBusy(true)
   try{
     let done=0
     for(const id of batch){
       if(stop.current)break
       setNote("正在处理 #"+id+"，完成 "+done+"/"+batch.length)
       await post({id,instruction});done++;await mutate()
     }
     setNote((stop.current?"已停止":"已完成")+"，新增 "+done+" 件")
   }catch(e){setNote(e instanceof Error?e.message:"生成失败")}
   finally{setBusy(false);void mutate();onFinish()}
 }
 return <details className="rounded-lg border p-3"><summary className="cursor-pointer font-medium">批量 AI 二创 · 已标记 {ids.length} 件，待处理 {queue.length} 件</summary>
 <textarea className="mt-3 w-full rounded border p-2" placeholder="本批二创要求（可选）" value={instruction} maxLength={5000} disabled={busy} onChange={e=>setInstruction(e.target.value)}/>
 <div className="flex flex-wrap items-center gap-2"><label>本批最多 <input className="w-20 rounded border p-1" type="number" min={1} max={100} value={limit||""} disabled={busy} onChange={e=>setLimit(Math.min(100,Math.max(0,Math.floor(Number(e.target.value)))))}/> 件（上限 100）</label>
 <Button disabled={busy||!data||!queue.length||!limit} onClick={start}>开始批量二创</Button>
 <Button variant="outline" disabled={!busy} onClick={()=>{stop.current=true;setNote("当前请求完成后停止")}}>停止后续任务</Button>
 <span role="status">{note}</span></div>
 <div className="max-h-48 overflow-auto">{ids.map(id=>{
   const j=jobs.get(id)
   return j&&<p key={id}>#{id} {j.result_id?"已生成 #"+j.result_id:j.error||"处理中"} {j.status!=="done"&&<button className="underline" disabled={busy} onClick={async()=>{if(!confirm("请核对服务商账单，确认需要重新加入待处理？"))return;try{await post({id,reset:true});await mutate()}catch(e){setNote(String(e))}}}>重新加入</button>}</p>
 })}</div></details>
}
