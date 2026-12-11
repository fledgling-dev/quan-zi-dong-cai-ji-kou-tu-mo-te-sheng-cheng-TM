"use client"
import {useEffect,useRef,useState} from "react"
import useSWR from "swr"
import {Button} from "@/components/ui/button"
import {fetcher} from "./api"

type Stats={low:number;high:number;failed:number;pending:number;total:number}
export function ResolutionPanel({width,filter,change,refresh}:{width:number;filter:string;change:(n:number,f:string)=>void;refresh:()=>void}){
 const url="/api/print-resolution?minWidth="+width
 const {data,mutate}=useSWR<Stats>(url,fetcher)
 const [busy,setBusy]=useState(false),[note,setNote]=useState("")
 const stop=useRef(false)
 useEffect(()=>()=>{stop.current=true},[])
 async function scan(reset=""){
   if(busy||reset==="all"&&!confirm("重新计算所有在库印花的有效宽度？只清除尺寸记录，不改图片。"))return
   setBusy(true);stop.current=false;setNote("")
   try{
     do{
       const r=await fetch(url+"&reset="+reset,{method:"POST"})
       reset=""
       const d=await r.json()
       if(!r.ok)throw Error(d.error||"扫描失败")
       await mutate(d,false)
       if(!d.pending||!d.processed)break
     }while(!stop.current)
     setNote(stop.current?"已暂停，可继续":"扫描完成")
   }catch(e){setNote(e instanceof Error?e.message:"扫描失败")}
   finally{setBusy(false);refresh()}
 }
 return <div className="flex flex-wrap items-center gap-3 rounded-xl border p-3 text-sm">
   <label>印花有效宽度 <input className="w-24 rounded border p-1" type="number" min={1} max={100000} disabled={busy} value={width||""} onChange={e=>change(Math.min(100000,Math.max(0,Math.floor(Number(e.target.value)))),filter)} onBlur={()=>{if(!width)change(2362,filter)}}/> px</label>
   <select aria-label="筛选印花宽度" className="rounded border p-1" value={filter} onChange={e=>change(width,e.target.value)}>
    <option value="">全部尺寸</option><option value="low">低于 {width} px（{data?.low||0}）</option><option value="high">至少 {width} px（{data?.high||0}）</option><option value="unscanned">未扫描</option><option value="failed">读取失败</option>
   </select>
   <Button size="sm" disabled={!width} onClick={()=>busy?stop.current=true:void scan()}>{busy?"暂停扫描":"扫描未处理印花"}</Button>
   <Button size="sm" variant="outline" disabled={busy||!width} onClick={()=>void scan("all")}>全部重扫</Button>
   <span role="status">{note}　剩余 {data?.pending||0} / {data?.total||0}，失败 {data?.failed||0}</span>
   <p className="w-full text-xs text-muted-foreground">扫描整个商品库，排除左右透明留白。像素宽度不能反映清晰度。原文件被替换后请全部重扫。</p>
 </div>
}
