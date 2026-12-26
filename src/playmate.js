// The jelly as a toy: several fingers at once, tickling, lifting, throwing,
// eating and sleeping. Only the playground uses it; everything it does not
// change comes from jelly.js.
//   const j = new Playmate(canvas, { color: '#ff2f5b' })
//   j.offer(x, y);  j.eat('#ff8420');  j.nap(true)
// What happened is told through j.tell(name, ...details), for sounds and sparks.
import { Jelly } from './jelly.js'
import { FLOOR } from './renderer.js'

const { sin, cos, min, max, abs, sqrt, hypot, exp, tanh, sign, PI } = Math
const clamp = (x, a = 0, b = 1) => min(b, max(a, x))
const mix = (a, b, t) => a + (b - a) * t
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

const ARCH = [0.1, 0.016, 0, -0.06], WIDE = [0.108, 0.15, 0, 0]
const LAUGH = { eyes: [ARCH, ARCH], mouth: [0.09, 0.07, 0.036, 0.19], cheeks: 1.7 }
const WHEE = { eyes: [WIDE, WIDE], mouth: [0.078, 0.066, 0.03, 0.2], cheeks: 1.4 }
const HUNGRY = { eyes: [[0.1, 0.142, 0, 0], [0.1, 0.142, 0, 0]], mouth: [0.082, 0.086, 0, 0.215], cheeks: 1.3 }
const PUFF = { eyes: [[0.09, 0.12, 0, 0], [0.09, 0.12, 0, 0]], mouth: [0.03, 0.036, 0, 0.19], cheeks: 1.9 }
const FALL = 13, MOST = 5 // fingers
const CHEWS = [0.02, 0.27, 0.52], SWALLOW = 0.82

const turns = (x, y) => Object.assign([{ far: x, dir: 0 }, { far: y, dir: 0 }], { at: -9 })

export class Playmate extends Jelly {
  // --- fingers ---
  listen() {
    const c = this.canvas, on = (t, e, f, o) => { t.addEventListener(e, f, o); this.offs.push(() => t.removeEventListener(e, f, o)) }
    this.offs = []; this.hands = new Map(); this.more = []
    // Where it stands on the screen's floor, when it is not in the middle. The view moves
    // along instead of the jelly, so light and shadow always have it in their middle.
    this.px = 0; this.loose = ''; this.stepV = 0; this.rest = 0; this.wall = [-2, 2]; this.roof = 2
    this.tickle = 0; this.laughing = false; this.chew = -1; this.full = 0; this.fullness = 0; this.feelFor = 0; this.food = 0; this.stretch = 0
    this.flick = [0.62, 0.66, 1] // a tap on the hat
    c.style.touchAction = 'none'
    on(c, 'pointerdown', e => { if (!e.button) { try { c.setPointerCapture(e.pointerId) } catch {} this.down(e.clientX, e.clientY, e.pointerId, e.pointerType !== 'mouse') } })
    on(window, 'pointermove', e => this.drag(e.clientX, e.clientY, e.pointerId, e.pointerType === 'mouse', e.target === c))
    const up = e => this.up(e.pointerId, e.pointerType !== 'mouse')
    on(c, 'pointerup', up); on(c, 'pointercancel', up); on(c, 'lostpointercapture', up)
    on(document, 'visibilitychange', () => { this.last = 0; this.slow = 0; if (document.hidden) this.letGo() })
    on(window, 'resize', () => { this.rect = null })
  }
  tell(name, ...details) { return this.ontell?.(name, ...details) }

