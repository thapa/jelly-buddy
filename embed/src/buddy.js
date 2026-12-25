// The jelly as a guest on somebody else's page: it takes only the room it is
// given, never blocks scrolling, sleeps when nobody can see it, and wobbles by
// itself when the page moves it.
import { Jelly, MOODS } from '../../src/jelly.js'
import { SHAPES } from '../../src/shapes.js'

const ARCH = [0.1, 0.016, 0, -0.06]
Object.assign(MOODS, {
  happy: { eyes: [ARCH, ARCH], mouth: [0.082, 0.056, 0.036, 0.185], cheeks: 1.6 },
  shy: { eyes: [[0.098, 0.016, -0.3, 0.02], [0.098, 0.016, 0.3, 0.02]], mouth: [0.034, 0, -0.014, 0.165], cheeks: 2 },
})
const ALIAS = { surprised: 'wide', sad: 'failed' }
export const moods = ['idle', 'happy', 'wink', 'surprised', 'thinking', 'notify', 'shy', 'asleep', 'sad']
export const shapes = Object.entries(SHAPES).map(([name, s]) => ({ name, label: s.label }))

const { min, max } = Math
const clamp = (x, a, b) => min(b, max(a, x))
const FILL = 1.25 // how much of its box the jelly fills

let pen
const brush = () => pen ||= Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true })
// Any CSS color in, #rrggbb out. Null if it is see-through or not a color.
export function hex(css) {
  const c = brush(); if (!css || !CSS.supports('color', css)) return null
  c.clearRect(0, 0, 1, 1); c.fillStyle = css; c.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = c.getImageData(0, 0, 1, 1).data
  return a < 250 ? null : '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('')
}
function backdropOf(el) {
  for (let e = el; e; e = e.parentElement || e.getRootNode().host) { const c = hex(getComputedStyle(e).backgroundColor); if (c) return c }
  return '#ffffff'
}
const brightness = h => [1, 3, 5].reduce((n, i, k) => n + (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2 * [0.21, 0.72, 0.07][k], 0)

// Where to look: a point, an element, or the end of the text in a field.
function spotOf(el) {
  const r = el.getBoundingClientRect(), y = r.top + r.height / 2
  if (typeof el.value !== 'string' || el.tagName === 'BUTTON') return { x: r.left + r.width / 2, y }
  const s = getComputedStyle(el), c = brush(); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`
  const text = el.type === 'password' ? '•'.repeat(el.value.length) : el.value
  return { x: min(r.right, r.left + parseFloat(s.paddingLeft) + c.measureText(text).width), y }
}

class Buddy extends Jelly {
  constructor(canvas, options) {
    super(canvas, options)
    this.base = 'idle'; this.ground = 1
    // The floor is the first thing painted on an empty canvas, so fading it
    // only takes a constant: used while the jelly is flying between places.
    const gl = this.r.gl, draw = gl.drawArrays.bind(gl)
    gl.drawArrays = (mode, a, n) => {
      if (mode !== gl.TRIANGLE_STRIP || this.ground >= 1) return draw(mode, a, n)
      gl.blendColor(0, 0, 0, max(0, this.ground)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ZERO)
      draw(mode, a, n); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    }
  }
  // Only the body itself takes touches. Around it, the page scrolls and clicks as usual.
  listen() {
    const hit = this.hit = this.canvas.nextElementSibling; this.offs = []
    const on = (t, e, f, o) => { t.addEventListener(e, f, o); this.offs.push(() => t.removeEventListener(e, f, o)) }
    on(window, 'pointermove', e => {
      const held = this.grab || this.spin
      if (held ? held.pointer !== e.pointerId : e.pointerType !== 'mouse') return
      this.ptr = { x: e.clientX, y: e.clientY, over: !!held || e.composedPath()[0] === hit, moved: true, when: this.time }
    }, { passive: true })
    on(hit, 'pointerdown', e => {
      if (this.grab || this.spin || e.button) return
      try { hit.setPointerCapture(e.pointerId) } catch {}
      this.ptr = { x: e.clientX, y: e.clientY, over: true, when: this.time }
      if (this.press(e.clientX, e.clientY, e.pointerId)) this.poked()
    })
    const up = e => {
      const held = this.grab || this.spin
      if (!held || held.pointer !== e.pointerId) return
      this.release(); if (e.pointerType !== 'mouse') this.ptr = null
    }
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) on(hit, n, up)
    on(document.documentElement, 'pointerleave', () => { if (!this.grab && !this.spin) this.ptr = null })
    on(document, 'visibilitychange', () => { this.last = 0; this.slow = 0 })
  }
  poked() {
    if (this.base === 'asleep') { this.react('surprised', 1.1); this.awake = this.time + 6 }
    this.onpoke?.()
  }
  feel(name) { this.base = ALIAS[name] || name; this.until = this.awake = 0; return super.mood(this.base) }
  react(name, seconds = 1.8) { super.mood(ALIAS[name] || name); this.until = this.time + seconds }
  // (the engine keeps its gaze in this.look, so this one has another name)
  watch(target, y) {
    const p = target?.getBoundingClientRect ? spotOf(target) : { x: target, y }
    if (p.x >= 0 || p.x < 0) this.ptr = { x: p.x, y: p.y, over: false, when: this.time }
  }
  update(dt) {
    // Being carried around counts as movement too.
    const r = this.rect = this.canvas.getBoundingClientRect(), x = r.left + scrollX, y = r.top + scrollY, u = r.height / 3.84 || 1, was = this.carried
    if (was && was.u === u) {
      const vx = (x - was.x) / u / dt, vy = (was.y - y) / u / dt, ax = clamp(vx - was.vx, -9, 9), ay = clamp(vy - was.vy, -9, 9)
      if (ax || ay) { this.body.inertia(this.toBody([ax * 0.3, ay * 0.16, 0]), 0); this.leanV[0] -= ax * 0.42; this.sV += ay * 0.12 }
      this.carried = { x, y, u, vx, vy }
    } else this.carried = { x, y, u, vx: 0, vy: 0 }

    if (this.until && this.time > this.until) { this.until = 0; super.mood(this.awake ? 'idle' : this.base) }
    if (this.awake && !this.until && !this.grab && this.time > this.awake) { this.awake = 0; super.mood(this.base) }
    if (this.moodName === 'shy' && !this.grab && !this.spin) { this.ptr = null; this.look = [-0.8, -0.25]; this.lookFor = 1 }
    super.update(dt)
    const c = this.canvas.style.cursor; if (c !== this.shown) this.hit.style.cursor = this.shown = c
  }
  pause() { cancelAnimationFrame(this.raf); this.raf = 0 }
  resume() { if (!this.raf) { this.last = 0; this.raf = requestAnimationFrame(this.loop) } }
}
export { Buddy, FILL, backdropOf, brightness, clamp }
