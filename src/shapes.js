// Every shape is one formula: negative inside, positive outside.
// The mesh, the soft body and the face placement are all derived from it,
// so adding a shape means adding one entry here. The one rule: every point of
// the skin must be visible from the centre (0, 0, 0).
const { abs, max, min, hypot, atan2, cos, sqrt, PI } = Math
const smax = (a, b, k) => max(a, b) + max(k - abs(a - b), 0) ** 2 / (4 * k)

const smin = (a, b, k) => -smax(-a, -b, k)
const ball = (x, y, z, r) => hypot(x, y, z) - r

export const SHAPES = {
  gumdrop: {
    label: 'Gumdrop',
    f(x, y, z) {
      const q = hypot(x, z) / 1.02, v = abs(y + 0.92) / 1.84
      return smax((q ** 2.5 + v ** 2.5) ** 0.4 - 1, -(y + 0.88), 0.36)
    },
    face: { x: 0, y: -0.12, eye: 0.31, scale: 1.06 }, foot: [0.86, 0.86], stiff: 1.35, hold: 0.16,
  },
  star: {
    label: 'Star',
    f(x, y, z) {
      const a = atan2(x, y), r = 0.80 + 0.36 * (0.5 + 0.5 * cos(5 * a)) ** 1.15
      return ((hypot(x, y) / r) ** 2.3 + (abs(z) / 0.6) ** 2.3) ** (1 / 2.3) - 1
    },
    face: { x: 0, y: 0.03, eye: 0.27, scale: 0.94 }, foot: [0.78, 0.3], stiff: 1.8, hold: 0.24,
  },
  heart: {
    label: 'Heart',
    f(x, y, z) {
      const c = 0.84 * sqrt(sqrt(x * x + 0.004)), v = y * 1.14 + 0.32 - c
      return ((x / 1.08) ** 2 + v * v + (abs(z) / 0.66) ** 2.2) ** 0.5 - 1
    },
    face: { x: 0, y: 0.2, eye: 0.29, scale: 1 }, foot: [0.36, 0.3], stiff: 2.2, hold: 0.34,
  },
  kitty: {
    label: 'Kitty',
    f(x, y, z) {
      const head = ((abs(x) / 1.04) ** 2.5 + (abs(y + 0.16) / 0.84) ** 2.5 + (abs(z) / 0.84) ** 2.5) ** 0.4 - 1
      // Ears: wide where they join, coming to a soft point.
      const ax = abs(x) - 0.47, ay = y - 0.2, t = min(1, max(0, (ax * 0.21 + ay * 0.74) / 0.5917))
      const ear = hypot(ax - 0.21 * t, ay - 0.74 * t, z * 1.08) - (0.53 - 0.395 * t)
      return smax(smin(head, ear, 0.12), -(y + 0.86), 0.3)
    },
    face: { x: 0, y: -0.14, eye: 0.33, scale: 1.05 }, foot: [0.84, 0.66], stiff: 1.4, hold: 0.16,
  },
  cloud: {
    label: 'Cloud',
    f(x, y, z) {
      let d = ball(x, y + 0.12, z, 0.66)
      d = smin(d, ball(x + 0.62, y + 0.3, z, 0.47), 0.13)
      d = smin(d, ball(x - 0.64, y + 0.27, z, 0.5), 0.13)
      d = smin(d, ball(x + 0.32, y - 0.3, z, 0.46), 0.13)
      d = smin(d, ball(x - 0.32, y - 0.2, z, 0.43), 0.13)
      return smax(d, -(y + 0.72), 0.26)
    },
    face: { x: 0, y: -0.16, eye: 0.28, scale: 0.96 }, foot: [0.9, 0.42], stiff: 1.5, hold: 0.18,
  },
  flower: {
    label: 'Flower',
    f(x, y, z) {
      const a = atan2(x, y), r = 0.7 + 0.36 * sqrt(0.5 - 0.5 * cos(6 * a) + 0.05)
      return ((hypot(x, y) / r) ** 2.3 + (abs(z) / 0.56) ** 2.3) ** (1 / 2.3) - 1
    },
    face: { x: 0, y: 0.02, eye: 0.27, scale: 0.96 }, foot: [0.62, 0.3], stiff: 1.8, hold: 0.24,
  },
  cube: {
    label: 'Cube',
    f: (x, y, z) => (abs(x) ** 5 + abs(y) ** 5 + abs(z) ** 5) ** 0.2 / 0.84 - 1,
    face: { x: 0, y: -0.04, eye: 0.3, scale: 1.04 }, foot: [0.84, 0.84], stiff: 1.3, hold: 0.16,
  },
  droplet: {
    label: 'Droplet',
    f(x, y, z) {
      const t = min(1, max(0, (y + 0.2) / 1.24)), q = hypot(x, z)
      const tail = hypot(q, y + 0.2 - 1.24 * t) - (0.62 * (1 - t) ** 1.2 + 0.07)
      return smax(smin(ball(x, y + 0.2, z, 0.8), tail, 0.26), -(y + 0.93), 0.2)
    },
    face: { x: 0, y: -0.2, eye: 0.29, scale: 1 }, foot: [0.6, 0.6], stiff: 1.5, hold: 0.18,
  },
}

export function gradient(f, x, y, z, e = 0.004) {
  return [
    (f(x + e, y, z) - f(x - e, y, z)) / (2 * e),
    (f(x, y + e, z) - f(x, y - e, z)) / (2 * e),
    (f(x, y, z + e) - f(x, y, z - e)) / (2 * e),
  ]
}

