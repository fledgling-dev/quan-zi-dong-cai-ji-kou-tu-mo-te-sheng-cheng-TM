module.exports=[54799,(e,r,t)=>{r.exports=e.x("crypto",()=>require("crypto"))},70406,(e,r,t)=>{r.exports=e.x("next/dist/compiled/@opentelemetry/api",()=>require("next/dist/compiled/@opentelemetry/api"))},18622,(e,r,t)=>{r.exports=e.x("next/dist/compiled/next-server/app-page-turbo.runtime.prod.js",()=>require("next/dist/compiled/next-server/app-page-turbo.runtime.prod.js"))},56704,(e,r,t)=>{r.exports=e.x("next/dist/server/app-render/work-async-storage.external.js",()=>require("next/dist/server/app-render/work-async-storage.external.js"))},32319,(e,r,t)=>{r.exports=e.x("next/dist/server/app-render/work-unit-async-storage.external.js",()=>require("next/dist/server/app-render/work-unit-async-storage.external.js"))},59043,(e,r,t)=>{r.exports=e.x("next/dist/server/runtime-reacts.external.js",()=>require("next/dist/server/runtime-reacts.external.js"))},93695,(e,r,t)=>{r.exports=e.x("next/dist/shared/lib/no-fallback-error.external.js",()=>require("next/dist/shared/lib/no-fallback-error.external.js"))},66680,(e,r,t)=>{r.exports=e.x("node:crypto",()=>require("node:crypto"))},81111,(e,r,t)=>{r.exports=e.x("node:stream",()=>require("node:stream"))},14747,(e,r,t)=>{r.exports=e.x("path",()=>require("path"))},20050,e=>e.a(async(r,t)=>{try{var a=await e.y("pg-ad45e98bb7b7a165");e.n(a),t()}catch(e){t(e)}},!0),70967,e=>e.a(async(r,t)=>{try{var a=e.i(66680),s=e.i(20050),T=r([s]);[s]=T.then?(await T)():T;let p=globalThis;function n(){if(!process.env.DATABASE_URL)throw Error("云端数据库未连接：缺少 DATABASE_URL（请在 v0 里连接 Neon）");return p.__podPg||(p.__podPg=new s.Pool({connectionString:process.env.DATABASE_URL,max:3})),p.__podPg}async function i(){let e=n();await e.query(`CREATE TABLE IF NOT EXISTS licenses (
    id SERIAL PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    note TEXT NOT NULL DEFAULT '',
    max_devices INTEGER NOT NULL DEFAULT 1,
    expires_at TIMESTAMPTZ,
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`),await e.query(`CREATE TABLE IF NOT EXISTS license_devices (
    license_id INTEGER NOT NULL,
    machine_id TEXT NOT NULL,
    label TEXT NOT NULL DEFAULT '',
    first_seen TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_seen TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (license_id, machine_id)
  )`),await e.query(`CREATE TABLE IF NOT EXISTS public_images (
    hash TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    data BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`),await e.query("CREATE SEQUENCE IF NOT EXISTS shared_products_rev"),await e.query(`CREATE TABLE IF NOT EXISTS shared_products (
    key TEXT PRIMARY KEY,
    rev BIGINT NOT NULL DEFAULT nextval('shared_products_rev'),
    data JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`),await e.query("CREATE INDEX IF NOT EXISTS shared_products_rev_idx ON shared_products (rev)"),await e.query(`CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`)}async function o(){return p.__podPgReady||(p.__podPgReady=i().catch(e=>{throw p.__podPgReady=void 0,e})),await p.__podPgReady,n()}async function E(e){let r=await o(),t=await r.query("SELECT value FROM app_settings WHERE key = $1",[e]);return t.rows[0]?.value??null}async function d(){let e=process.env.HOST_KEY;if(e)return e;let r=await E("accessKey");if(r)return r;let t=a.default.randomBytes(8).toString("hex"),s=await o();return await s.query("INSERT INTO app_settings (key, value) VALUES ('accessKey', $1) ON CONFLICT (key) DO NOTHING",[t]),await E("accessKey")??t}e.s(["j",0,d,"Y",0,o]),t()}catch(e){t(e)}},!1)];

//# sourceMappingURL=%5Broot-of-the-server%5D__0j_knid5krthw._.js.map