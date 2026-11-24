// Packs the Python cutout engine (worker/sub_machine.py) into desktop/engine with PyInstaller, plus the light U2-Net model
// so cutting works offline on first launch. Needs Python 3.11+ with worker/requirements.txt installed.
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, '..', '..')
const work = join(here, '..', 'engine-build')
const out = join(here, '..', 'engine')
const python = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3')

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit' })
  if (r.status !== 0) {
    console.error(`${cmd} ${args.join(' ')} 失败`)
    process.exit(r.status ?? 1)
  }
}

rmSync(work, { recursive: true, force: true })
rmSync(out, { recursive: true, force: true })

run(
  python,
  [
    '-m', 'PyInstaller', '--noconfirm', '--clean', '--onedir', '--name', 'engine',
    '--paths', join(root, 'worker'),
    '--collect-all', 'onnxruntime',
    '--distpath', work,
    '--workpath', join(work, 'tmp'),
    '--specpath', join(work, 'tmp'),
    join(root, 'worker', 'sub_machine.py'),
  ],
  root,
)

cpSync(join(work, 'engine'), out, { recursive: true })
mkdirSync(join(out, 'models'), { recursive: true })

const res = await fetch('https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx', { redirect: 'follow' })
if (!res.ok) {
  console.error('下载 u2netp.onnx 失败：HTTP ' + res.status)
  process.exit(1)
}
writeFileSync(join(out, 'models', 'u2netp.onnx'), Buffer.from(await res.arrayBuffer()))
rmSync(work, { recursive: true, force: true })
if (!existsSync(join(out, 'engine.exe')) && !existsSync(join(out, 'engine'))) {
  console.error('未找到打包后的 engine')
  process.exit(1)
}
console.log('engine bundled into desktop/engine')