  down(x, y, id) {
    const held = this.grab || this.spin
    if (held?.pointer === id || this.hands.has(id)) return
    if (this.grab) {
      if (this.hands.size >= MOST - 1) return
      const f = this.finger(x, y, id); if (!f) return
      this.hands.set(id, f); this.tell('poke', this.high(f.hit), this.hands.size + 1, x, y)
      return
    }
    // One finger turns it, another one touches it: touching wins.
    const turning = this.spin, hat = this.closet.touched(x, y); this.spin = null
    this.ptr = { x, y, over: true, when: this.time }
    if (this.press(x, y, id)) {
      if (this.moodName === 'asleep') { this.nap(false); this.tell('wake') }
      this.grab.stood = [...this.at]; this.grab.turn = turns(x, y); this.stepV = 0; this.reachTo = null
      this.tell('poke', this.high(this.grab.hit), 1, x, y)
      if (this.at[1] > 0.25 || this.loose) this.lift()
    } else if (turning) { this.spin = turning; this.ptr = { x: turning.px, y: turning.py, over: true, when: this.time } }
    else { Object.assign(this.spin, { px: x, py: y }); if (hat || this.tell('sky', x, y)) { if (hat) this.tell('toss'); this.spin = null; this.ptr = null } }
  }
  drag(x, y, id, mouse, over) {
    const g = this.grab, s = this.spin, f = this.hands.get(id)
    if (f) { f.x1 = x; f.y1 = y; this.rub(f, x, y); return }
    if (g || s) {
      if ((g || s).pointer !== id || g?.leaving) return
      this.ptr = { x, y, over: true, moved: true, when: this.time }
      if (g) this.rub(g, x, y); else { s.px = x; s.py = y }
    } else if (mouse) this.ptr = { x, y, over, moved: true, when: this.time }
  }
  up(id, touch) {
    if (this.hands.has(id)) { const f = this.hands.get(id); this.hands.delete(id); this.sV += f.mode === 'pull' ? min(1.2, hypot(...f.pull)) : 0.9; this.tell('release', f.mode, hypot(...f.pull)); return }
    const g = this.grab, s = this.spin
    if (g?.pointer === id && !g.leaving) {
      // Other fingers still hold on: this one fades out first, then the next takes over.
      if (this.hands.size && !this.loose) { g.leaving = 0.16; g.pointer = -9; g.mode = 'poke'; this.ptr = { x: g.x, y: g.y, over: true, when: this.time }; return }
      this.letGo()
    } else if (s?.pointer === id) {
      this.release()
    } else return
    if (touch) this.ptr = null
  }
  letGo() {
    const g = this.grab, far = g ? hypot(...g.pull) : 0
    if (this.loose === 'held') {
      // The hand counts too, even when the jelly already leans against the wall.
      this.loose = 'flying'; for (const i of [0, 1]) if (abs(this.swing[i]) * 0.7 > abs(this.v[i])) this.v[i] = this.swing[i] * 0.7
      const fast = hypot(this.v[0], this.v[1]), k = min(1.12, 11 / max(fast, 0.01))
      this.v[0] *= k; this.v[1] *= k; this.at[1] = max(this.at[1], 0.002)
      this.yawV = clamp(this.v[0] * 0.4, -4, 4)
      this.hatOff(fast)
      this.tell('throw', fast)
    } else if (g) this.tell('release', g.mode, far)
    this.release(); this.hands.clear(); this.more = []
  }
  release(quiet) { if (quiet && this.hands) { this.hands.clear(); this.more = []; if (this.loose === 'held') this.loose = 'flying' } super.release(quiet) }

  // Thrown hard, the hat flies off, turns over and comes back down onto the head.
  // On a narrow screen there is no room for a run-up, so less is enough.
  hatOff(power) { if (power > clamp((this.wall[1] - this.wall[0]) * 0.85, 1.5, 2.9) && this.closet.toss(min(1.25, 0.3 + power * 0.09), 0.62 + min(0.4, power * 0.04), this.v[0] > 0 ? 1 : -1)) this.tell('toss') }

