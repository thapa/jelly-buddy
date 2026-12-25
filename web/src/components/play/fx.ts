// Bubbles, drops, hearts and stars in front of the jelly, on one canvas that is
// only touched while there is something to see.
export type Kind = 'drop' | 'heart' | 'star'
type Bit = { kind: Kind; x: number; y: number; vx: number; vy: number; fall: number; r: number; age: number; life: number; turn: number; spin: number; color: string }
export type Bubble = { x: number; y: number; vx: number; vy: number; r: number; full: number; age: number; sway: number; out: boolean }

const any = (a: number, b: number) => a + (b - a) * Math.random()
const MOST = 18

export class Effects {
  bits: Bit[] = []; bubbles: Bubble[] = []
  private g: CanvasRenderingContext2D; private k = 1; private w = 0; private h = 0; private clean = true; private skin: HTMLCanvasElement
  constructor(private canvas: HTMLCanvasElement, private onpop: (b: Bubble) => void) {
    this.g = canvas.getContext('2d')!; this.skin = soap(); this.fit()
  }
  fit() { this.w = this.canvas.clientWidth; this.h = this.canvas.clientHeight; this.k = Math.min(devicePixelRatio || 1, 1.5); this.canvas.width = Math.round(this.w * this.k); this.canvas.height = Math.round(this.h * this.k); this.clean = true }

  burst(kind: Kind, x: number, y: number, n: number, colors: string[], power = 1) {
    if (this.bits.length > 140) return
    for (let i = 0; i < n; i++) {
      const a = any(0, 6.283), v = any(120, 330) * power, up = kind === 'heart' ? 160 : 90
      this.bits.push({ kind, x, y, vx: Math.cos(a) * v * (kind === 'heart' ? 0.5 : 1), vy: Math.sin(a) * v * (kind === 'heart' ? 0.4 : 1) - up, fall: kind === 'drop' ? 900 : kind === 'heart' ? -60 : 160, r: kind === 'drop' ? any(3, 8) : any(9, 17), age: 0, life: kind === 'heart' ? any(0.9, 1.4) : any(0.45, 0.85), turn: any(-0.5, 0.5), spin: kind === 'drop' ? 0 : any(-2, 2), color: colors[i % colors.length] })
    }
  }
  bubble(x: number, y: number, r = any(24, 52), vx = any(-30, 30), vy = any(-70, -30)) {
    if (this.bubbles.length >= MOST) this.pop(this.bubbles[0])
    this.bubbles.push({ x, y, vx, vy, r: 4, full: r, age: 0, sway: any(0, 6), out: false })
  }
  /** The bubble under a finger. Small ones are easier to hit than they look. */
  at(x: number, y: number) { let best: Bubble | null = null, d = 1e9; for (const b of this.bubbles) { const q = Math.hypot(b.x - x, b.y - y) - Math.max(b.r * 1.15, 34); if (q < 0 && q < d) { d = q; best = b } } return best }
  pop(b: Bubble) {
    const i = this.bubbles.indexOf(b); if (i < 0) return; this.bubbles.splice(i, 1)
    for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.283 + any(-0.2, 0.2); this.bits.push({ kind: 'drop', x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * any(60, 170), vy: Math.sin(a) * any(60, 170) - 30, fall: 420, r: any(2, 4.5), age: 0, life: any(0.25, 0.5), turn: 0, spin: 0, color: '#fff' }) }
    this.onpop(b)
  }
  /** One moment. The jelly's place is given so bubbles burst on it. */
  step(dt: number, body: { x: number; y: number; rx: number; ry: number }) {
    if (!this.bits.length && !this.bubbles.length) { if (!this.clean) { this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.canvas.width, this.canvas.height); this.clean = true } return }
    const g = this.g; g.setTransform(this.k, 0, 0, this.k, 0, 0); g.clearRect(0, 0, this.w, this.h); this.clean = false
    for (const b of [...this.bubbles]) {
      b.age += dt; b.r += (b.full - b.r) * (1 - Math.exp(-dt * 7)); b.vx += (Math.sin(b.age * 1.7 + b.sway) * 26 - b.vx) * dt * 1.4; b.vy += (-34 - b.vy) * dt * 0.8
      b.x += b.vx * dt; b.y += b.vy * dt
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) } else if (b.x > this.w - b.r) { b.x = this.w - b.r; b.vx = -Math.abs(b.vx) }
      if (b.y < -b.r * 1.2) { this.bubbles.splice(this.bubbles.indexOf(b), 1); continue }
      // Its own bubbles come out of its mouth: they only burst on it once they have been free.
      const on = Math.hypot((b.x - body.x) / (body.rx + b.r * 0.55), (b.y - body.y) / (body.ry + b.r * 0.55)) < 0.95
      if (!on) b.out = true; else if (b.out && b.age > 0.5) { this.pop(b); continue }
      const s = 1 + 0.05 * Math.sin(b.age * 5 + b.sway), w = b.r * 2 * s, h = (b.r * 2) / s; g.drawImage(this.skin, b.x - w / 2, b.y - h / 2, w, h)
    }
    this.bits = this.bits.filter(p => (p.age += dt) < p.life)
    for (const p of this.bits) {
      p.vy += p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.turn += p.spin * dt; if (p.kind !== 'drop') p.vx *= 1 - 1.6 * dt
      const t = p.age / p.life, r = p.r * Math.min(1, t * 8) * (1 - t ** 3); g.globalAlpha = p.kind === 'drop' ? 0.95 : 1 - t ** 4; g.fillStyle = p.color; g.beginPath()
      if (p.kind === 'drop') g.arc(p.x, p.y, Math.max(0, r), 0, 7)
      else {
        g.save(); g.translate(p.x, p.y); g.rotate(p.turn); g.scale(r, r)
        if (p.kind === 'heart') { g.moveTo(0, 0.95); g.bezierCurveTo(-1.5, -0.1, -0.85, -1.15, 0, -0.42); g.bezierCurveTo(0.85, -1.15, 1.5, -0.1, 0, 0.95) }
        else { g.moveTo(0, -1); for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) g.quadraticCurveTo(0, 0, x, y) }
        g.restore()
      }
      g.fill()
    }
    g.globalAlpha = 1
  }
}

// One soap bubble, drawn once.
function soap(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d')!, m = size / 2, R = m - 3
  const body = g.createRadialGradient(m, m, R * 0.45, m, m, R); body.addColorStop(0, '#ffffff14'); body.addColorStop(0.72, '#ffffff2e'); body.addColorStop(0.9, '#ffffff66'); body.addColorStop(1, '#ffffffd9')
  g.fillStyle = body; g.beginPath(); g.arc(m, m, R, 0, 7); g.fill()
  // the rainbow in its skin
  g.lineWidth = R * 0.13; g.globalAlpha = 0.5
  const rim = g.createLinearGradient(0, 0, size, size); ['#ff8ad8', '#ffe07a', '#7df0c8', '#79c8ff', '#c39bff'].forEach((q, i) => rim.addColorStop(i / 4, q)); g.strokeStyle = rim; g.beginPath(); g.arc(m, m, R * 0.89, 0, 7); g.stroke(); g.globalAlpha = 1
  g.fillStyle = '#fffffff0'; g.save(); g.translate(m - R * 0.42, m - R * 0.46); g.rotate(-0.75); g.beginPath(); g.ellipse(0, 0, R * 0.26, R * 0.13, 0, 0, 7); g.fill(); g.restore()
  g.fillStyle = '#ffffffb0'; g.beginPath(); g.arc(m + R * 0.42, m + R * 0.5, R * 0.075, 0, 7); g.fill()
  return c
}
