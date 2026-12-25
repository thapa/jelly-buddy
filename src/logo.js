// Any flat logo as a jelly. A logo arrives as text (from a link or the embed
// code): outlines, one group per colour. The first group is the whole
// silhouette, the others lie on top of it. The body is that silhouette blown
// up like a cushion, so holes and separate parts are no problem.
const { min, max, abs, hypot, sqrt, exp, ceil, floor, round } = Math

export const isLogo = id => id.startsWith('logo:')
// One name for everything that decides the body.
export const shapeId = c => (c.shape === 'logo' ? (c.logo ? `logo:${(+c.puff).toFixed(2)}:${c.logo}` : 'gumdrop') : c.shape)

// --- outlines <-> text: two letters for each number, a dot between rings, ~ between colours ---
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', SPAN = 1.25
const two = v => { const n = min(4095, max(0, round((v / SPAN + 1) * 2047.5))); return ABC[n >> 6] + ABC[n & 63] }
export const packLogo = layers => layers.map(rings => rings.map(r => r.map(p => two(p[0]) + two(p[1])).join('')).join('.')).join('~')
export const unpackLogo = text => text.split('~').slice(0, 7).map(layer => layer.split('.').map(t => {
  const r = [], at = i => ((ABC.indexOf(t[i]) * 64 + ABC.indexOf(t[i + 1])) / 2047.5 - 1) * SPAN
  for (let i = 0; i + 3 < t.length; i += 4) r.push([at(i), at(i + 2)])
  return r
}).filter(r => r.length > 2)).filter(l => l.length)

// Curves come back between the points. A line never bends further from its
// chord than the tracing was off, so straight edges and corners stay as they are.
export const TOLERANCE = 0.0045
export function curve(r) {
  const n = r.length, out = []
  for (let i = 0; i < n; i++) {
    const a = r[(i + n - 1) % n], b = r[i], c = r[(i + 1) % n], d = r[(i + 2) % n], x = c[0] - b[0], y = c[1] - b[1], l = hypot(x, y); if (l < 1e-6) continue
    const most = TOLERANCE * 5.2, turn = (p, q, s) => { // how far the curve leaves the straight line here
      const u = hypot(q[0] - p[0], q[1] - p[1]) || 1e-6, v = hypot(s[0] - q[0], s[1] - q[1]) || 1e-6, tx = (q[0] - p[0]) / u / u + (s[0] - q[0]) / v / v, ty = (q[1] - p[1]) / u / u + (s[1] - q[1]) / v / v, along = (tx * x + ty * y) / l, side = (ty * x - tx * y) / l
      const bend = along > 0 ? side / along * l : 1; return abs(bend) > most * 2.4 ? 0 : min(most, max(-most, bend))
    }
    const m1 = turn(a, b, c), m2 = turn(b, c, d), k = max(1, min(8, ceil(l / 0.045)))
    for (let s = 0; s < k; s++) { const t = s / k, side = (t * t * t - 2 * t * t + t) * m1 + (t * t * t - t * t) * m2; out.push([b[0] + x * t - y / l * side, b[1] + y * t + x / l * side]) }
  }
  return out
}

// --- the body ---
const G = 144, R = 1.5, C = (2 * R) / (G - 1), cell = v => (v + R) / C
// How far every point of a grid is from the outline; negative inside.
export function distance(rings) {
  const d = new Float32Array(G * G).fill(9), odd = new Uint8Array(G * G), pad = 9
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, ay] = r[j], [bx, by] = r[i], dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1e-12
    const x0 = max(0, floor(cell(min(ax, bx)) - pad)), x1 = min(G - 1, cell(max(ax, bx)) + pad), y1 = min(G - 1, cell(max(ay, by)) + pad)
    for (let y = max(0, floor(cell(min(ay, by)) - pad)); y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x * C - R - ax, py = y * C - R - ay, t = min(1, max(0, (px * dx + py * dy) / L)), q = hypot(px - dx * t, py - dy * t), k = y * G + x; if (q < d[k]) d[k] = q
    }
    for (let y = max(0, ceil(cell(min(ay, by)))); y <= min(G - 1, cell(max(ay, by))); y++) {
      const py = y * C - R; if (ay > py === by > py) continue
      const cross = ax + (py - ay) / dy * dx; for (let x = 0; x < G && x * C - R < cross; x++) odd[y * G + x] ^= 1
    }
  }
  for (let i = 0; i < d.length; i++) if (odd[i]) d[i] = -d[i]
  return d
}

