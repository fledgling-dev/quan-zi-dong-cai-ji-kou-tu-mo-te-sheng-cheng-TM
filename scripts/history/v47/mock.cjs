const orig=global.fetch
global.fetch=(url,o)=>String(url).startsWith('https://direct.xbwlkj.xin:8443/i/')&&o.method==='HEAD'?Promise.resolve(new Response(null,{status:200,headers:{'content-type':'image/jpeg'}})):orig(url,o)
