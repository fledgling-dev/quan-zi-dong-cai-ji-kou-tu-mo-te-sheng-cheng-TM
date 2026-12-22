'use strict'
const path=require('node:path'),fs=require('node:fs')
const base='https://img.xbwlkj.xin'
const directMT='https://direct.xbwlkj.xin:8443'
let retryMT=0,probeMT=null,checkedMT=0
async function mtRoute(endpoint,options){
 if(!endpoint.startsWith(base+'/')||Date.now()<retryMT)return fetch(endpoint,options)
 if(Date.now()>checkedMT){
  if(!probeMT)probeMT=fetch(directMT+'/',{redirect:'error',signal:AbortSignal.timeout(4000)}).then(async r=>{
   const ok=r.status===200&&r.headers.get('x-mt-route')==='direct'
   await r.body?.cancel()
   if(!ok)throw Error('route')
   checkedMT=Date.now()+60000
  }).catch(()=>{retryMT=Date.now()+45000}).finally(()=>{probeMT=null})
  await probeMT
  if(Date.now()<retryMT)return fetch(endpoint,options)
 }
 try{
  const r=await fetch(directMT+endpoint.slice(base.length),options)
  if(r.status<500)return r
  await r.body?.cancel()
 }catch(e){if(options.signal?.aborted)throw e}
 retryMT=Date.now()+45000
 return fetch(endpoint,options)
}

module.exports=function central({app,safeStorage,onInvalid}){
 const file=()=>path.join(app.getPath('userData'),'mt-gallery-session.bin')
 let token='',timer=null,last=0,remembered=false
 function clear(){try{fs.unlinkSync(file())}catch(e){if(e.code!=='ENOENT')throw e}}
 function read(){
  try{const v=safeStorage.decryptString(fs.readFileSync(file()));return /^[0-9a-f]{64}$/.test(v)?v:''}catch{return ''}
 }
 async function request(route,body,session){
  const headers={'content-type':'application/json',origin:base}
  if(session)headers.cookie='mtgallery='+session
  const binary=route==='/sync/upload'&&typeof body?.bytes==='string'
  if(binary){headers['content-type']='application/octet-stream';headers['x-mt-kind']=body.kind;headers['x-mt-hash']=body.hash}
  const r=await mtRoute(base+route,{headers,redirect:'error',method:body?'POST':'GET',body:binary?Buffer.from(body.bytes,'base64'):body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(route==='/sync/upload'?180000:110000)})
  if(r.status===401)throw Error('invalid')
  if(!r.ok&&route==='/sync/upload'){
 const code=(await r.json().catch(()=>null))?.code
 throw Object.assign(Error('upload'),{status:r.status,detail:({FORMAT:'图片格式无效',HASH:'文件校验失败',INDEX:'图库索引缺图',BUSY:'数据库忙',DISK:'主机空间不足',META:'商品字段不完整',SIZE:'超过大小限制'})[code]})
 }
  if(r.status===429)throw Error('busy')
  if(!r.ok)throw Error('offline')
  return r
 }
 function invalidate(){
  if(!token)return
  clearInterval(timer);token=''
  try{clear()}catch{}
  onInvalid()
 }
 async function validate(sid){
  const res=await request('/session',{},sid)
  const info=await res.json()
  if(!info.user||!Number.isFinite(info.expires))throw Error('offline')
  return info.user
 }
 async function heartbeat(){
  const sid=token
  if(!sid)return
  try{await validate(sid);if(token===sid)last=Date.now()}
  catch(e){if(token===sid&&(e.message==='invalid'||Date.now()-last>=300000))invalidate()}
 }
 async function accept(sid,remember){
  const user=await validate(sid)
  clear()
  token=sid;last=Date.now();remembered=false
  if(remember)try{
   if(safeStorage.isEncryptionAvailable()){
    fs.writeFileSync(file(),safeStorage.encryptString(sid),{mode:0o600})
    remembered=true
   }
  }catch{}
  clearInterval(timer);timer=setInterval(heartbeat,60000);timer.unref()
  return user
 }
 async function login(user,password,remember){
  if(typeof user!=='string'||!user.trim()||typeof password!=='string'||!password||password.length>128)throw Error('invalid')
  const r=await request('/login',{user:user.trim().toLowerCase(),password},'')
  const sid=(r.headers.get('set-cookie')||'').match(/^mtgallery=([a-f0-9]{64});/)?.[1]
  if(!sid||r.status!==204)throw Error('offline')
  return accept(sid,remember)
 }
 async function restore(){
  const sid=read();if(!sid)return null
  try{return await accept(sid,true)}catch(e){if(e.message==='invalid')clear();throw e}
 }
 async function logout(){
  const sid=token||read();token='';remembered=false;clearInterval(timer)
  try{clear()}finally{if(sid)await request('/logout',{},sid).catch(()=>{})}
 }
 async function sendUpload(body,sid){
 for(let attempt=0;attempt<=3;attempt++){
 if(!sid||token!==sid)throw Error('invalid')
 try{
 return await request('/sync/upload',body,sid)
 }catch(e){
 if(e.message==='invalid')throw e
 const retryable=!e.status||[408,425,429,500,502,503,504,520,521,522,523,524,530].includes(e.status)
 if(!retryable||attempt===3){
 const why=e.status?'HTTP '+e.status+' '+(e.detail||({400:'商品信息或图片校验未通过',413:'图片过大',429:'请求频繁',530:'隧道不可用'}[e.status]||'图库请求失败')):e.name==='TimeoutError'?'上传超时':('网络中断 '+(e.cause?.code||e.name))
 throw Error(why+(attempt?'（已重试 '+attempt+' 次）':''))
 }
 await new Promise(resolve=>setTimeout(resolve,1000*2**attempt))
 }
 }
 }

 function attach(proc){
  proc.on('message',async msg=>{
   if(!msg||msg.type!=='mt-catalog'||!Number.isSafeInteger(msg.id))return
   let answer={type:'mt-result',id:msg.id}
   try{
    const {since,limit}=msg
    if(!token||![since,limit].every(x=>Number.isSafeInteger(x)&&x>=0)||limit>20)throw Error('invalid')
    const r=msg.upload?await sendUpload(msg.upload,token):await request('/sync/products?since='+since+'&limit='+limit,null,token)
    answer.data=await r.json()
   }catch(e){
    answer.error=e.message==='invalid'?'登录已失效，请重新登录 MT':msg.upload?e.message:'无法连接图库主机，请检查网络'
    if(e.message==='invalid'&&token)heartbeat()
   }
   if(proc.connected)proc.send(answer,()=>{})
  })
 }
 return {update(name){if(!token||! /^(latest\.json|[a-f0-9]{64})$/.test(name))throw Error("请先登录");return request("/updates/"+name,null,token)},login,restore,attach,logout,heartbeat,close(){clearInterval(timer);if(!remembered&&token)void logout().catch(()=>{})}}
}