// Height² of the cushion at a point, and which way it slopes: [height², dx, dy].
const W = [0, 0, 0, 0], V = [0, 0, 0, 0], DW = [0, 0, 0, 0], DV = [0, 0, 0, 0]
function weights(t, w, d) {
  const e = 1 - t; w[0] = e * e * e / 6; w[1] = (4 - 6 * t * t + 3 * t * t * t) / 6; w[2] = (1 + 3 * t + 3 * t * t - 3 * t * t * t) / 6; w[3] = t * t * t / 6
  d[0] = -e * e / 2; d[1] = (3 * t * t - 4 * t) / 2; d[2] = (1 + 2 * t - 3 * t * t) / 2; d[3] = t * t / 2
}
function read(U, x, y, out) {
  const gx = min(G - 3, max(1, cell(x))), gy = min(G - 3, max(1, cell(y))), ix = floor(gx), iy = floor(gy); let s = 0, a = 0, b = 0
  weights(gx - ix, W, DW); weights(gy - iy, V, DV)
  for (let j = 0; j < 4; j++) for (let i = 0, k = (iy + j - 1) * G + ix - 1; i < 4; i++, k++) { const u = U[k]; s += u * W[i] * V[j]; a += u * DW[i] * V[j]; b += u * W[i] * DV[j] }
  out[0] = s; out[1] = a / C; out[2] = b / C
  return s
}
const SPOT = [0, 0, 0]
/** The same kind of formula the other shapes are made of: negative inside. */
export const cushion = (U, top) => (x, y, z) => (z * z - read(U, x, y, SPOT)) / top

// How far the outline moves outward at a given thickness.
export const growth = puff => 0.12 * puff * puff
const USUAL = growth(0.4)

export function* logoSteps(id) {
  const [, puff, text] = id.split(':'), layers = unpackLogo(text || ''); if (!layers.length) return null
  const thick = min(1, max(0, +puff || 0)), grow = growth(thick), fat = (0.38 + 0.34 * thick) ** 2
  const flat = distance(layers[0].map(curve)), d = flat.map(v => v - grow); yield
  // A soap film blown up inside the outline: round everywhere, no ridges.
  const near = [1, -1, G, -G], cells = [], u = new Float32Array(G * G)
  for (let y = 2; y < G - 2; y++) for (let x = 2; x < G - 2; x++) if (d[y * G + x] < 0) cells.push(y * G + x)
  if (cells.length < 40) return null
  const edge = new Float32Array(cells.length * 5) // for each side: how far away the outline is, if it is that close
  cells.forEach((i, q) => { let sum = 0; near.forEach((o, k) => { const w = d[i + o] < 0 ? 1 : 1 / max(0.08, d[i] / (d[i] - d[i + o])); edge[q * 5 + k] = d[i + o] < 0 ? 1 : 0; sum += w }); edge[q * 5 + 4] = 1 / sum })
  for (let s = 0; s < 240; s++) {
    for (let q = 0, e = 0; q < cells.length; q++, e += 5) { const i = cells[q]; u[i] += 1.85 * ((u[i + 1] * edge[e] + u[i - 1] * edge[e + 1] + u[i + G] * edge[e + 2] + u[i - G] * edge[e + 3] + C * C) * edge[e + 4] - u[i]) }
    if (s % 30 === 29) yield
  }
  const U = new Float32Array(G * G); let top = 0
  for (const i of cells) { U[i] = fat * (1 - exp(-3 * max(0, u[i]) / fat)); top = max(top, U[i]) }
  // Outside, it goes on downhill as steeply as it came.
  for (let i = 0; i < G * G; i++) if (d[i] >= 0) {
    let s = 0, m = 0; const x = i % G, y = (i / G) | 0
    if (d[i] < C * 4) for (let Y = max(0, y - 2); Y <= min(G - 1, y + 2); Y++) for (let X = max(0, x - 2); X <= min(G - 1, x + 2); X++) { const j = Y * G + X; if (d[j] < 0) { s += U[j] / -d[j]; m++ } }
    U[i] = -d[i] * (m ? min(s / m, 1.2) : 0.5)
  }
  yield
  const fine = yield* skin(U, 0.035), coarse = yield* skin(U, 0.1)
  if (!fine || !coarse) return null
  const p = fine.pos; let wide = 0, deep = 0, badge = [0, 0, 0], far = -9, left = 9, right = -9
  for (let i = 0; i < p.length; i += 3) {
    left = min(left, p[i]); right = max(right, p[i])
    if (p[i + 1] < fine.bottom + 0.16) { wide = max(wide, abs(p[i])); deep = max(deep, abs(p[i + 2])) }
    const k = p[i] * 0.66 + p[i + 1] * 0.72 + p[i + 2] * 0.3; if (k > far) { far = k; badge = [p[i], p[i + 1], p[i + 2]] }
  }
  // The face stays where it is while the thickness changes.
  const face = faceFor(flat.map(v => v - USUAL), layers.slice(1).map(l => distance(l.map(curve))))
  return {
    fine, coarse,
    // Thin jelly would look washed out, so it gets a deeper colour.
    logo: { U, top, face, badge, span: right - left, foot: [max(0.2, wide), max(0.16, deep * 1.2)], stiff: 2, hold: 0.24, dense: min(4.5, max(1, 0.75 / sqrt(top))) },
  }
}