function icosphere(level) {
  const t = (1 + sqrt(5)) / 2
  let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]]
    .map(p => { const l = hypot(...p); return p.map(c => c / l) })
  let tris = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]]
  for (let i = 0; i < level; i++) {
    const mid = new Map(), next = []
    const half = (a, b) => {
      const key = a < b ? a * 100003 + b : b * 100003 + a
      if (!mid.has(key)) {
        const p = v[a].map((c, k) => c + v[b][k]), l = hypot(...p)
        mid.set(key, v.push(p.map(c => c / l)) - 1)
      }
      return mid.get(key)
    }
    for (const [a, b, c] of tris) {
      const x = half(a, b), y = half(b, c), z = half(c, a)
      next.push([a, x, z], [b, y, x], [c, z, y], [x, y, z])
    }
    tris = next
  }
  return { v, tris }
}

// Wrap a rough ball of points onto the shape and let them settle, then split
// every triangle and settle again. Tips and clefts end up as well covered as
// the flat parts, and it takes a tenth of a second.
const ROUNDS = { 2: 10, 3: 14, 4: 8, 5: 5 }
const ladder = []
function rungs() {
  if (ladder.length) return ladder
  let { v, tris } = icosphere(2), n = v.length
  ladder[2] = { tris, parents: null, n, v }
  for (let level = 3; level <= 5; level++) {
    const mid = new Map(), parents = [], next = []
    const half = (a, b) => {
      const key = a < b ? a * 100003 + b : b * 100003 + a
      if (!mid.has(key)) { mid.set(key, n + parents.length); parents.push([a, b]) }
      return mid.get(key)
    }
    for (const [a, b, c] of tris) { const x = half(a, b), y = half(b, c), z = half(c, a); next.push([a, x, z], [b, y, x], [c, z, y], [x, y, z]) }
    tris = next; n += parents.length
    ladder[level] = { tris, parents, n }
  }
  for (let level = 2; level <= 5; level++) {
    const near = Array.from({ length: ladder[level].n }, () => new Set())
    for (const [a, b, c] of ladder[level].tris) { near[a].add(b).add(c); near[b].add(a).add(c); near[c].add(a).add(b) }
    const from = new Int32Array(near.length + 1), to = []
    near.forEach((s, i) => { to.push(...s); from[i + 1] = to.length })
    Object.assign(ladder[level], { from, to: Int32Array.from(to), idx: new Uint16Array(ladder[level].tris.flat()) })
  }
  return ladder
}
// It can be made a little at a time (meshSteps), so a page never stalls.
export function buildMeshes(f) { const s = meshSteps(f); for (;;) { const r = s.next(); if (r.done) return r.value } }
export function* meshSteps(f) {
  const L = rungs(), p = new Float32Array(L[5].n * 3), q = new Float32Array(p.length), out = [0, 0, 0]
  const settle = (x, y, z, times) => {
    for (let s = 0; s < times; s++) {
      const d = f(x, y, z), g = gradient(f, x, y, z), m = min(0.2, max(-0.2, d)) / max(1e-4, g[0] ** 2 + g[1] ** 2 + g[2] ** 2)
      x -= g[0] * m; y -= g[1] * m; z -= g[2] * m
    }
    out[0] = x; out[1] = y; out[2] = z
  }
  L[2].v.forEach(([x, y, z], i) => {
    let lo = 0, hi = 2.4
    for (let j = 0; j < 22; j++) { const m = (lo + hi) / 2; if (f(x * m, y * m, z * m) < 0) lo = m; else hi = m }
    p.set([x * lo, y * lo, z * lo], i * 3)
  })
  let coarse
  for (let level = 2; level <= 5; level++) {
    const { parents, n, from, to, idx } = L[level]
    if (parents) parents.forEach(([a, b], i) => {
      settle((p[a * 3] + p[b * 3]) / 2, (p[a * 3 + 1] + p[b * 3 + 1]) / 2, (p[a * 3 + 2] + p[b * 3 + 2]) / 2, 2)
      p.set(out, (n - parents.length + i) * 3)
    })
    yield
    for (let r = 0; r < ROUNDS[level]; r++) {
      for (let i = 0; i < n; i++) {
        // Longer edges pull harder, so points travel out into ears and tips.
        let x = 0, y = 0, z = 0, k = 0
        for (let e = from[i]; e < from[i + 1]; e++) { const j = to[e] * 3, w = (p[j] - p[i * 3]) ** 2 + (p[j + 1] - p[i * 3 + 1]) ** 2 + (p[j + 2] - p[i * 3 + 2]) ** 2; x += p[j] * w; y += p[j + 1] * w; z += p[j + 2] * w; k += w }
        settle(p[i * 3] * 0.4 + 0.6 * x / k, p[i * 3 + 1] * 0.4 + 0.6 * y / k, p[i * 3 + 2] * 0.4 + 0.6 * z / k, r === ROUNDS[level] - 1 ? 3 : 1)
        q.set(out, i * 3)
      }
      p.set(q.subarray(0, n * 3))
      yield
    }
    if (level === 3) coarse = { pos: p.slice(0, n * 3), idx, count: n }
  }
  const n = L[5].n, nrm = new Float32Array(n * 3); let lo = Infinity, hi = -Infinity
  for (let i = 0; i < n; i++) {
    const g = gradient(f, p[i * 3], p[i * 3 + 1], p[i * 3 + 2], 0.012), l = hypot(...g) || 1
    nrm[i * 3] = g[0] / l; nrm[i * 3 + 1] = g[1] / l; nrm[i * 3 + 2] = g[2] / l
    lo = min(lo, p[i * 3 + 1]); hi = max(hi, p[i * 3 + 1])
  }
  return { coarse, fine: { pos: p, nrm, idx: L[5].idx, count: n, bottom: lo, top: hi } }
}

export function sphereMesh(level = 3) {
  const { v, tris } = icosphere(level)
  return { pos: new Float32Array(v.flat()), idx: new Uint16Array(tris.flat()), count: v.length }
}