  finger(x, y, pointer) {
    const hit = this.pick(x, y); if (!hit) return null
    const give = mix(0.6, 1.25, this.opt.softness), grip = this.body.grip(hit.rest, 0.24); grip.k = 5200 * this.data.stiff ** 2
    // A little deeper than the first finger, which also has the sharp dent of the graphics card.
    return { pointer, x, y, x1: x, y1: y, hit, grip, mode: 'poke', aim: hit.normal.map(c => -c * 0.5 * give), tip: [0, 0, 0], pull: [0, 0, 0], age: 0, turn: turns(x, y) }
  }
  high(hit) { return clamp((hit.rest[1] - this.data.fine.bottom) / this.height) }

  // Back and forth, quickly: that tickles.
  rub(f, x, y) {
    const r = f.turn
    for (const [now, way] of [[x, r[0]], [y, r[1]]]) {
      if ((now - way.far) * way.dir > 0) way.far = now
      else if (abs(now - way.far) > 14) { way.dir = sign(now - way.far); way.far = now; if (this.time - r.at < 0.4) this.tickle = min(1.5, this.tickle + 0.3); r.at = this.time }
    }
  }

  // Off the floor and into the hand.
  lift() {
    const g = this.grab; if (!g || this.loose === 'held') return
    g.from = sub(g.hit.world, g.stood)
    if (!this.loose) { this.px += this.at[0]; this.at[0] = 0; this.sV += 2.4; if (this.at[1] <= 0.25) this.tell('pop') }
    g.hit.world = g.from.map((c, i) => c + this.at[i]); this.loose = 'held'; this.swing = [0, 0]; this.coast = false; this.jump = 0; this.crouch = 0
  }

  // --- food and sleep ---
  // Something tasty is held at this spot. Is it close enough to be eaten?
  offer(x, y) {
    if (this.chew >= 0) return false
    if (!this.grab && !this.spin) this.ptr = { x, y, over: false, when: this.time }
    this.food = 0.25
    const w = this.where(); return hypot((x - w.x) / w.rx, (y - w.y) / w.ry) < 1.25
  }
  open(on) { this.gape = on }
  // Something to wear is held at this spot. Is it close enough to be put on? Above the head there is more room.
  fits(x, y) { this.watch(x, y); const w = this.where(), up = (y - w.y) / w.ry; return hypot((x - w.x) / w.rx, up < 0 ? up / 1.6 : up) < 1.55 }
  // Where a hat or glasses go.
  wearAt(kind) { if (kind === 'hat') return this.onScreen(this.place([0, this.data.fine.top + 0.3, 0])); const f = this.faceOf(this.data, { ...this.opt, face: 'on' }, this.gaze); return this.onScreen(this.place([f[0], f[1], this.nose[2]])) }
  // Something worth looking at, like a bubble.
  watch(x, y) { if (!this.grab && !this.spin && !(this.food > 0)) this.ptr = { x, y, over: false, when: this.time - 3 } }
  // Round lips, for as long as it blows bubbles.
  blow(seconds) { if (this.moodName !== 'asleep') this.puffing = seconds }
  eat(color) { this.chew = 0; this.taste = color; this.gape = false; this.food = 0; if (this.moodName !== 'idle') { this.moodName = 'idle'; this.feelFor = 0 } }
  nap(on) { if (on) { this.letGo(); this.mood('asleep'); this.feelFor = 0 } else { this.moodName = 'wide'; this.moodTime = 0; this.feelFor = 0.8; this.sV += 2 } return this }
  feel(name, seconds) { this.mood(name); this.feelFor = seconds; return this }

