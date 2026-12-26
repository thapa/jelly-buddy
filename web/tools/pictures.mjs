// Makes the ready-made pictures of the site: the wall of characters, the icons,
// and the gummies of the playground (only those: add ?play, only its clothes: ?wear), and the crew on the landing page (?home). They are drawn by the jelly itself, so a browser does
// the work:  node tools/pictures.mjs  and open http://localhost:4192
import { createServer } from 'node:http'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WALL } from '../src/lib/wall.ts'
import { wrapper } from '../src/lib/flavour.ts'

const site = fileURLToPath(new URL('..', import.meta.url)), root = join(site, '..') + sep, types = { '.html': 'text/html', '.js': 'text/javascript' }
createServer(async (q, r) => {
  const path = decodeURIComponent(new URL(q.url, 'http://x').pathname)
  if (path === '/list') return r.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ wall: WALL, night: wrapper('#ff5fb7', true).page, day: wrapper('#ff2f5b') }))
  const name = /^\/save\/((?:wall\/\d+|play\/[a-z-]+|home\/[a-z0-9-]+|icon|apple-icon|share)\.(?:webp|png|jpg|svg|json))$/.exec(path)?.[1]
  if (name && q.method === 'POST') {
    const parts = []; for await (const p of q) parts.push(p)
    for (const d of ['wall', 'play', 'home']) await mkdir(join(site, 'public', d), { recursive: true }); await writeFile(join(site, 'public', name), Buffer.concat(parts)); console.log(name, Buffer.concat(parts).length); return r.writeHead(204).end()
  }
  const file = normalize(join(root, path === '/' ? 'web/tools/pictures.html' : path)); if (!file.startsWith(root)) return r.writeHead(403).end()
  const body = await readFile(file).catch(() => null)
  if (!body) return r.writeHead(404).end()
  r.writeHead(200, { 'content-type': (types[extname(file)] || 'application/octet-stream') + '; charset=utf-8' }).end(body)
}).listen(4192, '127.0.0.1', () => console.log('Open http://localhost:4192'))
