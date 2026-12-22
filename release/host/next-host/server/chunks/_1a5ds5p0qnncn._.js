module.exports=[15848,e=>{"use strict";var t=e.i(71909),r=e.i(62294);function a(){let e=(0,r.u)("relayApiKey","");return{name:(0,r.u)("relayName",""),baseUrl:(0,r.u)("relayBaseUrl",""),visionModel:(0,r.u)("relayVisionModel",""),hasKey:!!e,keyTail:e.slice(-4)}}async function n(){return t.NextResponse.json(a())}async function mtDirectory(req,read,write,db){
 const reply=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
 try{
  const p=await req.json()
  if(p.op==='report'){
    const d=db()
    if(!d.prepare("SELECT name FROM sqlite_master WHERE name='ai_usage'").get())return reply({rows:[]})
    return reply({rows:d.prepare("SELECT id,created_at,kind,model,provider,ok,cost,(note LIKE '%未设置标题单价%' OR note LIKE '%用量不完整%') AS unknown FROM ai_usage ORDER BY id DESC").all()})
  }
  const fields={vision:['relayName','relayBaseUrl','relayVisionModel','relayApiKey'],image:['imageRelayName','imageRelayBase','imageRelayModel','imageRelayKey'],compatible:['','titleBaseUrl','titleModel','titleApiKey']}
  if(!Object.hasOwn(fields,p.kind))return reply({error:'未知服务'},400)
  const [name,url,model,key]=fields[p.kind]
  const current=()=>({name:name?read(name,''):'兼容视觉',baseUrl:read(url,''),model:read(model,''),key:read(key,'')})
  const cfg=current(),slot='ai.profiles.'+p.kind
  const profiles=JSON.parse(read(slot,'[]'))
  const list=()=>reply({profiles:profiles.map(({name,model},id)=>({id,name,model}))})
  if(p.op==='list')return list()
  if(p.op==='archive'&&name){
    if(!cfg.key||!cfg.baseUrl||!cfg.model)return reply({error:'请先保存完整配置'},400)
    if(profiles.length>=30)return reply({error:'最多保存 30 个方案'},400)
    if(!profiles.some(x=>JSON.stringify(x)===JSON.stringify(cfg)))profiles.push(cfg)
    write(slot,JSON.stringify(profiles));return list()
  }
  if(['use','remove'].includes(p.op)&&name&&Number.isInteger(p.id)&&profiles[p.id]){
    const entry=profiles[p.id]
    if(p.op==='use'){write(name,entry.name);write(url,entry.baseUrl);write(model,entry.model);write(key,entry.key)}
    else {profiles.splice(p.id,1);write(slot,JSON.stringify(profiles))}
    return list()
  }
  if(p.op==='model'){
    if(!cfg.key||!cfg.baseUrl||p.baseUrl!==cfg.baseUrl||p.previous!==cfg.model)return reply({error:'配置已变化或不完整，请刷新后重试'},409)
    if(typeof p.model!=='string'||!p.model.trim()||p.model.length>200)return reply({error:'模型名无效'},400)
    write(model,p.model.trim());return reply({ok:true})
  }
  if(!['models','test'].includes(p.op))return reply({error:'操作无效'},400)
  const addr=(p.baseUrl||cfg.baseUrl).trim().replace(/\/+$/,'')
  const token=typeof p.key==='string'&&p.key.trim()?p.key.trim():addr===cfg.baseUrl?cfg.key:''
  if(!addr||!token)return reply({error:'请先填写地址和密钥，更换地址要重新填写密钥'},400)
  const u=new URL(addr)
  if(u.username||u.password||u.hash||u.search||!(u.protocol==='https:'||u.protocol==='http:'&&['localhost','127.0.0.1'].includes(u.hostname)))return reply({error:'请使用 HTTPS 接口地址'},400)
  const res=await fetch(addr+'/models',{headers:{Authorization:'Bearer '+token},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)})
  if(!res.ok)return reply({error:'模型列表 HTTP '+res.status+([401,403].includes(res.status)?'，请检查密钥与权限':'，可手动填写模型')},400)
  const json=await res.json()
  const data=json.data??json.models??json
  const models=Array.isArray(data)?[...new Set(data.map(x=>typeof x==='string'?x:x?.id??x?.name).filter(x=>typeof x==='string'&&x.trim()&&x.length<=200&&!x.includes(token)))].slice(0,2000):[]
  if(p.op==='test'){
    const selected=(typeof p.model==='string'?p.model:cfg.model).trim()
    const done=(ok,message)=>reply({models,ok,message})
    if(!selected)return done(false,'连接成功，尚未指定模型')
    if(models.length&&!models.includes(selected))return done(false,'当前分组未列出 '+selected+'，请更换模型')
    if(p.kind==='image')return done(models.length>0,models.length?'连接成功，已列出该模型。未发起付费生图':'列表为空，未验证生图')
    if(selected.length>200)return done(false,'模型名过长')
    try{
     const r=await fetch(addr+'/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(30000),body:JSON.stringify({model:selected,messages:[{role:'user',content:[{type:'text',text:'What color is this solid image? Reply with a single English color word.'},{type:'image_url',image_url:{url:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAMAAAD04JH5AAAAA1BMVEX/AAAZ4gk3AAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAJklEQVR4nO3BAQEAAACCIP+vbkhAAQAAAAAAAAAAAAAAAAAAAO8GQIAAAfnHrWYAAAAASUVORK5CYII='}}]}],temperature:0.3})})
     if(!r.ok)return done(false,'视觉请求 HTTP '+r.status+' · '+({401:'密钥无效',403:'无权限',404:'模型或路径不存在',429:'限流或额度不足',503:'上游暂不可用'}[r.status]||'服务商拒绝请求'))
     const answer=(await r.json()).choices?.[0]?.message?.content
     if(typeof answer==='string'&&/^red[.!。]?$/i.test(answer.trim()))return done(true,'视觉测试通过 · 已正确识别测试图')
     return done(false,'收到回复，但未通过颜色识别测试')
    }catch(e){return done(false,e.name==='TimeoutError'?'视觉请求超时':'视觉请求失败或返回格式异常')}
  }
  return reply({models})
 }catch{return reply({error:'无法获取或保存配置，请检查地址和网络。仍可手动填写模型。'},400)}
}
;async function i(e){if(new URL(e.url).searchParams.get("directory")==="1")return mtDirectory(e,r.u,r.F,r.r);try{let n=await e.json();if("string"!=typeof n.name||!n.name.trim()||"string"!=typeof n.baseUrl||"string"!=typeof n.visionModel||!n.visionModel.trim())throw Error("请输入服务名称、接口地址和视觉模型名称");let i=new URL(n.baseUrl.trim().replace(/\/+$/,""));if("https:"!==i.protocol&&!("http:"===i.protocol&&["localhost","127.0.0.1"].includes(i.hostname)))throw Error("接口地址必须使用 HTTPS");if(i.username||i.password||i.search||i.hash)throw Error("接口地址不能包含账号、参数或片段");let o=a();if(o.hasKey&&o.baseUrl!==i.toString().replace(/\/+$/,"")&&!("string"==typeof n.key&&n.key.trim()))throw Error("更换地址需重新填写 API Key");return(0,r.F)("relayName",n.name.trim().slice(0,100)),(0,r.F)("relayBaseUrl",i.toString().replace(/\/+$/,"")),(0,r.F)("relayVisionModel",n.visionModel.trim().slice(0,200)),"string"==typeof n.key&&n.key.trim()&&(0,r.F)("relayApiKey",n.key.trim()),t.NextResponse.json(a())}catch(e){return t.NextResponse.json({error:e instanceof Error?e.message:"保存失败"},{status:400})}}e.s(["GET",0,n,"POST",0,i,"dynamic",0,"force-dynamic"])},79613,e=>{"use strict";var t=e.i(78421),r=e.i(61979),a=e.i(4337),n=e.i(62003),i=e.i(11338),o=e.i(43133),s=e.i(72766),l=e.i(74301),u=e.i(32341),c=e.i(73292),d=e.i(62170),p=e.i(52896),h=e.i(20834),f=e.i(3922),y=e.i(72394),m=e.i(93695),v=e.i(96343);e.i(66449);var w=e.i(20218);let R=new t.AppRouteRouteModule({definition:{kind:r.f.APP_ROUTE,page:"/api/ai/relay/route",pathname:"/api/ai/relay",filename:"route",bundlePath:""},distDir:"next-host",relativeProjectDir:"",resolvedPagePath:"[project]/app/api/ai/relay/route.ts",nextConfigOutput:"standalone",userland:()=>e.r(15848),...{}}),{workAsyncStorage:g,workUnitAsyncStorage:x,serverHooks:E}=R;async function b(e,t,r){r.requestMeta&&(0,n.R)(e,r.requestMeta),R.isDev&&(0,n.i)(e,"devRequestTimingInternalsEnd",process.hrtime.bigint());let a="/api/ai/relay/route";a=a.replace(/\/index$/,"")||"/";let{instrumentation:o}=await R.ensureInstrumentation(e,{deferSpans:!0});return R.traceRequest(e,{tracer:(0,i.v)(),spanName:`${e.method||"GET"} ${a}`,httpTarget:e.url,instrumentation:o},(n,i)=>T(e,t,r,a,!1,n,i))}async function T(e,t,a,g,x,E,b){let T=await R.prepare(e,t,{srcPage:g,multiZoneDraftMode:x});if(!T)return t.statusCode=400,t.end("Bad Request"),null==a.waitUntil||a.waitUntil.call(a,Promise.resolve()),null;let{buildId:C,deploymentId:A,params:P,nextConfig:U,parsedUrl:S,isDraftMode:k,prerenderManifest:O,routerServerContext:M,isOnDemandRevalidate:N,revalidateOnlyGenerated:I,resolvedPathname:q,clientReferenceManifest:j,serverActionsManifest:$,previewProps:_}=T,D=(0,s.f)(g),H=!!O.routes[q]&&(R.isDev||(0,v.f)(q,R.cacheOwner,O.routes[q])),F=!!(O.dynamicRoutes[D]||H),G=async()=>((null==M?void 0:M.render404)?await M.render404(e,t,S,!1):t.end("This page could not be found"),null);if(F&&!k){let e=O.dynamicRoutes[D];if(e&&!1===e.fallback&&!H){if(U.adapterPath)return await G();throw new m.NoFallbackError}}let K=null;!F||R.isDev||k||(K="/index"===(K=q)?"/":K),$&&j&&(0,o.f)({page:g,clientReferenceManifest:j,serverActionsManifest:$});let L=e.method||"GET",B=(0,i.v)(),V=!!(null==M?void 0:M.isWrappedByNextServer),J=!!(0,n.w)(e,"minimalMode"),Q=(0,n.w)(e,"incrementalCache")||await R.getIncrementalCache(e,U,_,O,J);null==Q||Q.resetRequestCache(),globalThis.__incrementalCache=Q;let W={params:P,previewProps:_,renderOpts:{experimental:{authInterrupts:!!U.experimental.authInterrupts,useCacheTimeout:U.experimental.useCacheTimeout,durableUseCacheEntries:!!U.experimental.durableUseCacheEntries},cacheComponents:!!U.cacheComponents,validationLevel:U.experimental.instantInsights.validationLevel,isDraftMode:k,incrementalCache:Q,hmrRefreshHash:(0,n.w)(e,"hmrRefreshHash"),cacheLifeProfiles:U.cacheLife,staticPageGenerationTimeout:U.staticPageGenerationTimeout,waitUntil:a.waitUntil,onClose:e=>{t.on("close",e)},onAfterTaskError:void 0},sharedContext:{buildId:C,deploymentId:A}},z=new l.x(e),X=new l.e(t),Y=u.k.fromNodeNextRequest(z,(0,u.t)(t)),Z=async({previousCacheEntry:r})=>{try{if(!J&&N&&I&&!r)return t.statusCode=404,t.setHeader("x-nextjs-cache","REVALIDATED"),t.end("This page could not be found"),null;let n=null===K?await R.handle(Y,W):await R.prerender(Y,W);e.fetchMetrics=W.renderOpts.fetchMetrics;let i=W.renderOpts.pendingWaitUntil;i&&a.waitUntil&&(a.waitUntil(i),i=void 0);let o=W.renderOpts.collectedTags;if(!F)return await (0,p.f)(z,X,n,i),null;{let e=await n.blob(),t=(0,h.S)(n.headers);o&&(t[y.M]=o),!t["content-type"]&&e.type&&(t["content-type"]=e.type);let r=void 0!==W.renderOpts.collectedRevalidate&&!(W.renderOpts.collectedRevalidate>=y.Q)&&W.renderOpts.collectedRevalidate,a=void 0===W.renderOpts.collectedExpire||W.renderOpts.collectedExpire>=y.Q?!1!==r&&r>0?U.expireTime:void 0:W.renderOpts.collectedExpire;return{value:{kind:w.x.APP_ROUTE,status:n.status,body:Buffer.from(await e.arrayBuffer()),headers:t},cacheControl:{revalidate:r,expire:a}}}}catch(t){throw(null==r?void 0:r.isStale)&&await R.onRequestError(e,t,{routerKind:"App Router",routePath:g,routeType:"route",revalidateReason:(0,d.f)({isStaticGeneration:null!==K,isOnDemandRevalidate:N})},!1,M),t}},ee=async n=>{try{var o,s;let n=await R.handleResponse({req:e,nextConfig:U,cacheKey:K,routeKind:r.f.APP_ROUTE,isFallback:!1,previewProps:_,prerenderManifest:O,isRoutePPREnabled:!1,isOnDemandRevalidate:N,revalidateOnlyGenerated:I,responseGenerator:Z,waitUntil:a.waitUntil,isMinimalMode:J});if(null!==n&&"error"in n)throw n.error;if(!F)return;if((null==n||null==(o=n.value)?void 0:o.kind)!==w.x.APP_ROUTE)throw Error(`Invariant: app-route received invalid cache entry ${null==n||null==(s=n.value)?void 0:s.kind}`);J||t.setHeader("x-nextjs-cache",N?"REVALIDATED":n.isMiss?"MISS":n.isStale?"STALE":"HIT"),k&&t.setHeader("Cache-Control","private, no-cache, no-store, max-age=0, must-revalidate");let i=(0,h.G)(n.value.headers);J&&F||i.delete(y.M),!n.cacheControl||t.getHeader("Cache-Control")||i.get("Cache-Control")||i.set("Cache-Control",(0,f.f)(n.cacheControl)),await (0,p.f)(z,X,new Response(n.value.body,{headers:i,status:n.value.status||200}));return}catch(r){if(r instanceof m.NoFallbackError||await R.onRequestError(e,r,{routerKind:"App Router",routePath:D,routeType:"route",revalidateReason:(0,d.f)({isStaticGeneration:null!==K,isOnDemandRevalidate:N})},!1,M),F)throw r;if(t.headersSent){if(n){let e=r instanceof Error?r:Error("Unknown app route error");n.recordException(e),n.setStatus({code:i.J.ERROR,message:e.message}),n.setAttribute("error.type",e.name)}t.writableEnded||t.destroyed||t.end()}else await (0,p.f)(z,X,new Response(null,{status:500}));return}finally{(()=>{if(!n)return;let e=t.statusCode;n.setAttributes({"http.status_code":e,"next.rsc":!1}),e&&e>=500&&(n.setStatus({code:i.J.ERROR}),n.setAttribute("error.type",e.toString()));let r=B.getRootSpanAttributes();if(!r)return;if(r.get("next.span_type")!==c.q.handleRequest)return console.warn(`Unexpected root span type '${r.get("next.span_type")}'. Please report this Next.js issue https://github.com/vercel/next.js`);let a=r.get("next.route")||D,o=`${L} ${a}`;n.setAttributes({"next.route":a,"http.route":a,"next.span_name":o}),n.updateName(o),b&&b!==n&&(b.setAttribute("http.route",a),b.updateName(o))})()}};V||void 0===e.url||null==E||E.setAttribute("http.target",e.url),await ee(E)}e.s(["handler",0,b,"patchFetch",0,function(){return(0,a.f)({workAsyncStorage:g,workUnitAsyncStorage:x})},"routeModule",0,R,"serverHooks",0,E,"workAsyncStorage",0,g,"workUnitAsyncStorage",0,x])}];

//# sourceMappingURL=_1a5ds5p0qnncn._.js.map