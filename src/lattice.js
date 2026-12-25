// The jelly itself: a block of points joined by springs, with every small cell
// resisting a change of volume. That resistance is what makes the sides bulge
// when it is poked. It lives in the character's own frame; the page feeds it
// pushes, pulls and the inertia of hops and spins.
import { gradient } from './shapes.js'

export const N = 16, HALF = 1.6, H = (2 * HALF) / (N - 1)
const id = (x, y, z) => x + N * (y + N * z)
const clampI = i => (i < 0 ? 0 : i > N - 1 ? N - 1 : i)

const LINKS = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [1, -1, 0], [1, 0, 1], [1, 0, -1], [0, 1, 1], [0, 1, -1]]
const DIRS = LINKS.map(d => { const l = Math.hypot(...d); return d.map(c => c / l) })

// The points and springs of one shape.
export function latticeOf({ f, hold = 0.16 }, bottom, top) {
  const on = new Uint8Array(N ** 3), rest = new Float32Array(N ** 3 * 3)
  const nodes = []
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = id(x, y, z), X = x * H - HALF, Y = y * H - HALF, Z = z * H - HALF
    rest.set([X, Y, Z], i * 3)
    const g = gradient(f, X, Y, Z), d = f(X, Y, Z) / Math.max(0.35, Math.hypot(...g))
    if (d < H * 1.05) { on[i] = 1; nodes.push(i) }
  }
  const ea = [], eb = [], ed = []
  const cells = []
  for (const i of nodes) {
    const x = i % N, y = ((i / N) | 0) % N, z = (i / (N * N)) | 0
    LINKS.forEach(([a, b, c], k) => {
      const X = x + a, Y = y + b, Z = z + c
      if (X < 0 || Y < 0 || Z < 0 || X >= N || Y >= N || Z >= N) return
      const j = id(X, Y, Z)
      if (on[j]) { ea.push(i * 3); eb.push(j * 3); ed.push(k) }
    })
    if (x < N - 1 && y < N - 1 && z < N - 1) {
      const c = []
      for (let k = 0; k < 8; k++) c.push(id(x + (k & 1), y + ((k >> 1) & 1), z + (k >> 2)))
      if (c.every(j => on[j])) cells.push(...c.map(j => j * 3))
    }
  }
  // The foot is held in place, the rest only lightly.
  const held = Float32Array.from(nodes, i => {
    const t = (rest[i * 3 + 1] - bottom) / (top - bottom)
    return t < hold ? 1 : Math.max(0, 1 - (t - hold) / hold) ** 2
  })
  // Points outside the jelly copy their nearest neighbour, so the skin
  // always has something smooth to read.
  const pairs = []
  for (let i = 0; i < N ** 3; i++) if (!on[i]) {
    let best = 0, bd = 1e9
    for (const j of nodes) {
      const d = (rest[i * 3] - rest[j * 3]) ** 2 + (rest[i * 3 + 1] - rest[j * 3 + 1]) ** 2 + (rest[i * 3 + 2] - rest[j * 3 + 2]) ** 2
      if (d < bd) { bd = d; best = j }
    }
    pairs.push(i * 3, best * 3)
  }
  return { rest, nodes: Int32Array.from(nodes, i => i * 3), ea: Int32Array.from(ea), eb: Int32Array.from(eb), ed: Uint8Array.from(ed), cells: Int32Array.from(cells), hold: held, outside: Int32Array.from(pairs) }
}

export class Lattice {
  constructor() {
    this.u = new Float32Array(N * N * N * 3)
    this.v = new Float32Array(N * N * N * 3)
    this.tex = new Float32Array(N * N * N * 4)
    this.left = 0; this.still = false; this.version = 0
  }

  build(shape, bottom, top) { this.use(latticeOf(shape, bottom, top)) }
  // What latticeOf worked out; it can come from the background.
  use(d) {
    const { rest, nodes, ea, eb, ed, cells, hold, outside } = d
    Object.assign(this, { rest, nodes, ea, eb, ed, cells, hold, outside }); this.dirs = DIRS
    this.reset()
  }