  // --- where things are on the screen ---
  camera(aspect) { const c = super.camera(aspect); if (!aspect) c.eye[0] -= this.px || 0; return c }
  onScreen(p) {
    const r = this.box(), c = this.camera(), d = sub(p, c.eye), deep = dot(d, c.fwd)
    return [r.left + ((dot(d, c.right) / (deep * c.tan * c.aspect) + c.shift[0]) * 0.5 + 0.5) * r.width, r.top + (0.5 - (dot(d, c.up) / (deep * c.tan) + c.shift[1]) * 0.5) * r.height]
  }
  mouthAt() { const f = this.faceOf(this.data, this.opt, this.gaze), s = this.nose; return this.onScreen(this.place(this.opt.face === 'off' ? [...s] : [f[0], f[1] - 0.16 * f[3], s[2]])) }
  where() {
    const k = this.scale(), y = FLOOR + this.at[1] + this.height * 0.5 * k * this.s * this.dims[1], [x0, y0] = this.onScreen([this.at[0], y, 0]), [x1] = this.onScreen([this.at[0] + this.wideness(), y, 0]), [, y1] = this.onScreen([this.at[0], y + this.height * 0.5 * k * this.s * this.dims[1], 0])
    return { x: x0, y: y0, rx: x1 - x0, ry: y0 - y1 }
  }
  wideness() { return this.half * this.scale() * this.dims[0] }
  become(name) {
    super.become(name); const p = this.data.coarse.pos; let w = 0
    for (let i = 0; i < p.length; i += 3) w = max(w, hypot(p[i], p[i + 2])); this.half = w
  }
  // High up, its shadow is wide and soft: give it the whole floor.
  reach(vp, sun) { const r = super.reach(vp, sun); if (this.at[1] > 0.3) r.floorBox = [-4.6, -3.4, 4.6, 3.4]; return r }
  // Every fruit makes it a little rounder.
  scale() { return super.scale() * (1 + 0.05 * (this.fullness || 0)) }

  // --- time ---
  update(dt) {
    const g = this.grab, ease = r => 1 - exp(-dt * r)
    // the room it has
    const r = this.box(), w = this.wideness(), tall = (this.height + this.closet.tall) * this.scale(), y = FLOOR + this.at[1] + tall * 0.5, x0 = this.onScreen([0, y, 0])[0], unit = this.onScreen([1, y, 0])[0] - x0
    this.wall = [this.px + (r.left - x0) / unit + w, this.px + (r.right - x0) / unit - w]
    if (this.wall[0] > this.wall[1]) this.wall = [0, 0]
    // The higher it is, the nearer to the eye: so look for the height where its top meets the edge.
    let lo = 0, hi = 9; for (let i = 0; i < 12; i++) { const m = (lo + hi) / 2; if (this.onScreen([0, FLOOR + m + tall, 0])[1] > r.top) lo = m; else hi = m }
    this.roof = max(0.4, lo - 0.05)

    if (g?.leaving) {
      g.aim = [0, 0, 0]; g.tip = [0, 0, 0]; g.leaving -= dt
      const next = this.hands.values().next().value
      if (!next) { this.grab.pointer = -1; this.letGo(); this.ptr = null }
      else if (g.leaving <= 0) {
        this.hands.delete(next.pointer); this.grab = next; next.stood = [...this.at]; this.grips = [next.grip]
        this.touch = [...next.hit.rest, 0.19]; this.touchBy = [0, 0, 0]; this.ptr = { x: next.x1, y: next.y1, over: true, when: this.time }
      }
    } else if (g) {
      if (this.loose === 'held') g.hit.world = g.from.map((c, i) => c + this.at[i])
      const p = this.ptr, far = sub(this.onPlane(p.x, p.y, g.hit.world), g.hit.world)
      const now = [this.px + far[0] + this.at[0], far[1] + this.at[1]], was = this.reachTo || now; this.reachTo = now
      if (this.loose === 'held' && dt > 0) this.swing = this.swing.map((v, i) => v + ((this.reachTo[i] - was[i]) / dt - v) * ease(16))
      this.stretch += (clamp(hypot(...far) / 1.6) - this.stretch) * ease(20)
      // In the hand it follows as a whole, and stretches only a little.
      if (this.loose === 'held') { const cut = max(0, 1 - 0.42 / (hypot(...far) || 1)); g.hit.world = g.hit.world.map((c, i) => c + far[i] * cut) }
      // Stretched far enough, it lets go of the floor.
      if (!this.loose && !this.calm && g.mode === 'pull' && far[1] > -0.35 && (far[1] > 0.95 || hypot(...far) > 2)) this.lift()
    } else this.stretch += -this.stretch * ease(14)

    if (this.feelFor > 0 && (this.feelFor -= dt) <= 0 && this.moodName !== 'asleep') { this.moodName = 'idle'; this.moodTime = 0 }
    this.tickle = max(0, this.tickle - dt * 0.75)
    const laugh = this.tickle > (this.laughing ? 0.25 : 0.8)
    if (laugh !== this.laughing) { this.laughing = laugh; this.tell('tickle', laugh) }
    this.fullness += (this.full - this.fullness) * ease(7); this.food = max(0, this.food - dt)

    if (this.chew >= 0) {
      const was = this.chew; this.chew += dt
      CHEWS.forEach((c, i) => { if (was <= c && this.chew > c) this.tell('chew', i) })
      if (this.chew > SWALLOW) {
        this.chew = -1; this.full++; this.set({ color: this.taste, color2: '' }); this.feel('happy', 1.5); this.hop(0.9); this.tell('swallow', this.taste)
        if (this.full >= 5) this.burp = 1.25
      }
    }
    if (this.burp > 0 && (this.burp -= dt) <= 0) { this.full = 0; this.feel('wide', 0.7); this.sV += 3; this.closet.toss(0.5, 0.6); this.tell('burp') }

    // Thrown to one side, it hops back to the middle by itself.
    if (this.grab || this.loose || this.at[1] > 0 || this.jump) this.rest = 0
    else if ((this.rest += dt) > (this.walking ? 0.14 : 0.6) && abs(this.px) > 0.06 && this.moodName !== 'asleep' && this.chew < 0) {
      if (this.calm) this.px += -this.px * ease(4)
      else { const by = -sign(this.px) * min(abs(this.px), 0.85); this.hop(0.4); this.stepV = by / (2 * 3.1 * sqrt(0.4) / 15) }
    }
    this.walking = !this.grab && !this.loose && abs(this.px) > 0.06
    super.update(dt)
  }

