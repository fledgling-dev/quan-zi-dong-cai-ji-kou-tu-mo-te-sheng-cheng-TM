// Next's standalone tracing only copies sharp's .node file, not the libvips DLLs it loads at startup, and on a
// Linux/macOS build machine it ships the wrong native package altogether. Either way the installed host crashes with
// ERR_DLOPEN_FAILED and the app shows "主机未启动". Replace @img/sharp-win32-x64 with the complete package from npm,
// on every build platform.
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const host = join(here, '..', 'host')
const modules = join(host, 'node_modules')
const store = join(modules, '.pnpm')

// Directories that should hold `sharp` next to its @img siblings: the pnpm store entry first, then a plain layout.
const candidates = []
if (existsSync(store)) {
  for (const entry of readdirSync(store)) {
    if (entry.startsWith('sharp@')) candidates.push(join(store, entry, 'node_modules'))
  }
}
candidates.push(modules, join(host, 'next-host', 'node_modules'))

const siblings = candidates.find((dir) => existsSync(join(dir, 'sharp', 'package.json')))
if (!siblings) {
  console.log('主机包里没有 sharp，跳过 Windows 原生库注入')
  process.exit(0)
}

const version = JSON.parse(readFileSync(join(siblings, 'sharp', 'package.json'), 'utf8')).version
console.log(`sharp ${version} 位于 ${siblings}`)

const tmp = mkdtempSync(join(tmpdir(), 'sharp-win-'))
const pack = spawnSync('npm', ['pack', `@img/sharp-win32-x64@${version}`, '--silent'], { cwd: tmp, shell: true, encoding: 'utf8' })
if (pack.status !== 0) {
  console.error('下载 @img/sharp-win32-x64 失败：', pack.stderr || pack.stdout)
  process.exit(1)
}
const tgz = readdirSync(tmp).find((f) => f.endsWith('.tgz'))
if (!tgz) {
  console.error('没有下载到 @img/sharp-win32-x64 压缩包')
  process.exit(1)
}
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
const imgDir = join(siblings, '@img')
for (const dir of readdirSync(imgDir)) {
  if (dir.includes('linux')) rmSync(join(imgDir, dir), { recursive: true, force: true })
}
if (existsSync(store)) {
  for (const dir of readdirSync(store)) {
    if (dir.startsWith('@img+sharp') && dir.includes('linux')) rmSync(join(store, dir), { recursive: true, force: true })
  }
}

const lib = join(target, 'lib')
const node = existsSync(join(lib, `sharp-win32-x64-${version}.node`)) || existsSync(join(lib, 'sharp-win32-x64.node'))
const dlls = existsSync(lib) ? readdirSync(lib).filter((n) => /^libvips.*\.dll$/i.test(n)) : []
if (!node || !dlls.length) {
  console.error(`Windows 版 sharp 注入失败：.node=${node}，DLL=${dlls.join(',') || '无'}`)
  process.exit(1)
}
console.log(`已注入 Windows 版 sharp ${version}（${dlls.join(', ')}）`)
