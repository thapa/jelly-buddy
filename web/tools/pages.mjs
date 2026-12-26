// Builds the site for GitHub Pages, where it lives in a folder named after the
// repository:  npm run build:pages  →  out/
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const site = fileURLToPath(new URL('..', import.meta.url)), next = fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url))
// Two builds at once spoil each other, so the second one waits. A lock older than three minutes was left behind.
const lock = join(site, '.building'), age = () => { try { return Date.now() - statSync(lock).mtimeMs } catch { return 1e9 } }
for (let told = false; ;) {
  try { mkdirSync(lock); break } catch { if (age() > 180000) { rmSync(lock, { recursive: true, force: true }); continue } }
  if (!told) console.log('Another build is running, waiting for it'); told = true; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500)
}
process.on('exit', () => rmSync(lock, { recursive: true, force: true }))

const { status } = spawnSync(process.execPath, [next, 'build'], { cwd: site, stdio: 'inherit', env: { ...process.env, SITE_BASE: '/jelly-buddy' } })
if (status) process.exit(status)

// On Windows, Next puts __next.studio.__PAGE__.txt in a folder __next.studio, where the browser does not look.
const flatten = (dir, name, to) => { for (const f of readdirSync(join(dir, name), { withFileTypes: true })) f.isDirectory() ? flatten(join(dir, name), f.name, [to[0], to[1] + '.' + f.name]) : renameSync(join(dir, name, f.name), join(to[0], to[1] + '.' + f.name)) }
const out = join(site, 'out')
for (const page of [out, ...readdirSync(out, { withFileTypes: true }).filter(f => f.isDirectory() && !f.name.startsWith('__next.')).map(f => join(out, f.name))])
  for (const f of readdirSync(page, { withFileTypes: true })) if (f.isDirectory() && f.name.startsWith('__next.')) { flatten(page, f.name, [page, f.name]); rmSync(join(page, f.name), { recursive: true }) }
if (!readdirSync(join(out, 'studio')).some(f => /^__next\..*studio\.__PAGE__\.txt$/.test(f))) console.warn('The studio cannot be loaded ahead: __next.studio.__PAGE__.txt is missing')
writeFileSync(new URL('../out/.nojekyll', import.meta.url), '') // folders that start with _ are served too

// While build-worker.mjs runs, src/worker-code.js is empty for a moment. A site built just then shows no jelly at all.
const empty = [], full = []
for (const f of readdirSync(join(out, '_next/static'), { recursive: true })) if (f.endsWith('.js')) {
  const s = readFileSync(join(out, '_next/static', f), 'utf8')
  if (/new Blob\(\[(""|''|``)\]/.test(s)) empty.push(f); if (s.includes('.coarse.idx.slice()')) full.push(f)
}
if (empty.length || !full.length) { console.error('Do not publish this: the jelly worker is missing.', empty.join(' ')); rmSync(join(out, 'index.html')); process.exit(1) }