// The biggest spot two eyes and a mouth fit in: on one part of the logo, and
// off its drawing if there is room beside it.
const FEATURES = [[-0.29, 0, 0.19], [0.29, 0, 0.19], [0, -0.17, 0.15], [0, 0, 0.09], [-0.15, -0.02, 0.1], [0.15, -0.02, 0.1]]
function faceFor(d, drawn) {
  const at = (f, x, y) => { const X = round(cell(x)), Y = round(cell(y)); return X < 0 || Y < 0 || X >= G || Y >= G ? 9 : f[Y * G + X] }
  const search = (from, to, beside) => {
    for (let s = from; s >= to; s -= 0.05) {
      let most = -9, best = null
      for (let b = -25; b < 26; b++) for (let a = -28; a < 29; a++) {
        const x = a * 0.04, y = b * 0.04; let worst = -9
        for (const [a, b, r] of FEATURES) { const X = x + a * s, Y = y + b * s; worst = max(worst, at(d, X, Y) + r * s); if (beside) for (const k of drawn) worst = max(worst, r * s * 0.8 - abs(at(k, X, Y))); if (worst >= 0) break }
        const score = -abs(y - 0.06) * 0.2 - abs(x) * 0.4 - worst * 0.5; if (worst < 0 && score > most) { most = score; best = { x, y, eye: 0.29 * s, scale: s } }
      }
      if (best) return best
    }
  }
  const good = (drawn.length && search(1.05, 0.55, true)) || search(1.05, 0.5) || (drawn.length && search(0.5, 0.3, true)) || search(0.45, 0.2)
  if (good) return { ...good, roomy: good.scale > 0.49 }
  let i = 0; d.forEach((v, k) => { if (v < d[i]) i = k })
  return { x: (i % G) * C - R, y: ((i / G) | 0) * C - R, eye: 0.06, scale: 0.2, roomy: false }
}

