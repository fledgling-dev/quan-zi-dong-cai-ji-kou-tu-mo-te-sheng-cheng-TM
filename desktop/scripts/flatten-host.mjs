// pnpm standalone output keeps packages in a hidden node_modules/.pnpm store and exposes them through absolute symlinks.
// electron-builder skips dot-directories and cannot carry those links, so the installed host would have no dependencies.
// Rebuild node_modules as a plain flat tree of real directories.
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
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

// Turbopack's server code requires its hashed aliases even if standalone tracing omits the links.
// Read the route traces from the build before Electron packages the standalone server.
const aliases = join(host, 'next-host', 'node_modules')
const build = join(here, '..', '..', 'next-host')
const buildAliases = join(build, 'node_modules')
const server = join(build, 'server')
const requiredAliases = new Set()
for (const trace of readdirSync(server, { recursive: true }).filter((name) => name.endsWith('.nft.json'))) {
  const path = join(server, trace)
  for (const file of JSON.parse(readFileSync(path, 'utf8')).files) {
    const target = resolve(dirname(path), file)
    if (dirname(target) === buildAliases && /-[0-9a-f]{16}$/.test(target)) {
      requiredAliases.add(target.slice(buildAliases.length + 1))
    }
  }
}

if (existsSync(aliases)) {
  for (const alias of readdirSync(aliases)) {
    const full = join(aliases, alias)
    if (!lstatSync(full).isSymbolicLink()) continue
    rmSync(full, { force: true })
    requiredAliases.add(alias)
  }
}

for (const alias of requiredAliases) {
  const target = join(aliases, alias)
  if (existsSync(join(target, 'package.json'))) continue
  const base = alias.replace(/-[0-9a-f]{16}$/, '')
  const source = join(modules, base)
  if (!existsSync(join(source, 'package.json'))) {
    throw new Error(`主机模块别名 ${alias} 找不到对应依赖 ${base}`)
  }
  mkdirSync(aliases, { recursive: true })
  cpSync(source, target, { recursive: true, dereference: true })
  console.log(`已打包主机模块别名 ${alias}`)
}

for (const must of ['next', 'react', 'react-dom', 'sharp']) {
  if (!existsSync(join(modules, must, 'package.json'))) {
    console.error(`展平后缺少 ${must}`)
    process.exit(1)
  }
}
console.log('主机依赖已展平为真实目录')
