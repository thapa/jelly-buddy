// node build-worker.mjs     after any change to shapes.js, lattice.js, logo.js or shape-data.js
// Packs the background work into one text, so the embed stays a single file.
import { execFileSync } from 'node:child_process'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
const src = fileURLToPath(new URL('./src/', import.meta.url)), out = join(src, 'worker-code.js'), tmp = join(src, '.worker.tmp.js')
writeFileSync(out, 'export default ""\n') // the worker itself never starts a worker
execFileSync(`npx --yes esbuild@0.25 "${join(src, 'shape-worker.js')}" --bundle --minify --format=iife --target=es2022 --outfile="${tmp}" --log-level=warning`, { stdio: 'inherit', shell: true })
const code = readFileSync(tmp, 'utf8').trim(); rmSync(tmp)
writeFileSync(out, `// Made by build-worker.mjs from shape-worker.js. Do not edit.\nexport default ${JSON.stringify(code)}\n`)
console.log('src/worker-code.js', (code.length / 1024).toFixed(1) + ' KB')
