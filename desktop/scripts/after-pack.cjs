// electron-builder drops any directory named node_modules from extraResources, so the host's dependencies never reach the
// installed app. Copy them into the unpacked app after packing; the portable and installer targets are built from that folder.
const { cpSync, existsSync } = require('node:fs')
const { join } = require('node:path')

exports.default = async function afterPack(context) {
  const source = join(__dirname, '..', 'host', 'node_modules')
  if (!existsSync(source)) throw new Error('host/node_modules 不存在，请先运行 build:host')
  const target = join(context.appOutDir, 'resources', 'host', 'node_modules')
  cpSync(source, target, { recursive: true, dereference: true })

  const nested = join(__dirname, '..', 'host', 'next-host', 'node_modules')
  if (existsSync(nested)) {
    cpSync(nested, join(context.appOutDir, 'resources', 'host', 'next-host', 'node_modules'), { recursive: true, dereference: true })
  }
  console.log('  • 主机依赖已拷入安装包 ' + target)
}
