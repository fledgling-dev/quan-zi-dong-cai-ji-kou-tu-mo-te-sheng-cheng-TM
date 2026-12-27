'use strict'
const https=require('node:https'),http=require('node:http'),fs=require('node:fs')
process.chdir(__dirname)
const host='direct.xbwlkj.xin:8443',origin='https://'+host,legacy='https://img.xbwlkj.xin'
const srv=https.createServer({key:fs.readFileSync('tls.pem'),cert:fs.readFileSync('chain.pem'),minVersion:'TLSv1.2',headersTimeout:12000,requestTimeout:200000},(req,res)=>{
 const reject=n=>{if(!res.headersSent)res.writeHead(n,{'Connection':'close'});res.end()}
 if(req.headers.host!==host)return reject(421)
 const path=req.url.split('?')[0],post=req.method==='POST'
 if(post){
 if(!['/login','/logout','/session','/sync/upload'].includes(req.url)||![origin,legacy].includes(req.headers.origin))return reject(403)
 if(!req.headers['content-length']||+req.headers['content-length']>(path==='/sync/upload'?128*1024*1024:2048))return reject(413)
 }else if(!(['GET','HEAD'].includes(req.method)&&(/^\/i\/[a-f0-9]{64}\.(jpg|png|webp|gif)$/.test(path)||/^\/updates\/(latest\.json|[a-f0-9]{64})$/.test(path)||['/','/list','/sync/products'].includes(path))))return reject(404)
 const headers={host:'img.xbwlkj.xin','cf-connecting-ip':req.socket.remoteAddress}
 if(post)headers.origin=legacy
 for(const k of ['cookie','content-length','content-type','x-mt-kind','x-mt-hash'])if(req.headers[k])headers[k]=req.headers[k]
 const up=http.request({host:'127.0.0.1',port:17890,method:req.method,path:req.url,headers,timeout:200000},r=>{
 res.writeHead(r.statusCode,{...r.headers,'x-mt-route':'direct','x-content-type-options':'nosniff'})
 r.on('error',()=>res.destroy());r.pipe(res)
 })
 up.on('timeout',()=>up.destroy());up.on('error',()=>reject(502))
 req.on('error',()=>up.destroy());res.on('close',()=>{if(!res.writableEnded)up.destroy()});req.pipe(up)
})
srv.maxConnections=384
srv.listen(18443,'192.168.110.9')
