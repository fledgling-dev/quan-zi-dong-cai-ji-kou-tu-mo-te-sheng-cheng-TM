'use strict'
module.exports=function styles(db,payload,check){
 check(Array.isArray(payload)&&payload.length<=90)
 db.exec('CREATE TABLE IF NOT EXISTS mt_styles(id TEXT PRIMARY KEY, namekey TEXT UNIQUE NOT NULL, spec TEXT NOT NULL, profile TEXT);CREATE TABLE IF NOT EXISTS mt_style_alias(id TEXT PRIMARY KEY,canonical TEXT NOT NULL)')
 db.exec('BEGIN IMMEDIATE')
 try{
 for(const v of payload){
 const {id,name,wear,sides,dual,profile}=v
 check(typeof id==='string'&&/^c[a-z0-9]{6,18}$/.test(id)&&typeof name==='string'&&name.trim()&&name.length<=20&&typeof wear==='string'&&wear.length<=400&&Array.isArray(sides)&&sides.length>=1&&sides.length<=2&&sides.every(x=>['front','back'].includes(x))&&(!dual||new Set(sides).size===2))
 const key=name.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()
 const prev=db.prepare('SELECT * FROM mt_styles WHERE namekey=?').get(key)
 const alias=db.prepare('SELECT canonical FROM mt_style_alias WHERE id=?').get(id)
 check(!alias||prev?.id===alias.canonical)
 if(!prev){
 check(db.prepare('SELECT count(*) n FROM mt_styles').get().n<90)
 db.prepare('INSERT INTO mt_styles VALUES(?,?,?,NULL)').run(id,key,JSON.stringify({id,name,wear,sides,dual:!!dual}))
 }else{
 const old=JSON.parse(prev.spec)
 check(!!dual===old.dual&&old.sides.join()===sides.join())
 }
 const canonical=prev?.id||id
 db.prepare('INSERT OR IGNORE INTO mt_style_alias VALUES(?,?)').run(id,canonical)
 if(profile&&(!prev?.profile||Date.parse(profile.updated_at)>Date.parse(JSON.parse(prev.profile).updated_at))){
 check(typeof profile.name==='string'&&profile.name.length<=60&&typeof profile.attributes==='string'&&profile.attributes.length<=8192&&Number.isFinite(Date.parse(profile.updated_at))&&Date.parse(profile.updated_at)<Date.now()+86400000)
 const attrs=JSON.parse(profile.attributes)
 check(attrs&&typeof attrs==='object'&&!Array.isArray(attrs)&&!Object.keys(attrs).some(k=>['__proto__','constructor','prototype'].includes(k)))
 db.prepare('UPDATE mt_styles SET profile=? WHERE id=?').run(JSON.stringify({name:profile.name,attributes:profile.attributes,updated_at:profile.updated_at}),canonical)
 }
 }
 const styles=db.prepare('SELECT * FROM mt_styles ORDER BY rowid').all().map(v=>({...JSON.parse(v.spec),profile:JSON.parse(v.profile)}))
 const aliases=db.prepare('SELECT * FROM mt_style_alias').all()
 db.exec('COMMIT');return {styles,aliases}
 }catch(e){db.exec('ROLLBACK');throw e}
}
