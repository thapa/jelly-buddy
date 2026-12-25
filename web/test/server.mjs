// Serves the project for test/snippets.html, with the site's snippets as plain JavaScript.
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const site = fileURLToPath(new URL('..', import.meta.url)), root = join(site, '..') + sep, types = { '.html': 'text/html', '.js': 'text/javascript' }
const code = execFileSync('npx --yes esbuild@0.25 --bundle --format=esm --loader=ts --log-level=warning', { cwd: site, shell: true, encoding: 'utf8', maxBuffer: 1e7, input: "export * from './src/lib/snippets'; export { SRC } from './src/lib/engine'" })
createServer(async (q, r) => {
  const path = decodeURIComponent(new URL(q.url, 'http://x').pathname), file = normalize(join(root, path)); if (!file.startsWith(root)) return r.writeHead(403).end()
  const body = path === '/snippets.js' ? code : await readFile(path === '/jelly.js' ? join(root, 'embed/dist/jelly.js') : file).catch(() => path === '/jelly.js' ? readFile(join(root, 'dist/jelly.js')) : null)
  body ? r.writeHead(200, { 'content-type': (types[extname(file)] || 'application/octet-stream') + '; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }).end(body) : r.writeHead(404).end()
}).listen(4194, '127.0.0.1', () => console.log('http://localhost:4194/web/test/snippets.html'))