// A skin over the cushion, evened out until the triangles are all about alike.
function* skin(U, c) {
  const nx = 2 * ceil(1.36 / c), nz = 2 * ceil(0.82 / c), P = nx + 1, S = P * P, ox = -nx * c / 2 + c * 0.13, oz = -nz * c / 2, q = [0, 0, 0]
  const h = new Float32Array(S), id = new Int32Array(S * (nz + 1)).fill(-1), pos = [], tri = [], v = new Float32Array(8)
  // A coarse skin must not lose a thin line, so it takes the highest spot around.
  const steps = c > 0.05 ? [-0.5, -0.25, 0, 0.25, 0.5] : [0]
  for (let y = 0; y < P; y++) for (let x = 0; x < P; x++) { let m = -9; for (const b of steps) for (const a of steps) m = max(m, read(U, ox + (x + a) * c, ox + (y + b) * c, q)); h[y * P + x] = m }
  const val = (x, y, z) => { const k = oz + z * c; return k * k - h[y * P + x] }
  for (let z = 0; z < nz; z++) for (let y = 0; y < nx; y++) for (let x = 0; x < nx; x++) {
    let m = 0, X = 0, Y = 0, Z = 0, n = 0
    for (let k = 0; k < 8; k++) if ((v[k] = val(x + (k & 1), y + ((k >> 1) & 1), z + (k >> 2))) < 0) m |= 1 << k
    if (!m || m === 255) continue
    for (let k = 0; k < 8; k++) for (const b of [1, 2, 4]) if (!(k & b) && v[k] < 0 !== v[k | b] < 0) {
      const t = v[k] / (v[k] - v[k | b]); X += (k & 1) + (b === 1 ? t : 0); Y += ((k >> 1) & 1) + (b === 2 ? t : 0); Z += (k >> 2) + (b === 4 ? t : 0); n++
    }
    id[z * S + y * P + x] = pos.length / 3; pos.push(ox + (x + X / n) * c, ox + (y + Y / n) * c, oz + (z + Z / n) * c)
  }
  yield
  const quad = (a, b, d, e, flip) => { if (min(a, b, d, e) >= 0) flip ? tri.push(a, d, b, a, e, d) : tri.push(a, b, d, a, d, e) }
  for (let z = 1; z < nz; z++) for (let y = 1; y < nx; y++) for (let x = 1; x < nx; x++) {
    const i = z * S + y * P + x, a = val(x, y, z) < 0
    if (a !== val(x + 1, y, z) < 0) quad(id[i - S - P], id[i - S], id[i], id[i - P], !a)
    if (a !== val(x, y + 1, z) < 0) quad(id[i - S - 1], id[i - 1], id[i], id[i - S], !a)
    if (a !== val(x, y, z + 1) < 0) quad(id[i - P - 1], id[i - P], id[i], id[i - 1], !a)
  }
  const n = pos.length / 3; if (n < 20 || n > 65000) return null
  yield
  const p = Float32Array.from(pos), w = new Float32Array(n * 3), k = new Uint8Array(n)
  const settle = (i, times) => { for (; times--;) {
    const z = p[i + 2], f = z * z - read(U, p[i], p[i + 1], q), l = hypot(q[1], q[2], 2 * z) + 1e-4, m = max(-c, min(c, f / l)) / l
    p[i] += q[1] * m; p[i + 1] += q[2] * m; p[i + 2] -= 2 * z * m
  } }
  for (let r = 0; r < 6; r++) {
    w.fill(0); k.fill(0)
    for (let t = 0; t < tri.length; t += 3) for (let e = 0; e < 3; e++) { const a = tri[t + e], b = tri[t + (e + 1) % 3]; for (let j = 0; j < 3; j++) { w[a * 3 + j] += p[b * 3 + j]; w[b * 3 + j] += p[a * 3 + j] } k[a]++; k[b]++ }
    for (let i = 0; i < n; i++) { if (k[i]) for (let j = i * 3; j < i * 3 + 3; j++) p[j] = p[j] * 0.5 + 0.5 * w[j] / k[i]; settle(i * 3, r === 5 ? 4 : 1) }
    yield
  }
  // The first 162 points are spread evenly around it: the camera measures the body by them.
  const gap = new Float32Array(n).fill(9), order = [], to = new Int32Array(n).fill(-1)
  for (let s = 0, pick = 0; s < min(162, n); s++) {
    to[pick] = s; order.push(pick); let most = -1, next = 0
    for (let i = 0; i < n; i++) { const e = (p[i * 3] - p[pick * 3]) ** 2 + (p[i * 3 + 1] - p[pick * 3 + 1]) ** 2 + (p[i * 3 + 2] - p[pick * 3 + 2]) ** 2; if (e < gap[i]) gap[i] = e; if (to[i] < 0 && gap[i] > most) { most = gap[i]; next = i } }
    pick = next
  }
  for (let i = 0; i < n; i++) if (to[i] < 0) { to[i] = order.length; order.push(i) }
  const at = new Float32Array(n * 3), nrm = new Float32Array(n * 3); let bottom = 9, top = -9
  order.forEach((o, i) => {
    const x = p[o * 3], y = p[o * 3 + 1], z = p[o * 3 + 2]; read(U, x, y, q); const l = hypot(q[1], q[2], 2 * z) || 1
    at[i * 3] = x; at[i * 3 + 1] = y; at[i * 3 + 2] = z; nrm[i * 3] = -q[1] / l; nrm[i * 3 + 1] = -q[2] / l; nrm[i * 3 + 2] = 2 * z / l; bottom = min(bottom, y); top = max(top, y)
  })
  return { pos: at, nrm, idx: Uint16Array.from(tri, i => to[i]), count: n, bottom, top }
}

