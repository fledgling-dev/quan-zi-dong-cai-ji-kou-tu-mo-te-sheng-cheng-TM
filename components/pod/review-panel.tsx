"use client"
import { useEffect, useRef, useState } from "react"
import {BatchRemix} from "./batch-remix"
import { Button } from "@/components/ui/button"
import { beginReviewSave, endReviewSave, clearReviewErrors } from "./review-save-guard"
const labels = {keep:"保留", later:"暂存", reject:"淘汰", ai:"AI 二创", pending:"未筛"}
type Mark = keyof typeof labels
const marks = Object.keys(labels) as Mark[]
type Item = {id:number, title:string, print:string, original:string|null, models:{variant:string;image:string;status:string}[], status:Mark}
const url = (path:string) => "/api/files/" + path.split("/").map(encodeURIComponent).join("/")
async function request(body?:object) {
  const r = await fetch("/api/review", body ? {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)} : {cache:"no-store"})
  const data = await r.json()
  if (!r.ok) throw new Error(data.error || "请求失败")
  return data
}
export function ReviewPanel() {
  const [items,setItems] = useState<Item[]>([])
  const [filter,setFilter] = useState<Mark|"all">("all")
  const [index,setIndex] = useState(0)
  const [busy,setBusy] = useState(true)
  const [error,setError] = useState("")
  const lock = useRef(false)
  const visible = filter==="all" ? items : items.filter(x=>x.status===filter)
  const current = visible[index]
  const rejected = items.filter(x=>x.status==="reject")
  async function load() {
    const data = await request()
    setItems(data.items)
    setIndex(0)
    clearReviewErrors()
  }
  async function perform(fn:()=>Promise<void>, saving=true) {
    if(lock.current) return
    lock.current=true
    setBusy(true)
    setError("")
    if(saving) beginReviewSave()
    let failed=false
    try { await fn() }
    catch(e) { failed=true; setError(e instanceof Error?e.message:"请求失败") }
    finally {
      if(saving) endReviewSave(failed)
      lock.current=false
      setBusy(false)
    }
  }
  useEffect(()=>{void perform(load,false)},[])
  function mark(status:Mark) {
    if(!current || busy) return
    void perform(async()=>{
      await request({id:current.id,status})
      setItems(items.map(x=>x.id===current.id?{...x,status}:x))
      const drop = filter!=="all" && filter!==status
      setIndex(Math.max(0,Math.min(index+(drop?0:1),visible.length-(drop?2:1))))
    })
  }
  function trash() {
    if(!confirm("将所有标记为淘汰的 "+rejected.length+" 件商品移入垃圾箱？可在垃圾箱恢复。")) return
    void perform(async()=>{
      await request({action:"trash",ids:rejected.map(x=>x.id)})
      await load()
    })
  }
  useEffect(()=>{
    function key(e:KeyboardEvent) {
      if(busy||!current||e.repeat||e.ctrlKey||e.altKey||e.metaKey||e.target instanceof HTMLElement && e.target.closest("input,textarea,select,[contenteditable=true]")) return
      if(e.key==="ArrowLeft") setIndex(Math.max(0,index-1))
      else if(e.key==="ArrowRight") setIndex(Math.min(visible.length-1,index+1))
      else if(/^[1-5]$/.test(e.key)) mark(marks[Number(e.key)-1])
      else return
      e.preventDefault()
    }
    window.addEventListener("keydown",key)
    return ()=>window.removeEventListener("keydown",key)
  })
  const desktop = typeof window==="undefined" ? undefined : (window as Window & {mtDesktop?:{openPrint:(id:number)=>Promise<void>}}).mtDesktop
  return <section className="space-y-4 rounded-xl border p-4 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      <strong>快速筛图</strong>
      {(["all",...marks] as const).map(m=><Button key={m} size="sm" disabled={busy} variant={filter===m?"default":"outline"}
        onClick={()=>{setFilter(m);setIndex(0)}}>{m==="all"?"全部 "+items.length:labels[m]+" "+items.filter(x=>x.status===m).length}</Button>)}
      <Button variant="outline" disabled={busy} onClick={()=>void perform(load,false)}>刷新</Button>
      <Button className="ml-auto" variant="destructive" disabled={busy||!rejected.length} onClick={trash}>淘汰项移入垃圾箱（{rejected.length}）</Button>
    </div>
    <BatchRemix ids={items.filter(x=>x.status==="ai").map(x=>x.id)} onFinish={()=>void perform(load,false)}/>
    {error && <p role="alert" className="text-red-600">{error}</p>}
    {!current ? <p>{busy?"正在读取印花…":"当前范围没有可筛选的印花"}</p> : <>
      <form className="flex items-center gap-2" onSubmit={e=>{e.preventDefault();const pos=Number(new FormData(e.currentTarget).get("pos"));if(pos>=1&&pos<=visible.length)setIndex(pos-1)}}>
        <input aria-label="跳转筛图位置" type="range" className="flex-1" min={1} max={visible.length} value={index+1} disabled={busy} onChange={e=>setIndex(Number(e.target.value)-1)}/>
        <input aria-label="第几件" key={current.id} required type="number" name="pos" min={1} max={visible.length} defaultValue={index+1} className="w-24 rounded border p-1"/>
        <Button size="sm" type="submit" variant="outline" disabled={busy}>跳转</Button>
      </form>
      <p>{index+1} / {visible.length}　#{current.id}　<strong>{labels[current.status]}</strong>　{current.title}</p>
      <div className="grid gap-3 md:grid-cols-[1fr_2fr_1fr]" key={current.id}>
        <div>原主图{current.original&&<img className="w-full" src={url(current.original)} alt="原主图"/>}</div>
        <div className="text-center"><Print path={current.print}/>
          {desktop && <Button disabled={busy} variant="outline" onClick={()=>void perform(()=>desktop.openPrint(current.id),false)}>本机打开印花</Button>}
        </div>
        <div className="max-h-[55vh] overflow-auto">试穿图{current.models.map(x=><div key={x.variant}><img src={url(x.image)} className="w-full" alt="试穿图"/><label>{x.variant} <select className="rounded border p-1" disabled={busy} value={x.status} onChange={e=>{
          const status=e.target.value
          void perform(async()=>{
            await request({action:"image",id:current.id,...x,status})
            setItems(items.map(item=>item.id!==current.id?item:{...item,models:item.models.map(m=>m===x?{...m,status}:m)}))
          })
        }}><option value="inherit">跟随商品</option><option value="keep">保留此图</option><option value="reject">排除此图</option></select></label></div>)}</div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button disabled={busy||!index} variant="outline" onClick={()=>setIndex(index-1)}>← 上一件</Button>
        {marks.map((m,i)=><Button key={m} disabled={busy} variant={m===current.status?"default":"outline"} onClick={()=>mark(m)}>{i+1} {m==="pending"?"取消标记":labels[m]}</Button>)}
        <Button disabled={busy||index+1===visible.length} variant="outline" onClick={()=>setIndex(index+1)}>下一件 →</Button>
      </div>
      <p className="text-center text-muted-foreground">按数字键标记后自动切换。标记后可在上方展开批量 AI 二创。</p>
    </>}
  </section>
}
function Print({path}:{path:string}) {
  const [size,setSize]=useState("读取中…")
  return <a href={url(path)} target="_blank" rel="noreferrer">印花原图 · {size}
    <img className="my-2 h-[48vh] w-full rounded bg-neutral-400 object-contain" src={url(path)} alt="印花"
      onError={()=>setSize("图片读取失败")} onLoad={({currentTarget:t})=>setSize(t.naturalWidth+" × "+t.naturalHeight+" px")}/>
  </a>
}
