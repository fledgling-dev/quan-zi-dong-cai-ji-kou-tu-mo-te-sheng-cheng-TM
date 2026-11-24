// pnpm standalone output keeps packages in a hidden node_modules/.pnpm store and exposes them through absolute symlinks.
// electron-builder skips dot-directories and cannot carry those links, so the installed host would have no dependencies.
// Rebuild node_modules as a plain flat tree of real directories.
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, realpathSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const host = join(here, '..', 'host')
const modules = join(host, 'node_modules')
const store = join(modules, '.pnpm')

if (existsSync(store)) {
  const flat = join(host, 'node_modules.flat')
  rmSync(flat, { recursive: true, force: true })
  mkdirSync(flat, { recursive: true })

  const place = (name, from) => {
    const target = join(flat, name)
    if (existsSync(target)) return
    mkdirSync(dirname(target), { recursive: true })
    cpSync(from, target, { recursive: true, dereference: true })
  }

  // Direct dependencies first so their versions win over transitive duplicates.
  for (const name of readdirSync(modules)) {
    if (name === '.pnpm' || name === '.bin') continue
    const full = join(modules, name)
    if (name.startsWith('@') && !lstatSync(full).isSymbolicLink()) {
      for (const sub of readdirSync(full)) place(`${name}/${sub}`, realpathSync(join(full, sub)))
    } else {
      place(name, realpathSync(full))
    }
  }

  for (const entry of readdirSync(store)) {
    const inner = join(store, entry, 'node_modules')
    if (!existsSync(inner)) continue
    for (const name of readdirSync(inner)) {
      if (name === '.bin') continue
      const full = join(inner, name)
      if (name.startsWith('@')) {
        for (const sub of readdirSync(full)) place(`${name}/${sub}`, realpathSync(join(full, sub)))
      } else {
        place(name, realpathSync(full))
      }
    }
  }

  rmSync(modules, { recursive: true, force: true })
  cpSync(flat, modules, { recursive: true })
  rmSync(flat, { recursive: true, force: true })
}

// Next aliases externals as <name>-<hash> under next-host/node_modules, again as links into the build directory.
const aliases = join(host, 'next-host', 'node_modules')
if (existsSync(aliases)) {
  for (const alias of readdirSync(aliases)) {
    const full = join(aliases, alias)
    if (!lstatSync(full).isSymbolicLink()) continue
    const base = alias.replace(/-[0-9a-f]{16}$/, '')
    const source = join(modules, base)
    if (!existsSync(source)) {
      console.error(`别名 ${alias} 找不到对应依赖 ${base}`)
      process.exit(1)
    }
    rmSync(full, { force: true })
    cpSync(source, full, { recursive: true, dereference: true })
  }
}

for (const must of ['next', 'react', 'react-dom', 'sharp']) {
  if (!existsSync(join(modules, must, 'package.json'))) {
    console.error(`展平后缺少 ${must}`)
    process.exit(1)
  }
}
console.log('主机依赖已展平为真实目录')
