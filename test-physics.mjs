// Checks the soft body on its own: no blow-ups, a sane jiggle, sides that bulge.
import { SHAPES, buildMeshes } from './src/shapes.js'
import { Lattice } from './src/lattice.js'
import { cushion, logoSteps, packLogo } from './src/logo.js'
let bad = 0
const check = (ok, text) => { console.log((ok ? 'ok   ' : 'FAIL ') + text); if (!ok) bad++ }
const only = process.argv[2]
// A few logos too: a hole, separate parts, thin lines, a wide word.
const round = (x, y, r, n = 28) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(i / n * 6.2832), y + r * Math.sin(i / n * 6.2832)]), box = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]
const LOGOS = {
  'logo-ring': [[round(0, 0, 0.95), round(0, 0, 0.5)]], 'logo-parts': [[round(-0.5, 0.5, 0.42), box(0.1, 0.1, 0.8, 0.8), box(-0.9, -0.9, 0.8, 0.8), round(0.5, -0.5, 0.42)], [round(-0.5, 0.5, 0.42)]],
  'logo-thin': [[round(0, 0, 0.95), round(0, 0, 0.9), box(-0.5, -0.03, 1, 0.06)]], 'logo-word': [[box(-1.1, -0.2, 0.5, 0.4), box(-0.5, -0.2, 0.4, 0.4), box(0, -0.2, 0.5, 0.4), box(0.6, -0.2, 0.5, 0.4)]],
}
const all = { ...SHAPES }
for (const [name, layers] of Object.entries(LOGOS)) {
  if (only && name !== only) continue
  const steps = logoSteps('logo:0.40:' + packLogo(layers)); let r; do r = steps.next(); while (!r.done)
  all[name] = { ...r.value.logo, f: cushion(r.value.logo.U, r.value.logo.top), made: r.value }
}
for (const [name, s] of Object.entries(all)) {
  if (only && name !== only) continue
  let t = performance.now()
  const m = (s.made || buildMeshes(s.f)).fine
  const L = new Lattice(); L.build(s, m.bottom, m.top)
  console.log(`\n${name}: y ${m.bottom.toFixed(2)}..${m.top.toFixed(2)}, ${L.nodes.length} points, ${L.ea.length} springs, built in ${(performance.now() - t).toFixed(0)} ms`)
  let worst = 0
  for (let i = 0; i < m.count; i++) worst = Math.max(worst, Math.abs(s.f(...m.pos.subarray(i * 3, i * 3 + 3))))
  check(worst < 0.01, `mesh sits on the surface (off by ${worst.toFixed(4)})`)
  let flipped = 0, long = 0
  for (let k = 0; k < m.idx.length; k += 3) {
    const [A, B, C] = [0, 1, 2].map(o => m.pos.subarray(m.idx[k + o] * 3, m.idx[k + o] * 3 + 3)), N = m.nrm.subarray(m.idx[k] * 3, m.idx[k] * 3 + 3)
    const e = [0, 1, 2].map(i => B[i] - A[i]), g = [0, 1, 2].map(i => C[i] - A[i])
    const c = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]
    if (c[0] * N[0] + c[1] * N[1] + c[2] * N[2] <= 0) flipped++
    long = Math.max(long, Math.hypot(...e))
  }
  check(!flipped, `no folded triangles (${flipped}), longest edge ${long.toFixed(3)}`)
  for (const softness of [0, 0.5, 1]) for (const wobble of [0, 0.5, 1]) {
    L.reset()
    const opt = { softness, wobble, stiff: s.stiff }, dt = 1 / 60
    // sideways knock, watch the top sway
    L.inertia([1.5, 0, 0], 0)
    const xs = []
    let ms = performance.now()
    for (let i = 0; i < 360; i++) { L.step(dt, opt, []); xs.push(L.sample(0, m.top * 0.7, 0)[0]) }
    ms = (performance.now() - ms) / 360
    const cross = []; for (let i = 1; i < 360; i++) if (xs[i - 1] * xs[i] < 0 && Math.abs(xs[i - 1] - xs[i]) > 1e-5) cross.push(i)
    const hz = cross.length > 2 ? (cross.length - 1) / 2 / ((cross.at(-1) - cross[0]) * dt) : 0
    const peak = Math.max(...xs.map(Math.abs)), end = Math.max(...xs.slice(300).map(Math.abs))
    const settle = xs.findLastIndex(x => Math.abs(x) > peak * 0.05) * dt
    // hard poke in the front, held
    L.reset()
    const g = L.grip([0, 0.1, 0.8], 0.3); g.target = [0, 0, -0.5]; g.k = 5000
    for (let i = 0; i < 60; i++) L.step(dt, opt, [g])
    const dent = L.sample(0, 0.1, 0.8)[2], side = L.sample(0.6, 0.1, 0)[0]
    const maxU = Math.max(...L.u.map(Math.abs))
    check(end < peak && maxU < 2 && Number.isFinite(maxU), `soft ${softness} wobble ${wobble}: sway ${hz.toFixed(1)} Hz, peak ${peak.toFixed(3)}, settles ${settle.toFixed(1)} s | poke ${dent.toFixed(2)}, side bulge ${side.toFixed(3)} | ${ms.toFixed(2)} ms/frame`)
  }
}
console.log(bad ? `\n${bad} problem(s)` : '\nall good'); process.exit(bad ? 1 : 0)
