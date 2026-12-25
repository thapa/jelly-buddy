// A picture of a logo -> its outlines and colours, as text. Only the studio
// needs this; from there on the logo travels as that text.
import { TOLERANCE, curve, distance, growth, packLogo } from './logo.js'
const { min, max, abs, hypot, round, sqrt, cbrt } = Math

const linear = c => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const oklab = (r, g, b) => {
  r = linear(r); g = linear(g); b = linear(b)
  const l = cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = cbrt(0.0883 * r + 0.2817 * g + 0.63 * b)
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s]
}
const apart = (a, b) => hypot(a[0] - b[0], (a[1] - b[1]) * 1.4, (a[2] - b[2]) * 1.4)
const hex = c => c.map(v => round(v).toString(16).padStart(2, '0')).join('')
const area = r => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return abs(s / 2) }

/**
 * `picture` is ImageData, `grown` how much it was enlarged. Returns null if there is no logo to be seen, or
 * { logo, color, color2, inks, puff, solid, thin }: puff is a good thickness, solid if it had a background
 * (which is taken away unless `keep`), thin if parts are too fine to look good.
 */
export function readLogo({ data, width: w, height: h }, keep = false, grown = 1) {
  const blur = max(1, grown), near3 = round(3 * blur)
  const n = w * h, cover = new Float32Array(n); let open = 0
  for (let i = 0; i < n; i++) if (data[i * 4 + 3] < 128) open++
  // Without see-through parts, the colour all around the edge is the background.
  const rim = []; for (let x = 0; x < w; x++) rim.push(x, n - 1 - x); for (let y = 0; y < h; y++) rim.push(y * w, y * w + w - 1)
  const solid = open < n * 0.005
  if (solid && !keep) {
    const mid = [0, 1, 2].map(c => rim.map(i => data[i * 4 + c]).sort((a, b) => a - b)[rim.length >> 1])
    for (let i = 0; i < n; i++) cover[i] = min(1, max(0, (hypot(data[i * 4] - mid[0], data[i * 4 + 1] - mid[1], data[i * 4 + 2] - mid[2]) - 16) / 56))
  } else for (let i = 0; i < n; i++) cover[i] = data[i * 4 + 3] / 255

  // Its colours: pixels of about the same colour together, most common first.
  // On an edge, colours run into each other, so there a pixel hardly counts.
  const calm = i => { for (const o of [near3, -near3, near3 * w, -near3 * w]) { const j = i + o; if (j >= 0 && j < n && abs(data[i * 4] - data[j * 4]) + abs(data[i * 4 + 1] - data[j * 4 + 1]) + abs(data[i * 4 + 2] - data[j * 4 + 2]) > 36) return false } return true }
  const bins = new Map(); let full = 0, seen = 0
  for (let i = 0; i < n; i++) if (cover[i] > 0.96) {
    const c = calm(i) ? 1 : 0.15; full += c; seen++; const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2], k = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3)
    const e = bins.get(k) || [0, 0, 0, 0]; e[0] += c; e[1] += r * c; e[2] += g * c; e[3] += b * c; bins.set(k, e)
  }
  if (seen < 60) return null
  const tones = []
  for (const [m, r, g, b] of [...bins.values()].sort((a, b) => b[0] - a[0])) {
    const rgb = [r / m, g / m, b / m], at = oklab(...rgb); let near = null, d = 0.075
    for (const t of tones) { const q = apart(t.at, at); if (q < d) { d = q; near = t } }
    if (near) { near.m += m; near.spread += m * d * d } else if (tones.length < 40) tones.push({ rgb, at, m, spread: 0 })
  }
  tones.sort((a, b) => b.m - a.m)
  // Smooth transitions give many neighbouring tones, each smeared out.
  const smeared = tones.filter(t => sqrt(t.spread / t.m) > 0.021), blend = smeared.reduce((s, t) => s + t.m, 0) > full * 0.3
  const flat = tones.filter(t => !blend || sqrt(t.spread / t.m) < 0.009).filter(t => t.m > full * (blend ? 0.04 : 0.012)).slice(0, blend ? 3 : 6)
  let color, color2 = '', main = -1
  if (blend) { // the two ends of the transition, from top to bottom
    const rows = []; for (let i = 0; i < n; i++) if (cover[i] > 0.96) { const at = oklab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]); if (!flat.some(t => apart(t.at, at) < 0.05)) rows.push(i) }
    const mean = list => [0, 1, 2].map(c => list.reduce((s, i) => s + data[i * 4 + c], 0) / max(1, list.length)), third = max(1, (rows.length * 0.3) | 0)
    const up = mean(rows.slice(0, third)), down = mean(rows.slice(-third)); color = hex(up)
    if (apart(oklab(...up), oklab(...down)) > 0.07) color2 = hex(down); else color = hex(mean(rows))
  } else { main = 0; color = hex(flat[0].rgb) }

  // Outlines: the whole silhouette first, then each colour that lies on it.
  const found = [{ rings: trace(cover, w, h) }], drawn = flat.filter((_, i) => i !== main)
  if (drawn.length) {
    const who = new Int8Array(n).fill(-1), look = new Map()
    for (let i = 0; i < n; i++) if (cover[i] > 0.5) {
      const k = (data[i * 4] << 16) | (data[i * 4 + 1] << 8) | data[i * 4 + 2]; let t = look.get(k)
      if (t === undefined) {
        const at = oklab(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]); let d = blend ? 0.09 : 9; t = -1
        flat.forEach((f, j) => { const q = apart(f.at, at); if (q < d) { d = q; t = j } }); look.set(k, t)
      }
      who[i] = t
    }
    for (const t of drawn) {
      const k = flat.indexOf(t), soft = new Float32Array(n)
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { let s = 0; for (let b = -w; b <= w; b += w) for (let a = -1; a < 2; a++) if (who[y * w + x + a + b] === k) s++; soft[y * w + x] = s / 9 }
      // Slivers between two colours are only the blur of an edge.
      const rings = trace(soft, w, h).filter(r => { let l = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) l += hypot(r[i][0] - r[j][0], r[i][1] - r[j][1]); return area(r) / l > 1.3 * blur })
      if (rings.length) found.push({ rings, ink: hex(t.rgb) })
    }
  }
  // As big as the other characters, whatever its proportions.
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
  for (const r of found[0].rings) for (const [x, y] of r) { x0 = min(x0, x); x1 = max(x1, x); y0 = min(y0, y); y1 = max(y1, y) }
  if (!(x1 > x0) || !(y1 > y0)) return null
  const k = min(2.2 / (x1 - x0), 1.9 / (y1 - y0)), fit = ([x, y]) => [(x - (x0 + x1) / 2) * k, -(y - (y0 + y1) / 2) * k]
  for (const f of found) f.rings = f.rings.map(r => r.map(fit)).filter(r => area(r) > 0.0008)
  if (!found[0].rings.length) return null
  // Finer than it can be drawn only makes the link long.
  let layers, logo, fine = TOLERANCE
  do { layers = found.map(f => ({ ...f, rings: f.rings.map(r => simplify(r, fine)).filter(r => r.length > 2 && area(r) > fine * 0.15) })).filter(f => f.rings.length); logo = packLogo(layers.map(l => l.rings)); fine *= 1.3 } while (logo.length > 4200 && fine < 0.05)
  if (!logo || logo.length > 6000) return null
  return { logo, color: '#' + color, color2: color2 && '#' + color2, inks: layers.slice(1).map(l => l.ink).join('-'), solid, ...thickness(layers[0].rings) }
}

