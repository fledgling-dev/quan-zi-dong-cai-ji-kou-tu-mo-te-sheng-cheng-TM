function mix(cloth,ink,w,gray,mean,out,power){
 for(let i=0;i<gray.length;i++){
  const a=i*4,b=i*3,alpha=ink[a+3]/255
  if(!alpha)continue
  let delta=0,soften=0,lum=0
  if(power>0){
   const local=i>=w&&i+w<gray.length&&i%w&&i%w<w-1?(gray[i-w]+gray[i+w]+gray[i-1]+gray[i+1]+4*gray[i])/8:gray[i]
   const r=ink[a],g=ink[a+1],blue=ink[a+2]
   soften=power*.18*(Math.max(r,g,blue)-Math.min(r,g,blue))/255
   lum=.299*ink[a]+.587*ink[a+1]+.114*ink[a+2]
   const protect=Math.min(1,(255-lum)/60,lum/60)
   delta=Math.max(-18,Math.min(18,(local-mean)*.32+(gray[i]-local)*.8))*power*protect
  }
  for(let j=0;j<3;j++)out[b+j]=Math.round(cloth[b+j]*(1-alpha)+Math.max(0,Math.min(255,ink[a+j]+(lum-ink[a+j])*soften+delta))*alpha)
 }
}

function strength(product, model) { return product ?? model ?? 50 }
module.exports = { mix, strength }
