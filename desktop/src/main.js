const { PRINT_URL, PRINT_WORLD, isPrintPage } = require('./lingtu-print.js')
const { app, BrowserWindow, ipcMain, session, Notification, Menu, dialog, net, safeStorage, shell, screen } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const os = require('node:os')
const crypto = require('node:crypto')
const { spawn, spawnSync } = require('node:child_process')
// Mutable copy: a newer script downloaded at runtime replaces code/version without reinstalling the app.
const collector = { ...require('./generated/collector.json') }
const { LINGTU_NAME, manifestOf, downloadLingtu, pickLingtu } = require('./lingtu.js')
const BUNDLED_SCRIPT_VERSION = collector.version

// Used when a build was made without LICENSE_SERVER, which left clients with no server to verify keys or fetch scripts from.
const DEFAULT_LICENSE_SERVER = 'https://quan-zi-dong-cai-ji-kou-tu-mo-te-sh.vercel.app'
// Several candidates so a single protected or renamed domain cannot lock every client out.
const LICENSE_SERVERS = [
  ...new Set(
    [process.env.TM_LICENSE_SERVER, collector.licenseServer, DEFAULT_LICENSE_SERVER]
      .filter(Boolean)
      .map((u) => String(u).replace(/\/+$/, '')),
  ),
]
const RECHECK_MS = 10 * 60 * 1000
// Tolerate this long without reaching the server before forcing a lock (network blips, server maintenance).
const OFFLINE_GRACE_MS = 6 * 60 * 60 * 1000
const MAX_ATTEMPTS = 5
const PARTITION = 'persist:collector'
const MATCHERS = collector.matches.map((r) => new RegExp(r))

let hostKey = ''
// Set once the bundled host server is running; the collector then talks to it instead of the license server.
let localHost = null
let hostProc = null
let hostError = ''
let hostWin = null
let unlocked = false
let attempts = 0
let lockWin = null
let launcherWin = null
const tokens = new Map()
const menuCommands = new Map()

// Keep the pre-rename data folder so saved keys, settings, logins and the dedupe DB survive the MT采集器 rename.
app.setPath('userData', path.join(app.getPath('appData'), '爆款图案采集器'))

// Without the guard a second copy still ran whenReady and flashed its own lock window before quitting.
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) app.quit()

app.userAgentFallback = app.userAgentFallback
  .split(' ')
  .filter((t) => !/^(Electron|tm-collector|爆款图案采集器|MT采集器)\//i.test(t))
  .join(' ')

const dataFile = () => path.join(app.getPath('userData'), 'gm-values.json')
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json')
function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    return {}
  }
}
let values = {}
let saveTimer = null
function saveValues() {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    fs.writeFileSync(dataFile() + '.tmp', JSON.stringify(values))
    fs.renameSync(dataFile() + '.tmp', dataFile())
  }, 300)
}
function flushValues() {
  if (!saveTimer) return
  clearTimeout(saveTimer)
  fs.writeFileSync(dataFile(), JSON.stringify(values))
}

function machineId() {
  const macs = Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i && !i.internal && i.mac && i.mac !== '00:00:00:00:00:00')
    .map((i) => i.mac)
    .sort()
  return crypto
    .createHash('sha256')
    .update([os.hostname(), os.userInfo().username, os.platform(), os.arch(), macs[0] || ''].join('|'))
    .digest('hex')
}

const REASONS = {
  invalid: '密钥不存在',
  revoked: '账号已停用',
  expired: '账号已过期',
  device_limit: '账号绑定的电脑数已满，请联系管理员',
  bad_request: '请求无效',
}

// 用户手动填的授权服务器地址排在最前面；默认的 vercel.app 域名在部分网络下打不开，换成自己的域名就能解决。
function customServer() {
  const url = String(readJson(settingsFile()).licenseServer || '').trim().replace(/\/+$/, '')
  return /^https?:\/\/[^\s]+$/i.test(url) ? url : ''
}

function serverList() {
  return [...new Set([customServer(), ...LICENSE_SERVERS].filter(Boolean))]
}

const NET_HINTS = {
  ENOTFOUND: '域名解析失败，当前网络无法解析授权服务器域名',
  EAI_AGAIN: '域名解析失败，当前网络无法解析授权服务器域名',
  ECONNREFUSED: '连接被拒绝，可能被防火墙或代理拦截',
  ECONNRESET: '连接被中断，可能被防火墙、杀毒软件或网络拦截',
  ETIMEDOUT: '连接超时',
  UND_ERR_CONNECT_TIMEOUT: '连接超时',
  CERT_HAS_EXPIRED: '证书错误，请检查电脑时间是否正确',
  ERR_CERT_DATE_INVALID: '证书错误，请检查电脑时间是否正确',
  ERR_NAME_NOT_RESOLVED: '域名解析失败，当前网络无法解析授权服务器域名',
  ERR_CONNECTION_TIMED_OUT: '连接超时',
  ERR_CONNECTION_RESET: '连接被中断，可能被防火墙、杀毒软件或网络拦截',
  ERR_CONNECTION_CLOSED: '连接被关闭，可能被防火墙或网络拦截',
  ERR_CONNECTION_REFUSED: '连接被拒绝，可能被防火墙或代理拦截',
  ERR_PROXY_CONNECTION_FAILED: '代理连接失败，请检查系统代理设置',
  ERR_TUNNEL_CONNECTION_FAILED: '代理连接失败，请检查系统代理设置',
  ERR_INTERNET_DISCONNECTED: '电脑没有联网',
  ERR_CERT_AUTHORITY_INVALID: '证书校验失败，杀毒软件或代理可能在拦截 HTTPS',
}

function describeFailure(err) {
  if (err && err.name === 'AbortError') return '请求超过 15 秒没有响应，当前网络可能访问不了该服务器'
  const text = String((err && (err.cause?.code || err.code || err.message)) || '')
  const code = Object.keys(NET_HINTS).find((k) => text.includes(k))
  return code ? `${code}：${NET_HINTS[code]}` : text.slice(0, 120) || '未知网络错误'
}

async function verifyOnline(key) {
  let last = { ok: false, offline: true, detail: '' }
  const tried = []
  for (const server of (key.startsWith('acct_') ? serverList().slice(0, 1) : serverList())) {
    last = await verifyAt(server, key)
    if (!last.offline) return last
    tried.push(`${server.replace(/^https?:\/\//, '')} → ${last.detail}`)
  }
  return { ...last, detail: tried.join('\n') }
}

async function verifyAt(server, key, credentials) {
  try {
    const url = new URL(server)
    if ((credentials || key.startsWith('acct_')) && url.protocol !== 'https:' && !['localhost','127.0.0.1','[::1]'].includes(url.hostname)) {
      return {ok:false, offline:true, detail:'账号服务器需要 HTTPS'}
    }
    const res = await fetchPreferVpn(server + (credentials ? '/api/account/login' : '/api/license/verify'), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...(credentials || {key:String(key ?? '').trim()}), machineId: machineId(), version: collector.version }),
    })
    const data = await res.json().catch(() => ({}))
    if (data.ok) {
      if (data.hostKey) hostKey = String(data.hostKey)
      return { ok: true, token: data.token, holder: data.holder, expiresAt: data.expiresAt }
    }
    if (res.status === 403 || res.status === 400 || res.status === 429) return { ok: false, reason: data.reason || 'invalid' }
    return { ok: false, offline: true, detail: `服务器返回 HTTP ${res.status}${data.error ? '：' + data.error : ''}` }
  } catch (err) {
    const direct = describeFailure(err)
    return { ok: false, offline: true, detail: err && err.vpnDetail ? `${err.vpnDetail}；直连 → ${direct}` : direct }
  }
}

function rememberKey(key) {
  const settings = readJson(settingsFile())
  if (key && safeStorage.isEncryptionAvailable()) {
    settings.license = safeStorage.encryptString(key).toString('base64')
  } else {
    delete settings.license
  }
  fs.writeFileSync(settingsFile(), JSON.stringify(settings))
}

function recalledKey() {
  const enc = readJson(settingsFile()).license
  if (!enc || !safeStorage.isEncryptionAvailable()) return ''
  try {
    return safeStorage.decryptString(Buffer.from(enc, 'base64'))
  } catch {
    return ''
  }
}

// The key prompt at launch and the periodic online re-verification. Set to false to let the app start without a key.
const LICENSE_REQUIRED = true

let activeKey = ''
let lastVerifiedAt = 0
let recheckTimer = null

function lockOut(message) {
  clearInterval(recheckTimer)
  unlocked = false
  rememberKey('')
  for (const w of BrowserWindow.getAllWindows()) w.destroy()
  dialog.showMessageBoxSync({ type: 'warning', title: '授权已失效', message, detail: '程序即将退出。' })
  app.quit()
}

function localAccountsEnabled() {
  return app.isPackaged && fs.existsSync(path.join(process.resourcesPath, 'local-accounts.enabled'))
}

const localSessionNonce = crypto.randomBytes(32).toString('hex')
let localAdminSession = null
let accountWindow = null

function checkLocalAccount(username, password) {
  if (typeof username !== 'string' || typeof password !== 'string' || password.length > 128) return false
  const { DatabaseSync } = require('node:sqlite')
  const db = new DatabaseSync(path.join(app.getPath('userData'), 'pod-data', 'local-accounts.db'), {readOnly:true})
  try {
    const account = db.prepare('SELECT password_hash,secret FROM accounts WHERE username=?').get(username.trim().toLowerCase())
    const [salt,hash] = (account?.password_hash || ('0'.repeat(32)+':'+ '0'.repeat(128))).split(':')
    const valid = Boolean(account) && crypto.timingSafeEqual(Buffer.from(hash,'hex'),crypto.scryptSync(password,salt,64))
    if (valid && username.trim().toLowerCase() === 'admin') {
      localAdminSession = crypto.createHmac('sha256', account.secret).update(localSessionNonce).digest('hex')
    }
    return valid
  } finally { db.close() }
}

