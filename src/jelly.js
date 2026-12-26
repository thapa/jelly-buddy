// One jelly character. Give it a canvas; it does the rest.
//   const j = new Jelly(canvas, { shape: 'star', color: '#ff3d6e' })
//   j.set({ softness: .8 });  j.mood('asleep');  j.hop();  j.destroy()
import { Renderer, FLOOR, shapeData, prepareShape, shapeReady } from './renderer.js'
import { Lattice } from './lattice.js'
import { gradient } from './shapes.js'
import { FIELDS, START, shapeId } from './character.js'
import { isLogo } from './logo.js'
import { Wardrobe, dressed, hatHeight } from './wear.js'

const { sin, cos, min, max, abs, sqrt, hypot, exp, tanh, PI } = Math
const clamp = (x, a = 0, b = 1) => min(b, max(a, x))
const mix = (a, b, t) => a + (b - a) * t
const linear = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
export const hexToLinear = h => [1, 3, 5].map(i => linear(parseInt(h.slice(i, i + 2), 16) / 255))
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = a => { const l = hypot(...a) || 1; return a.map(c => c / l) }

// Eyes: half width, half height, turn, bend. Mouth: half width, opening, bend, drop.
const EYE = [0.09, 0.13, 0, 0], ARCH = [0.1, 0.016, 0, -0.06], NAP = [0.1, 0.016, 0, 0.05]
export const MOODS = {
  idle:     { eyes: [EYE, EYE], mouth: [0.066, 0, 0.042, 0.155], cheeks: 1 },
  wink:     { eyes: [EYE, ARCH], mouth: [0.074, 0.040, 0.03, 0.175], cheeks: 1.3 },
  wide:     { eyes: [[0.118, 0.162, 0, 0], [0.118, 0.162, 0, 0]], mouth: [0.036, 0.046, 0, 0.215], cheeks: 0.7 },
  thinking: { eyes: [[0.082, 0.112, 0, 0], [0.082, 0.112, 0, 0]], mouth: [0.04, 0, -0.012, 0.165], cheeks: 0.8 },
  notify:   { eyes: [[0.1, 0.142, 0, 0], [0.1, 0.142, 0, 0]], mouth: [0.078, 0.052, 0.03, 0.185], cheeks: 1.3 },
  asleep:   { eyes: [NAP, NAP], mouth: [0.03, 0.022, 0, 0.17], cheeks: 1.1 },
  failed:   { eyes: [[0.082, 0.056, 0.42, 0], [0.082, 0.056, -0.42, 0]], mouth: [0.062, 0, -0.05, 0.185], cheeks: 0.3 },
  happy:    { eyes: [ARCH, ARCH], mouth: [0.082, 0.056, 0.036, 0.185], cheeks: 1.6 },
  shy:      { eyes: [[0.098, 0.016, -0.3, 0.02], [0.098, 0.016, 0.3, 0.02]], mouth: [0.034, 0, -0.014, 0.165], cheeks: 2 },
}
const TICKLED = { eyes: [ARCH, ARCH], mouth: [0.082, 0.056, 0.036, 0.185], cheeks: 1.6 }
const TUGGED = { eyes: [[0.108, 0.15, 0, 0], [0.108, 0.15, 0, 0]], mouth: [0.04, 0.05, 0, 0.215], cheeks: 0.8 }
const PETTED = { eyes: [ARCH, ARCH], mouth: [0.066, 0, 0.042, 0.155], cheeks: 1.5 }
const BASHFUL = { eyes: [[0.084, 0.112, 0, 0], [0.084, 0.112, 0, 0]], mouth: [0.034, 0, 0.012, 0.15], cheeks: 1.9 }
const NONE = new Float32Array(16 ** 3 * 4), none = () => NONE
const flat = e => [...e.eyes[0], ...e.eyes[1], ...e.mouth, e.cheeks]

// How each temper differs: how quickly it looks, how far it leans, how much it
// bounces back, how it breathes.
const NATURES = {
  friendly: { quick: 11, lean: 1, bounce: 1, breath: [0.013, 2.3] },
  calm: { quick: 3.6, lean: 0.6, bounce: 0.5, breath: [0.022, 1.25] },
  playful: { quick: 17, lean: 2.3, bounce: 1.3, breath: [0.015, 3.1] },
  shy: { quick: 9, lean: 0.8, bounce: 0.75, breath: [0.012, 2.6] },
}
// Each style of eyes and mouth is a different cut of the same moods.
const EYE_CUT = { glossy: [1, 1], dots: [0.56, 0.46], tall: [0.66, 1.14], googly: [1.3, 0.96], sparkle: [1.24, 1.16], sleepy: [1.16, 1.06] }
const dress = (e, o, squash = 1) => {
  const [w, h] = EYE_CUT[o.eyes], eye = i => { const q = e.slice(i, i + 4), open = clamp((q[1] - 0.02) / 0.03); q[0] *= mix(1, w, open); q[1] *= mix(1, h * squash, open); return q }
  const eyeL = eye(0), eyeR = eye(4)
  if (o.eyes === 'sleepy') { eyeL[2] += 0.29; eyeR[2] -= 0.29 }
  const m = e.slice(8, 12), glad = clamp((m[2] - 0.006) / 0.02)
  if (o.mouth === 'grin') { m[0] = mix(m[0], max(m[0], 0.096), glad); m[1] = mix(m[1], max(m[1], 0.052), glad); m[3] += 0.018 * glad }
  if (o.mouth === 'tiny') { m[0] *= 0.55; m[1] *= 0.7; m[2] *= 0.6 }
  return { eyeL, eyeR, mouth: m }
}
const kinds = o => [FIELDS.eyes.choices.indexOf(o.eyes), FIELDS.mouth.choices.indexOf(o.mouth)]
const blendOf = (a, b, t) => a.map((c, i) => mix(sqrt(c), sqrt(b[i]), t) ** 2)

