"use client"
import {PromptSettingsPanel} from "./prompt-settings-panel"


import { useState } from "react"
import useSWR, {mutate} from "swr"
import { Button } from "@/components/ui/button"
import { projects, projectIds, type Selections } from "@/lib/api-projects"
import { fetcher } from "./api"
import { AiProvidersPanel } from "./ai-providers-panel"
import { TitleSettings } from "./title-ai-panel"
import { EngineSettings } from "./matting-tool"
import { ImageRelayPanel } from "./image-relay-panel"
import { TitleRelayPanel } from "./title-relay-panel"
import { ImageHostPanel } from "./imagehost-panel"

const sections = {models:"项目接口", connections:"接口配置", prompts:"提示词", ledger:"费用账本", hosting:"图床配置"}
export type ApiSection = keyof typeof sections
const endpoint="/api/ai/projects"

function ProjectTable({open}:{open:(s:ApiSection)=>void}) {
  const {data,error,mutate:refresh}=useSWR<Selections>(endpoint,fetcher)
  const [draft,setDraft]=useState<Selections|null>(null)
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState("")
  const values=draft??data
  async function save(){
    if(!draft||busy)return
    setBusy(true)
    setMessage("")
    try {
      const response=await fetch(endpoint,{method:"PUT",headers:{"Content-Type":"application/json"},body:JSON.stringify(draft)})
      const result=await response.json()
      if(!response.ok)throw Error(result.error||"保存失败")
      await refresh(result,false)
      setDraft(null)
      setMessage("已保存，下次调用生效")
      void mutate("/api/matting/config")
      void mutate("/api/imagehost")
    } catch(e){setMessage(e instanceof Error?e.message:"保存失败")}
    finally{setBusy(false)}
  }
  if(!values)return error?<Button onClick={()=>void refresh()}>读取失败，重新加载</Button>:<p>正在读取接口设置…</p>
  return <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)]">
    <div className="overflow-hidden rounded-xl border bg-card">
      <table className="w-full table-fixed text-left text-sm">
        <thead className="bg-muted"><tr><th className="w-[38%] px-4 py-3">项目</th><th className="px-4 py-3">使用接口</th></tr></thead>
        <tbody>{projectIds.map(id=>{
          const [label,options]=projects[id]
          return <tr key={id} className="border-t hover:bg-muted/30">
            <th scope="row" className="px-4 py-2 font-medium">{label}</th>
            <td className="border-l px-3 py-2"><select aria-label={label+"使用接口"} disabled={busy}
              className="h-9 w-full rounded-md border bg-background px-2" value={values[id]}
              onChange={e=>{setDraft({...values,[id]:e.target.value});setMessage("")}}>
              {Object.entries(options).map(([key,name])=><option key={key} value={key}>{name}</option>)}
            </select></td>
          </tr>
        })}</tbody>
      </table>
      <div className="flex flex-wrap items-center justify-end gap-3 border-t p-4">
        <span role="status" className="mr-auto text-sm">{message||(draft?"更改尚未保存":"")}</span>
        <Button variant="outline" disabled={!draft||busy} onClick={()=>{setDraft(null);setMessage("")}}>撤销更改</Button>
        <Button disabled={!draft||busy} onClick={save}>{busy?"保存中…":"保存接口选择"}</Button>
      </div>
    </div>
    <aside className="space-y-4 text-sm leading-6">
      <div className="space-y-3 rounded-xl border p-4">
        <h3 className="font-semibold">接口与密钥</h3>
        <p>首次使用请先配置密钥。中转站的生图和视觉模型可以分别填写。</p>
        <Button variant="outline" onClick={()=>open("connections")}>配置模型和中转站 →</Button>
      </div>
      <div className="space-y-3 rounded-xl border p-4 text-muted-foreground">
        <h3 className="font-semibold text-foreground">生效范围</h3>
        <p>单件、批量和自动任务共用同一张表。生成模特图包含多色试穿。</p>
        <p>本机合成只使用已有空白模特，缺图时提示补充。云端试穿缺图时会调用「空白模特」接口，未确定正反面时可能调用识别接口。</p>
        <p>黑白识别在本机完成。图片上传只影响新上传的文件，已保存的链接继续复用。</p>
        <Button variant="outline" onClick={()=>open("hosting")}>配置图床和测试上传 →</Button>
      </div>
    </aside>
  </div>
}

export function ApiSettings({section,onChange}:{section:ApiSection;onChange:(value:ApiSection)=>void}) {
  const [visited,setVisited]=useState(()=>new Set<ApiSection>(["models",section]))
  function open(id:ApiSection){setVisited(prev=>new Set(prev).add(id));onChange(id)}
  return <section className="space-y-4">
    <nav aria-label="API 设置分组" className="flex flex-wrap gap-2">
      {(Object.keys(sections) as ApiSection[]).map(id=><Button key={id} size="sm" aria-current={id===section?"page":undefined}
        variant={section===id?"default":"outline"} onClick={()=>open(id)}>{sections[id]}</Button>)}
    </nav>
    {[...visited].map(id=><div key={id} hidden={id!==section}>
      {id==="models"&&<ProjectTable open={open}/>}
      {id==="connections"&&<div className="space-y-4">
        <AiProvidersPanel/>
        <EngineSettings/>
        <div className="grid items-start gap-4 lg:grid-cols-2"><ImageRelayPanel/><TitleRelayPanel/></div>
        <TitleSettings/>
      </div>}
      {id==="prompts"&&<PromptSettingsPanel/>}
      {id==="ledger"&&<AiProvidersPanel ledgerOnly/>}
      {id==="hosting"&&<ImageHostPanel/>}
    </div>)}
  </section>
}