function startRecheck() {
  clearInterval(recheckTimer)
  if (!LICENSE_REQUIRED || localAccountsEnabled()) return
  recheckTimer = setInterval(async () => {
    const r = await verifyOnline(activeKey)
    if (r.ok) {
      lastVerifiedAt = Date.now()
    } else if (!r.offline) {
      lockOut((r.reason === 'invalid' ? '账号或密码错误' : r.reason === 'rate_limit' ? '登录太频繁，请稍后重试' : REASONS[r.reason]) || '账号登录失败')
    } else if (Date.now() - lastVerifiedAt > OFFLINE_GRACE_MS) {
      lockOut('长时间无法连接授权服务器，请检查网络后重新打开')
    }
  }, RECHECK_MS)
}

const HOST_PORT = 3210

function bundledHostDir() {
  return app.isPackaged ? path.join(process.resourcesPath, 'host') : path.join(__dirname, '..', 'host')
}

function hostBundled() {
  return fs.existsSync(path.join(bundledHostDir(), 'server.js'))
}

function freePort(preferred) {
  return new Promise((resolve) => {
    const attempt = (port) => {
      const srv = require('node:net').createServer()
      srv.once('error', () => (port === 0 ? resolve(0) : attempt(0)))
      srv.listen(port, '0.0.0.0', () => {
        const got = srv.address().port
        srv.close(() => resolve(got))
      })
    }
    attempt(preferred)
  })
}

function lanAddress() {
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) return i.address
  }
  return '127.0.0.1'
}

function gatewayKey() {
  const enc = readJson(settingsFile()).gatewayKey
  if (!enc || !safeStorage.isEncryptionAvailable()) return ''
  try {
    return safeStorage.decryptString(Buffer.from(enc, 'base64'))
  } catch {
    return ''
  }
}

function portOpen(port) {
  return new Promise((resolve) => {
    const sock = require('node:net').connect({ host: '127.0.0.1', port })
    const done = (ok) => {
      sock.destroy()
      resolve(ok)
    }
    sock.setTimeout(400, () => done(false))
    sock.once('connect', () => done(true))
    sock.once('error', () => done(false))
  })
}

// Only Google AI may use the VPN. The proxy is detected once, handed to the host/engine for Gemini calls only,
// and every other request (image hosting, licence, collecting shop pages, model download) stays on the local network.
const PROXY_ENV_KEY = /^(https?_proxy|all_proxy|no_proxy|node_use_env_proxy)$/i
const GOOGLE_HOSTS = ['generativelanguage.googleapis.com', 'aistudio.google.com']

function withoutProxyEnv(env) {
  const out = {}
  for (const key of Object.keys(env)) if (!PROXY_ENV_KEY.test(key)) out[key] = env[key]
  out.NO_PROXY = '*'
  out.no_proxy = '*'
  return out
}

function envProxy() {
  for (const key of ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy', 'ALL_PROXY', 'all_proxy']) {
    const v = String(process.env[key] || '').trim()
    if (/^https?:\/\//i.test(v)) return v
  }
  return ''
}

async function findProxy() {
  try {
    const rules = String(await session.defaultSession.resolveProxy('https://generativelanguage.googleapis.com'))
    for (const part of rules.split(';')) {
      const m = part.trim().match(/^(PROXY|HTTP|HTTPS)\s+(\S+)$/i)
      if (m) return (m[1].toUpperCase() === 'HTTPS' ? 'https://' : 'http://') + m[2]
    }
  } catch {}
  const fromEnv = envProxy()
  if (fromEnv) return fromEnv
  for (const port of [7890, 7897, 10809, 7899, 1080, 20171]) {
    if (await portOpen(port)) return 'http://127.0.0.1:' + port
  }
  return ''
}

let proxyPromise = null
// 没检测到时不缓存结果：用户可能是启动软件之后才打开的 VPN，下次登录要能重新检测。
function detectProxy() {
  if (!proxyPromise) {
    proxyPromise = findProxy()
      .catch(() => '')
      .then((found) => {
        if (!found) proxyPromise = null
        return found
      })
  }
  return proxyPromise
}

// 登录验证、脚本更新、版本检查：先走检测到的 VPN/代理，走不通再直连。每一次尝试各有独立的超时。
let vpnSession = null
let vpnSessionProxy = ''

async function vpnSessionFor(proxy) {
  if (!vpnSession) vpnSession = session.fromPartition('vpn-requests')
  if (vpnSessionProxy !== proxy) {
    await vpnSession.setProxy({ proxyRules: proxy })
    vpnSessionProxy = proxy
  }
  return vpnSession
}

async function fetchPreferVpn(url, opts = {}, timeoutMs = 15000) {
  const attempt = async (doFetch) => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    try {
      return await doFetch({ ...opts, signal: controller.signal })
    } finally {
      clearTimeout(timer)
    }
  }
  const proxy = await detectProxy().catch(() => '')
  let vpnDetail = ''
  if (proxy) {
    try {
      const ses = await vpnSessionFor(proxy)
      return await attempt((o) => ses.fetch(url, o))
    } catch (err) {
      vpnDetail = `VPN（${proxy.replace(/^https?:\/\//, '')}）→ ${describeFailure(err)}`
    }
  }
  try {
    return await attempt((o) => net.fetch(url, o))
  } catch (err) {
    err.vpnDetail = vpnDetail || '没有检测到正在运行的 VPN，请先打开 VPN 再试'
    throw err
  }
}

// Chromium (the console window and the collector browser) would otherwise send everything through the system proxy.
async function routeOnlyGoogleThroughProxy() {
  const proxy = await detectProxy()
  if (!proxy) return
  let target
  try {
    const u = new URL(proxy)
    target = (u.protocol === 'https:' ? 'HTTPS ' : 'PROXY ') + u.host
  } catch {
    return
  }
  const pac =
    'function FindProxyForURL(url, host) { var g = ' +
    JSON.stringify(GOOGLE_HOSTS) +
    '; for (var i = 0; i < g.length; i++) { if (host === g[i]) return ' +
    JSON.stringify(target) +
    '; } return "DIRECT"; }'
  const config = { mode: 'pac_script', pacScript: 'data:application/x-ns-proxy-autoconfig;base64,' + Buffer.from(pac).toString('base64') }
  await Promise.all([session.defaultSession.setProxy(config), session.fromPartition(PARTITION).setProxy(config)]).catch(() => {})
}

function saveGatewayKey(key) {
  const clean = String(key || '').trim()
  const settings = readJson(settingsFile())
  if (clean && safeStorage.isEncryptionAvailable()) settings.gatewayKey = safeStorage.encryptString(clean).toString('base64')
  else delete settings.gatewayKey
  fs.writeFileSync(settingsFile(), JSON.stringify(settings))
}

// Child output goes to userData/<name> (reset on each launch) so a host that fails to start can be diagnosed.
const openedLogs = new Map()
function logFd(name) {
  if (!openedLogs.has(name)) {
    try {
      openedLogs.set(name, fs.openSync(path.join(app.getPath('userData'), name), 'w'))
    } catch {
      openedLogs.set(name, 'ignore')
    }
  }
  return openedLogs.get(name)
}

function stopHost() {
  const proc = hostProc
  hostProc = null
  localHost = null
  if (proc && !proc.killed) proc.kill()
  stopEngine()
}

// The cutout engine is the Python sub machine (resources/engine): a PyInstaller engine.exe, or an embedded Python running app/sub_machine.py. It serves the "抠图工具" page and also takes queued jobs.
let engineProc = null
const ENGINE_PORT = 3211

function engineExe() {
  const dir = app.isPackaged ? path.join(process.resourcesPath, 'engine') : path.join(__dirname, '..', 'engine')
  const frozen = path.join(dir, 'engine.exe')
  if (fs.existsSync(frozen)) return { dir, exe: frozen, pre: [] }
  const py = path.join(dir, 'python', 'python.exe')
  const script = path.join(dir, 'app', 'sub_machine.py')
  return fs.existsSync(py) && fs.existsSync(script) ? { dir, exe: py, pre: [script] } : null
}

// cloudflared.exe powers "互联网共享"; it is bundled by scripts/fetch-cloudflared.mjs at build time.
function cloudflaredPath() {
  const exe = app.isPackaged
    ? path.join(process.resourcesPath, 'tunnel', 'cloudflared.exe')
    : path.join(__dirname, '..', 'tunnel', 'cloudflared.exe')
  return fs.existsSync(exe) ? exe : ''
}

function stopEngine() {
  const proc = engineProc
  engineProc = null
  if (proc && !proc.killed) proc.kill()
}

function startEngine(port, host) {
  const found = engineExe()
  if (!found || engineProc) return
  const proc = spawn(
    found.exe,
    [...found.pre, '--serve', String(port), '--host', host.url, '--key', host.key, '--name', '本机内置分机'],
    {
      cwd: found.dir,
      windowsHide: true,
      stdio: ['ignore', logFd('engine.log'), logFd('engine.log')],
      env: {
        ...withoutProxyEnv(process.env),
        POD_MODEL_DIR: path.join(app.getPath('userData'), 'pod-models'),
        POD_BUNDLED_MODEL_DIR: path.join(found.dir, 'models'),
      },
    },
  )
  engineProc = proc
  proc.on('exit', () => {
    if (engineProc === proc) engineProc = null
  })
}

// The host is the same Next.js app that runs on Vercel, started with Electron's own Node runtime so nothing else needs installing.
function hostLogTail() {
  try {
    const text = fs.readFileSync(path.join(app.getPath('userData'), 'host.log'), 'utf8').trim()
    return text.split(/\r?\n/).filter(Boolean).slice(-8).join(' / ').slice(-500)
  } catch {
    return ''
  }
}

