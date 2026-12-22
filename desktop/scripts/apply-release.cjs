'use strict'
// Overlay the verified 1.9.37 runtime on a freshly built standalone host.
const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const from = path.resolve(__dirname, '../../release/host')
const dest = path.resolve(__dirname, '../host')
if (!fs.existsSync(path.join(dest, 'node_modules/next'))) {
  throw new Error('Run npm run build:base first.')
}
const random = n => crypto.randomBytes(n).toString('hex')
const keys = {
  previewModeId: random(16),
  previewModeSigningKey: random(32),
  previewModeEncryptionKey: random(32),
  actionKey: crypto.randomBytes(32).toString('base64')
}
for (const name of fs.readdirSync(from, { recursive: true })) {
  const file = path.join(from, name)
  if (!fs.statSync(file).isFile()) continue
  const target = path.join(dest, name)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  let data = fs.readFileSync(file)
  if (data.includes('__MT_BUILD_')) {
    let text = data.toString('utf8')
    for (const [k,v] of Object.entries(keys)) text = text.replaceAll('__MT_BUILD_'+k+'__', v)
    if (text.includes('__MT_BUILD_')) throw Error(name)
    data = Buffer.from(text)
  }
  fs.writeFileSync(target, data)
}
console.log('Applied MT 1.9.37 host runtime')
