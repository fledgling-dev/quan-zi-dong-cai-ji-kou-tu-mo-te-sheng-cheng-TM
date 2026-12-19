module.exports=[20050,e=>e.a(async(a,T)=>{try{var i=await e.y("pg-ad45e98bb7b7a165");e.n(i),T()}catch(e){T(e)}},!0),79573,e=>e.a(async(a,T)=>{try{e.i(66680);var i=e.i(70967),t=a([i]);async function r(e,a,T=""){if(!e||e.length>64||!/^[a-f0-9]{32,128}$/i.test(a))return{ok:!1,reason:"bad_request"};let t=await (0,i.Y)(),n=(await t.query("SELECT id, note, max_devices, expires_at, revoked FROM licenses WHERE code = $1",[e])).rows[0];if(!n)return{ok:!1,reason:"invalid"};if(n.revoked)return{ok:!1,reason:"revoked"};if(n.expires_at&&n.expires_at.getTime()<Date.now())return{ok:!1,reason:"expired"};if(!(await t.query("UPDATE license_devices SET last_seen = now() WHERE license_id = $1 AND machine_id = $2",[n.id,a])).rowCount){let{rows:e}=await t.query("SELECT COUNT(*) AS n FROM license_devices WHERE license_id = $1",[n.id]);if(Number(e[0].n)>=n.max_devices)return{ok:!1,reason:"device_limit"};await t.query("INSERT INTO license_devices (license_id, machine_id, label) VALUES ($1, $2, $3) ON CONFLICT (license_id, machine_id) DO NOTHING",[n.id,a,T.slice(0,60)])}return{ok:!0,licenseId:n.id,holder:n.note,expiresAt:n.expires_at?n.expires_at.toISOString():null}}[i]=t.then?(await t)():t,e.s(["f",0,r]),T()}catch(e){T(e)}},!1),70967,e=>e.a(async(a,T)=>{try{var i=e.i(66680),t=e.i(20050),r=a([t]);[t]=r.then?(await r)():r;let o=globalThis;function n(){if(!process.env.DATABASE_URL)throw Error("云端数据库未连接：缺少 DATABASE_URL（请在 v0 里连接 Neon）");return o.__podPg||(o.__podPg=new t.Pool({connectionString:process.env.DATABASE_URL,max:3})),o.__podPg}async function E(){let e=n();await e.query(`CREATE TABLE IF NOT EXISTS licenses (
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
  )`)}async function s(){return o.__podPgReady||(o.__podPgReady=E().catch(e=>{throw o.__podPgReady=void 0,e})),await o.__podPgReady,n()}async function c(e){let a=await s(),T=await a.query("SELECT value FROM app_settings WHERE key = $1",[e]);return T.rows[0]?.value??null}async function d(){let e=process.env.HOST_KEY;if(e)return e;let a=await c("accessKey");if(a)return a;let T=i.default.randomBytes(8).toString("hex"),t=await s();return await t.query("INSERT INTO app_settings (key, value) VALUES ('accessKey', $1) ON CONFLICT (key) DO NOTHING",[T]),await c("accessKey")??T}e.s(["j",0,d,"Y",0,s]),T()}catch(e){T(e)}},!1)];

//# sourceMappingURL=%5Broot-of-the-server%5D__1qcllt4kz_pu7._.js.map