let hostStarting = null
function startHost() {
  if (localHost) return Promise.resolve(localHost)
  if (!hostStarting) {
    hostStarting = startHostOnce()
      .catch((e) => {
        hostError = '主机启动出错：' + (e && e.message ? e.message : String(e))
        stopHost()
        return null
      })
      .finally(() => {
        hostStarting = null
      })
  }
  return hostStarting
}

// sharp's .node loads libvips-*.dll from its own folder. Next resolves it through a \\?\ path, and Windows does not search
// the module's folder for dependencies in that form ("The specified module could not be found"), so put the folder on PATH.
function nativeLibDirs(hostDir) {
  return [path.join(hostDir, 'node_modules'), path.join(hostDir, 'next-host', 'node_modules')]
    .map((root) => path.join(root, '@img', 'sharp-win32-x64', 'lib'))
    .filter((lib) => fs.existsSync(lib))
}

function withNativeLibPath(env, hostDir) {
  const dirs = nativeLibDirs(hostDir)
  if (!dirs.length) return env
  const key = Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'PATH'
  return { ...env, [key]: dirs.join(path.delimiter) + path.delimiter + (env[key] || '') }
}

// The executable's own folder is always part of the DLL search path, even when the process restricts the default directories
// (Electron does, and a DLL loaded through process.dlopen is released again when it is not a Node addon, so preloading cannot help).
// The installer already ships libvips next to the exe; this copies it there for builds that did not.
function ensureLibvipsBesideExe(hostDir) {
  const exeDir = path.dirname(process.execPath)
  for (const lib of nativeLibDirs(hostDir)) {
    let names = []
    try {
      names = fs.readdirSync(lib).filter((n) => /^libvips.*\.dll$/i.test(n))
    } catch {}
    for (const n of names) {
      const from = path.join(lib, n)
      const to = path.join(exeDir, n)
      try {
        if (fs.existsSync(to) && fs.statSync(to).size === fs.statSync(from).size) continue
        fs.copyFileSync(from, to)
      } catch {}
    }
  }
}

// Runs sharp's loader in the same environment as the host. When it fails, loads every DLL on its own and reports which one is the problem.
function probeSharp(hostDir, env) {
  const script = [
    "const fs = require('fs'), path = require('path')",
    'const roots = [path.join(process.cwd(), "next-host", "node_modules"), path.join(process.cwd(), "node_modules")]',
    'let dir = ""',
    'for (const r of roots) { try { const n = fs.readdirSync(r).find((d) => /^sharp(-|$)/.test(d)); if (n) { dir = path.join(r, n); break } } catch {} }',
    'if (!dir) { console.log("没有找到 sharp 目录"); process.exit(0) }',
    'try { require(dir); console.log("sharp 加载正常"); process.exit(0) } catch (e) { console.log("sharp 加载失败：" + String(e && e.message || e).split("\\n").slice(0, 2).join(" ")) }',
    'const exeDir = path.dirname(process.execPath)',
    'const lib = [path.join(process.cwd(), "node_modules"), path.join(process.cwd(), "next-host", "node_modules")].map((r) => path.join(r, "@img", "sharp-win32-x64", "lib")).find((p) => fs.existsSync(p))',
    'if (!lib) { console.log("；没有找到 @img/sharp-win32-x64/lib"); process.exit(0) }',
    'const out = []',
    'for (const n of fs.readdirSync(lib)) {',
    '  const f = path.join(lib, n); let size = 0; try { size = fs.statSync(f).size } catch {}',
    '  let res = "可加载"',
    '  if (/\\.(dll|node)$/i.test(n)) { try { process.dlopen({ exports: {} }, f) } catch (e) { const m = String(e && e.message || e); res = /self-register|napi_register|undefined symbol/i.test(m) ? "可加载" : m.split("\\n")[0].slice(0, 80) } }',
    '  out.push(n + "(" + size + "字节):" + res + (fs.existsSync(path.join(exeDir, n)) ? "，exe旁已有" : "，exe旁没有"))',
    '}',
    'console.log("；逐个检查：" + out.join(" ｜ "))',
  ].join('\n')
  try {
    const r = spawnSync(process.execPath, ['-e', script], {
      cwd: hostDir,
      env: { ...env, ELECTRON_RUN_AS_NODE: '1' },
      windowsHide: true,
      encoding: 'utf8',
      timeout: 20000,
    })
    return String(r.stdout || r.stderr || r.error?.message || '').trim().slice(0, 400)
  } catch (e) {
    return String(e && e.message ? e.message : e)
  }
}

async function startHostOnce() {
  if (!hostBundled()) return null
  hostError = ''
  const dir = bundledHostDir()
  const port = await freePort(HOST_PORT)
  const enginePort = engineExe() ? await freePort(ENGINE_PORT) : 0
  const aiKey = gatewayKey()
  const systemProxy = await detectProxy().catch(() => '')
  ensureLibvipsBesideExe(dir)
  const hostEnv = withNativeLibPath({
      ...withoutProxyEnv(process.env),
      ELECTRON_RUN_AS_NODE: '1',
      NODE_ENV: 'production',
      ...(localAccountsEnabled() ? { MT_LOCAL_ACCOUNTS: '1', MT_LOCAL_SESSION_NONCE: localSessionNonce } : {}),
      PORT: String(port),
      HOSTNAME: '0.0.0.0',
      POD_DATA_DIR: path.join(app.getPath('userData'), 'pod-data'),
      // The host uploads export images to the public image service on the license server; it authenticates with the user's key.
      ...(activeKey ? { TM_LICENSE_KEY: activeKey } : {}),
      TM_MACHINE_ID: machineId(),
      TM_LICENSE_SERVERS: serverList().join(','),
      ...(enginePort
        ? { POD_ENGINE_URL: 'http://127.0.0.1:' + enginePort, POD_ENGINE_LOG: path.join(app.getPath('userData'), 'engine.log') }
        : {}),
      ...(aiKey ? { AI_GATEWAY_API_KEY: aiKey } : {}),
      ...(systemProxy ? { POD_SYSTEM_PROXY: systemProxy } : {}),
      ...(cloudflaredPath() ? { POD_CLOUDFLARED: cloudflaredPath() } : {}),
  }, dir)
  const proc = spawn(process.execPath, [path.join(dir, 'server.js')], {
    cwd: dir,
    windowsHide: true,
    stdio: ['ignore', logFd('host.log'), logFd('host.log')],
    env: hostEnv,
  })
  hostProc = proc
  let exitInfo = ''
  let spawnError = ''
  proc.on('error', (e) => {
    spawnError = e && e.message ? e.message : String(e)
  })
  proc.on('exit', (code, signal) => {
    exitInfo = '退出码 ' + (code ?? signal ?? '未知')
    if (hostProc === proc) {
      hostProc = null
      localHost = null
    }
  })
  const url = 'http://127.0.0.1:' + port
  let lastStatus = ''
  // First launch after an update can be slow (antivirus scans every new file), so wait up to two minutes.
  for (let i = 0; i < 240 && hostProc === proc && !spawnError; i++) {
    try {
      const res = await net.fetch(url + '/api/products')
      if (res.ok) {
        const data = await res.json()
        if (data.accessKey) {
          localHost = { url, port, key: String(data.accessKey) }
          hostError = ''
          if (enginePort) startEngine(enginePort, localHost)
          return localHost
        }
        lastStatus = '接口没有返回访问密钥'
      } else {
        const body = await res.text().catch(() => '')
        lastStatus = '接口返回 HTTP ' + res.status + (body ? ' ' + body.replace(/\s+/g, ' ').slice(0, 160) : '')
      }
    } catch (e) {
      lastStatus = '连接不上主机端口'
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  const tail = hostLogTail()
  const probe = spawnError ? '' : probeSharp(dir, hostEnv)
  hostError = spawnError
    ? '无法启动主机进程：' + spawnError
    : (exitInfo ? '主机进程已退出（' + exitInfo + '）' : '主机在 2 分钟内没有就绪（' + lastStatus + '）') +
      (tail ? '：' + tail : '') +
      (probe ? ' ｜自检：' + probe : '')
  stopHost()
  return null
}

async function openHostConsole() {
  if (!localHost) return false
  if (hostWin) {
    hostWin.focus()
    return true
  }
  hostWin = new BrowserWindow({
    width: 1280,
    height: 860,
    title: 'POD 印花 · 莫愁千里路，自有到来风 · 主机控制台',
    webPreferences: { partition: 'persist:host', preload: path.join(__dirname,'preload-host.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  })
  hostWin.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) {
      if (url.startsWith(localHost?.url || '\0')) hostWin.loadURL(url)
      else shell.openExternal(url)
    }
    return { action: 'deny' }
  })
  const adminCookie = {url:localHost.url + '/api/products', name:'mt_library_admin'}
  try {
    await hostWin.webContents.session.cookies.remove(adminCookie.url,adminCookie.name)
    if(localAdminSession) {
      await hostWin.webContents.session.cookies.set({...adminCookie,value:localAdminSession,path:'/api/products',httpOnly:true,sameSite:'strict'})
    }
  } catch (error) {
    hostWin.close()
    hostWin = null
    hostError = '无法初始化主机权限：' + describeFailure(error)
    return false
  }
  hostWin.loadURL(localHost.url)
  hostWin.on('closed', () => (hostWin = null))
  return true
}

function scriptCode() {
  if (!localHost) return collector.code.split('__HOST_KEY__').join(hostKey)
  const local = collector.licenseServer ? collector.code.split(collector.licenseServer).join(localHost.url) : collector.code
  return local.split('__HOST_KEY__').join(localHost.key)
}

function enterApp(key) {
  unlocked = true
  activeKey = key
  lastVerifiedAt = Date.now()
  startRecheck()
  loadScriptOverride()
  const settings = readJson(settingsFile())
  const lingtu = settings.lingtu === false ? null : pickLingtu(bundledLingtuDir(), lingtuBaseDir())
  // A manually loaded copy of 灵图 would inject a second floating ball next to the built-in one.
  const manual = (settings.extensions || []).filter((d) => !lingtu || manifestOf(d)?.name !== LINGTU_NAME)
  Promise.allSettled([...(lingtu ? [lingtu.dir] : []), ...manual].map(loadExtension))
    .then(() => startHost().catch(() => null))
    .finally(() => {
    createLauncher()
    lockWin?.close()
    scheduleUpdateChecks()
    if (settings.lingtu !== false) setTimeout(() => updateLingtu(lingtu), 15000)
  })
}

const RELEASE_API = 'https://api.github.com/repos/vsiang-gif/tm-/releases/tags/desktop-latest'
const RELEASE_PAGE = 'https://github.com/vsiang-gif/tm-/releases/tag/desktop-latest'
const SCRIPT_ASSET_URL = 'https://github.com/vsiang-gif/tm-/releases/download/desktop-latest/collector.user.js'
const UPDATE_EVERY_MS = 6 * 60 * 60 * 1000

function patchSettings(patch) {
  const settings = { ...readJson(settingsFile()), ...patch }
  fs.writeFileSync(settingsFile(), JSON.stringify(settings))
  return settings
}

function newerThan(a, b) {
  const pa = String(a).split('.').map(Number)
  const pb = String(b).split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0)
  }
  return false
}

async function fetchLatest() {
  const res = await fetchPreferVpn(RELEASE_API, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'MT-Collector' } })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  const rel = await res.json()
  const assets = Array.isArray(rel.assets) ? rel.assets : []
  const pick = (re) => {
    let best = null
    for (const a of assets) {
      const m = re.test(a.name) && a.name.match(/(\d+\.\d+\.\d+)/)
      if (m && (!best || newerThan(m[1], best.version))) best = { version: m[1], url: a.browser_download_url }
    }
    return best
  }
  const best = (process.env.PORTABLE_EXECUTABLE_FILE ? pick(/portable\.exe$/i) : pick(/setup\.exe$/i)) || pick(/\.exe$/i)
  return best ? { ...best, notes: String(rel.body || '').slice(0, 800) } : null
}