// Two versions of one logo?
const same = (a, b) => isLogo(a) && isLogo(b) && a.slice(9) === b.slice(9)

export const DEFAULTS = {
  ...START, background: '#ffe9ed', dark: false, shift: [0, 0], room: [1, 1], // room: the share of the canvas it may fill
  above: 0, // extra canvas above the usual view, as a share of it, for leaping into
  pixels: 3e6, // never draw more than this many
}

export class Jelly {
  constructor(canvas, options = {}) {
    this.canvas = canvas
    this.r = new Renderer(canvas)
    this.body = new Lattice()
    this.opt = { ...DEFAULTS }
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    this.time = 0; this.yaw = 0; this.yawV = 0; this.elev = 0.17; this.elevRest = 0.17
    this.s = 1; this.sV = 0; this.lean = [0, 0]; this.leanV = [0, 0]
    this.at = [0, 0, 0]; this.v = [0, 0, 0]; this.crouch = 0; this.jump = 0; this.grow = 1; this.growV = 0
    this.gaze = [0, 0]; this.look = [0, 0]; this.lookFor = 0; this.blinkIn = 2; this.blink = 0
    this.moodName = 'idle'; this.moodTime = 0; this.expr = flat(MOODS.idle)
    this.extra = { think: 0, notify: 0, sleep: 0 }; this.extraV = { think: 0, notify: 0, sleep: 0 }
    this.ptr = null; this.grab = null; this.spin = null; this.coast = false; this.grips = []
    this.touch = [0, 0, 0, 0.2]; this.touchBy = [0, 0, 0]; this.touchV = [0, 0, 0]
    this.quality = 1; this.slow = 0; this.jobs = []; this.ground = 1; this.entrance = true
    this.fear = 0; this.pet = 0; this.itch = 3; this.near = 0; this.dims = [1, 1, 1]; this.dimsTo = [1, 1, 1]
    this.closet = new Wardrobe(this)
    this.set({ ...DEFAULTS, ...options }, true)
    this.listen()
    this.last = 0
    this.loop = t => {
      this.raf = requestAnimationFrame(this.loop)
      const dt = this.last ? min((t - this.last) / 1000, 0.05) : 1 / 60
      const frame = this.last ? t - this.last : 16
      this.pace(t - this.last); this.last = t
      if (!this.r.ready()) return
      this.update(dt); this.work(frame); this.render()
    }
    this.raf = requestAnimationFrame(this.loop)
  }

  set(o, now) {
    Object.assign(this.opt, o)
    if (o.color) this.colorTo = hexToLinear(this.opt.color)
    this.colorBTo = hexToLinear(this.opt.color2 || this.opt.color)
    this.dimsTo = [this.opt.wide, this.opt.tall, this.opt.deep]
    if (o.background) this.bgTo = hexToLinear(o.background)
    if ('dark' in o) this.darkTo = o.dark ? 1 : 0
    if (now) { this.color = [...this.colorTo]; this.colorB = [...this.colorBTo]; this.dims = [...this.dimsTo]; this.bg = [...this.bgTo]; this.dark = this.darkTo }
    this.closet.set(this.opt, now)
    const id = shapeId(this.opt)
    if (now) this.become(this.wanted = id)
    else if (id !== this.wanted) this.ask(this.wanted = id)
    return this
  }
  ask(id) {
    if (this.shape === id) return
    // Dragging a slider asks for many versions of a logo: one at a time, and always the latest next.
    if (isLogo(id)) { if (this.busy) return; this.busy = !prepareShape(id) }
    if (prepareShape(id)) return this.become(id)
    shapeReady(id).then(() => {
      if (isLogo(id)) this.busy = false
      if (this.wanted === id) { if (this.shape !== id) this.become(id) }
      else if (isLogo(id)) { if (same(id, this.wanted) && same(id, this.shape)) this.become(id); this.ask(this.wanted) }
    })
  }
  // Pictures for buttons are made between frames, never all at once.
  work(frame = 16) {
    this.r.collect()
    // One that has to wait for its shape lets the others go first.
    const end = performance.now() + clamp(frame * 0.3, 5, 60), list = this.jobs
    for (let i = 0; i < list.length && performance.now() < end;) { const job = list[i]; if (job() === false) i++; else { const at = list.indexOf(job); if (at >= 0) list.splice(at, 1) } }
  }

