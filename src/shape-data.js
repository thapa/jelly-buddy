// Everything worked out once per shape: its skin, its springs, where bubbles,
// glitter and sprinkles sit. It takes a few tenths of a second, so it happens
// in the background. Where that is not allowed, it is done a few milliseconds
// at a time instead.
import { SHAPES, meshSteps, gradient } from './shapes.js'
import { latticeOf } from './lattice.js'
import { cushion, isLogo, logoSteps } from './logo.js'
import WORKER from './worker-code.js'

export function* shapeSteps(name) {
  const made = isLogo(name) ? yield* logoSteps(name) : null, logo = made?.logo // a logo nobody can read becomes a gumdrop
  const s = logo ? { ...logo, f: cushion(logo.U, logo.top) } : SHAPES[name] || SHAPES.gumdrop, { fine, coarse } = made || (yield* meshSteps(s.f))
  yield
  // A few air bubbles, well inside.
  const bubbles = []; let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  while (bubbles.length < 34 * 4) {
    const p = [rnd() * 2.4 - 1.2, rnd() * 2.2 - 1.1, rnd() * 2 - 1]
    if (s.f(...p) < -0.24) bubbles.push(...p, 0.011 + 0.026 * rnd() ** 3)
  }
  // Places for glitter and sprinkles: under the skin, spread out, clear of the face.
  const scatter = (count, gap, size, lo, hi, tries) => {
    const at = [], turn = []
    for (let i = 0; i < tries && at.length < count * 4; i++) {
      const p = [rnd() * 2.8 - 1.4, rnd() * 2.6 - 1.3, rnd() * 2.2 - 1.1], d = s.f(...p); if (d > -0.05) continue
      const deep = -d / Math.max(0.35, Math.hypot(...gradient(s.f, ...p))); if (deep < lo || deep > hi) continue
      if (p[2] > -0.1 && ((p[0] - s.face.x) / (s.face.eye + 0.27)) ** 4 + ((p[1] - s.face.y + 0.04) / 0.31) ** 4 < 1) continue
      let near = false; for (let k = 0; k < at.length && !near; k += 4) near = (at[k] - p[0]) ** 2 + (at[k + 1] - p[1]) ** 2 + (at[k + 2] - p[2]) ** 2 < gap * gap
      if (near) continue
      const z = rnd() * 2 - 1, a = rnd() * 6.2832, r = Math.sqrt(1 - z * z)
      at.push(...p, size * (0.75 + 0.5 * rnd())); turn.push(r * Math.cos(a), r * Math.sin(a), z, rnd() * 0.999)
    }
    return { at: new Float32Array(at), turn: new Float32Array(turn), count: at.length / 4 }
  }
  const glitter = scatter(260, 0.085, 0.028, 0.035, 0.42, 9000)
  yield
  const sprinkles = scatter(110, 0.17, 0.026, 0.1, 0.5, 9000)
  yield
  return { logo, fine, coarse, bubbles: new Float32Array(bubbles), bits: { glitter, sprinkles }, lattice: latticeOf(s, fine.bottom, fine.top) }
}

const cache = {}, waiting = {}, making = {}
const logos = [] // the last few; dragging a slider makes many
const keep = (name, d) => {
  cache[name] = d.logo ? { ...d.logo, f: cushion(d.logo.U, d.logo.top), ...d } : { ...(SHAPES[name] || SHAPES.gumdrop), ...d }
  if (isLogo(name)) { logos.push(name); if (logos.length > 12) delete cache[logos.shift()] }
  asked.delete(name); delete making[name]; waiting[name]?.forEach(f => f()); delete waiting[name]
}

// --- in the background ---
let crew = null, asked = new Set()
function helpers() {
  if (crew) return crew
  crew = []
  try {
    const url = URL.createObjectURL(new Blob([WORKER], { type: 'text/javascript' }))
    const w = new Worker(url); hire(w); crew.url = url
  } catch { crew.length = 0 } // a strict page may not allow it
  return crew
}
function hire(w) {
  w.load = 0
  w.onmessage = e => { w.load--; if (!cache[e.data[0]]) keep(...e.data) }
  // Not allowed after all: whatever was asked for is made here instead.
  w.onerror = e => { e.preventDefault?.(); crew.forEach(x => x.terminate()); crew.length = 0; asked = new Set() }
  crew.push(w)
}
function send(name) {
  const c = helpers(); if (!c.length) return false
  if (asked.has(name)) return true
  asked.add(name)
  let w = c.reduce((a, b) => (b.load < a.load ? b : a))
  // More than one shape at a time: a second and third pair of hands.
  if (w.load && c.length < Math.min(3, (globalThis.navigator?.hardwareConcurrency || 2) - 1)) try { hire(w = new Worker(c.url)); w = c.at(-1) } catch {}
  w.load++; w.postMessage(name)
  return true
}

// True once the shape can be used. Until then it is being worked on.
export function prepareShape(name, budget = 5) {
  if (cache[name]) return true
  if (budget !== Infinity) {
    if (send(name)) return false
    const busy = Object.keys(making)[0]; if (busy && busy !== name) return false // one after the other
  }
  const steps = making[name] ||= shapeSteps(name), end = performance.now() + budget
  do { const r = steps.next(); if (r.done) { keep(name, r.value); return true } } while (performance.now() < end)
  return false
}
export const shapeReady = name => new Promise(done => {
  if (prepareShape(name)) return done()
  ;(waiting[name] ||= []).push(done)
  const go = () => { if (!cache[name]) { prepareShape(name, 6); setTimeout(go, crew?.length ? 60 : 0) } }
  setTimeout(go, crew?.length ? 60 : 0)
})
export function shapeData(name) { prepareShape(name, Infinity); return cache[name] }
