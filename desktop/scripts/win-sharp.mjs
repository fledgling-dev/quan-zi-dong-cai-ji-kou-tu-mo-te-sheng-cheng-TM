// The host is built on Linux/macOS, so sharp only ships its native binary for the build machine.
// Windows needs @img/sharp-win32-x64 next to sharp, otherwise the host crashes on startup and the app shows "主机未启动".
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const host = join(here, '..', 'host')
const store = join(host, 'node_modules', '.pnpm')

if (!existsSync(store)) {
  console.log('主机包里没有 sharp，跳过 Windows 原生库注入')
  process.exit(0)
}

const sharpDir = readdirSync(store).find((d) => d.startsWith('sharp@'))
if (!sharpDir) {
  console.log('主机包里没有 sharp，跳过 Windows 原生库注入')
  process.exit(0)
}

const siblings = join(store, sharpDir, 'node_modules')
const version = JSON.parse(readFileSync(join(siblings, 'sharp', 'package.json'), 'utf8')).version
const tmp = mkdtempSync(join(tmpdir(), 'sharp-win-'))

const pack = spawnSync('npm', ['pack', `@img/sharp-win32-x64@${version}`, '--silent'], { cwd: tmp, shell: true, encoding: 'utf8' })
if (pack.status !== 0) {
  console.error('下载 @img/sharp-win32-x64 失败：', pack.stderr || pack.stdout)
  process.exit(1)
}
const tgz = readdirSync(tmp).find((f) => f.endsWith('.tgz'))
const untar = spawnSync('tar', ['-xzf', tgz], { cwd: tmp, shell: true })
if (untar.status !== 0 || !existsSync(join(tmp, 'package', 'index.cjs'))) {
  console.error('解压 @img/sharp-win32-x64 失败')
  process.exit(1)
}

const target = join(siblings, '@img', 'sharp-win32-x64')
rmSync(target, { recursive: true, force: true })
mkdirSync(dirname(target), { recursive: true })
cpSync(join(tmp, 'package'), target, { recursive: true })
rmSync(tmp, { recursive: true, force: true })

// The Linux binaries are dead weight inside a Windows installer.
for (const dir of readdirSync(join(siblings, '@img'))) {
  if (dir.includes('linux')) rmSync(join(siblings, '@img', dir), { recursive: true, force: true })
}
for (const dir of readdirSync(store)) {
  if (dir.startsWith('@img+sharp') && dir.includes('linux')) rmSync(join(store, dir), { recursive: true, force: true })
}

const ok = existsSync(join(target, 'lib', `sharp-win32-x64-${version}.node`))
console.log(ok ? `已注入 Windows 版 sharp ${version}` : 'Windows 版 sharp 注入失败')
process.exit(ok ? 0 : 1)