function showBox(opts) {
  const parent = BrowserWindow.getFocusedWindow()
  return parent ? dialog.showMessageBox(parent, opts) : dialog.showMessageBox(opts)
}

const scriptFile = () => path.join(app.getPath('userData'), 'collector-script.json')

function loadScriptOverride() {
  const saved = readJson(scriptFile())
  if (saved && typeof saved.code === 'string' && saved.name === collector.name && newerThan(saved.version, BUNDLED_SCRIPT_VERSION)) {
    collector.code = saved.code
    collector.version = saved.version
  }
}

async function fetchLatestScript() {
  let lastErr
  // The public release asset needs no login and no running license server, so it goes first.
  const sources = [SCRIPT_ASSET_URL, ...LICENSE_SERVERS.map((base) => base + '/collector.user.js')]
  for (const src of sources) {
    try {
      const res = await fetchPreferVpn(src + '?t=' + Date.now(), { headers: { 'Cache-Control': 'no-cache', 'User-Agent': 'MT-Collector' } })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const code = await res.text()
      const end = code.indexOf('// ==/UserScript==')
      const header = end > 0 ? code.slice(0, end) : ''
      const name = ((header.match(/^\/\/ @name\s+(.+)$/m) || [])[1] || '').trim()
      const version = (header.match(/^\/\/ @version\s+(\d+\.\d+\.\d+)/m) || [])[1]
      if (!version || name !== collector.name) throw new Error('脚本内容无法识别')
      return { version, code }
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr || new Error('没有可用的服务器')
}

function setAllProgress(p) {
  for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.setProgressBar(p)
}

async function downloadInstaller(latest) {
  const dir = path.join(app.getPath('temp'), 'mt-collector-update')
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, decodeURIComponent(path.basename(new URL(latest.url).pathname)))
  if (fs.existsSync(file)) return file
  const res = await fetchPreferVpn(latest.url, {}, 60000)
  if (!res.ok || !res.body) throw new Error('HTTP ' + res.status)
  const total = Number(res.headers.get('content-length')) || 0
  const part = file + '.part'
  const fd = fs.openSync(part, 'w')
  let got = 0
  try {
    const reader = res.body.getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      fs.writeSync(fd, value)
      got += value.length
      if (total) setAllProgress(got / total)
    }
  } finally {
    fs.closeSync(fd)
    setAllProgress(-1)
  }
  if (total && got !== total) throw new Error('下载不完整（' + got + '/' + total + '）')
  fs.renameSync(part, file)
  return file
}

// Runs on quit; the short delay lets this process release the single-instance lock and its files first.
let pendingInstaller = null
function launchInstaller(file) {
  let target = file
  const portable = process.env.PORTABLE_EXECUTABLE_FILE
  if (portable) {
    try {
      target = path.join(path.dirname(portable), path.basename(file))
      if (path.resolve(target) !== path.resolve(file)) fs.copyFileSync(file, target)
    } catch {
      target = file
    }
  }
  spawn('cmd.exe', ['/d', '/s', '/c', '"ping -n 3 127.0.0.1 >nul & start "" "' + target + '""'], {
    detached: true,
    stdio: 'ignore',
    windowsHide: true,
    windowsVerbatimArguments: true,
  }).unref()
}
app.on('quit', () => {
  if (!pendingInstaller) return
  try {
    launchInstaller(pendingInstaller)
  } catch {}
})

async function offerAppUpdate(latest, manual) {
  if (!manual && readJson(settingsFile()).skipVersion === latest.version) return false
  const r = await showBox({
    type: 'info',
    buttons: ['立即更新', '稍后', '跳过这个版本'],
    defaultId: 0,
    cancelId: 1,
    message: '发现新版本 MT采集器 v' + latest.version,
    detail: '当前版本 v' + app.getVersion() + (latest.notes ? '\n\n' + latest.notes : '') + '\n\n点「立即更新」会在后台自动下载（任务栏图标显示进度），下载期间可以继续使用。',
  })
  if (r.response === 2) patchSettings({ skipVersion: latest.version })
  if (r.response !== 0) return false
  let file
  try {
    file = await downloadInstaller(latest)
  } catch (e) {
    const f = await showBox({
      type: 'error',
      buttons: ['用浏览器下载', '取消'],
      defaultId: 0,
      cancelId: 1,
      message: '自动下载失败',
      detail: String(e && e.message ? e.message : e) + '\n\n可以改用浏览器下载，下载后关闭旧版再运行新版即可。',
    })
    if (f.response === 0) shell.openExternal(latest.url)
    return false
  }
  pendingInstaller = file
  const portable = !!process.env.PORTABLE_EXECUTABLE_FILE
  const d = await showBox({
    type: 'info',
    buttons: ['立即重启并更新', '退出软件时再更新'],
    defaultId: 0,
    cancelId: 1,
    message: '新版本 v' + latest.version + ' 已下载好',
    detail:
      (portable ? '会关闭当前软件并自动打开新版（新版文件放在旧版同一个文件夹）。' : '会关闭当前软件并打开安装程序，按提示点「下一步」即可。') +
      '\n密钥、设置、登录状态和去重库都会保留。正在采集的话，建议等这一轮结束再更新。',
  })
  if (d.response === 0) app.quit()
  return true
}

async function offerScriptUpdate(latest, manual) {
  if (!manual && readJson(settingsFile()).skipScriptVersion === latest.version) return false
  const r = await showBox({
    type: 'info',
    buttons: ['立即更新', '稍后', '跳过这个版本'],
    defaultId: 0,
    cancelId: 1,
    message: '采集脚本有新版本 v' + latest.version,
    detail: '当前脚本 v' + collector.version + '\n\n脚本更新不用重装软件，点「立即更新」几秒内生效，已打开的平台网页会自动刷新，进行中的采集任务会自动续上。',
  })
  if (r.response === 2) patchSettings({ skipScriptVersion: latest.version })
  if (r.response !== 0) return false
  fs.writeFileSync(scriptFile(), JSON.stringify({ name: collector.name, version: latest.version, code: latest.code }))
  collector.code = latest.code
  collector.version = latest.version
  reloadSitePages()
  if (Notification.isSupported()) new Notification({ title: 'MT采集器', body: '采集脚本已更新到 v' + latest.version }).show()
  return true
}

const errText = (r) => (r.status === 'rejected' ? String(r.reason && r.reason.message ? r.reason.message : r.reason) : '')

let updateBusy = false
async function checkAll(manual) {
  if (updateBusy) return { busy: true }
  updateBusy = true
  try {
    const [appRes, scriptRes] = await Promise.allSettled([fetchLatest(), fetchLatestScript()])
    const appLatest = appRes.status === 'fulfilled' ? appRes.value : null
    const scriptLatest = scriptRes.status === 'fulfilled' ? scriptRes.value : null
    const appNew = !!appLatest && newerThan(appLatest.version, app.getVersion())
    const scriptNew = !!scriptLatest && newerThan(scriptLatest.version, collector.version)
    let installing = false
    if (appNew) installing = await offerAppUpdate(appLatest, manual)
    if (scriptNew && !installing) await offerScriptUpdate(scriptLatest, manual)
    if (manual && !appNew && !scriptNew) {
      const errs = [errText(appRes) && '软件：' + errText(appRes), errText(scriptRes) && '采集脚本：' + errText(scriptRes)].filter(Boolean)
      if (errs.length === 2) {
        dialog.showErrorBox('检查更新失败', '连不上更新服务器：\n' + errs.join('\n') + '\n\n可以稍后再试，或在「帮助」里打开下载页手动下载。')
      } else {
        await showBox({
          type: 'info',
          message: '已是最新版本',
          detail: '软件 v' + app.getVersion() + ' · 采集脚本 v' + collector.version + (errs.length ? '\n\n部分检查失败：' + errs[0] : ''),
        })
      }
    }
    return { app: app.getVersion(), script: collector.version, appUpdate: appNew, scriptUpdate: scriptNew }
  } finally {
    updateBusy = false
  }
}

