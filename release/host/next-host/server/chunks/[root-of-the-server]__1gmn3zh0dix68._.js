module.exports=[22734,(e,t,r)=>{t.exports=e.x("fs",()=>require("fs"))},46786,(e,t,r)=>{t.exports=e.x("os",()=>require("os"))},79651,45158,e=>{"use strict";var t=e.i(62294),r=e.i(3048);let o={google:"Gemini",qwen:"Qwen 千问",seedream:"豆包 Seedream",relay:"API 中转站"},i={...o,seedream:"豆包视觉",compatible:"OpenAI 兼容视觉接口"},l={blank:["空白模特",o],title:["标题",i],repair:["印花修复",o],remix:["AI 二创",o],tryon:["生成模特图",{local:"本机合成",...o}],matte:["印花抠图",{local:"本机 U2-Net",auto:"Gemini + 本机兜底",ai:"Gemini",qwen:"Qwen 千问",seedream:"豆包 Seedream",relay:"API 中转站",volc:"火山抠图"}],side:["印花正反面识别",{front:"不调用接口，默认正面",...i}],hosting:["图片上传",{auto:"自动（优先聚合图床）",license:"内置图床",superbed:"聚合图床 Superbed"}]},s=Object.keys(l);function a(e,t){return"string"==typeof t&&Object.hasOwn(l[e][1],t)}function n(e){let o,i=(0,t.u)("imageProvider","google");switch(e){case"title":{let e=(0,t.u)("titleProvider","follow");o="follow"===e?i:"gemini"===e?"google":e;break}case"matte":o=(0,r.y)().prefs.mode;break;case"hosting":o=(0,t.u)("api.hosting","auto");break;case"tryon":o=(0,t.u)("api.tryon","local");break;case"side":o=(0,t.u)("api.side","google");break;default:o=(0,t.u)("api."+e,i)}if(!a(e,o))throw Error("接口设置无效，请检查 API 设置");return o}e.s(["M",0,s,"E",0,a],45158),e.s(["i",0,n,"z",0,function(e){if(!e||!s.every(t=>a(t,e[t])))throw Error("项目或接口选择无效");let o=(0,t.r)();o.exec("BEGIN IMMEDIATE");try{for(let o of s)"matte"===o?(0,r.D)({prefs:{mode:e.matte}}):"title"===o?(0,t.F)("titleProvider","google"===e.title?"gemini":e.title):(0,t.F)("api."+o,e[o]);o.exec("COMMIT")}catch(e){throw o.exec("ROLLBACK"),e}},"b",0,function(){return Object.fromEntries(s.map(e=>[e,n(e)]))}],79651)},50214,e=>{"use strict";var t=e.i(62294);function r(e){return(0,t.u)(`customPrompt:${e}`,"")}e.s(["w",0,["print-extract","print-repair","print-remix","model-blank","model-tryon","title"],"n",0,function(e,t,o){let i=r(e).trim();return i?`${i}

${o}`:t},"o",0,r,"d",0,function(e,r){(0,t.F)(`customPrompt:${e}`,r)}])},69921,e=>{"use strict";var t=e.i(62294);function r(){return{provider:(0,t.u)("titleProvider","follow"),baseUrl:(0,t.u)("titleBaseUrl",""),model:(0,t.u)("titleModel",""),key:(0,t.u)("titleApiKey",""),attributes:(0,t.u)("titleAttributes",""),keywords:(0,t.u)("titleCustomKeywords","")}}async function o(e,i,l,s=r().provider,a=!1){let n,u=r(),c="compatible"!==s?{baseUrl:(0,t.u)("relayBaseUrl",""),model:(0,t.u)("relayVisionModel",""),key:(0,t.u)("relayApiKey","")}:u;if(!c.baseUrl||!c.model||!c.key)throw Error("请先填写标题 AI 的接口地址、模型和 API Key");let m=[{type:"text",text:a?i:i+"\n请只返回 JSON，字段为 design、title、titleZh、keywords（字符串数组）。"}];l&&m.push({type:"image_url",image_url:{url:"data:image/jpeg;base64,"+l.toString("base64")}});n=await (async function titleRequest(url, init) {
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
})(c.baseUrl+"/chat/completions",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+c.key},body:JSON.stringify({model:c.model,messages:[{role:"system",content:e},{role:"user",content:m}],temperature:.3}),signal:AbortSignal.timeout(9e4)});if(!n.ok)throw Error(`标题 AI 返回 HTTP ${n.status}，请检查接口地址、密钥、模型和额度`);let d=await n.json(),p=d.choices?.[0]?.message?.content;if("string"!=typeof p)throw Error("标题 AI 返回内容为空");let y=p.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"");try{return JSON.parse(y)}catch{throw Error("标题 AI 返回的格式无法解析，请更换支持视觉和 JSON 的模型")}}e.s(["y",0,o,"U",0,function(e){let o=r();if(o.key&&void 0!==e.baseUrl&&e.baseUrl.trim().replace(/\/+$/,"")!==o.baseUrl&&!e.key?.trim())throw Error("更换地址需重新填写 API Key");if(void 0!==e.provider&&!["follow","qwen","seedream","gemini","compatible","relay"].includes(e.provider))throw Error("服务类型无效");if(void 0!==e.baseUrl){let r=e.baseUrl.trim().replace(/\/+$/,"");if(r){let e=new URL(r);if("https:"!==e.protocol&&!("http:"===e.protocol&&["localhost","127.0.0.1"].includes(e.hostname)))throw Error("API 地址必须使用 HTTPS");if(e.username||e.password||e.search||e.hash)throw Error("API 地址不能包含账号、参数或片段")}(0,t.F)("titleBaseUrl",r)}void 0!==e.provider&&(0,t.F)("titleProvider",e.provider),void 0!==e.model&&(0,t.F)("titleModel",e.model.trim()),e.key&&(0,t.F)("titleApiKey",e.key.trim()),void 0!==e.attributes&&(0,t.F)("titleAttributes",e.attributes.trim().slice(0,2e3)),void 0!==e.keywords&&(0,t.F)("titleCustomKeywords",e.keywords.trim().slice(0,2e3))},"z",0,r])}];

//# sourceMappingURL=%5Broot-of-the-server%5D__1gmn3zh0dix68._.js.map