  reset() { this.u.fill(0); this.v.fill(0); this.tex.fill(0); this.left = 0; this.still = false; this.version++ }

  // A finger: weights fall off around the touched point.
  grip(p, radius) {
    const idx = [], w = []
    for (const i of this.nodes) {
      const d = (this.rest[i] - p[0]) ** 2 + (this.rest[i + 1] - p[1]) ** 2 + (this.rest[i + 2] - p[2]) ** 2
      const k = Math.exp(-d / (2 * radius * radius))
      if (k > 0.02) { idx.push(i); w.push(k) }
    }
    return { idx: Int32Array.from(idx), w: Float32Array.from(w), target: [0, 0, 0], k: 0 }
  }

  impulse(p, radius, dv) {
    this.still = false
    for (const i of this.nodes) {
      const d = (this.rest[i] - p[0]) ** 2 + (this.rest[i + 1] - p[1]) ** 2 + (this.rest[i + 2] - p[2]) ** 2
      const k = Math.exp(-d / (2 * radius * radius))
      if (k > 0.01) for (let c = 0; c < 3; c++) this.v[i + c] += dv[c] * k
    }
  }

  // The character as a whole changed speed (dv) or spin (dw): the jelly lags.
  inertia(dv, dw) {
    if (!dv[0] && !dv[1] && !dv[2] && !dw) return
    // A nudge too small to see does not wake it.
    if (this.still && Math.abs(dv[0]) + Math.abs(dv[1]) + Math.abs(dv[2]) + Math.abs(dw) < 4e-4) return
    this.still = false
    const { v, rest } = this
    this.nodes.forEach((i, n) => {
      const k = 1 - this.hold[n]
      v[i] -= (dv[0] + dw * rest[i + 2]) * k
      v[i + 1] -= dv[1] * k
      v[i + 2] -= (dv[2] - dw * rest[i]) * k
    })
  }

  step(dt, { softness = 0.5, wobble = 0.5, stiff = 1 }, grips) {
    if (this.still && !grips.length) return
    this.still = false; this.version++
    const speed = 21 * stiff * 0.36 ** softness // how fast a ripple crosses the body
    const shear = (speed * speed) / (H * H), volume = 5.2 * speed * speed
    const h = Math.min(1 / 420, 0.46 * H / (speed * 2.9))
    this.left = Math.min(this.left + dt, 0.05)
    const drag = Math.exp(-h * (7.5 * 0.1 ** wobble)), smear = 150 * 0.55 ** wobble * Math.min(1, speed / 12)
    while (this.left >= h) { this.left -= h; this.sub(h, shear, volume, drag, smear, grips, 2600 * stiff * stiff) }
    if (grips.length) return
    let most = 0
    for (const i of this.nodes) for (let a = i; a < i + 3; a++) { const m = Math.max(Math.abs(this.v[a]) * 0.05, Math.abs(this.u[a])); if (m > most) most = m }
    if (most < 1.2e-4) { this.u.fill(0); this.v.fill(0); this.left = 0; this.still = true }
  }