  become(name) {
    const d = this.data = shapeData(name), again = this.shape && same(this.shape, name); this.shape = name
    this.release(true); this.closet.was = null
    this.body.use(d.lattice)
    this.height = d.fine.top - d.fine.bottom
    this.skin = new Float32Array(d.coarse.count * 3)
    // Where the badge and the sleep bubble attach.
    const surface = dir => { let a = 0, b = 2.4; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; d.f(...dir.map(c => c * m)) < 0 ? a = m : b = m } return dir.map(c => c * a) }
    this.badge = d.badge || surface(unit([0.66, 0.72, 0.3]))
    const f = d.face, x = f.x + 0.07 * f.scale, y = f.y - 0.17 * f.scale
    let a = 0, b = 2; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; d.f(x, y, m) < 0 ? a = m : b = m }
    this.nose = [x, y, a]
    if (again) return
    // It arrives by dropping in.
    if (this.calm) { this.at[1] = 0; this.v[1] = 0 } else if (!this.entrance) { this.grow = 0.8; this.growV = 5 } else { this.at[1] = 1.15; this.v[1] = -1.2; this.s = 1.12; this.sV = 0; this.grow = 0.72; this.growV = 4 }
  }

  mood(name) {
    if (!MOODS[name]) return this
    this.moodName = name; this.moodTime = 0
    if (name === 'wide') this.hop(0.75)
    else if (name === 'notify') this.hop(1)
    else if (name === 'failed') this.sV -= 2.2
    else if (name !== 'asleep') this.sV -= 1.2
    return this
  }

  hop(strength = 1) { if (!this.calm && this.at[1] <= 0 && !this.jump) { this.crouch = 0.11; this.jump = 3.1 * sqrt(strength) } return this }

  // Straight off the floor, no wind-up.
  spring(v) { if (!this.calm && this.at[1] <= 0) { this.v[1] = v; this.at[1] = 0.001 } }

  // --- the same bend as on the graphics card, for touch ---
  place(X, out = [0, 0, 0]) {
    const u = this.body.sample(X[0], X[1], X[2], out), b = this.data.fine.bottom
    const T = this.touch, D = this.touchBy, q = ((X[0] - T[0]) ** 2 + (X[1] - T[1]) ** 2 + (X[2] - T[2]) ** 2) / (T[3] * T[3]), g = (1 - 0.16 * q) * exp(-0.5 * q)
    const px = X[0] + u[0] + D[0] * g, py = X[1] + u[1] + D[1] * g, pz = X[2] + u[2] + D[2] * g
    const h = clamp((py - b) / this.height, -0.1, 1.4), wide = 1 + (1 / sqrt(this.s) - 1) * (1.3 - 0.6 * h), k = this.scale()
    const x = (px * wide * this.dims[0] + this.lean[0] * h * h) * k, z = (pz * wide * this.dims[2] + this.lean[1] * h * h) * k
    const y = ((py - b) * this.s * this.dims[1] - 0.22 * (this.lean[0] ** 2 + this.lean[1] ** 2) * h * h) * k + this.at[1]
    const c = cos(this.yaw), s = sin(this.yaw)
    out[0] = c * x + s * z + this.at[0]; out[2] = -s * x + c * z + this.at[2]
    out[1] = 0.5 * (y + sqrt(y * y + 0.0006)) + FLOOR
    return out
  }
  scale() { return this.opt.size * this.grow }
  toBody([x, y, z]) { const c = cos(this.yaw), s = sin(this.yaw); return [c * x - s * z, y, s * x + c * z] }

  ray(cx, cy) {
    const r = this.box(), nx = ((cx - r.left) / r.width) * 2 - 1, ny = 1 - ((cy - r.top) / r.height) * 2, c = this.camera()
    const a = (nx - c.shift[0]) * c.tan * c.aspect, b = (ny - c.shift[1]) * c.tan
    return { o: c.eye, d: unit([0, 1, 2].map(i => c.fwd[i] + c.right[i] * a + c.up[i] * b)) }
  }
  pick(cx, cy) {
    const m = this.data.coarse, k = this.skin, q = [0, 0, 0], { o, d } = this.ray(cx, cy)
    for (let i = 0; i < m.count; i++) {
      q[0] = m.pos[i * 3]; q[1] = m.pos[i * 3 + 1]; q[2] = m.pos[i * 3 + 2]
      k.set(this.place(q, [0, 0, 0]), i * 3)
    }
    let best = 1e9, hit = null
    const at = (arr, i) => [arr[i * 3], arr[i * 3 + 1], arr[i * 3 + 2]]
    for (let t = 0; t < m.idx.length; t += 3) {
      const i = m.idx[t], j = m.idx[t + 1], l = m.idx[t + 2], A = at(k, i), e1 = sub(at(k, j), A), e2 = sub(at(k, l), A)
      const p = cross(d, e2), det = dot(e1, p); if (det < 1e-9) continue
      const s = sub(o, A), u = dot(s, p) / det; if (u < 0 || u > 1) continue
      const w = cross(s, e1), v = dot(d, w) / det; if (v < 0 || u + v > 1) continue
      const dist = dot(e2, w) / det
      if (dist > 0 && dist < best) { best = dist; hit = { i, j, l, u, v } }
    }
    if (!hit) return null
    const w = [1 - hit.u - hit.v, hit.u, hit.v], tri = [hit.i, hit.j, hit.l]
    const rest = [0, 1, 2].map(c => tri.reduce((n, i, q) => n + m.pos[i * 3 + c] * w[q], 0))
    return { world: o.map((c, i) => c + d[i] * best), rest, normal: unit(gradient(this.data.f, ...rest)) }
  }
  onPlane(cx, cy, point) {
    const { o, d } = this.ray(cx, cy), n = this.camera().fwd, t = dot(sub(point, o), n) / dot(d, n)
    return o.map((c, i) => c + d[i] * t)
  }

  // --- pointer ---
  listen() {
    const c = this.canvas, on = (t, e, f, o) => { t.addEventListener(e, f, o); this.offs.push(() => t.removeEventListener(e, f, o)) }
    this.offs = []
    c.style.touchAction = 'none'
    on(window, 'pointermove', e => {
      const held = this.grab || this.spin
      if (held ? held.pointer !== e.pointerId : e.pointerType !== 'mouse') return
      this.ptr = { x: e.clientX, y: e.clientY, over: held || e.target === c, moved: true, when: this.time }
    })
    on(c, 'pointerdown', e => {
      if (this.grab || this.spin || e.button) return
      try { c.setPointerCapture(e.pointerId) } catch {}
      this.ptr = { x: e.clientX, y: e.clientY, over: true, when: this.time }
      this.press(e.clientX, e.clientY, e.pointerId)
    })
    const up = e => {
      const held = this.grab || this.spin
      if (!held || held.pointer !== e.pointerId) return
      this.release(); if (e.pointerType !== 'mouse') this.ptr = null
    }
    on(c, 'pointerup', up); on(c, 'pointercancel', up); on(c, 'lostpointercapture', up)
    on(document.documentElement, 'pointerleave', () => { if (!this.grab && !this.spin) this.ptr = null })
    on(document, 'visibilitychange', () => { this.last = 0; this.slow = 0 })
    on(window, 'resize', () => { this.rect = null })
    on(window, 'scroll', () => { this.rect = null }, { passive: true })
  }
  press(x, y, pointer = -1) {
    const hit = this.pick(x, y)
    if (!hit && this.closet.touched(x, y)) this.closet.toss(...(this.flick || [0.34, 0.5]))
    if (!hit) { this.spin = { pointer, x, y, yaw: this.yaw, elev: this.elev }; this.coast = false; return false }
    const g = this.body.grip(hit.rest, 0.27), give = mix(0.6, 1.25, this.opt.softness)
    g.k = 5200 * this.data.stiff ** 2
    this.grab = { pointer, x, y, hit, grip: g, mode: 'poke', aim: hit.normal.map(c => -c * 0.34 * give), tip: hit.normal.map(c => -c * 0.27 * give), pull: [0, 0, 0], age: 0 }
    this.grips = [g]
    this.touch = [...hit.rest, 0.19]; this.touchBy = [0, 0, 0]; this.touchV = [0, 0, 0]
    return true
  }
  release(quiet) {
    const g = this.grab
    this.grips = []; this.grab = null
    if (this.spin) { this.coast = abs(this.yawV) > 0.8; this.spin = null }
    if (!g || quiet) return
    const lively = NATURES[this.opt.nature].bounce
    if (g.mode === 'poke') { this.sV += 2.2; this.spring((1.5 + min(0.5, g.age) * 1.6) * lively) }
    else {
      const far = hypot(...g.pull)
      this.sV += far * 1.6
      if (far > 0.55) this.spring((1.1 + far * 1.3) * lively)
    }
  }

  // --- time ---
  update(dt) {
    const o = this.opt, B = this.body, t = (this.time += dt), ease = r => 1 - exp(-dt * r)
    this.moodTime += dt
    const was = [...this.v], wasYaw = this.yawV
    for (let i = 0; i < 3; i++) { this.color[i] += (this.colorTo[i] - this.color[i]) * ease(9); this.colorB[i] += (this.colorBTo[i] - this.colorB[i]) * ease(9); this.dims[i] += (this.dimsTo[i] - this.dims[i]) * ease(16); this.bg[i] += (this.bgTo[i] - this.bg[i]) * ease(9) }
    this.dark += (this.darkTo - this.dark) * ease(9)
    const name = this.moodName, nap = name === 'asleep', sad = name === 'failed', N = NATURES[o.nature], free = !nap && !sad

    // where it looks
    // Shy: looks at nobody.
    if (name === 'shy' && !this.grab && !this.spin) { this.ptr = null; this.look = [-0.8, -0.25]; this.lookFor = 1 }
    const p = this.ptr, watching = p && !nap && (t - p.when < 4 || this.grab)
    if (watching) {
      const w = this.onPlane(p.x, p.y, [this.at[0], 0, 1])
      this.look = [clamp((w[0] - this.at[0]) / 2.6, -1, 1), clamp((w[1] - this.data.face.y - 0.05) / 1.9, -1, 1)]
      this.lookFor = 1.2; this.near = hypot(w[0] - this.at[0], w[1] + 0.05)
    } else if ((this.lookFor -= dt) < 0) {
      this.look = nap || Math.random() < 0.45 ? [0, 0] : [Math.random() * 1.3 - 0.65, Math.random() * 0.7 - 0.3]
      this.lookFor = 1.2 + Math.random() * 2.4
    }
    let look = this.look
    if (nap) look = [0, -0.45]
    else if (!watching && name === 'thinking') look = [-0.35 + 0.12 * sin(t * 0.9), 0.75]
    else if (!watching && name === 'notify') look = [0.55, 0.6]
    else if (sad) look = [look[0] * 0.5, look[1] * 0.4 - 0.35]
    // Shy: hides from a moving hand that comes close, then peeks once it is still.
    const dread = o.nature === 'shy' && free && watching && !this.grab && t - p.when < 1.1 ? clamp((2.5 - this.near) / 1.1) : 0
    this.fear += (dread - this.fear) * ease(dread > this.fear ? 8 : 1.7)
    const away = this.look[0] < 0 ? 1 : -1, F = this.fear
    if (F > 0.01) look = [mix(look[0], away * 0.85, F), mix(look[1], -0.42, F)]
    for (let i = 0; i < 2; i++) this.gaze[i] += (look[i] - this.gaze[i]) * ease(N.quick)

    // stroking the skin, poking, pulling
    let mood = MOODS[name], offX = 0, offZ = 0, sT = 1, leanT = [this.gaze[0] * 0.05 * N.lean, -this.gaze[1] * 0.07 * N.lean]
    if (free) mood = F > 0.45 && name === 'idle' ? BASHFUL : this.pet > 0.5 && name === 'idle' ? PETTED : mood
    this.pet = max(0, this.pet - dt * 0.7)
    this.hover = false
    if (this.grab) {
      const g = this.grab; g.age += dt
      if (g.mode === 'poke' && hypot(p.x - g.x, p.y - g.y) > 7) {
        g.mode = 'pull'
        const k = g.grip.k, was = g.grip.target
        g.grip = this.body.grip(g.hit.rest, 0.36); g.grip.k = k; g.grip.target = was; this.grips = [g.grip]
      }
      if (g.mode === 'pull') {
        const d = this.toBody(sub(this.onPlane(p.x, p.y, g.hit.world), g.hit.world)), far = hypot(...d) || 1e-6, lim = mix(0.8, 1.6, o.softness)
        const k = lim * tanh(far / lim) / far
        g.pull = d.map(c => c * k); g.aim = g.pull.map((c, i) => c * 1.02 / this.scale() / this.dims[i]); g.tip = g.pull.map((c, i) => c * 0.34 / this.scale() / this.dims[i])
        this.touch[3] += (0.27 - this.touch[3]) * ease(14)
        const c = cos(this.yaw), s = sin(this.yaw), ex = d.map(c => c * (1 - k) * 0.5)
        offX = clamp(c * ex[0] + s * ex[2], -1, 1); offZ = clamp(-s * ex[0] + c * ex[2], -0.5, 0.5)
        const high = clamp((g.hit.rest[1] - this.data.fine.bottom) / this.height)
        leanT = [g.pull[0] * 0.3 * high, g.pull[2] * 0.3 * high]
        sT = 1 + clamp(g.pull[1], -0.8, 1) * 0.24
        mood = TUGGED
      } else { sT = g.hit.normal[1] > 0.6 ? 0.8 : 0.94; mood = TICKLED }
      for (let i = 0; i < 3; i++) g.grip.target[i] += (g.aim[i] - g.grip.target[i]) * ease(g.mode === 'poke' ? 20 : 26)
      for (let i = 0; i < 3; i++) { const v = (g.tip[i] - this.touchBy[i]) * 24; this.touchBy[i] += v * dt; this.touchV[i] = v }
    } else if (p?.over && !this.spin) {
      if (p.moved || t - (this.lastPick || 0) > 0.12) {
        this.lastPick = t; this.touching = this.pick(p.x, p.y)
        if (this.touching && p.moved && this.lastTouch) {
          const d = this.toBody(sub(this.touching.world, this.lastTouch)), v = hypot(...d) / max(dt, 0.004)
          if (v > 0.3 && o.nature === 'calm') this.pet = min(1.6, this.pet + dt * 3.2 + 0.05)
          if (v > 0.6) { const k = min(v, 9) * 0.17 / hypot(...d); B.impulse(this.touching.rest, 0.3, d.map(c => c * k)) }
        }
        this.lastTouch = this.touching?.world; p.moved = false
      }
      this.hover = !!this.touching
    } else this.lastTouch = null
    const cursor = this.grab || this.spin ? 'grabbing' : this.hover ? 'grab' : ''
    if (cursor !== this.cursor) this.canvas.style.cursor = this.cursor = cursor

    // turning
    if (this.spin) {
      const g = this.spin, to = g.yaw + (p.x - g.x) * 0.0085, rate = ease(24), y = this.yaw + (to - this.yaw) * rate
      this.yawV += ((y - this.yaw) / dt - this.yawV) * ease(30); this.yaw = y
      this.elev += (clamp(g.elev + (p.y - g.y) * 0.005, -0.03, 1.05) - this.elev) * rate
      g.age = (g.age || 0) + dt
    } else {
      if (this.coast) { this.yawV *= exp(-dt * 1.5); if (abs(this.yawV) < 1.6) this.coast = false }
      else {
        const home = Math.round(this.yaw / (2 * PI)) * 2 * PI + (this.grab ? 0.18 : 0.42 + 0.35 * F) * this.gaze[0]
        this.yawV += ((home - this.yaw) * 30 - this.yawV * 8.5) * dt
      }
      this.yaw += this.yawV * dt
      this.elev += (this.elevRest - this.elev) * ease(this.coast ? 0.6 : 2.4)
    }

    // squash, lean, hop
    if (!this.grab) {
      if (nap) sT = 0.9 + 0.045 * sin(t * 1.7)
      else if (sad) { sT = 0.7; if (!this.calm) offX = 0.016 * sin(t * 41) * max(0, sin(t * 1.9)) }
      else if (name === 'wide') sT = 1.06
      if (free) sT += (this.calm ? 0 : N.breath[0]) * sin(t * N.breath[1])
      if (F > 0.01) { sT -= 0.13 * F; offX += away * 0.24 * F; leanT[0] += away * 0.09 * F }
      if (o.nature === 'playful' && free && !this.calm) {
        // Scoots toward the mouse, and cannot sit still for long.
        if (watching) offX += this.look[0] * 0.3
        if (name === 'idle' && !this.spin && !this.coast && (this.itch -= dt) < 0) {
          this.itch = 1.7 + Math.random() * 2.8
          if (Math.random() < 0.24) { this.hop(0.5); this.yawV = Math.random() < 0.5 ? 11 : -11; this.coast = true } else this.hop(0.25 + Math.random() * 0.45)
        }
      }
      if (name === 'wink') leanT[0] += 0.09
      if (name === 'thinking') leanT[0] += 0.05 * sin(t * 1.6)
      if (nap) leanT[1] += 0.1
      if (name === 'notify' && this.moodTime > 1.9) { this.moodTime = 0.001; this.hop(0.3) }
    }
    ;({ offX, offZ, sT, leanT, mood } = this.steer({ offX, offZ, sT, leanT, mood }, dt))
    const wind = this.crouch > 0
    if (wind) { sT = 1 - 0.075 * this.jump; if ((this.crouch -= dt) <= 0) { this.v[1] = this.jump; this.at[1] = 0.001; this.jump = 0; this.sV += 3.4 } }
    if (this.at[1] > 0) sT = 1 + min(0.14, abs(this.v[1]) * 0.045)
    if (!this.grab) for (let i = 0, m = 4, q = dt / m; i < m; i++) for (let c = 0; c < 3; c++) {
      const f = 2 * PI * mix(7, 4, o.softness); this.touchV[c] += (-this.touchBy[c] * f * f - this.touchV[c] * 2 * f * mix(0.4, 0.14, o.wobble)) * q; this.touchBy[c] += this.touchV[c] * q
    }
    const w = 2 * PI * mix(3.3, 2.0, o.softness), z = mix(0.34, 0.1, o.wobble), n = max(1, Math.ceil(dt * 240)), h = dt / n
    for (let i = 0; i < n; i++) {
      const stiff = wind ? 6 : 1, damp = wind ? 2 : z
      this.sV += ((sT - this.s) * w * w * stiff - 2 * damp * w * this.sV) * h; this.s += this.sV * h
      if (this.s < 0.46) { this.s = 0.46; this.sV = max(0, this.sV) } else if (this.s > 1.5) { this.s = 1.5; this.sV = min(0, this.sV) }
      for (let k = 0; k < 2; k++) { this.leanV[k] += ((leanT[k] - this.lean[k]) * 190 - this.leanV[k] * mix(16, 5, o.wobble)) * h; this.lean[k] += this.leanV[k] * h }
      this.move(h, offX, offZ)
      this.growV += ((1 - this.grow) * 260 - this.growV * 21) * h; this.grow += this.growV * h
      for (const [k, on] of [['think', name === 'thinking'], ['notify', name === 'notify'], ['sleep', nap]]) {
        this.extraV[k] += ((on ? 1 : 0) - this.extra[k]) * (on ? 230 : 420) * h; this.extraV[k] *= exp(-h * (on ? 13 : 34)); this.extra[k] += this.extraV[k] * h
      }
    }
    // the jelly feels every change of speed
    const dv = this.toBody(this.v.map((c, i) => clamp((c - was[i]) * (i === 1 ? 0.42 : 0.75), -2.6, 2.6)))
    B.inertia(dv, clamp((this.yawV - wasYaw) * 0.62, -2.5, 2.5))
    B.step(dt, { softness: o.softness, wobble: o.wobble, stiff: this.data.stiff }, this.more?.length ? [...this.grips, ...this.more] : this.grips)

    // face
    const want = flat(mood), k = ease(this.grab ? 24 : 15)
    for (let i = 0; i < want.length; i++) this.expr[i] += (want[i] - this.expr[i]) * k
    if ((this.blinkIn -= dt) < 0) { this.blinkIn = Math.random() < 0.16 ? 0.24 : 2.2 + Math.random() * 3; this.blink = 1 }
    this.blink = max(0, this.blink - dt / 0.17)
    this.closet.update(dt)
  }

  // Where it stands, one short moment later.
  move(h, offX, offZ) {
    if (this.at[1] > 0) {
      this.v[1] -= 15 * h; this.at[1] += this.v[1] * h
      if (this.at[1] <= 0) { const hit = -this.v[1]; this.onland?.(hit); this.at[1] = 0; this.v[1] = 0; this.sV -= hit * 1.5; if (hit > 2.6) { this.v[1] = hit * 0.24; this.at[1] = 0.001 } }
    }
    this.v[0] += ((offX - this.at[0]) * 210 - this.v[0] * 15) * h; this.at[0] += this.v[0] * h
    this.v[2] += ((offZ - this.at[2]) * 210 - this.v[2] * 15) * h; this.at[2] += this.v[2] * h
  }
  // For playmate.js: a last word on where it wants to go and how it feels.
  steer(aims) { return aims }

  // --- picture ---
  box() { return this.rect ||= this.canvas.getBoundingClientRect() }
  camera(aspect) {
    const r = aspect ? 0 : this.box(), more = aspect ? 1 : 1 + this.opt.above, [rw, rh] = aspect ? [1, 1] : this.opt.room, [sx, sy] = aspect ? [0, 0] : this.opt.shift; aspect ||= r.width / max(1, r.height) * more
    let tan = 0.235, half = max(1.92, 1.72 / (aspect * rw), 1.36 / rh)
    // A tall hat gets the room it needs: a step back, and a look a little further up. Only the thinking dots may use the canvas above.
    const size = this.opt.size, hat = this.closet.tall * size + this.height * size * this.opt.tall - 0.96 - half * rh
    const over = r && this.closet.tall ? max(0, hat, hat + 0.34 * this.extra.think * size - half * rh * 2 * (more - 1)) / 2 : 0
    half += over / rh
    const dist = half / tan, target = [0, FLOOR + 1.02 + over, 0], e = this.elev
    const eye = [0, target[1] + sin(e) * dist, cos(e) * dist], fwd = unit(sub(target, eye)), right = [1, 0, 0], up = cross(right, fwd)
    // More canvas above: a wider view of the same thing, from the same place.
    tan *= more
    return { eye, fwd, right, up, tan, aspect: aspect / more, dist, shift: [sx, (sy + 1) / more - 1] }
  }
  matrix(c, [sx, sy], zoom = 1) {
    const { eye: e, right: r, up: u, fwd: f, tan, aspect } = c, near = 1, far = 40
    const rows = [
      [...r.map(v => v / (tan * aspect)), -dot(r, e) / (tan * aspect)],
      [...u.map(v => v / tan), -dot(u, e) / tan],
      [...f.map(v => v * (far + near) / (far - near)), -dot(f, e) * (far + near) / (far - near) - 2 * far * near / (far - near)],
      [...f, -dot(f, e)],
    ]
    for (let i = 0; i < 4; i++) { rows[0][i] *= zoom; rows[1][i] *= zoom; rows[0][i] += sx * rows[3][i]; rows[1][i] += sy * rows[3][i] }
    const m = new Float32Array(16)
    for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) m[q * 4 + r] = rows[r][q]
    return m
  }
  lights() {
    const a = this.opt.light * PI / 180, b = a - 2.15, d = (az, el) => [sin(az) * cos(el), sin(el), cos(az) * cos(el)]
    return { key: d(a, 0.86), sun: d(b, 0.98) }
  }
  render() {
    this.onframe?.(this)
    const r = this.box(); if (!r.width || !r.height || !this.r.ready()) return
    const k = min(devicePixelRatio || 1, 2, sqrt(this.opt.pixels / (r.width * r.height))) * this.quality, cam = this.camera()
    this.r.resize(Math.round(r.width * k), Math.round(r.height * k))
    this.r.draw(this.scene(cam, cam.shift))
  }
  // How far the body and its shadow reach right now: on the canvas, and on the floor.
  reach(vp, sun) {
    const m = this.data.coarse, p = [0, 0, 0], q = [0, 0, 0], out = [9, 9, -9, -9], f = [9, 9, -9, -9]
    const add = pad => {
      const w = vp[3] * q[0] + vp[7] * q[1] + vp[11] * q[2] + vp[15], x = (vp[0] * q[0] + vp[4] * q[1] + vp[8] * q[2] + vp[12]) / w, y = (vp[1] * q[0] + vp[5] * q[1] + vp[9] * q[2] + vp[13]) / w
      const px = pad * hypot(vp[0], vp[4], vp[8]) / w, py = pad * hypot(vp[1], vp[5], vp[9]) / w, h = q[1] - FLOOR, X = q[0] - sun[0] / sun[1] * h, Z = q[2] - sun[2] / sun[1] * h
      out[0] = min(out[0], x - px); out[1] = min(out[1], y - py); out[2] = max(out[2], x + px); out[3] = max(out[3], y + py)
      f[0] = min(f[0], X); f[1] = min(f[1], Z); f[2] = max(f[2], X); f[3] = max(f[3], Z)
    }
    // The first 162 points of the skin are spread evenly around it.
    for (let i = 0; i < 162; i++) { p[0] = m.pos[i * 3]; p[1] = m.pos[i * 3 + 1]; p[2] = m.pos[i * 3 + 2]; this.place(p, q); add(0.1) }
    if (this.touch[3] && hypot(...this.touchBy) > 0.01) { this.place([this.touch[0], this.touch[1], this.touch[2]], q); add(0.3) }
    if (this.closet.on && this.closet.last) { const { o, y, k } = this.closet.last; for (const h of [0, 0.8]) { for (let i = 0; i < 3; i++) q[i] = o[i] + y[i] * k[1] * h; const [a, b, c, d] = out; add(0); out[0] = a; out[1] = b; out[2] = c; out[3] = d } } // only its shadow
    const pad = 0.95 + 0.45 * this.at[1]
    return { bounds: out, floorBox: [max(-4.6, f[0] - pad), max(-3.4, f[1] - pad), min(4.6, f[2] + pad), min(3.4, f[3] + pad)] }
  }
  scene(cam, shift, zoom = 1) {
    const e = this.expr, shut = sin(PI * this.blink) ** 0.7 || 0, o = this.opt
    // Squashed flat, the eyes still have to read as eyes.
    const keep = this.s < 1 ? this.s ** -0.7 : 1
    const parts = dress(e, o, keep)
    for (const q of [parts.eyeL, parts.eyeR]) { q[1] = mix(q[1], 0.016, shut); q[3] -= 0.012 * shut }
    const vp = this.matrix(cam, shift, zoom), lamps = this.lights()
    return {
      shape: this.shape, art: o, fieldData: () => this.body.texture(), fieldAt: this.body.version, ...this.reach(vp, lamps.sun), ground: this.ground, pose: [this.s, ...this.lean, this.scale()], yaw: this.yaw, off: this.at, touch: this.touch, touchBy: this.touchBy,
      bottom: this.data.fine.bottom, height: this.height, vp, cam: cam.eye, ...lamps,
      dims: this.dims, kinds: kinds(o), ...parts, face: this.faceOf(this.data, o, this.gaze), faceFx: [e[12] * o.blush, shut, ...this.gaze],
      foot: [this.data.foot[0] / sqrt(this.s) * this.scale() * this.dims[0], this.data.foot[1] / sqrt(this.s) * this.scale() * this.dims[2], this.at[1], 0.8],
      wear: this.closet.parts(), color: this.color, colorB: this.colorB, floorColor: blendOf(this.color, this.colorB, 0.6), blend: o.blend, fill: o.fill, amount: o.amount, bg: this.bg, dark: this.dark, clear: this.opt.clear, gloss: this.opt.gloss, bubbles: this.opt.bubbles, floor: true, balls: this.balls(),
    }
  }
  faceOf(d, o, gaze = [0, 0]) {
    const f = d.face, k = o.faceSize
    if (o.face === 'off') return [0, 99, 0.1, 1]
    return [f.x + (o.faceX + gaze[0] * 0.1 * min(1, f.scale + 0.2)) / o.wide, f.y + (o.faceY + gaze[1] * 0.085 * min(1, f.scale + 0.2)) / o.tall, f.eye * o.eyeGap * (0.35 + 0.65 * k) * (0.5 + 0.5 * o.wide), f.scale * k]
  }
  balls() {
    const out = [], x = this.extra, t = this.time, k = this.scale(), top = this.place([0, this.data.fine.top, 0]); top[1] += this.closet.tall * k
    if (x.think > 0.02) for (let i = 0; i < 3; i++) {
      const b = max(0, sin(t * 5.4 - i * 0.85)), r = (0.072 + 0.014 * b) * x.think * k
      out.push({ at: [top[0] + (i - 1) * 0.25 * k, top[1] + (0.2 + 0.13 * b) * k, top[2]], r, squash: 0.9 + 0.2 * b, color: this.color })
    }
    if (x.notify > 0.02) {
      const beat = 1 + 0.07 * sin(t * 6) * exp(-this.moodTime * 1.5), p = this.place(this.badge.map(c => c * (1 + 0.1 * x.notify)))
      const warm = this.color[0] > 0.45 && this.color[1] < 0.35 && this.color[2] < 0.55
      out.push({ at: p, r: 0.165 * x.notify * beat * k, squash: 1, color: warm ? [0.03, 0.27, 0.95] : [0.95, 0.03, 0.09] })
    }
    if (x.sleep > 0.02) {
      const p = this.place([...this.nose]), r = (0.05 + 0.15 * (0.5 + 0.5 * sin(t * 1.7 - 0.5)) ** 1.3) * x.sleep * k
      out.push({ at: [p[0] + r * 0.45, p[1] - r * 0.1, p[2] + r * 0.88], r, squash: 1, color: this.color.map(c => mix(c, 1, 0.45)), film: true })
    }
    return out
  }

  // A still for a button: the whole character, or its face up close.
  // Returns null while the shape is still being made; the picture itself appears
  // on the returned canvas a moment later.
  still(change = {}, size = 150, close = false, into) {
    const o = { ...this.opt, ...change }, mood = MOODS[change.mood] || MOODS.idle; if (close) { o.hat = 'none'; o.glasses = change.glasses || 'none' }
    // Close up, a logo's face can be anywhere and any size, so a gumdrop stands in.
    if (close) { o.face = 'on'; if (o.shape === 'logo') { o.shape = 'gumdrop'; o.faceX = o.faceY = 0; o.faceSize = 1 } }
    const id = shapeId(o); if (!prepareShape(id) || !this.r.ready() || ((o.hat !== 'none' || o.glasses !== 'none') && !this.r.dressing())) return null
    const d = shapeData(id), keep = [this.elev, this.rect]
    this.elev = close ? 0.02 : 0.12
    const cam = this.camera(1), c = hexToLinear(o.color), c2 = hexToLinear(o.color2 || o.color), face = this.faceOf(d, o)
    // Close up, the face sits in the middle of the picture.
    const hat = hatHeight(o, d, id), tall = (d.fine.top - d.fine.bottom) * o.tall + (hat && hat + 0.1), half = cam.tan * cam.dist, zoom = close ? 3.05 : min(1.6, 1.84 * half / max(tall, 2.3 * o.wide))
    const up = ((close ? 1.07 - (face[1] - d.fine.bottom) * o.tall : 1.02 - tall / 2 + (hat && 0.07)) / half) * zoom
    const out = into || document.createElement('canvas'); if (out.width !== size || out.height !== size) out.width = out.height = size
    const b = d.fine.bottom, place = X => [X[0] * o.wide, 0.5 * ((X[1] - b) * o.tall + sqrt(((X[1] - b) * o.tall) ** 2 + 0.0006)) + FLOOR, X[2] * o.deep]
    this.r.photo({
      wear: dressed(d, id, o, face[1] > 9 ? this.faceOf(d, { ...o, face: 'on' }) : face, place, 1), shape: id, art: o, fieldData: none, fieldAt: -1, pose: [1, 0, 0, 1], yaw: 0, touch: [0, 0, 0, 1], touchBy: [0, 0, 0], off: [0, 0, 0], bottom: d.fine.bottom, height: d.fine.top - d.fine.bottom,
      dims: [o.wide, o.tall, o.deep], kinds: kinds(o), vp: this.matrix(cam, [0, up], zoom), cam: cam.eye, ...this.lights(), face, ...dress(flat(mood), o), faceFx: [o.blush * mood.cheeks, 0, 0, 0],
      foot: [1, 1, 0, 0], color: c, colorB: c2, floorColor: c, blend: o.blend, fill: close ? 'none' : o.fill, amount: o.amount, bg: this.bgTo, dark: this.darkTo, clear: o.clear, gloss: o.gloss, bubbles: 0, floor: false, balls: [],
    }, size, out)
    this.elev = keep[0]; this.rect = keep[1]
    return out
  }

  // The character as it stands now, cut out, filling a transparent square.
  picture(size = 2048) {
    const shot = (n, shift, zoom) => {
      const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: n < 500 })
      this.r.photo({ ...this.scene(this.camera(1), shift, zoom), floor: false, bounds: null }, n, c, true); return [c, g]
    }
    // A small one first, to see where it is.
    const n = 256, wide = 0.6, [, g] = shot(n, [0, 0], wide), px = g.getImageData(0, 0, n, n).data
    let x0 = n, x1 = 0, y0 = n, y1 = 0
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (px[(y * n + x) * 4 + 3] > 8) { x0 = min(x0, x); x1 = max(x1, x + 1); y0 = min(y0, y); y1 = max(y1, y + 1) }
    const k = 0.92 / (max(x1 - x0, y1 - y0) / n), cx = (x0 + x1) / n - 1, cy = 1 - (y0 + y1) / n
    const [out] = shot(size, [-cx * k, -cy * k], wide * k)
    return out
  }

  // Give up a little sharpness before giving up smoothness, and take it back
  // once there is room again. Frames spent on button pictures do not count.
  // If it does not get smoother even at the lowest, the browser is holding the
  // speed down (a phone saving power, say), so the picture goes back to sharp.
  pace(ms) {
    if (!(ms > 0) || ms > 200 || this.jobs.length) return
    this.fps = mix(this.fps || 60, 1000 / ms, 0.05)
    this.slow = clamp(this.slow + (ms > 21 ? 1 : -0.5), 0, 50)
    this.good = ms < 18.5 ? (this.good || 0) + 1 : max(0, (this.good || 0) - 4)
    if (this.capped) { if (abs(this.fps / this.capped - 1) < 0.25) return; this.capped = 0 }
    if (this.slow >= 50 && this.quality <= 0.5 && this.from) {
      if (this.fps < this.from.fps * 1.1) { this.quality = this.from.quality; this.capped = this.fps }
      this.from = null; this.slow = 0
    } else if (this.slow >= 50 && this.quality > 0.5) {
      this.from ||= { quality: this.quality, fps: this.fps }
      this.quality = max(0.5, this.quality * 0.85); this.slow = this.good = 0
      if (this.raised) this.best = this.quality
    } else if (this.good > 300 && this.quality < (this.best || 1)) { this.quality = min(this.best || 1, this.quality / 0.85); this.good = 0; this.raised = true; this.from = null }
  }
  destroy() { cancelAnimationFrame(this.raf); this.offs.forEach(f => f()); this.r.destroy() }
}