  steer(a, dt) {
    const o = this.opt, t = this.time, ease = r => 1 - exp(-dt * r); let { offX, offZ, sT, leanT, mood } = a
    // the other fingers
    if (this.hands.size) {
      const c = cos(this.yaw), s = sin(this.yaw), lim = mix(0.8, 1.6, o.softness); let ups = 0
      for (const f of this.hands.values()) {
        f.age += dt
        if (f.mode === 'poke' && hypot(f.x1 - f.x, f.y1 - f.y) > 7) { f.mode = 'pull'; const { k, target } = f.grip; f.grip = this.body.grip(f.hit.rest, 0.34); f.grip.k = k; f.grip.target = target }
        if (f.mode === 'pull') {
          const at = this.loose === 'held' ? this.place([...f.hit.rest]) : f.hit.world, d = this.toBody(sub(this.onPlane(f.x1, f.y1, at), at)), far = hypot(...d) || 1e-6, k = lim * tanh(far / lim) / far
          f.pull = d.map(v => v * k); f.aim = f.pull.map((v, i) => v * 1.1 / this.scale() / this.dims[i])
          const e = d.map(v => v * (1 - k) * 0.5); offX += clamp(c * e[0] + s * e[2], -1, 1); offZ += clamp(-s * e[0] + c * e[2], -0.5, 0.5)
          leanT = [leanT[0] + f.pull[0] * 0.2, leanT[1] + f.pull[2] * 0.2]; ups += clamp(f.pull[1], -0.8, 1) * 0.24
        }
        for (let i = 0; i < 3; i++) f.grip.target[i] += (f.aim[i] - f.grip.target[i]) * ease(f.mode === 'poke' ? 20 : 26)
      }
      const n = this.hands.size + 1; offX /= n; offZ /= n; leanT = leanT.map(v => clamp(v, -0.5, 0.5)); sT = clamp(sT + ups, 0.7, 1.4)
    }
    this.more = [...this.hands.values()].map(f => f.grip)

    if (this.loose) { mood = WHEE; leanT = [clamp(-this.v[0] * 0.035, -0.4, 0.4), leanT[1]]; offX = 0; offZ = 0 }
    if (this.food > 0 && this.moodName !== 'asleep') { mood = this.gape ? HUNGRY : mood; if (this.gape) sT += 0.05 }
    if (this.chew >= 0) { const b = abs(sin(this.chew * PI / 0.25)); mood = { eyes: [ARCH, ARCH], mouth: [0.062 + 0.012 * b, 0.008 + 0.04 * b, 0.01, 0.185], cheeks: 1.9 }; sT = 1 - 0.09 * b }
    if (this.puffing > 0) { this.puffing -= dt; mood = PUFF; sT -= 0.05 + (this.calm ? 0 : 0.03 * sin(t * 34)) }
    if (this.laughing) { const k = min(1, this.tickle); mood = LAUGH; if (!this.calm) { offX += 0.05 * k * sin(t * 37); leanT = [leanT[0] + 0.07 * k * sin(t * 29), leanT[1]]; sT += 0.05 * k * sin(t * 33) } }
    return { offX, offZ, sT, leanT, mood }
  }

