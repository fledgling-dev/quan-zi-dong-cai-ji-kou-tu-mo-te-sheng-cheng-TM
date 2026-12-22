module.exports=[62294,55377,e=>{"use strict";var t=e.x("node:sqlite",()=>require("node:sqlite"),!0),T=e.i(2157),a=e.i(66680),r=e.i(72507),E=e.i(21127);let i=[{id:"tee",code:"",name:"男士短袖T恤",area:"",wear:"a plain {color} short-sleeve crew-neck cotton T-shirt, regular fit",sides:["front","back"],front:{py:.42,pw:.32,maxH:.3},back:{py:.25,pw:.42,maxH:.42}},{id:"ls",code:"D12",name:"男士长袖T恤（双面）",area:"26*20",wear:"a plain {color} long-sleeve crew-neck cotton T-shirt, regular fit, sleeves down to the wrists",sides:["front","back"],front:{py:.42,pw:.3,maxH:.3},back:{py:.25,pw:.4,maxH:.4},dual:{back:{px:.5,py:.24,pw:.5,maxH:.4},front:{px:.42,py:.38,pw:.2,maxH:.14},crop:.2}},{id:"ls-milk",code:"KJ012",name:"男士牛奶丝长袖T恤",area:"26*20",wear:"a plain {color} long-sleeve crew-neck T-shirt made of smooth soft milk-silk fabric with a subtle sheen, close regular fit",sides:["front","back"],front:{py:.42,pw:.3,maxH:.3},back:{py:.25,pw:.4,maxH:.4}},{id:"tank",code:"KJ022",name:"男士背心",area:"26*20",wear:"a plain {color} sleeveless crew-neck tank top (vest), athletic fit, bare shoulders and arms",sides:["front","back"],front:{py:.4,pw:.34,maxH:.32},back:{py:.25,pw:.4,maxH:.4}},{id:"ls-fade",code:"D228",name:"男士渐变长袖T恤",area:"35*55",wear:"a long-sleeve crew-neck athletic T-shirt in {color} that fades smoothly from solid {color} at the shoulders and sleeves into a much lighter tint of the same colour at the hem, with small reflective strips on the shoulders",sides:["front","back"],front:{py:.36,pw:.4,maxH:.46},back:{py:.22,pw:.44,maxH:.5}},{id:"tee-2s",code:"DII",name:"男士短袖T恤（双面）",area:"26*20",wear:"a plain {color} short-sleeve crew-neck athletic T-shirt, regular fit",sides:["front","back"],front:{py:.42,pw:.3,maxH:.3},back:{py:.25,pw:.4,maxH:.4},dual:{back:{px:.5,py:.24,pw:.5,maxH:.4},front:{px:.42,py:.38,pw:.2,maxH:.14},crop:.2}},{id:"tee-washed",code:"",name:"男士水洗T恤",area:"",wear:"a vintage acid-washed heavy cotton short-sleeve crew-neck T-shirt in faded {color}, relaxed regular fit, ribbed crew neck, mottled stone-washed texture with soft faded patches and slightly distressed hem",sides:["front","back"],front:{py:.4,pw:.34,maxH:.34},back:{py:.24,pw:.44,maxH:.44}},{id:"tee-wash",code:"红标",name:"红标复古水洗落肩短袖T恤",area:"正面53*59 背面53*70.5",wear:"an oversized vintage acid-washed heavy cotton short-sleeve T-shirt in faded {color}, boxy fit with dropped shoulders, thick ribbed crew neck, slightly distressed washed texture",sides:["front","back"],front:{py:.34,pw:.5,maxH:.44},back:{py:.2,pw:.5,maxH:.5}},{id:"puffer",code:"",name:"连帽棉服",area:"",wear:"a {color} short hip-length hooded puffer jacket with wide horizontal channel-quilted padded panels, stand-up collar, detachable hood resting up behind the neck, full-length zipper completely closed up to the chin and covered by a snap-button storm flap, slanted welt hand pockets at the hips, elasticated cuffs, worn over a thin white ribbed-knit inner top whose cuffs show at the wrists",zipped:!0,px:.6,sides:["front"],front:{py:.4,pw:.26,maxH:.2},back:{py:.25,pw:.3,maxH:.3}},{id:"vest",code:"",name:"五色棉服",area:"",wear:"a {color} lightweight sleeveless puffer vest (padded gilet) with horizontal channel quilting, stand-up collar, full-length front zipper completely closed up to the chin, piping trim along the armholes, hip length, worn over a long-sleeve dark brown ribbed-knit turtleneck sweater",zipped:!0,px:.6,sides:["front"],front:{py:.42,pw:.22,maxH:.14},back:{py:.25,pw:.3,maxH:.3}}],n=globalThis,o=()=>n.__podCustomGarments??={version:0,list:[]};function s(e){return{id:e.id,code:"",name:e.name,area:"",wear:e.wear||`a plain {color} ${e.name}`,sides:e.sides.length?e.sides:["front","back"],front:{py:.4,pw:.34,maxH:.34},back:{py:.25,pw:.42,maxH:.42},dual:e.dual?{back:{px:.5,py:.24,pw:.5,maxH:.4},front:{px:.42,py:.38,pw:.2,maxH:.14},crop:.2}:void 0,custom:!0}}let d=[...i],l=-1;function c(){let{version:e,list:t}=o();l!==e&&(l=e,d.length=i.length,d.push(...t.filter(e=>!i.some(t=>t.id===e.id)).map(s)))}function L(e){let t=o();JSON.stringify(t.list)!==JSON.stringify(e)&&(t.list=e,t.version++),c()}c();let N=[{name:"黑色",en:"pure black",hex:"#111111",dark:!0},{name:"白色",en:"pure white",hex:"#fafafa",dark:!1},{name:"紫色",en:"purple",hex:"#7e57c2",dark:!0},{name:"蓝色",en:"royal blue",hex:"#2f6fdb",dark:!0},{name:"藏青色",en:"navy blue",hex:"#1b2a4a",dark:!0},{name:"绿色",en:"forest green",hex:"#2e7d4f",dark:!0},{name:"橙色",en:"bright orange",hex:"#f28c28",dark:!1},{name:"灰色",en:"medium heather grey",hex:"#9a9da2",dark:!1},{name:"深灰色",en:"dark charcoal grey",hex:"#4a4d52",dark:!0},{name:"雾霾蓝",en:"muted dusty haze blue (grey-blue)",hex:"#8fa6b8",dark:!1},{name:"卡其色",en:"khaki beige",hex:"#c3b091",dark:!1},{name:"红色",en:"classic red",hex:"#c62828",dark:!0},{name:"粉色",en:"soft pink",hex:"#f4a7b9",dark:!1}],p=N.map(e=>e.name),u=e=>"white"===e?"白色":"黑色";e.s(["T",0,p,"Z",0,"tee","U",0,d,"g",0,function(e){return N.find(t=>t.name===e)??N[0]},"N",0,function(){return o().list},"H",0,function(e){return c(),d.find(t=>t.id===e)??d[0]},"d",0,function(e){return(c(),d).some(t=>t.id===e)},"s",0,function(e){return e.color&&p.includes(e.color)?e.color:u(e.tone)},"w",0,L,"x",0,u],55377);let h=globalThis;function _(){if(!h.__podDb){let e=function(){try{T.default.mkdirSync((0,E.L)(),{recursive:!0})}catch{}T.default.mkdirSync(r._,{recursive:!0});let e=new t.DatabaseSync(r.y);for(let t of(e.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      site TEXT NOT NULL DEFAULT 'other',
      lang TEXT NOT NULL DEFAULT '英文',
      source_url TEXT UNIQUE,
      original_title TEXT NOT NULL DEFAULT '',
      original_image TEXT,
      print_image TEXT,
      print_tone TEXT,
      cut_status TEXT NOT NULL DEFAULT 'pending',
      cut_error TEXT,
      cut_by TEXT,
      cut_seconds REAL,
      model_image TEXT,
      model_id INTEGER,
      design_desc TEXT,
      new_title TEXT,
      new_title_zh TEXT,
      title_lang TEXT,
      pipeline_error TEXT,
      created_by TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS blank_models (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tone TEXT NOT NULL,
      image TEXT NOT NULL,
      px REAL NOT NULL DEFAULT 0.5,
      py REAL NOT NULL DEFAULT 0.36,
      pw REAL NOT NULL DEFAULT 0.34,
      uses INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS devices (
      name TEXT PRIMARY KEY,
      role TEXT NOT NULL DEFAULT 'sub',
      ip TEXT,
      last_seen TEXT NOT NULL,
      done_count INTEGER NOT NULL DEFAULT 0,
      current_job INTEGER
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS licenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE,
      note TEXT NOT NULL DEFAULT '',
      max_devices INTEGER NOT NULL DEFAULT 1,
      expires_at TEXT,
      revoked INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS license_devices (
      license_id INTEGER NOT NULL,
      machine_id TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      first_seen TEXT NOT NULL,
      last_seen TEXT NOT NULL,
      PRIMARY KEY (license_id, machine_id)
    );
    CREATE TABLE IF NOT EXISTS collector_cmds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      device TEXT NOT NULL,
      cmd TEXT NOT NULL,
      created_at TEXT NOT NULL,
      taken_at TEXT
    );
    CREATE TABLE IF NOT EXISTS collector_status (
      device TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `),["name TEXT NOT NULL DEFAULT ''","note TEXT NOT NULL DEFAULT ''","enabled INTEGER NOT NULL DEFAULT 1","source TEXT NOT NULL DEFAULT 'ai'","side TEXT NOT NULL DEFAULT 'front'"]))try{e.exec(`ALTER TABLE blank_models ADD COLUMN ${t}`)}catch{}e.exec("UPDATE blank_models SET py = 0.42, pw = 0.32 WHERE side = 'front' AND py = 0.36 AND pw = 0.34");try{e.exec("ALTER TABLE products ADD COLUMN gallery_first_at TEXT")}catch{}try{e.exec("ALTER TABLE products ADD COLUMN gallery_no INTEGER")}catch{}try{e.exec("ALTER TABLE products ADD COLUMN keywords TEXT")}catch{}try{e.exec("ALTER TABLE products ADD COLUMN print_side TEXT")}catch{}try{e.exec("ALTER TABLE products ADD COLUMN model_images TEXT")}catch{}for(let t of["garment TEXT NOT NULL DEFAULT 'tee'","color TEXT NOT NULL DEFAULT ''","dpx REAL","dpy REAL","dpw REAL"])try{e.exec(`ALTER TABLE blank_models ADD COLUMN ${t}`)}catch{}e.exec("CREATE TABLE IF NOT EXISTS print_resolution (product_id INTEGER PRIMARY KEY, image TEXT NOT NULL, width INTEGER, height INTEGER, effective_width INTEGER, error TEXT, checked_at TEXT NOT NULL)"),e.exec("CREATE TABLE IF NOT EXISTS product_variant_titles (product_id INTEGER NOT NULL, garment TEXT NOT NULL, color_scope TEXT NOT NULL, title TEXT NOT NULL, title_zh TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL, PRIMARY KEY(product_id, garment, color_scope))");try{e.exec("ALTER TABLE product_variant_titles ADD COLUMN keywords TEXT")}catch{}try{e.exec("ALTER TABLE product_variant_titles ADD COLUMN design_desc TEXT")}catch{}for(let t of(e.exec("CREATE TABLE IF NOT EXISTS garment_profiles (garment TEXT PRIMARY KEY, name TEXT NOT NULL DEFAULT '', attributes TEXT NOT NULL DEFAULT '{}', updated_at TEXT NOT NULL)"),e.exec("CREATE TABLE IF NOT EXISTS title_history (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id INTEGER NOT NULL, garment TEXT NOT NULL, color_scope TEXT NOT NULL, title TEXT NOT NULL, title_zh TEXT NOT NULL DEFAULT '', keywords TEXT, saved_at TEXT NOT NULL)"),e.exec("CREATE TABLE IF NOT EXISTS garment_export_codes (garment TEXT PRIMARY KEY, code INTEGER NOT NULL UNIQUE)"),e.exec("CREATE TABLE IF NOT EXISTS title_design_cache (image_hash TEXT PRIMARY KEY, design TEXT NOT NULL, updated_at TEXT NOT NULL)"),e.exec(`CREATE TABLE IF NOT EXISTS image_reviews (
    product_id INTEGER NOT NULL, variant TEXT NOT NULL, image TEXT NOT NULL,
    status TEXT NOT NULL, updated_at TEXT NOT NULL,
    PRIMARY KEY(product_id, variant)
  )`),e.exec(`CREATE TABLE IF NOT EXISTS image_origins (
    image TEXT PRIMARY KEY, source TEXT NOT NULL, model_ids TEXT,
    created_at TEXT NOT NULL
  )`),e.prepare("SELECT 1 FROM pragma_table_info('blank_models') WHERE name='title_attributes'").get()||e.exec("ALTER TABLE blank_models ADD COLUMN title_attributes TEXT"),e.exec(`CREATE TRIGGER IF NOT EXISTS save_previous_title BEFORE UPDATE OF new_title ON products
    WHEN trim(COALESCE(OLD.new_title,''))!='' AND OLD.new_title IS NOT NEW.new_title
    BEGIN INSERT INTO title_history(product_id,garment,color_scope,title,title_zh,keywords,saved_at)
    VALUES(OLD.id,'__general__','*',OLD.new_title,COALESCE(OLD.new_title_zh,''),OLD.keywords,datetime('now')); END`),e.exec("CREATE TABLE IF NOT EXISTS product_reviews (product_id INTEGER PRIMARY KEY, status TEXT NOT NULL)"),e.exec("CREATE TABLE IF NOT EXISTS public_urls (hash TEXT PRIMARY KEY, url TEXT NOT NULL)"),["ALTER TABLE products ADD COLUMN qualified INTEGER NOT NULL DEFAULT 0","ALTER TABLE products ADD COLUMN image_hash TEXT","ALTER TABLE products ADD COLUMN print_imported_at TEXT","ALTER TABLE products ADD COLUMN trashed_at TEXT","ALTER TABLE products ADD COLUMN purged_at TEXT","ALTER TABLE inbox ADD COLUMN image_hash TEXT","ALTER TABLE blank_models ADD COLUMN hash TEXT"]))try{e.exec(t)}catch{}try{e.exec("ALTER TABLE products ADD COLUMN target_models TEXT")}catch{}return e.exec(`
    CREATE TABLE IF NOT EXISTS inbox (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      site TEXT NOT NULL DEFAULT 'other',
      lang TEXT NOT NULL DEFAULT '英文',
      source_url TEXT UNIQUE,
      original_title TEXT NOT NULL DEFAULT '',
      original_image TEXT,
      created_by TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_products_status ON products (cut_status, id);
    CREATE INDEX IF NOT EXISTS idx_inbox_created ON inbox (id);
    -- 图片搜同款用的「记忆指纹」：每个商品的印花和原主图各存一份粗指纹（16x16）和细指纹（32x32），
    -- *_src 记录算指纹时用的图片路径，路径变了（重新抠图）就会自动重算。
    CREATE TABLE IF NOT EXISTS print_fp (
      product_id INTEGER PRIMARY KEY,
      ink_src TEXT,
      ink_ratio REAL,
      ink_coarse BLOB,
      ink_fine BLOB,
      photo_src TEXT,
      photo_ratio REAL,
      photo_coarse BLOB,
      photo_fine BLOB
    );
  `),e}();h.__podDb=e;try{let t=e.prepare("SELECT value FROM settings WHERE key = 'customGarments'").get();t&&L(JSON.parse(t.value))}catch{}}return h.__podDb}let A=()=>new Date().toISOString();function O(e,t=""){let T=_().prepare("SELECT value FROM settings WHERE key = ?").get(e);return T?.value??t}function m(e,t){_().prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value").run(e,t)}function R(e){return e&&Number.isSafeInteger(e)&&e>0&&e<=1e5?e:2362}function U(e){return e.only?e.only.filter(e=>Number.isInteger(e)&&e>0):null}function I(e){let t=[e.trashed?"trashed_at IS NOT NULL AND purged_at IS NULL":"trashed_at IS NULL"],T=[],a=U(e);a&&t.push(a.length?`id IN (${a.join(",")})`:"0");let r=(e.q??"").trim();if(r){let e=r.match(/^#?(\d+)$/);e?(t.push("COALESCE(gallery_no,id) = ?"),T.push(Number(e[1]))):(t.push("(original_title LIKE ? OR new_title LIKE ?)"),T.push(`%${r}%`,`%${r}%`))}"nomodel"===e.status?t.push("cut_status = 'done' AND model_image IS NULL"):("pending"===e.status||"cutting"===e.status||"done"===e.status||"failed"===e.status)&&(t.push("cut_status = ?"),T.push(e.status));let E=e.resolution;if("low"===E||"high"===E?t.push(`EXISTS (SELECT 1 FROM print_resolution r WHERE r.product_id=products.id AND r.image=products.print_image AND r.error IS NULL AND r.effective_width ${"low"===E?"<":">="} ${R(e.minWidth)})`):"failed"===E?t.push("EXISTS (SELECT 1 FROM print_resolution r WHERE r.product_id=products.id AND r.image=products.print_image AND r.error IS NOT NULL)"):"unscanned"===E&&t.push("print_image IS NOT NULL AND NOT EXISTS (SELECT 1 FROM print_resolution r WHERE r.product_id=products.id AND r.image=products.print_image)"),(e.cardMin!=null||e.cardMax!=null)&&(t.push("COALESCE(NULLIF(gallery_no,0),id) BETWEEN ? AND ?"),T.push(Number(e.cardMin),Number(e.cardMax))),e.hasPrint&&t.push("print_image IS NOT NULL"),("black"===e.tone||"white"===e.tone)&&(t.push("print_tone = ?"),T.push(e.tone)),e.printFrom||e.printUntil){let a="COALESCE(gallery_first_at,NULLIF(print_imported_at, ''), created_at)";t.push("print_image IS NOT NULL"),e.printFrom&&(t.push(`${a} >= ?`),T.push(e.printFrom)),e.printUntil&&(t.push(`${a} < ?`),T.push(e.printUntil))}let i=(e.tryon??"").trim();if("any"===i)t.push("model_image IS NOT NULL");else if(i){let[e,a]=i.split(":"),r=e?a?`%"${e}:${a}"%`:`%"${e}:%`:`%:${a}"%`,E=[];e&&E.push("garment = ?"),a&&E.push("color = ?");let n=[e,a].filter(Boolean);t.push(`(model_images LIKE ? OR model_id IN (SELECT id FROM blank_models WHERE ${E.join(" AND ")}))`),T.push(r,...n)}return{clause:t.length?`WHERE ${t.join(" AND ")}`:"",args:T}}e.s(["r",0,_,"p",0,function(){let e=O("accessKey");return e||m("accessKey",e=a.default.randomBytes(8).toString("hex")),e},"q",0,function(e){return _().prepare("SELECT * FROM products WHERE id = ? AND trashed_at IS NULL").get(e)},"u",0,O,"e",0,function(){return{autoCut:"1"===O("autoCut","1"),autoTitle:"1"===O("autoTitle","1"),autoModel:"1"===O("autoModel","1"),langMode:"fixed"===O("langMode","site")?"fixed":"site",fixedLang:O("fixedLang","英文"),ingestTarget:"library"===O("ingestTarget","inbox")?"library":"inbox"}},"L",0,function(){return _().prepare("SELECT * FROM blank_models ORDER BY id DESC").all()},"s",0,function(){return _().prepare("SELECT * FROM devices ORDER BY last_seen DESC").all()},"T",0,function(){return _().prepare("SELECT * FROM products WHERE trashed_at IS NULL ORDER BY id DESC").all()},"t",0,R,"l",0,A,"b",0,function(){return _().prepare("SELECT COUNT(*) AS total, COALESCE(SUM(cut_status = 'pending'), 0) AS pending, COALESCE(SUM(cut_status = 'failed'), 0) AS failed FROM products WHERE trashed_at IS NULL").get()},"v",0,function(e={}){let{clause:t,args:T}=I(e);return _().prepare(`SELECT id FROM products ${t} ORDER BY id DESC`).all(...T).map(e=>e.id)},"w",0,function(e){let{clause:t,args:T}=I(e),a=Math.min(200,Math.max(1,Math.floor(e.size??24))),r=Math.max(1,Math.floor(e.page??1)),E=_().prepare(`SELECT COUNT(*) AS n FROM products ${t}`).get(...T).n,i=U(e),n=e.trashed?"trashed_at DESC, id DESC":i?.length?`CASE id ${i.map((e,t)=>`WHEN ${e} THEN ${t}`).join(" ")} END`:"id DESC";return{rows:_().prepare(`SELECT * FROM products ${t} ORDER BY ${n} LIMIT ? OFFSET ?`).all(...T,a,(r-1)*a),total:E}},"F",0,m,"M",0,function(e,t,T="sub",a=null){_().prepare(`INSERT INTO devices (name, role, ip, last_seen, current_job) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(name) DO UPDATE SET ip = excluded.ip, last_seen = excluded.last_seen, current_job = excluded.current_job`).run(e,T,t,A(),a)},"Q",0,function(e,t){let T=Object.keys(t).filter(e=>void 0!==t[e]);if(!T.length)return;let a=T.map(e=>`${e} = ?`).join(", "),r=T.map(e=>t[e]);_().prepare(`UPDATE products SET ${a}, updated_at = ? WHERE id = ?`).run(...r,A(),e)}],62294)}];

//# sourceMappingURL=lib_db_ts_1ttuckbd3em8v._.js.map