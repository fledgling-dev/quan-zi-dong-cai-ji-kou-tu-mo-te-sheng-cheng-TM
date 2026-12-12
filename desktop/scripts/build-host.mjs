// Builds the Next.js host as a standalone server and copies it into desktop/host,
// which electron-builder ships as resources/host inside the installer.
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const out = join(here, '..', 'host')
const requireFromRoot = createRequire(join(root, 'package.json'))
const nextBin = requireFromRoot.resolve('next/dist/bin/next')

// next/font/google downloads fonts at build time; fonts.gstatic.com occasionally answers 500, so retry the build.
const attempts = 3
let run
for (let attempt = 1; attempt <= attempts; attempt++) {
  run = spawnSync(process.execPath, [nextBin, 'build'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, POD_STANDALONE: '1', NEXT_TELEMETRY_DISABLED: '1' },
  })
  if (run.status === 0) break
  if (attempt < attempts) {
    console.warn(`next build 失败（第 ${attempt}/${attempts} 次），15 秒后重试`)
    await new Promise((resolve) => setTimeout(resolve, 15000))
  }
}
if (run.status !== 0) process.exit(run.status ?? 1)

const standalone = join(root, 'next-host', 'standalone')
if (!existsSync(join(standalone, 'server.js'))) {
  console.error('未找到 next-host/standalone/server.js，next build 没有产出 standalone')
  process.exit(1)
}

rmSync(out, { recursive: true, force: true })
cpSync(standalone, out, { recursive: true, dereference: true })
cpSync(join(root, 'next-host', 'static'), join(out, 'next-host', 'static'), { recursive: true })
if (existsSync(join(root, 'public'))) cpSync(join(root, 'public'), join(out, 'public'), { recursive: true })

// Tracing can drag in local dev data or the desktop folder itself; neither belongs in the installer.
for (const junk of ['pod-data', 'desktop', 'worker', 'data', '.git', '.env.development.local']) {
  rmSync(join(out, junk), { recursive: true, force: true })
}
// Also needed on Windows: standalone tracing leaves out sharp's libvips DLLs.
const win = spawnSync(process.execPath, [join(here, 'win-sharp.mjs')], { stdio: 'inherit' })
if (win.status !== 0) process.exit(win.status ?? 1)
const flatten = spawnSync(process.execPath, [join(here, 'flatten-host.mjs')], { stdio: 'inherit' })
if (flatten.status !== 0) process.exit(flatten.status ?? 1)
console.log('host bundled into desktop/host')