// Is there a part that is thin everywhere? Then the logo is made thicker, as
// far as its parts and holes stay apart.
function thickness(rings) {
  const d = distance(rings.map(curve)), G = sqrt(d.length); let all = 0, fine = 0
  const patches = (grow, each) => {
    const seen = new Uint8Array(d.length); let count = 0
    for (let i = 0; i < d.length; i++) if (!seen[i]) {
      const inside = d[i] < grow, todo = [i]; let deep = 0, size = 0; seen[i] = 1
      while (todo.length) { const j = todo.pop(); size++; deep = max(deep, -d[j]); for (const o of [1, -1, G, -G]) { const q = j + o; if (q >= 0 && q < d.length && !seen[q] && d[q] < grow === inside) { seen[q] = 1; todo.push(q) } } }
      if (size > 3) count++; if (inside) each?.(size, deep)
    }
    return count
  }
  patches(0, (size, deep) => { all += size; if (deep < 0.05) fine += size })
  const thin = fine > all * 0.06; let puff = 0.4
  if (thin) { const now = patches(growth(puff)); for (const more of [0.8, 0.7, 0.6, 0.5]) if (patches(growth(more)) === now) { puff = more; break } }
  return { puff, thin }
}

// Around every filled area, with the edge placed between the pixels.
function trace(v, w, h) {
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : v[y * w + x]), next = new Map(), place = new Map(), P = w + 2
  const cut = (x, y, down) => {
    const k = ((y + 1) * P + x + 1) * 2 + down
    if (!place.has(k)) { const a = at(x, y), b = down ? at(x, y + 1) : at(x + 1, y), f = (0.5 - a) / (b - a || 1e-6); place.set(k, down ? [x, y + f] : [x + f, y]) }
    return k
  }
  for (let y = -1; y < h; y++) for (let x = -1; x < w; x++) {
    const c = (at(x, y) > 0.5) | ((at(x + 1, y) > 0.5) << 1) | ((at(x + 1, y + 1) > 0.5) << 2) | ((at(x, y + 1) > 0.5) << 3); if (!c || c === 15) continue
    const side = { T: () => cut(x, y, 0), R: () => cut(x + 1, y, 1), B: () => cut(x, y + 1, 0), L: () => cut(x, y, 1) }
    for (const s of WAYS[c].split(' ')) next.set(side[s[0]](), side[s[1]]())
  }
  const rings = []
  while (next.size) { const first = next.keys().next().value, r = []; let k = first; do { r.push(place.get(k)); const q = next.get(k); next.delete(k); k = q } while (k !== undefined && k !== first); if (r.length > 7) rings.push(r) }
  return rings
}
const WAYS = ['', 'LT', 'TR', 'LR', 'RB', 'LT RB', 'TB', 'LB', 'BL', 'BT', 'TR BL', 'BR', 'RL', 'RT', 'TL']

// Leaves out every point that would not be missed.
function simplify(r, tol) {
  const n = r.length; let far = 0, best = 0
  for (let i = 1; i < n; i++) { const d = hypot(r[i][0] - r[0][0], r[i][1] - r[0][1]); if (d > best) { best = d; far = i } }
  const keep = new Set([0, far]), todo = [[0, far], [far, n]]
  while (todo.length) {
    const [i, j] = todo.pop(), [ax, ay] = r[i], [bx, by] = r[j % n], l = hypot(bx - ax, by - ay); let most = 0, at = -1
    for (let k = i + 1; k < j; k++) { const d = l > 1e-9 ? abs((r[k][0] - ax) * (by - ay) - (r[k][1] - ay) * (bx - ax)) / l : hypot(r[k][0] - ax, r[k][1] - ay); if (d > most) { most = d; at = k } }
    if (most > tol) { keep.add(at); todo.push([i, at], [at, j]) }
  }
  return [...keep].sort((a, b) => a - b).map(i => r[i])
}
