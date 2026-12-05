// Build step: bundle cloudflared.exe into desktop/tunnel so "互联网共享" works offline from the installer, without a second download.
import { mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'tunnel')
const url = 'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe'
const MIN_BYTES = 10 * 1024 * 1024

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })

let lastError = ''
for (let attempt = 1; attempt <= 5; attempt++) {
  try {
    const res = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(180_000) })
    if (!res.ok) throw new Error('HTTP ' + res.status)
    const buf = Buffer.from(await res.arrayBuffer())
    if (buf.length < MIN_BYTES) throw new Error('文件只有 ' + buf.length + ' 字节，不完整')
    const tmp = join(out, 'cloudflared.exe.part')
    writeFileSync(tmp, buf)
    renameSync(tmp, join(out, 'cloudflared.exe'))
    console.log('cloudflared 已打包：' + (statSync(join(out, 'cloudflared.exe')).size / 1048576).toFixed(1) + ' MB')
    process.exit(0)
  } catch (e) {
    lastError = e && e.message ? e.message : String(e)
    console.warn('下载 cloudflared 失败（第 ' + attempt + ' 次）：' + lastError)
    await new Promise((r) => setTimeout(r, attempt * 3000))
  }
}
console.error('cloudflared 下载失败，互联网共享将不可用：' + lastError)
process.exit(1)
