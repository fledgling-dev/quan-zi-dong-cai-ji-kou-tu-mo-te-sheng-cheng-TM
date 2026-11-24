// Bundles the same userscript the host serves into the desktop app, so both always ship identical logic.
// The host URL comes from LICENSE_SERVER; the ingest key stays a placeholder and is handed out by the license check after unlock.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildUserscript, SITES, PLATFORM_NAMES, DEFAULT_SKIP_WORDS, DEFAULT_REMOVE_WORDS } from '../../lib/collector/userscript.ts'

const here = dirname(fileURLToPath(import.meta.url))
const licenseServer = String(process.env.LICENSE_SERVER || '').replace(/\/+$/, '')
if (!licenseServer) {
  console.warn('LICENSE_SERVER 未设置：请先设为主机网址，例如 LICENSE_SERVER=https://你的主机.vercel.app')
}
const code = buildUserscript(licenseServer, '__HOST_KEY__')

const header = code.slice(0, code.indexOf('// ==/UserScript=='))
const meta = (key) => [...header.matchAll(new RegExp('^// @' + key + '\\s+(.+)$', 'gm'))].map((m) => m[1].trim())

function globToRegex(glob) {
  const m = glob.match(/^(\*|https?):\/\/([^/]+)(\/.*)$/)
  if (!m) throw new Error('Unsupported @match: ' + glob)
  const scheme = m[1] === '*' ? 'https?' : m[1]
  const host = m[2].startsWith('*.')
    ? '([^/]+\\.)?' + m[2].slice(2).replace(/\./g, '\\.')
    : m[2].replace(/\./g, '\\.')
  const path = m[3].replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
  return '^' + scheme + ':\\/\\/' + host + path + '$'
}

const matches = [
  ...meta('match').map(globToRegex),
  ...meta('include').map((r) => r.replace(/^\/|\/$/g, '')),
]

const platforms = Object.entries(PLATFORM_NAMES).map(([id, name]) => ({
  id,
  name,
  sites: SITES.filter((s) => s.p === id).map((s) => ({
    id: s.id,
    lang: s.lang,
    men: s.men,
    women: s.women,
    name: s.name,
    url: s.origin + (s.prefix ? '/' + s.prefix : ''),
  })),
}))

const out = join(here, '..', 'src', 'generated', 'collector.json')
mkdirSync(dirname(out), { recursive: true })
writeFileSync(
  out,
  JSON.stringify({
    name: meta('name')[0],
    version: meta('version')[0],
    licenseServer,
    matches,
    platforms,
    defaultSkip: DEFAULT_SKIP_WORDS.join('，'),
    defaultRemove: DEFAULT_REMOVE_WORDS.join('，'),
    code,
  }),
)
console.log('collector.json written: v' + meta('version')[0] + ', ' + matches.length + ' match rules')
