// Builds the site for GitHub Pages, where it lives in a folder named after the
// repository:  npm run build:pages  →  out/
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const site = fileURLToPath(new URL('..', import.meta.url)), next = fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url))
const { status } = spawnSync(process.execPath, [next, 'build'], { cwd: site, stdio: 'inherit', env: { ...process.env, SITE_BASE: '/jelly-buddy' } })
if (status) process.exit(status)

// On Windows, Next puts __next.studio.__PAGE__.txt in a folder __next.studio, where the browser does not look.
const flatten = (dir, name, to) => { for (const f of readdirSync(join(dir, name), { withFileTypes: true })) f.isDirectory() ? flatten(join(dir, name), f.name, [to[0], to[1] + '.' + f.name]) : renameSync(join(dir, name, f.name), join(to[0], to[1] + '.' + f.name)) }
const out = join(site, 'out')
for (const page of [out, ...readdirSync(out, { withFileTypes: true }).filter(f => f.isDirectory()).map(f => join(out, f.name))])
  for (const f of readdirSync(page, { withFileTypes: true })) if (f.isDirectory() && f.name.startsWith('__next.')) { flatten(page, f.name, [page, f.name]); rmSync(join(page, f.name), { recursive: true }) }
if (!existsSync(join(out, 'studio/__next.studio.__PAGE__.txt'))) console.warn('The studio cannot be loaded ahead: __next.studio.__PAGE__.txt is missing')
writeFileSync(new URL('../out/.nojekyll', import.meta.url), '') // folders that start with _ are served too