let updateTimer = null
function scheduleUpdateChecks() {
  clearInterval(updateTimer)
  if (readJson(settingsFile()).autoUpdate === false) return
  setTimeout(() => checkAll(false), 8000)
  updateTimer = setInterval(() => checkAll(false), UPDATE_EVERY_MS)
}

const siteWins = new Set()
const winNo = new Map()
let winSeq = 0
let menuTimer = null
function scheduleMenu() {
  clearTimeout(menuTimer)
  menuTimer = setTimeout(buildMenu, 150)
}

function liveSiteWins() {
  return Array.from(siteWins).filter((w) => !w.isDestroyed())
}

function windowList() {
  return liveSiteWins().map((w) => ({ id: w.id, no: winNo.get(w.id), title: w.webContents.getTitle() || w.webContents.getURL() }))
}

function tileSiteWindows() {
  const wins = liveSiteWins()
  if (!wins.length) return 0
  const wa = screen.getDisplayMatching(wins[0].getBounds()).workArea
  const cols = Math.ceil(Math.sqrt(wins.length))
  const rows = Math.ceil(wins.length / cols)
  const w = Math.floor(wa.width / cols)
  const h = Math.floor(wa.height / rows)
  wins.forEach((win, i) => {
    if (win.isMinimized()) win.restore()
    if (win.isMaximized()) win.unmaximize()
    win.setBounds({ x: wa.x + (i % cols) * w, y: wa.y + Math.floor(i / cols) * h, width: w, height: h })
  })
  return wins.length
}

function duplicateWindow(win) {
  const url = win && siteWins.has(win) && !win.isDestroyed() ? win.webContents.getURL() : ''
  if (url && /^https?:/i.test(url)) openSite(url, '')
  else createLauncher()
}

function actAll(k) {
  let n = 0
  for (const w of liveSiteWins()) {
    const wc = w.webContents
    if (!wc.isDestroyed() && tokens.has(wc.id)) {
      wc.send('gm:panel-act', { t: 'key', k })
      n++
    }
  }
  return n
}

function uiPrefs() {
  return { contextIsolation: true, sandbox: true, nodeIntegration: false, preload: path.join(__dirname, 'preload-ui.js') }
}
function sitePrefs() {
  return {
    partition: PARTITION,
    contextIsolation: true,
    sandbox: true,
    nodeIntegration: false,
    preload: path.join(__dirname, 'preload-site.js'),
  }
}

function createLockWindow() {
  lockWin = new BrowserWindow({
    width: 420,
    height: 460,
    resizable: false,
    maximizable: false,
    title: 'MT采集器 v' + app.getVersion() + ' - 账号登录',
    backgroundColor: '#161616',
    autoHideMenuBar: true,
    webPreferences: uiPrefs(),
  })
  lockWin.setMenu(null)
  lockWin.loadFile(path.join(__dirname, 'lock.html'))
  lockWin.on('closed', () => {
    lockWin = null
    if (!unlocked) app.quit()
  })
}

function createLauncher() {
  if (launcherWin) return launcherWin.focus()
  launcherWin = new BrowserWindow({
    width: 980,
    height: 720,
    title: 'MT采集器 v' + app.getVersion() + '（脚本 v' + collector.version + '）',
    backgroundColor: '#161616',
    webPreferences: uiPrefs(),
  })
  launcherWin.loadFile(path.join(__dirname, 'launcher.html'))
  launcherWin.on('closed', () => (launcherWin = null))
}

function wireSiteWindow(win) {
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (!/^https?:/i.test(url)) return { action: 'deny' }
    return { action: 'allow', overrideBrowserWindowOptions: { width: 1400, height: 900, backgroundColor: '#ffffff', webPreferences: sitePrefs() } }
  })
  win.webContents.on('did-create-window', wireSiteWindow)
  const siteId = win.webContents.id
  const winId = win.id
  lastSite = win.webContents
  siteWins.add(win)
  winNo.set(winId, ++winSeq)
  win.on('page-title-updated', (e, title) => {
    e.preventDefault()
    win.setTitle('#' + winNo.get(winId) + ' ' + title)
    scheduleMenu()
  })
  win.on('closed', () => {
    siteWins.delete(win)
    winNo.delete(winId)
    if (!siteWins.size) winSeq = 0
    scheduleMenu()
  })
  scheduleMenu()
  win.on('focus', () => {
    if (!win.isDestroyed()) lastSite = win.webContents
  })
  win.webContents.on('destroyed', () => {
    printDownloads.delete(siteId)
    if (printOwner?.id === siteId) printOwner = null
    tokens.delete(siteId)
    menuCommands.delete(siteId)
  })
  function showPrintPanel() {
    const site = win.webContents
    if (!isPrintPage(site.getURL())) return
    const code = fs.readFileSync(path.join(__dirname, 'lingtu-print-panel.js'), 'utf8')
    site.executeJavaScriptInIsolatedWorld(PRINT_WORLD, [{ code }]).catch(console.error)
  }
  win.webContents.on('dom-ready', showPrintPanel)
  win.webContents.on('did-navigate-in-page', (_event, _url, mainFrame) => {
    if (mainFrame) showPrintPanel()
  })
  setupAutoAct(win)
}

// The collector panel renders inside the page exactly like the Tampermonkey script; launcher shortcuts drive it via IPC.
// Auto-start waits for redirects (e.g. temu.com -> temu.com/ca) to settle; any main-frame navigation restarts the countdown.
function setupAutoAct(win) {
  const site = win.webContents
  let autoAct = autoActFor.get(win.id) || ''
  autoActFor.delete(win.id)
  if (!autoAct) return
  let timer = null
  site.on('did-start-navigation', (details) => {
    const isMain = details && typeof details === 'object' ? details.isMainFrame && !details.isSameDocument : true
    if (isMain) clearTimeout(timer)
  })
  site.on('did-stop-loading', () => {
    if (!autoAct) return
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (site.isDestroyed() || !tokens.has(site.id) || !autoAct) return
      const k = autoAct
      autoAct = ''
      site.send('gm:panel-act', { t: 'key', k })
    }, 3500)
  })
  win.on('closed', () => clearTimeout(timer))
}

const autoActFor = new Map()
const AUTO_ACTIONS = new Set(['here', 'start'])

function openSite(url, autoAct) {
  const wa = screen.getPrimaryDisplay().workArea
  const step = (siteWins.size % 8) * 32
  const width = Math.min(1400, wa.width)
  const height = Math.min(900, wa.height)
  const win = new BrowserWindow({
    x: wa.x + Math.min(step, Math.max(0, wa.width - width)),
    y: wa.y + Math.min(step, Math.max(0, wa.height - height)),
    width,
    height,
    backgroundColor: '#ffffff',
    webPreferences: sitePrefs(),
  })
  if (AUTO_ACTIONS.has(autoAct)) autoActFor.set(win.id, autoAct)
  wireSiteWindow(win)
  win.loadURL(url)
}

function bundledLingtuDir() {
  return app.isPackaged ? path.join(process.resourcesPath, 'extensions', 'lingtu') : path.join(__dirname, '..', 'extensions', 'lingtu')
}
function lingtuBaseDir() {
  return path.join(app.getPath('userData'), 'extensions')
}

// Installs a newer 灵图 from the Chrome Web Store; if none was loaded yet it takes effect at once, otherwise after restart.
async function updateLingtu(current) {
  try {
    fs.mkdirSync(lingtuBaseDir(), { recursive: true })
    const r = await downloadLingtu(lingtuBaseDir(), (u, o) => net.fetch(u, o), current && current.version)
    if (!r.dir) return
    if (!current) {
      await loadExtension(r.dir)
      reloadSitePages()
      notifyApp('灵图插件已安装', '灵图卖家辅助工具 v' + r.version + ' 已集成到网页窗口，悬浮球在页面左侧')
    } else {
      notifyApp('灵图插件有新版本', '已下载 v' + r.version + '，重启 MT采集器 后生效')
    }
  } catch (e) {
    console.warn('[lingtu] update failed:', e && e.message ? e.message : e)
  }
}

function notifyApp(title, body) {
  if (Notification.isSupported()) new Notification({ title, body }).show()
}

async function loadExtension(dir) {
  const ses = session.fromPartition(PARTITION)
  for (const ext of ses.extensions?.getAllExtensions?.() ?? ses.getAllExtensions()) {
    if (ext.path === dir) return ext
  }
  const loader = ses.extensions?.loadExtension ? ses.extensions : ses
  return loader.loadExtension(dir, { allowFileAccess: true })
}

async function pickExtension() {
  const win = BrowserWindow.getFocusedWindow()
  const res = await dialog.showOpenDialog(win, {
    title: '选择插件的解压目录（包含 manifest.json）',
    properties: ['openDirectory'],
  })
  if (res.canceled || !res.filePaths[0]) return
  const dir = res.filePaths[0]
  if (!fs.existsSync(path.join(dir, 'manifest.json'))) {
    return dialog.showErrorBox('不是插件目录', '该目录下没有 manifest.json，请选择插件解压后的根目录。')
  }
  try {
    const ext = await loadExtension(dir)
    const settings = readJson(settingsFile())
    settings.extensions = Array.from(new Set([...(settings.extensions || []), dir]))
    fs.writeFileSync(settingsFile(), JSON.stringify(settings))
    dialog.showMessageBox(win, { message: '已加载插件：' + ext.name, detail: '刷新已打开的网页后生效。' })
  } catch (e) {
    dialog.showErrorBox('加载插件失败', String(e && e.message ? e.message : e))
  }
}