// --- the colours on it ---
const draw = (g, rings, size) => { g.beginPath(); for (const r of rings) { curve(r).forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo']((x / SPAN + 1) * size / 2, (1 - y / SPAN) * size / 2)); g.closePath() } g.fill('evenodd') }
// A see-through picture with every colour but the main one. Towards the rim the
// nearest colour runs on, so it also covers the sides. Null if there is only one.
export function paintLogo(text, inks, size = 512) {
  const layers = unpackLogo(text), colours = inks ? inks.split('-') : []; if (layers.length < 2) return null
  const sheet = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c.getContext('2d', { willReadFrequently: true }) }
  const body = sheet(), g = sheet(); draw(body, layers[0], size)
  layers.slice(1).forEach((l, i) => { g.fillStyle = '#' + (colours[i] || 'ffffff'); draw(g, l, size) })
  const solid = body.getImageData(0, 0, size, size).data, pic = g.getImageData(0, 0, size, size), px = new Uint32Array(pic.data.buffer), n = size * size
  // Walk inward from outside to find the rim, then back out from there.
  const step = new Int16Array(n).fill(-1), sides = [1, -1, size, -size]; let line = []
  for (let i = 0; i < n; i++) if (solid[i * 4 + 3] < 255) { step[i] = 0; line.push(i) }
  const outside = step.slice()
  for (let s = 1; s < 4; s++) { const next = []; for (const i of line) for (const o of sides) { const j = i + o; if (j >= 0 && j < n && step[j] < 0) { step[j] = s; next.push(j) } } line = next }
  const from = []; for (const i of line) for (const o of sides) { const j = i + o; if (j >= 0 && j < n && step[j] < 0) { step[j] = 9; from.push(j) } }
  line = from
  for (let s = 0; s < 44 && line.length; s++) { const next = []; for (const i of line) for (const o of sides) { const j = i + o; if (j >= 0 && j < n && step[j] >= 0 && step[j] < 9 && (outside[j] === 0 || s < 5)) { step[j] = 9; px[j] = px[i]; next.push(j) } } line = next }
  g.putImageData(pic, 0, 0)
  return g.canvas
}
// Flat, for browsers without 3D.
export const flatLogo = (text, color, inks) => `<svg viewBox="-1.25 -1.25 2.5 2.5">${unpackLogo(text).map((l, i) => `<path fill="${i ? '#' + (inks.split('-')[i - 1] || 'ffffff') : color}" fill-rule="evenodd" d="${l.map(r => 'M' + r.map(p => p[0].toFixed(3) + ' ' + (-p[1]).toFixed(3)).join('L') + 'Z').join('')}"/>`).join('')}</svg>`
