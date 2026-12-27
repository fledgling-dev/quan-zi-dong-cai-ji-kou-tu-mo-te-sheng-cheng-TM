import { getSetting, setSetting } from './db'

export function titleConfig() {
  return { provider:getSetting('titleProvider','follow'), baseUrl:getSetting('titleBaseUrl',''), model:getSetting('titleModel',''), key:getSetting('titleApiKey',''), attributes:getSetting('titleAttributes',''), keywords:getSetting('titleCustomKeywords','') }
}
export function saveTitleConfig(p:{provider?:string; baseUrl?:string; model?:string; key?:string; attributes?:string; keywords?:string}) {
  const old=titleConfig()
  if(old.key && p.baseUrl!==undefined && p.baseUrl.trim().replace(/\/+$/,'')!==old.baseUrl && !p.key?.trim()) throw new Error('更换地址需重新填写 API Key')
  if(p.provider!==undefined) { if(!['follow','qwen','seedream','gemini','compatible','relay'].includes(p.provider)) throw new Error('服务类型无效') }
  if(p.baseUrl!==undefined) { const v=p.baseUrl.trim().replace(/\/+$/,''); if(v){const u=new URL(v);if(u.protocol!=='https:' && !(u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname))) throw new Error('API 地址必须使用 HTTPS'); if(u.username||u.password||u.search||u.hash)throw new Error('API 地址不能包含账号、参数或片段')} setSetting('titleBaseUrl',v) }
  if(p.provider!==undefined) setSetting('titleProvider',p.provider)
  if(p.model!==undefined) setSetting('titleModel',p.model.trim())
  if(p.key) setSetting('titleApiKey',p.key.trim())
  if(p.attributes!==undefined) setSetting('titleAttributes',p.attributes.trim().slice(0,2000))
  if(p.keywords!==undefined) setSetting('titleCustomKeywords',p.keywords.trim().slice(0,2000))
}
export async function compatibleTitle(system:string, message:string, image:Buffer|null, service=titleConfig().provider, side=false) {
  const saved=titleConfig(); const c=service!=='compatible'?{baseUrl:getSetting('relayBaseUrl',''),model:getSetting('relayVisionModel',''),key:getSetting('relayApiKey','')}:saved; if(!c.baseUrl||!c.model||!c.key) throw new Error('请先填写标题 AI 的接口地址、模型和 API Key')
  const content: Array<Record<string,unknown>>=[{type:'text',text:side?message:message+'\n请只返回 JSON，字段为 design、title、titleZh、keywords（字符串数组）。'}]
  if(image) content.push({type:'image_url',image_url:{url:'data:image/jpeg;base64,'+image.toString('base64')}})
  let response:Response
  try { response=await fetch(c.baseUrl+'/chat/completions',{method:'POST',headers:{'content-type':'application/json','authorization':'Bearer '+c.key},body:JSON.stringify({model:c.model,messages:[{role:'system',content:system},{role:'user',content}],temperature:0.3}),signal:AbortSignal.timeout(90000)}) } catch {throw new Error('标题 AI 连接失败，请检查网络、接口地址和模型')}
  if(!response.ok) throw new Error(`标题 AI 返回 HTTP ${response.status}，请检查接口地址、密钥、模型和额度`)
  const data=await response.json() as {choices?:Array<{message?:{content?:string}}>} 
  const text=data.choices?.[0]?.message?.content; if(typeof text!=='string') throw new Error('标题 AI 返回内容为空')
  const cleaned=text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')
  try { return JSON.parse(cleaned) as unknown } catch {throw new Error('标题 AI 返回的格式无法解析，请更换支持视觉和 JSON 的模型')}
}