  move(h, offX, offZ) {
    const { at, v } = this
    if (this.loose === 'held') {
      const [x, y] = this.reachTo
      v[0] += ((clamp(x, this.wall[0] + 0.12, this.wall[1] - 0.12) - this.px) * 230 - v[0] * 21) * h; this.px += v[0] * h
      v[1] += ((clamp(y, 0, this.roof - 0.16) - at[1]) * 230 - v[1] * 21 - 9) * h; at[1] = max(0, at[1] + v[1] * h)
      v[2] += (-at[2] * 210 - v[2] * 15) * h; at[2] += v[2] * h
      return
    }
    if (this.loose === 'flying') {
      v[1] -= FALL * h; this.px += v[0] * h; at[1] += v[1] * h; v[2] += (-at[2] * 210 - v[2] * 15) * h; at[2] += v[2] * h
      const [lo, hi] = this.wall, side = this.px < lo ? -1 : this.px > hi ? 1 : 0
      if (side) {
        this.px = side < 0 ? lo : hi
        if (v[0] * side > 0) {
          const hit = abs(v[0]); v[0] *= -0.74; this.yawV -= side * min(4, hit * 0.5)
          if (hit > 0.8) { const f = min(0.3, hit * 0.04); this.dims[0] *= 1 - f; this.dims[1] *= 1 + f * 0.6; this.sV += min(3, hit * 0.35); this.hatOff(hit * 1.08); this.tell('bump', hit, side) }
        }
      }
      if (at[1] > this.roof && v[1] > 0) { const hit = v[1]; at[1] = this.roof; v[1] *= -0.45; this.sV -= min(4, hit * 0.8); if (hit > 0.8) this.tell('bump', hit, 0) }
      if (at[1] <= 0) {
        const hit = -v[1]; at[1] = 0; this.onland?.(hit); this.sV -= min(9, hit * 1.45); v[0] *= 0.8
        if (hit > 1.5) { v[1] = hit * 0.56; at[1] = 0.001 } else { v[1] = 0; this.loose = ''; v[0] *= 0.3 }
      }
      return
    }
    // On its way back.
    if (this.stepV) { if (at[1] > 0) { this.px += this.stepV * h; this.stepping = true } else if (this.stepping && this.crouch <= 0) { this.stepV = 0; this.stepping = false } }
    super.move(h, offX, offZ)
  }
}
