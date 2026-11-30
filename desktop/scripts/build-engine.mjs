// Packs the Python cutout engine (worker/sub_machine.py) into desktop/engine with PyInstaller, plus the light U2-Net model
// so cutting works offline on first launch. Needs Python 3.11+ with worker/requirements.txt installed.
import { spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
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

// GitHub release downloads occasionally answer with a transient error from CI runners, so retry before giving up.
async function download(url) {
  const attempts = 5
  let lastError = ''
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetch(url, { redirect: 'follow' })
      if (res.ok) return Buffer.from(await res.arrayBuffer())
      lastError = 'HTTP ' + res.status
    } catch (e) {
      lastError = e && e.message ? e.message : String(e)
    }
    if (attempt < attempts) {
      console.warn(`下载失败 ${url}：${lastError}（第 ${attempt}/${attempts} 次），${attempt * 10} 秒后重试`)
      await new Promise((resolve) => setTimeout(resolve, attempt * 10000))
    }
  }
  console.error('下载失败 ' + url + '：' + lastError)
  process.exit(1)
}

if (process.platform === 'win32') {
  // Windows (CI): freeze the sub machine into engine.exe.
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
  rmSync(work, { recursive: true, force: true })
} else {
  // Linux / macOS: cross-assemble a Windows runtime = embeddable CPython + win_amd64 wheels + the worker sources.
  const PY = '3.12.8'
  mkdirSync(join(out, 'python'), { recursive: true })
  const zip = join(work, 'python-embed.zip')
  mkdirSync(work, { recursive: true })
  writeFileSync(zip, await download(`https://www.python.org/ftp/python/${PY}/python-${PY}-embed-amd64.zip`))
  run('unzip', ['-q', zip, '-d', join(out, 'python')], root)
  const site = join(out, 'python', 'Lib', 'site-packages')
  run(
    'uv',
    [
      'pip', 'install', '--python-platform', 'x86_64-pc-windows-msvc', '--python-version', '3.12',
      '--only-binary', ':all:', '--link-mode', 'copy', '--target', site, '-r', join(root, 'worker', 'requirements.txt'),
    ],
    root,
  )
  // onnxruntime needs MSVCP140*.dll, which a clean Windows without the VC++ redistributable does not have (the engine would crash on start).
  const vcrt = join(work, 'vcrt')
  run(
    'uv',
    [
      'pip', 'install', '--python-platform', 'x86_64-pc-windows-msvc', '--python-version', '3.12',
      '--only-binary', ':all:', '--link-mode', 'copy', '--target', vcrt, 'msvc-runtime',
    ],
    root,
  )
  for (const dll of readdirSync(vcrt)) {
    if (/^(msvcp140|vcruntime140|concrt140|vcomp140)[\w]*\.dll$/i.test(dll)) cpSync(join(vcrt, dll), join(out, 'python', dll))
  }
  writeFileSync(join(out, 'python', 'python312._pth'), 'python312.zip\n.\n..\\app\nLib\\site-packages\nimport site\n')
  cpSync(join(root, 'worker', 'pod_extract'), join(out, 'app', 'pod_extract'), { recursive: true })
  cpSync(join(root, 'worker', 'sub_machine.py'), join(out, 'app', 'sub_machine.py'))
  rmSync(work, { recursive: true, force: true })
  prune(out)
}

mkdirSync(join(out, 'models'), { recursive: true })
writeFileSync(
  join(out, 'models', 'u2netp.onnx'),
  await download('https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx'),
)
const ok = existsSync(join(out, 'engine.exe')) || existsSync(join(out, 'python', 'python.exe'))
if (!ok) {
  console.error('未找到打包后的 engine')
  process.exit(1)
}
console.log('engine bundled into desktop/engine')

function prune(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (!entry.isDirectory()) continue
    if (entry.name === '__pycache__' || entry.name === 'tests' || entry.name === 'test') {
      rmSync(full, { recursive: true, force: true })
    } else {
      prune(full)
    }
  }
}