function buildMenu() {
  const send = (name) => {
    const wc = BrowserWindow.getFocusedWindow()?.webContents
    if (wc && tokens.has(wc.id)) wc.send('gm:menu', name)
  }
  const scriptItems = Array.from(new Set([].concat(...Array.from(menuCommands.values(), (s) => Array.from(s)))))
  Menu.setApplicationMenu(
    Menu.buildFromTemplate([
      {
        label: '文件',
        submenu: [
          { label: '打开启动页', accelerator: 'CmdOrCtrl+Shift+H', click: () => unlocked && createLauncher() },
          { label: '打开主机控制台', accelerator: 'CmdOrCtrl+Shift+C', click: () => unlocked && openHostConsole() },
          { type: 'separator' },
          { role: 'quit', label: '退出' },
        ],
      },
      {
        label: '采集面板',
        submenu: scriptItems.length
          ? scriptItems.map((name) => ({ label: name, click: () => send(name) }))
          : [{ label: '（打开电商网页后可用）', enabled: false }],
      },
      { label: '插件', submenu: [{ label: '灵图卖家辅助工具：已内置并自动更新', enabled: false }, { type: 'separator' }, { label: '加载其他插件（解压目录）…', click: pickExtension }] },
      {
        label: '窗口',
        submenu: [
          { label: '新建窗口（复制当前网页）', accelerator: 'CmdOrCtrl+N', click: (_i, w) => unlocked && duplicateWindow(w) },
          { label: '平铺所有网页窗口', accelerator: 'CmdOrCtrl+Alt+T', click: tileSiteWindows },
          { type: 'separator' },
          { label: '所有窗口：只采当前页', click: () => actAll('here') },
          { label: '所有窗口：暂停 / 继续', click: () => actAll('pause') },
          { label: '所有窗口：结束任务', click: () => actAll('end') },
          { type: 'separator' },
          ...(windowList().length
            ? windowList().map((w) => ({
                label: '#' + w.no + ' ' + String(w.title).slice(0, 40),
                click: () => {
                  const win = BrowserWindow.fromId(w.id)
                  if (!win) return
                  if (win.isMinimized()) win.restore()
                  win.focus()
                },
              }))
            : [{ label: '（还没有打开网页窗口）', enabled: false }]),
          { type: 'separator' },
          { label: '关闭所有网页窗口', click: () => liveSiteWins().forEach((w) => w.close()) },
        ],
      },
      {
        label: '视图',
        submenu: [
          { label: '后退', accelerator: 'Alt+Left', click: (_i, w) => w?.webContents.navigationHistory.goBack() },
          { role: 'reload', label: '刷新' },
          { role: 'forceReload', label: '强制刷新' },
          { type: 'separator' },
          { role: 'zoomIn', label: '放大' },
          { role: 'zoomOut', label: '缩小' },
          { role: 'resetZoom', label: '实际大小' },
          { type: 'separator' },
          { role: 'toggleDevTools', label: '开发者工具' },
        ],
      },
      {
        label: '帮助',
        submenu: [
          { label: '检查更新（软件 + 采集脚本）…', click: () => checkAll(true) },
          { label: '打开下载页', click: () => shell.openExternal(RELEASE_PAGE) },
          { label: '打开数据文件夹', click: () => shell.openPath(app.getPath('userData')) },
          { type: 'separator' },
          {
            label: '关于 MT采集器',
            click: () => showBox({ type: 'info', message: 'MT采集器 v' + app.getVersion(), detail: '采集脚本 v' + collector.version + '\n数据目录：' + app.getPath('userData') }),
          },
        ],
      },
    ]),
  )
}

function checkToken(event, token) {
  return unlocked && tokens.get(event.sender.id) === token
}

function appHomeDir() {
  return path.join(app.getPath('desktop'), '采集')
}

function placePortableExeInAppHome() {
  const source = process.env.PORTABLE_EXECUTABLE_FILE
  if (!source || !fs.existsSync(source)) return
  try {
    const home = appHomeDir()
    const target = path.join(home, path.basename(source))
    if (path.resolve(source).toLowerCase() === path.resolve(target).toLowerCase()) return
    fs.mkdirSync(home, { recursive: true })
    const srcSize = fs.statSync(source).size
    if (fs.existsSync(target) && fs.statSync(target).size === srcSize) return
    fs.copyFileSync(source, target)
  } catch (err) {
    console.error('copy exe to desktop folder failed:', err)
  }
}