  sub(h, shear, volume, drag, smear, grips, foot) {
    const { u, v, ea, eb, ed, dirs, cells, nodes, hold } = this
    const kA = shear * 0.9 * h, kD = shear * h, sm = smear * h
    for (let e = 0, m = ea.length; e < m; e++) {
      const a = ea[e], b = eb[e], t = ed[e], d = dirs[t], dx = d[0], dy = d[1], dz = d[2]
      const f = (t < 3 ? kA : kD) * ((u[b] - u[a]) * dx + (u[b + 1] - u[a + 1]) * dy + (u[b + 2] - u[a + 2]) * dz)
        + sm * ((v[b] - v[a]) * dx + (v[b + 1] - v[a + 1]) * dy + (v[b + 2] - v[a + 2]) * dz)
      const fx = f * dx, fy = f * dy, fz = f * dz
      v[a] += fx; v[a + 1] += fy; v[a + 2] += fz
      v[b] -= fx; v[b + 1] -= fy; v[b + 2] -= fz
    }
    const g = 1 / (4 * H), kv = volume * h * g
    for (let c = 0, m = cells.length; c < m; c += 8) {
      const a = cells[c], b = cells[c + 1], d = cells[c + 2], e = cells[c + 3], i = cells[c + 4], j = cells[c + 5], k = cells[c + 6], l = cells[c + 7]
      const div = (u[b] + u[e] + u[j] + u[l] - u[a] - u[d] - u[i] - u[k]
        + u[d + 1] + u[e + 1] + u[k + 1] + u[l + 1] - u[a + 1] - u[b + 1] - u[i + 1] - u[j + 1]
        + u[i + 2] + u[j + 2] + u[k + 2] + u[l + 2] - u[a + 2] - u[b + 2] - u[d + 2] - u[e + 2]) * g
      const p = kv * div
      v[a] += p; v[a + 1] += p; v[a + 2] += p
      v[b] -= p; v[b + 1] += p; v[b + 2] += p
      v[d] += p; v[d + 1] -= p; v[d + 2] += p
      v[e] -= p; v[e + 1] -= p; v[e + 2] += p
      v[i] += p; v[i + 1] += p; v[i + 2] -= p
      v[j] -= p; v[j + 1] += p; v[j + 2] -= p
      v[k] += p; v[k + 1] -= p; v[k + 2] -= p
      v[l] -= p; v[l + 1] -= p; v[l + 2] -= p
    }
    for (const q of grips) if (q.k > 0) {
      const [tx, ty, tz] = q.target
      for (let n = 0; n < q.idx.length; n++) {
        const i = q.idx[n], w = q.w[n], k = q.k * w * h, c = 1 / (1 + 70 * w * h)
        v[i] = (v[i] + k * (tx - u[i])) * c
        v[i + 1] = (v[i + 1] + k * (ty - u[i + 1])) * c
        v[i + 2] = (v[i + 2] + k * (tz - u[i + 2])) * c
      }
    }
    for (let n = 0; n < nodes.length; n++) {
      const i = nodes[n], k = (24 + foot * hold[n]) * h, c = drag / (1 + 30 * hold[n] * h)
      for (let a = i; a < i + 3; a++) { v[a] = (v[a] - k * u[a]) * c; u[a] += v[a] * h }
    }
  }

  texture() {
    const { u, tex, outside } = this
    for (let p = 0; p < outside.length; p += 2) {
      const a = outside[p], b = outside[p + 1]
      u[a] = u[b]; u[a + 1] = u[b + 1]; u[a + 2] = u[b + 2]
    }
    for (let i = 0, j = 0; i < u.length; i += 3, j += 4) { tex[j] = u[i]; tex[j + 1] = u[i + 1]; tex[j + 2] = u[i + 2] }
    return tex
  }

  // Smooth displacement at any point (the same maths the graphics card uses).
  sample(x, y, z, out = [0, 0, 0]) {
    const gx = (x + HALF) / H, gy = (y + HALF) / H, gz = (z + HALF) / H
    const ix = Math.floor(gx), iy = Math.floor(gy), iz = Math.floor(gz)
    const wx = spline(gx - ix, WX), wy = spline(gy - iy, WY), wz = spline(gz - iz, WZ)
    let a = 0, b = 0, c = 0
    for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) {
      const wk = wz[k] * wy[j], row = N * (clampI(iy + j - 1) + N * clampI(iz + k - 1))
      for (let i = 0; i < 4; i++) {
        const w = wk * wx[i], q = (clampI(ix + i - 1) + row) * 3
        a += w * this.u[q]; b += w * this.u[q + 1]; c += w * this.u[q + 2]
      }
    }
    out[0] = a; out[1] = b; out[2] = c
    return out
  }
}
const WX = [0, 0, 0, 0], WY = [0, 0, 0, 0], WZ = [0, 0, 0, 0]
function spline(f, w) {
  const g = 1 - f, f2 = f * f, f3 = f2 * f
  w[0] = g * g * g / 6; w[1] = (4 - 6 * f2 + 3 * f3) / 6; w[2] = (1 + 3 * f + 3 * f2 - 3 * f3) / 6; w[3] = f3 / 6
  return w
}
