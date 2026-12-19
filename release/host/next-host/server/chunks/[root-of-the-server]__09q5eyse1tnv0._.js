module.exports=[54799,(e,r,t)=>{r.exports=e.x("crypto",()=>require("crypto"))},70406,(e,r,t)=>{r.exports=e.x("next/dist/compiled/@opentelemetry/api",()=>require("next/dist/compiled/@opentelemetry/api"))},18622,(e,r,t)=>{r.exports=e.x("next/dist/compiled/next-server/app-page-turbo.runtime.prod.js",()=>require("next/dist/compiled/next-server/app-page-turbo.runtime.prod.js"))},20635,(e,r,t)=>{r.exports=e.x("next/dist/server/app-render/action-async-storage.external.js",()=>require("next/dist/server/app-render/action-async-storage.external.js"))},24725,(e,r,t)=>{r.exports=e.x("next/dist/server/app-render/after-task-async-storage.external.js",()=>require("next/dist/server/app-render/after-task-async-storage.external.js"))},56704,(e,r,t)=>{r.exports=e.x("next/dist/server/app-render/work-async-storage.external.js",()=>require("next/dist/server/app-render/work-async-storage.external.js"))},32319,(e,r,t)=>{r.exports=e.x("next/dist/server/app-render/work-unit-async-storage.external.js",()=>require("next/dist/server/app-render/work-unit-async-storage.external.js"))},59043,(e,r,t)=>{r.exports=e.x("next/dist/server/runtime-reacts.external.js",()=>require("next/dist/server/runtime-reacts.external.js"))},93695,(e,r,t)=>{r.exports=e.x("next/dist/shared/lib/no-fallback-error.external.js",()=>require("next/dist/shared/lib/no-fallback-error.external.js"))},66680,(e,r,t)=>{r.exports=e.x("node:crypto",()=>require("node:crypto"))},81111,(e,r,t)=>{r.exports=e.x("node:stream",()=>require("node:stream"))},14747,(e,r,t)=>{r.exports=e.x("path",()=>require("path"))},69921,e=>{"use strict";var r=e.i(62294);function t(){return{provider:(0,r.u)("titleProvider","follow"),baseUrl:(0,r.u)("titleBaseUrl",""),model:(0,r.u)("titleModel",""),key:(0,r.u)("titleApiKey",""),attributes:(0,r.u)("titleAttributes",""),keywords:(0,r.u)("titleCustomKeywords","")}}async function s(e,o,i,a=t().provider,l=!1){let n,p=t(),d="compatible"!==a?{baseUrl:(0,r.u)("relayBaseUrl",""),model:(0,r.u)("relayVisionModel",""),key:(0,r.u)("relayApiKey","")}:p;if(!d.baseUrl||!d.model||!d.key)throw Error("请先填写标题 AI 的接口地址、模型和 API Key");let x=[{type:"text",text:l?o:o+"\n请只返回 JSON，字段为 design、title、titleZh、keywords（字符串数组）。"}];i&&x.push({type:"image_url",image_url:{url:"data:image/jpeg;base64,"+i.toString("base64")}});n=await (async function titleRequest(url, init) {
  const key = Symbol.for('mt.title.queue.v1')
  const q = globalThis[key] ??= { tail: Promise.resolve(), next: 0 }
  const previous = q.tail
  let release
  q.tail = new Promise(resolve => { release = resolve })
  await previous
  try {
    for (let attempt = 0; ; attempt++) {
      const wait = q.next - Date.now()
      if (wait > 90000) throw Error('标题 AI 正在限流，请在 ' + Math.ceil(wait / 1000) + ' 秒后重试')
      if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait))
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(90000) })
      q.next = Date.now() + 5000
      if (res.status !== 429) return res
      const raw = await res.text().catch(() => '')
      if (/insufficient[_ -]?(quota|balance|credit|funds)|billing_hard_limit|payment required|余额不足|额度已用完|欠费|积分不足/i.test(raw)) {
        throw Error('标题 AI 返回 HTTP 429：服务商提示余额或可用额度不足，请检查账户。已停止重试。')
      }
      const hint = res.headers.get('retry-after')
      const ms = hint && (/^\d+(\.\d+)?$/.test(hint) ? Number(hint)*1000 : Date.parse(hint)-Date.now())
      const delay = Math.max(5000, Number.isFinite(ms) && ms>0 ? ms : [15000,45000,60000][attempt])
      q.next = Date.now()+delay
      if (attempt >= 2 || delay>90000) throw Error('标题 AI 返回 HTTP 429：服务商限制请求，请在 '+Math.ceil(delay/1000)+' 秒后再试。若仍失败，请核对模型配额和余额。')
    }
  } finally { release() }
})(d.baseUrl+"/chat/completions",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+d.key},body:JSON.stringify({model:d.model,messages:[{role:"system",content:e},{role:"user",content:x}],temperature:.3}),signal:AbortSignal.timeout(9e4)});if(!n.ok)throw Error(`标题 AI 返回 HTTP ${n.status}，请检查接口地址、密钥、模型和额度`);let u=await n.json(),c=u.choices?.[0]?.message?.content;if("string"!=typeof c)throw Error("标题 AI 返回内容为空");let y=c.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"");try{return JSON.parse(y)}catch{throw Error("标题 AI 返回的格式无法解析，请更换支持视觉和 JSON 的模型")}}e.s(["y",0,s,"U",0,function(e){let s=t();if(s.key&&void 0!==e.baseUrl&&e.baseUrl.trim().replace(/\/+$/,"")!==s.baseUrl&&!e.key?.trim())throw Error("更换地址需重新填写 API Key");if(void 0!==e.provider&&!["follow","qwen","seedream","gemini","compatible","relay"].includes(e.provider))throw Error("服务类型无效");if(void 0!==e.baseUrl){let t=e.baseUrl.trim().replace(/\/+$/,"");if(t){let e=new URL(t);if("https:"!==e.protocol&&!("http:"===e.protocol&&["localhost","127.0.0.1"].includes(e.hostname)))throw Error("API 地址必须使用 HTTPS");if(e.username||e.password||e.search||e.hash)throw Error("API 地址不能包含账号、参数或片段")}(0,r.F)("titleBaseUrl",t)}void 0!==e.provider&&(0,r.F)("titleProvider",e.provider),void 0!==e.model&&(0,r.F)("titleModel",e.model.trim()),e.key&&(0,r.F)("titleApiKey",e.key.trim()),void 0!==e.attributes&&(0,r.F)("titleAttributes",e.attributes.trim().slice(0,2e3)),void 0!==e.keywords&&(0,r.F)("titleCustomKeywords",e.keywords.trim().slice(0,2e3))},"z",0,t])}];

//# sourceMappingURL=%5Broot-of-the-server%5D__09q5eyse1tnv0._.js.map