function safeTarget(name, base = app.getPath('downloads')) {
  const clean = String(name || 'download')
    .replace(/\\/g, '/')
    .split('/')
    .map((p) => p.replace(/[<>:"|?*\x00-\x1f]/g, '_').trim())
    .filter((p) => p && p !== '.' && p !== '..')
    .join(path.sep)
  let target = path.resolve(base, clean || 'download')
  const relative = path.relative(base, target)
  if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) throw new Error('非法文件名')
  fs.mkdirSync(path.dirname(target), { recursive: true })
  const ext = path.extname(target)
  const stem = target.slice(0, target.length - ext.length)
  for (let i = 1; fs.existsSync(target); i++) target = stem + ' (' + i + ')' + ext
  return target
}

let verifying = false

ipcMain.handle('host:open-print', async (event, id) => {
  if (!hostWin || event.sender !== hostWin.webContents || !localHost || new URL(event.senderFrame.url).origin !== new URL(localHost.url).origin || !Number.isSafeInteger(id) || id <= 0) throw new Error('无法打开印花')
  const response = await net.fetch(`${localHost.url}/api/product-review/local-print?id=${id}`)
  const data = await response.json()
  if (!response.ok || typeof data.path !== 'string' || !/\.(png|jpe?g|webp)$/i.test(data.path)) throw new Error(data.error || '无法找到本地印花文件')
  const error = await shell.openPath(data.path)
  if (error) throw new Error(error)
  return true
})
function rememberedLocalLogin() {
  const saved = readJson(settingsFile()).localAccountLogin
  if (!saved || !safeStorage.isEncryptionAvailable()) return null
  try {
    const value = JSON.parse(safeStorage.decryptString(Buffer.from(saved,'base64')))
    return typeof value?.username === 'string' && typeof value.password === 'string' ? value : null
  } catch { return null }
}

function rememberLocalLogin(username, password, remember) {
  const settings = readJson(settingsFile())
  if (remember && safeStorage.isEncryptionAvailable()) {
    settings.localAccountLogin = safeStorage.encryptString(JSON.stringify({username,password})).toString('base64')
  } else {
    delete settings.localAccountLogin
  }
  fs.writeFileSync(settingsFile(),JSON.stringify(settings))
}

ipcMain.handle('ui:unlock', async (event, username, password, remember) => {
  if (event.sender !== lockWin?.webContents) return {ok:false,message:'请在登录窗口操作'}
  if (unlocked) return { ok: true }
  if (verifying || attempts >= MAX_ATTEMPTS) return { ok: false, message: '请稍候', left: MAX_ATTEMPTS - attempts }
  verifying = true
  try {
    if (localAccountsEnabled()) {
      try {
        if (checkLocalAccount(username,password)) {
          try { rememberLocalLogin(username,password,remember) } catch (error) { console.warn('Unable to save local login', error.code) }
          enterApp(recalledKey())
          return {ok:true,holder:username}
        }
      } catch {
        return {ok:false,offline:true,message:'无法读取本机账号数据库'}
      }
      attempts++
      const left = MAX_ATTEMPTS - attempts
      if (left <= 0) setTimeout(() => app.quit(), 1500)
      return {ok:false,left,message:'账号或密码错误'}
    }
    const r = await verifyAt(serverList()[0], '', {username, password})
    if (r.ok && /^acct_[0-9a-f]{60}$/.test(r.token)) {
      rememberKey(remember ? r.token : '')
      enterApp(r.token)
      return { ok: true, holder: r.holder }
    }
    if (r.offline) return { ok: false, offline: true, message: '无法连接授权服务器，请检查网络后重试', detail: r.detail, left: MAX_ATTEMPTS - attempts }
    attempts++
    const left = MAX_ATTEMPTS - attempts
    if (left <= 0) setTimeout(() => app.quit(), 1500)
    return { ok: false, message: (r.reason === 'invalid' ? '账号或密码错误' : r.reason === 'rate_limit' ? '登录太频繁，请稍后重试' : REASONS[r.reason]) || '登录失败', left: Math.max(left, 0) }
  } finally {
    verifying = false
  }
})

ipcMain.handle('ui:auto-unlock', async (event) => {
  if (event.sender !== lockWin?.webContents) return {ok:false,none:true}
  if (unlocked) return { ok: true }
  if (localAccountsEnabled()) return {ok:false,none:true,local:true,remembered:rememberedLocalLogin()}
  const key = recalledKey()
  if (!/^acct_[0-9a-f]{60}$/.test(key)) return { ok: false, none: true }
  const r = await verifyOnline(key)
  if (r.ok) {
    enterApp(key)
    return { ok: true, holder: r.holder }
  }
  if (!r.offline) rememberKey('')
  return {
    ok: false,
    offline: r.offline,
    detail: r.detail,
    message: r.offline ? '无法连接授权服务器，请检查网络' : REASONS[r.reason] || '登录已失效',
  }
})

ipcMain.handle('ui:license-server', () => ({ custom: customServer(), servers: serverList() }))

ipcMain.handle('ui:license-server-set', (_e, url) => {
  const clean = String(url ?? '').trim().replace(/\/+$/, '')
  if (clean && !/^https?:\/\/[^\s]+$/i.test(clean)) return { ok: false, message: '地址要以 http:// 或 https:// 开头' }
  const settings = readJson(settingsFile())
  if (clean) settings.licenseServer = clean
  else delete settings.licenseServer
  fs.writeFileSync(settingsFile(), JSON.stringify(settings))
  return { ok: true, custom: clean }
})

ipcMain.on('ui:platforms', (e) => {
  e.returnValue = unlocked ? { version: collector.version, appVersion: app.getVersion(), platforms: collector.platforms } : null
})

const CFG_KEYS = new Set([
  'useAi', 'gemKey', 'gemModel', 'aiCheck', 'aiVision', 'handoff', 'clickGap', 'saveOriginal',
  'gender', 'colorMode', 'minSales', 'target', 'maxPages', 'pixelCheck', 'darkMin', 'lightMin', 'noPlain', 'printMin', 'printOne', 'printTwo', 'printMulti',
  'enterStore', 'storeCount', 'storeTarget', 'storeMinSales', 'schedule', 'dailyCap', 'reportTime', 'restEvery',
  'restMin', 'autoResume', 'beep', 'pushType', 'pushKey', 'imgDedupe',
  'userFirst', 'category', 'blackOnly', 'blackCount', 'whiteCount', 'kwScope', 'kwTranslate',
  'kwRandColor', 'kwRandCount', 'kwAutoRand', 'autoPick', 'skipWords', 'removeWords',
])
const CFG_OBJECT_KEYS = new Set(['sites', 'platKws', 'catKws'])
const PAGE_ACTIONS = new Set([
  'genKw', 'previewKw', 'randKw', 'recommend', 'testPush', 'report',
  'start', 'here', 'pause', 'end', 'csv', 'clear', 'clearSynced',
])

function isPlainData(v, depth = 0) {
  if (depth > 4) return false
  if (['boolean', 'number', 'string'].includes(typeof v)) return true
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false
  return Object.values(v).every((x) => isPlainData(x, depth + 1))
}

function firstCheckedSite() {
  const chosen = (values.cfg && values.cfg.sites) || {}
  const all = (collector.platforms || []).flatMap((p) => p.sites.map((x) => ({ ...x, name: p.name + ' ' + x.name })))
  return all.find((x) => (chosen[x.id] ? chosen[x.id].on : x.id === 'temu-us') && /^https:\/\//.test(x.url)) || null
}

let lastSite = null
function activeSite() {
  if (lastSite && !lastSite.isDestroyed() && tokens.has(lastSite.id)) return lastSite
  for (const w of BrowserWindow.getAllWindows()) {
    const wc = w.webContents
    if (!wc.isDestroyed() && tokens.has(wc.id)) return wc
  }
  return null
}

ipcMain.handle('ui:page-act', (_e, k) => {
  if (!unlocked || !PAGE_ACTIONS.has(k)) return { error: '不支持的操作' }
  const site = activeSite()
  if (!site) {
    if (k !== 'start') return { error: '还没有打开网页窗口，先点「开始多站点采集」，程序会自动打开勾选的站点' }
    const first = firstCheckedSite()
    if (!first) return { error: '请先在下面勾选至少一个要采集的站点' }
    openSite(first.url, 'start')
    return { ok: true, opened: first.name }
  }
  site.send('gm:panel-act', { t: 'key', k })
  const win = BrowserWindow.fromWebContents(site)
  if (win && ['start', 'here', 'genKw', 'previewKw', 'recommend', 'report', 'csv'].includes(k)) win.focus()
  return { ok: true }
})

ipcMain.handle('ui:defaults', () => (unlocked ? { skip: collector.defaultSkip, remove: collector.defaultRemove } : null))

ipcMain.handle('ui:kw-hist', () => (unlocked ? (Array.isArray(values.kwHistory) ? values.kwHistory.length : 0) : 0))

ipcMain.handle('ui:kw-hist-clear', () => {
  if (!unlocked) return false
  values.kwHistory = []
  saveValues()
  reloadSitePages()
  return true
})

// The script reads cfg once at page load, so reload open collector pages; an active job resumes on its own.
let reloadTimer = null
function reloadSitePages() {
  clearTimeout(reloadTimer)
  reloadTimer = setTimeout(() => {
    for (const w of BrowserWindow.getAllWindows()) {
      const wc = w.webContents
      if (!wc.isDestroyed() && tokens.has(wc.id)) wc.reload()
    }
  }, 1500)
}

ipcMain.handle('ui:cfg-get', () => (unlocked ? values.cfg || {} : null))

ipcMain.handle('ui:cfg-set', (_e, patch) => {
  if (!unlocked || !patch || typeof patch !== 'object') return false
  const clean = {}
  for (const [k, v] of Object.entries(patch)) {
    if (CFG_OBJECT_KEYS.has(k)) {
      if (!isPlainData(v) || typeof v !== 'object' || JSON.stringify(v).length > 500000) return false
      clean[k] = v
      continue
    }
    if (!CFG_KEYS.has(k) || !['boolean', 'number', 'string'].includes(typeof v)) return false
    clean[k] = typeof v === 'string' ? v.slice(0, 50000) : v
  }
  values.cfg = { ...(values.cfg || {}), ...clean }
  saveValues()
  reloadSitePages()
  return true
})

ipcMain.handle('ui:db-info', () => {
  if (!unlocked) return null
  const len = (k) => (Array.isArray(values[k]) ? values[k].length : 0)
  return { synced: len('synced'), done: len('done'), hashes: len('hashes') }
})

ipcMain.handle('ui:db-export', async (e) => {
  if (!unlocked) return null
  const day = new Date().toISOString().slice(0, 10)
  const res = await dialog.showSaveDialog(BrowserWindow.fromWebContents(e.sender), {
    title: '备份去重库',
    defaultPath: path.join(appHomeDir(), '去重库-' + day + '.json'),
    filters: [{ name: 'JSON', extensions: ['json'] }],
  })
  if (res.canceled || !res.filePath) return null
  fs.mkdirSync(path.dirname(res.filePath), { recursive: true })
  fs.writeFileSync(
    res.filePath,
    JSON.stringify({ v: 1, exportedAt: new Date().toISOString(), synced: values.synced || [], done: values.done || [], hashes: values.hashes || [] }),
  )
  return { ok: true, file: res.filePath }
})

ipcMain.handle('ui:db-import', async (e) => {
  if (!unlocked) return null
  const res = await dialog.showOpenDialog(BrowserWindow.fromWebContents(e.sender), {
    title: '导入去重库',
    properties: ['openFile'],
    filters: [{ name: 'JSON', extensions: ['json'] }],
  })
  if (res.canceled || !res.filePaths[0]) return null
  let data
  try {
    data = JSON.parse(fs.readFileSync(res.filePaths[0], 'utf8'))
  } catch {
    return { error: '文件不是有效的去重库备份' }
  }
  if (!data || !Array.isArray(data.synced)) return { error: '文件不是有效的去重库备份' }
  const merge = (k) => Array.from(new Set([...(values[k] || []), ...(data[k] || []).map(String)]))
  values.synced = merge('synced')
  values.done = merge('done')
  const seen = new Set((values.hashes || []).map((x) => x && x.k))
  values.hashes = [...(values.hashes || []), ...(Array.isArray(data.hashes) ? data.hashes : []).filter((x) => x && x.h && !seen.has(x.k))]
  saveValues()
  reloadSitePages()
  return { ok: true }
})

ipcMain.handle('ui:open', (_e, url, autoAct) => {
  if (!unlocked) return false
  try {
    const u = new URL(String(url))
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false
    openSite(u.toString(), typeof autoAct === 'string' ? autoAct : '')
    return true
  } catch {
    return false
  }
})

ipcMain.handle('ui:extension', () => unlocked && pickExtension())

ipcMain.handle('ui:account-admin-open', async (event) => {
  if (!unlocked || !localAdminSession || event.sender !== launcherWin?.webContents) return {ok:false, message:'需要管理员账号'}
  if (accountWindow && !accountWindow.isDestroyed()) {
    accountWindow.focus()
    return {ok:true}
  }
  if (!localHost) await startHost()
  if (!localHost) return {ok:false, message:hostError || '主机未启动'}
  const url = localHost.url + '/admin'
  const partition = 'local-account-admin-' + crypto.randomBytes(12).toString('hex')
  const adminSession = session.fromPartition(partition)
  try {
    await adminSession.cookies.set({url, name:'pod_account_admin', value:localAdminSession, path:'/admin', httpOnly:true, sameSite:'strict'})
    const win = new BrowserWindow({
      width:920, height:740, title:'MT采集器 · 账号管理',
      webPreferences:{partition, contextIsolation:true, nodeIntegration:false, sandbox:true},
    })
    accountWindow = win
    win.webContents.setWindowOpenHandler(() => ({action:'deny'}))
    win.webContents.on('will-navigate', (entry, nextUrl) => {if(nextUrl !== url) entry.preventDefault()})
    win.on('closed', () => {accountWindow = null; void adminSession.clearStorageData().catch(() => {})})
    await win.loadURL(url)
    return {ok:true}
  } catch (error) {
    accountWindow?.close()
    return {ok:false, message:describeFailure(error)}
  }
})
ipcMain.handle('ui:host-info', () => {
  if (!unlocked) return null
  return {
    canManageAccounts: Boolean(localAdminSession),
    bundled: hostBundled(),
    running: Boolean(localHost),
    url: localHost ? localHost.url : '',
    lan: localHost ? 'http://' + lanAddress() + ':' + localHost.port : '',
    hasAiKey: Boolean(gatewayKey()),
    starting: Boolean(hostStarting),
    error: hostError,
  }
})
ipcMain.handle('ui:lingtu-print-open', () => unlocked && openSite(PRINT_URL))
ipcMain.handle('ui:host-open', async () => {
  if (!unlocked) return false
  if (!localHost) await startHost()
  return openHostConsole()
})
ipcMain.handle('ui:host-restart', async () => {
  if (!unlocked) return false
  stopHost()
  hostWin?.close()
  await startHost()
  return Boolean(localHost)
})
ipcMain.handle('ui:host-ai-key', async (_e, key) => {
  if (!unlocked) return false
  saveGatewayKey(key)
  // The key is passed through the environment, so the host has to restart to pick it up.
  stopHost()
  hostWin?.close()
  await startHost()
  return Boolean(localHost)
})

ipcMain.handle('ui:app-prefs', () => {
  if (!unlocked) return null
  const s = readJson(settingsFile())
  return { autoUpdate: s.autoUpdate !== false, version: app.getVersion(), script: collector.version }
})
ipcMain.handle('ui:app-prefs-set', (_e, patch) => {
  if (!unlocked || !patch || typeof patch.autoUpdate !== 'boolean') return false
  patchSettings({ autoUpdate: patch.autoUpdate })
  scheduleUpdateChecks()
  return true
})
ipcMain.handle('ui:update-check', () => (unlocked ? checkAll(true) : null))
ipcMain.handle('ui:open-release', () => unlocked && shell.openExternal(RELEASE_PAGE))
ipcMain.handle('ui:windows', () => (unlocked ? windowList() : []))
ipcMain.handle('ui:win-focus', (_e, id) => {
  const win = unlocked && BrowserWindow.fromId(Number(id))
  if (!win || !siteWins.has(win)) return false
  if (win.isMinimized()) win.restore()
  win.focus()
  return true
})
ipcMain.handle('ui:win-tile', () => (unlocked ? tileSiteWindows() : 0))
ipcMain.handle('ui:act-all', (_e, k) => {
  if (!unlocked || !['here', 'pause', 'end'].includes(k)) return { error: '不支持的操作' }
  const n = actAll(k)
  return n ? { ok: true, n } : { error: '还没有打开任何平台网页' }
})

ipcMain.on('gm:bootstrap', (e) => {
  const url = e.senderFrame?.url || ''
  if (!unlocked || !MATCHERS.some((re) => re.test(url))) {
    e.returnValue = null
    return
  }
  const token = crypto.randomUUID()
  tokens.set(e.sender.id, token)
  menuCommands.set(e.sender.id, new Set())
  e.returnValue = { token, code: scriptCode(), name: collector.name, version: collector.version }
})

ipcMain.on('gm:get', (e, token, key) => {
  e.returnValue = checkToken(e, token) && Object.hasOwn(values, key) ? { has: true, value: values[key] } : { has: false }
})

ipcMain.on('gm:set', (e, token, key, value) => {
  if (!checkToken(e, token)) return
  values[key] = value
  saveValues()
  if ((key === 'cfg' || key === 'kwHistory') && launcherWin && !launcherWin.isDestroyed()) {
    launcherWin.webContents.send('ui:values-changed', key)
  }
})

ipcMain.on('gm:notify', (e, token, title, body) => {
  if (!checkToken(e, token) || !Notification.isSupported()) return
  new Notification({ title: String(title || '采集提醒'), body: String(body || '') }).show()
})

ipcMain.on('gm:menu-register', (e, token, name) => {
  if (!checkToken(e, token)) return
  menuCommands.get(e.sender.id)?.add(String(name))
  buildMenu()
})

ipcMain.handle('gm:xhr', async (e, token, opts) => {
  if (!checkToken(e, token)) return { error: 'denied' }
  const ses = session.fromPartition(PARTITION)
  const controller = new AbortController()
  const timer = opts.timeout ? setTimeout(() => controller.abort(), opts.timeout) : null
  try {
    const method = String(opts.method || 'GET').toUpperCase()
    const res = await ses.fetch(String(opts.url), {
      method,
      headers: opts.headers || {},
      body: method === 'GET' || method === 'HEAD' ? undefined : opts.data,
      signal: controller.signal,
      redirect: 'follow',
    })
    const headers = Array.from(res.headers, ([k, v]) => k + ': ' + v).join('\r\n')
    const base = { status: res.status, statusText: res.statusText, finalUrl: res.url, responseHeaders: headers }
    if (method === 'HEAD') return { ...base, text: '' }
    if (opts.binary) {
      return { ...base, bytes: new Uint8Array(await res.arrayBuffer()), contentType: res.headers.get('content-type') || '' }
    }
    return { ...base, text: await res.text() }
  } catch (err) {
    return { error: controller.signal.aborted ? 'timeout' : 'network', message: String(err && err.message) }
  } finally {
    clearTimeout(timer)
  }
})

ipcMain.handle('gm:save-bytes', (e, token, name, bytes) => {
  if (!checkToken(e, token)) return { error: 'denied' }
  try {
    fs.writeFileSync(safeTarget(name), Buffer.from(bytes))
    return { ok: true }
  } catch (err) {
    return { error: String(err && err.message) }
  }
})

ipcMain.handle('gm:download-url', async (e, token, url, name) => {
  if (!checkToken(e, token)) return { error: 'denied' }
  try {
    const res = await session.fromPartition(PARTITION).fetch(String(url))
    if (!res.ok) return { error: 'HTTP ' + res.status }
    fs.writeFileSync(safeTarget(name), Buffer.from(await res.arrayBuffer()))
    return { ok: true }
  } catch (err) {
    return { error: String(err && err.message) }
  }
})

const printDownloads = new Map()
let printOwner = null
const defaultPrintDirectory = () => path.join(app.getPath('downloads'), '灵图印花')
const printDirectory = () => values.lingtuPrintDirectory || defaultPrintDirectory()
const printProgressKey = (directory) => 'directory:' + path.resolve(directory).toLowerCase()
function printConfig() {
  const directory = printDirectory()
  const key = printProgressKey(directory)
  const record = values.lingtuPrintProgressByDirectory?.[key]
    ?? (key === printProgressKey(defaultPrintDirectory()) ? values.lingtuPrintProgress : undefined)
  return { value: { directory, record } }
}

ipcMain.handle('lingtu-print:request', async (event, message) => {
  if (!unlocked || event.senderFrame !== event.sender.mainFrame || !isPrintPage(event.senderFrame.url)) {
    return { error: '请在采集器内打开灵图印花页面' }
  }
  const id = event.sender.id
  const type = message?.type
  if (type === 'read') return printConfig()
  if (type === 'pick-directory') {
    if (printOwner?.until > Date.now()) return { error: '请暂停下载后再更换目录' }
    try {
      const chosen = await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender), {
        title: '选择灵图印花保存位置',
        defaultPath: printDirectory(),
        properties: ['openDirectory', 'createDirectory'],
      })
      if (chosen.canceled || !chosen.filePaths[0]) return printConfig()
      if (printOwner?.until > Date.now()) return { error: '请暂停下载后再更换目录' }
      const directory = fs.realpathSync(chosen.filePaths[0])
      fs.accessSync(directory, fs.constants.W_OK)
      values.lingtuPrintDirectory = directory
      saveValues()
      flushValues()
      return printConfig()
    } catch (error) {
      return { error: '无法使用此保存位置：' + error.message }
    }
  }
  if (type === 'claim') {
    if (printOwner && printOwner.id !== id && printOwner.until > Date.now()) {
      return { error: '另一个采集窗口正在下载灵图印花' }
    }
    const directory = printDirectory()
    if (printOwner?.id !== id || printOwner.until <= Date.now()) {
      fs.mkdirSync(directory, { recursive: true })
      fs.accessSync(directory, fs.constants.W_OK)
    }
    printOwner = { id, directory, until: Date.now() + 180000 }
    return printConfig()
  }
  if (type === 'release') {
    if (printOwner?.id === id) printOwner = null
    return {}
  }
  if (printOwner?.id !== id) return { error: '请重新点击开始 / 继续' }
  if (type === 'save') {
    values.lingtuPrintProgressByDirectory ??= {}
    values.lingtuPrintProgressByDirectory[printProgressKey(printOwner.directory)] = message.record
    saveValues()
    flushValues()
    return {}
  }
  if (type === 'check') {
    const expected = String(message.filename).normalize('NFC').toLowerCase()
    const hits = (printDownloads.get(id) || []).filter(item =>
      item.started >= message.started && item.name.normalize('NFC').toLowerCase() === expected)
    if (hits.length > 1) return { error: '检测到多个同名下载，请核对文件' }
    return { value: hits[0] }
  }
  return { error: '未知下载操作' }
})

app.on('second-instance', () => {
  const win = launcherWin || lockWin || BrowserWindow.getAllWindows()[0]
  if (win) {
    if (win.isMinimized()) win.restore()
    win.focus()
  }
})

app.whenReady().then(async () => {
  if (!gotLock) return
  await routeOnlyGoogleThroughProxy()
  values = readJson(dataFile())
  placePortableExeInAppHome()
  session.fromPartition(PARTITION).on('will-download', (_e, item, source) => {
    try {
      const name = item.getFilename()
      const capture = source && !source.isDestroyed() && printOwner?.id === source.id
        && printOwner.until > Date.now() && isPrintPage(source.getURL())
      item.setSavePath(capture ? safeTarget(path.basename(name), printOwner.directory) : safeTarget(name))
      if (capture) {
        const entry = { name, started: Date.now(), state: 'in_progress' }
        const recent = printDownloads.get(source.id) || []
        printDownloads.set(source.id, [...recent.slice(-99), entry])
        item.once('done', (_event, state) => {
          entry.state = state === 'cancelled' ? 'interrupted' : state === 'completed' ? 'complete' : state
          entry.exists = fs.existsSync(item.getSavePath())
        })
      }
    } catch {
      item.cancel()
    }
  })
  buildMenu()
  if (LICENSE_REQUIRED) createLockWindow()
  else enterApp('')
})

app.on('window-all-closed', () => app.quit())
app.on('before-quit', () => {
  flushValues()
  stopHost()
})




