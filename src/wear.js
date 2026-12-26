// Hats and glasses. Every piece is made of a few smooth surfaces, each one a
// short formula, so there is nothing to download. A piece sits on the jelly by
// a handful of points of its skin: it tilts, stretches and bounces along.
const { sin, cos, min, max, abs, sqrt, hypot, exp, sign, atan2, PI } = Math
const TAU = 2 * PI
const clamp = (x, a = 0, b = 1) => min(b, max(a, x))
const mix = (a, b, t) => a + (b - a) * t
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const size = a => hypot(a[0], a[1], a[2]) || 1e-6
const unit = a => { const l = size(a); return [a[0] / l, a[1] / l, a[2] / l] }
const linear = h => [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })

// What it is made of. The numbers are the ones wearFrag in shaders.js knows.
const ENAMEL = 0, FELT = 1, KNIT = 2, RIB = 3, GOLD = 4, PAPER = 5, FLUFF = 6, SATIN = 7, LENS = 8

// --- building ---
function workshop() {
  const V = [], I = [], L = [] // lenses last: they are drawn over everything else
  // A skin over a grid. u goes round once, v goes along. o: color (none: the piece's own), kind, how often
  // a pattern repeats, and for glasses which eye it belongs to (-1 left, 1 right).
  const surf = (nu, nv, f, o = {}) => {
    const first = V.length / 14, P = [], S = [], W = [], c = o.color ? linear(o.color) : [1, 1, 1].map(v => v * (o.shade || 1)), [ru, rv] = o.repeat || [1, 1]
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); const w = p[3] ?? o.side ?? 0; P.push(p); W.push(w); S.push([p[0] + 1.5 * w, p[1], p[2]]) } // S: as it will be worn
    const tri = []; let vol = 0
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1; tri.push([a, b, d + 1], [a, d + 1, d]) }
    // Points in the same place share one normal, so seams and poles do not show.
    const N = new Map(), key = p => p.slice(0, 3).map(v => Math.round(v * 5e3)).join(), keys = S.map(key)
    for (const [a, b, d] of tri) {
      const n = cross(sub(S[b], S[a]), sub(S[d], S[a])); vol += dot(n, S[a])
      for (const q of [a, b, d]) { const m = N.get(keys[q]) || [0, 0, 0]; m[0] += n[0]; m[1] += n[1]; m[2] += n[2]; N.set(keys[q], m) }
    }
    const out = o.open || vol >= 0 ? 1 : -1, to = o.kind === LENS ? L : I
    P.forEach((p, i) => { const n = unit(N.get(keys[i])), u = (i % (nu + 1)) / nu, v = Math.floor(i / (nu + 1)) / nv; V.push(p[0], p[1], p[2], n[0] * out, n[1] * out, n[2] * out, ...c, o.color ? 0 : 1, ...(o.uv ? o.uv(p, u, v) : [u * ru, v * rv]), o.kind || 0, W[i]) })
    for (const [a, b, d] of tri) out > 0 ? to.push(first + a, first + b, first + d) : to.push(first + a, first + d, first + b)
  }
  // Turned on a lathe: the profile starts in the middle of the underside and ends in the middle of the top.
  const lathe = (n, profile, o = {}, warp = p => p) => {
    const at = [0]; for (let i = 1; i < profile.length; i++) at.push(at[i - 1] + hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]))
    const all = at.at(-1), m = profile.length - 1
    surf(n, m, (u, v) => { const [r, y] = profile[Math.round(v * m)], a = u * TAU; return warp([r * sin(a), y, r * cos(a)], a, at[Math.round(v * m)] / all) }, { ...o, uv: o.repeat && ((p, u, v) => [u * o.repeat[0], at[Math.round(v * m)] / all * o.repeat[1]]) })
  }
  // A cushion with this outline, seen from the front.
  const cushion = (outline, deep, o = {}, put = p => p, nu = 28, nv = 8) => surf(nu, nv, (u, v) => { const a = PI * v, k = sin(a) ** 0.72, [x, y] = outline(u); return put([x * k, y * k, -cos(a) * deep]) }, { uv: p => [p[0], p[1]], ...o })
  const ball = (at, r, o = {}, squash = [1, 1, 1], n = 18) => surf(n, n >> 1, (u, v) => { const a = u * TAU, b = PI * v, q = sin(b), k = o.rough ? 1 + o.rough * sin(9 * a + 5 * sin(7 * b)) * sin(11 * b) * q : 1; return [at[0] + r * k * squash[0] * q * sin(a), at[1] - r * k * squash[1] * cos(b), at[2] + r * k * squash[2] * q * cos(a)] }, o)
  // A round wire along a line in the picture plane.
  const wire = (n, line, r, o = {}, flat = 1) => surf(n, 10, (u, v) => {
    const p = line(u), a = line(min(1, u + 1e-3)), b = line(max(0, u - 1e-3)), x = a[0] - b[0], y = a[1] - b[1], l = hypot(x, y) || 1, t = v * TAU, k = o.ends ? sqrt(max(0, 1 - (2 * u - 1) ** 12)) : 1
    return [p[0] + y / l * r * cos(t) * k, p[1] - x / l * r * cos(t) * k, (p[2] || 0) + r * flat * sin(t) * k, p[3]]
  }, o)
  return { surf, lathe, cushion, ball, wire, done: () => ({ data: new Float32Array(V), idx: new Uint16Array([...I, ...L]), solid: I.length, lens: L.length }) }
}
// Rounds the corners of a profile; its ends stay where they are.
const soft = (p, times = 3) => { for (let t = 0; t < times; t++) p = [p[0], ...p.slice(1).flatMap((b, i) => [0.25, 0.75].map(k => [mix(p[i][0], b[0], k), mix(p[i][1], b[1], k)])), p.at(-1)]; return p }
// Puts a flat thing on a wall that faces `n`.
const pin = (at, n, k = 1, turn = 0) => { const z = unit(n), x = unit(cross([0, 1, 0], z)), y = cross(z, x), c = cos(turn), s = sin(turn); return ([a, b, d]) => { const X = (a * c - b * s) * k, Y = (a * s + b * c) * k; return [0, 1, 2].map(i => at[i] + x[i] * X + y[i] * Y + z[i] * d * k) } }

const starry = (sharp = 0.5) => u => { const a = u * TAU, r = mix(sharp, 1, (0.5 + 0.5 * cos(5 * a)) ** 1.25); return [r * sin(a), r * cos(a)] }
const hearty = u => { const t = u * TAU; return [0.98 * sin(t) ** 3, 0.0 + 0.8 * cos(t) - 0.31 * cos(2 * t) - 0.12 * cos(3 * t) - 0.05 * cos(4 * t) + 0.12] }
const box = (w, h, n = 4) => u => { const a = u * TAU, c = cos(a), s = sin(a); return [w * sign(s) * abs(s) ** (2 / n), h * sign(c) * abs(c) ** (2 / n)] }

// --- the hats ---
// Feet at 0, the front toward z, for a head about as wide as the gumdrop.
// color: what it comes in. tall: how far it reaches up. tip: how floppy its top is. tilt: how it is worn.
export const HATS = {
  party: {
    label: 'Party hat', color: '#1fa2ff', tall: 0.84, tip: 0.1, tilt: -0.16,
    make({ lathe, ball }) {
      lathe(48, soft([[0, 0.01], [0.33, 0.01], [0.345, 0.03], [0.02, 0.72], [0, 0.73]], 2), { kind: PAPER, repeat: [3, 2.2] })
      lathe(56, soft([[0.27, 0.02], [0.33, -0.035], [0.4, 0.02], [0.35, 0.075], [0.27, 0.02]], 2), { kind: FLUFF, color: '#ffffff' }, (p, a) => { const k = 1 + 0.035 * sin(a * 14); return [p[0] * k, p[1] + 0.008 * sin(a * 22), p[2] * k] })
      ball([0, 0.75, 0], 0.1, { kind: FLUFF, color: '#ffffff', rough: 0.13 }, [1, 1, 1], 28)
    },
  },
  crown: {
    label: 'Crown', color: '#ffb81c', tall: 0.5, tip: 0, tilt: -0.1,
    make({ surf, lathe, ball, wire }) {
      const point = u => (1 - abs(((u * 5 + 0.5) % 1) * 2 - 1)) ** 0.92, high = u => 0.17 + 0.2 * point(u), wide = y => 0.355 + 0.16 * y
      surf(150, 18, (u, v) => {
        const a = u * TAU, b = v * TAU, c = cos(b), s = sin(b), y = high(u) * (0.5 + 0.5 * sign(s) * abs(s) ** 0.35), r = wide(y) + 0.02 * sign(c) * abs(c) ** 0.5 + 0.014 * sin(y * 17)
        return [r * sin(a), y, r * cos(a)]
      }, { kind: GOLD })
      for (const [y, r] of [[0.012, 0.026], [0.115, 0.012]]) lathe(64, Array.from({ length: 13 }, (_, i) => { const t = -PI / 2 + i / 12 * TAU; return [wide(y) + 0.012 + r * cos(t), y + r * sin(t)] }), { kind: GOLD })
      for (let i = 0; i < 5; i++) {
        const a = i / 5 * TAU, r = wide(0.37)
        ball([r * sin(a), 0.395, r * cos(a)], 0.043, { kind: ENAMEL, color: '#fff3e2' }, [1, 1, 1], 16)
        for (const [b, c, k] of [[a, ['#ff1f4b', '#18b7ff', '#22c55e', '#18b7ff', '#22c55e'][i], 1], [a + TAU / 10, '#fff3e2', 0.55]]) { const q = wide(0.066) + 0.022; ball([q * sin(b), 0.066, q * cos(b)], 0.036 * k, { kind: ENAMEL, color: c }, [1, 0.95, 1], 14) }
      }
    },
  },
  beanie: {
    label: 'Beanie', color: '#ff7a1f', tall: 0.7, tip: 0.35, tilt: -0.06,
    make({ lathe, ball }) {
      lathe(64, soft([[0, 0.04], [0.33, 0.04], [0.4, 0.12], [0.385, 0.32], [0.24, 0.47], [0.1, 0.5], [0, 0.5]]), { kind: KNIT, repeat: [30, 22] })
      lathe(72, soft([[0.36, 0.02], [0.4, -0.02], [0.455, 0.0], [0.46, 0.09], [0.45, 0.17], [0.4, 0.185], [0.36, 0.15], [0.36, 0.02]]), { kind: RIB, shade: 0.78, repeat: [26, 1] })
      ball([0, 0.575, 0], 0.135, { kind: FLUFF, color: '#fff6e8', rough: 0.12 }, [1, 0.95, 1], 32)
    },
  },
  chef: {
    label: 'Chef hat', color: '#ffffff', tall: 0.74, tip: 0.3, tilt: -0.12,
    make({ lathe }) {
      lathe(60, soft([[0, 0.02], [0.3, 0.0], [0.335, 0.0], [0.34, 0.04], [0.33, 0.24], [0.3, 0.27], [0, 0.27]], 2), { kind: FELT })
      lathe(108, soft([[0, 0.2], [0.29, 0.2], [0.35, 0.27], [0.48, 0.38], [0.5, 0.52], [0.41, 0.66], [0.2, 0.7], [0, 0.68]]), { kind: FELT }, ([x, y, z], a, v) => {
        // Gathered at the band, billowing above it.
        const k = step(0.18, 0.4, v) * step(1, 0.72, v), fold = 1 + 0.045 * k * cos(9 * a + 0.7) + 0.02 * k * cos(5 * a), dip = 0.035 * step(0.75, 0.95, v) * cos(5 * a + 1)
        return [x * fold, y + dip * hypot(x, z) * 2, z * fold]
      })
    },
  },
  cowboy: {
    label: 'Cowboy hat', color: '#b8712f', tall: 0.5, tip: 0.04, tilt: -0.08,
    make({ lathe, cushion }) {
      const shape = ([x, y, z]) => {
        const r = hypot(x, z), brim = step(0.3, 0.72, r), top = step(0.22, 0.42, y)
        const X = x * mix(1, 0.86 - 0.12 * step(-0.1, 0.3, z), top) * mix(1, 0.97, brim), side = abs(x) / 0.72
        return [X, y + 0.27 * brim * side ** 2.2 - 0.07 * brim * (z / 0.72) ** 2 - 0.1 * top * exp(-((x / 0.085) ** 2)) * step(-0.34, 0, z + 0.1), z * mix(1.06, 1.12, brim)]
      }
      lathe(80, soft([[0, 0], [0.3, 0], [0.5, 0], [0.7, 0], [0.735, 0.018], [0.7, 0.036], [0.5, 0.04], [0.36, 0.04], [0.33, 0.07], [0.32, 0.22], [0.29, 0.4], [0.2, 0.46], [0, 0.44]]), { kind: FELT }, shape)
      lathe(64, soft([[0.3, 0.045], [0.352, 0.045], [0.35, 0.125], [0.3, 0.125], [0.3, 0.045]], 2), { kind: ENAMEL, color: '#5a2a12' }, shape)
      cushion(starry(), 0.35, { kind: GOLD }, pin([0, 0.09, 0.375], [0, 0.12, 1], 0.062), 30, 6)
    },
  },
  wizard: {
    label: 'Wizard hat', color: '#5b34d6', tall: 0.96, tip: 0.22, tilt: -0.1,
    make({ lathe, cushion }) {
      const bend = ([x, y, z]) => { const t = max(0, y) / 0.92, r = hypot(x, z), brim = step(0.32, 0.6, r); return [x + 0.2 * t ** 2.6, y - 0.05 * t ** 4 + brim * 0.05 * cos(2 * atan2(x, z) + 0.5) - 0.02 * brim, z + 0.03 * sin(t * 9) * t] }
      const cone = y => mix(0.33, 0.015, clamp((y - 0.05) / 0.86) ** 0.86)
      lathe(64, [...soft([[0, 0], [0.3, 0], [0.5, 0], [0.62, 0], [0.64, 0.016], [0.62, 0.032], [0.45, 0.036], [0.35, 0.044], [cone(0.07), 0.07]], 2), ...Array.from({ length: 16 }, (_, i) => { const y = 0.1 + i / 15 * 0.81; return [cone(y) * (1 + 0.035 * sin(y * 26)), y] }), [0, 0.925]], { kind: FELT }, bend)
      lathe(56, soft([[0.29, 0.05], [0.345, 0.05], [0.332, 0.135], [0.28, 0.135], [0.29, 0.05]], 2), { kind: ENAMEL, color: '#ffc02e' }, bend)
      for (const [a, y, k, t] of [[-0.35, 0.3, 0.07, 0.2], [0.5, 0.42, 0.05, -0.3], [-0.15, 0.56, 0.042, 0.5], [1.25, 0.24, 0.055, 0.1], [-1.25, 0.44, 0.05, 0], [2.4, 0.3, 0.07, 0.3], [3.6, 0.45, 0.055, 0], [4.6, 0.22, 0.05, 0.6]]) {
        const r = cone(y) + 0.004; cushion(starry(0.46), 0.3, { kind: GOLD, color: '#ffc02e' }, p => bend(pin([r * sin(a), y, r * cos(a)], [sin(a), 0.36, cos(a)], k, t)(p)), 30, 6)
      }
    },
  },
  bow: {
    label: 'Bow', color: '#ff4f9a', flat: true, tall: 0.4, tip: 0.3, tilt: -0.14,
    make({ surf, ball }) {
      for (const s of [-1, 1]) {
        // A loop of ribbon: pinched at the knot, full at the end, with a few folds.
        surf(36, 16, (u, v) => { const a = u * TAU, x = 0.03 + 0.47 * v, w = 0.05 + 0.19 * sin(min(1, v * 1.12) * PI * 0.56) ** 1.1, end = sqrt(max(0, 1 - v ** 7)), fold = 1 + 0.16 * (1 - v) * cos(5 * a); return [s * (x - 0.05 * v * v * cos(a) ** 2), 0.17 + 0.05 * v + w * end * cos(a), 0.02 + (0.05 + 0.1 * sin(v * PI * 0.8)) * end * fold * sin(a)] }, { kind: SATIN })
        surf(24, 12, (u, v) => { const a = u * TAU, w = (0.05 + 0.075 * v) * sqrt(max(0, 1 - v ** 9)); return [s * (0.04 + 0.27 * v) + s * w * 0.6 * cos(a), 0.14 - 0.16 * v + w * cos(a), 0.05 + 0.06 * v + 0.028 * sin(a) * sqrt(max(0, 1 - v ** 9))] }, { kind: SATIN, shade: 0.82 })
      }
      ball([0, 0.17, 0.045], 0.088, { kind: SATIN, shade: 0.9 }, [0.85, 1.1, 1], 22)
    },
  },
  flower: {
    label: 'Flower', color: '#ffffff', flat: true, tall: 0.52, tip: 0.35, tilt: -0.3, aside: 0.26,
    make({ cushion, ball, surf }) {
      const put = pin([0, 0.23, 0.05], [0, 0.42, 1])
      for (const [s, t] of [[-1, 0.5], [1, 0.25]]) surf(20, 14, (u, v) => { const a = u * TAU, w = 0.115 * sin(PI * v ** 0.8) ** 0.8; return [s * (0.02 + 0.4 * v) + w * 0.3 * cos(a), 0.05 + t * 0.28 * v - 0.1 * v * v + w * 0.55 * cos(a), -0.03 + 0.1 * v + w * 0.7 * cos(a) * 0.4 + 0.022 * sin(a) * sin(PI * v)] }, { kind: SATIN, color: '#35b34a' })
      for (let i = 0; i < 7; i++) {
        const b = i / 7 * TAU, c = cos(b), s = sin(b)
        cushion(u => { const t = u * TAU; return [0.092 * sin(t), 0.125 * cos(t)] }, 0.034, { kind: FELT }, ([x, y, z]) => { const r = y + 0.19; return put([x * c + r * s, -x * s + r * c, z + 1.1 * (r - 0.1) ** 2 - 0.9 * x * x + 0.012 * (i % 2)]) }, 22, 8)
      }
      cushion(u => [0.095 * sin(u * TAU), 0.095 * cos(u * TAU)], 0.06, { kind: FLUFF, color: '#ffb400' }, p => put([p[0], p[1], p[2] + 0.03]), 24, 8)
    },
  },
}

// --- the glasses ---
// One lens is about 1 high and sits around each eye. thick: the frame. lens: its own color, how dense it is.
const pair = ({ wire, surf }, line, r, thick, kind, n = 72) => {
  for (const s of [-1, 1]) {
    const own = u => { const [x, y] = line(u); return [s * x, y] }
    wire(n, own, thick, { kind, side: s }, 1.15)
    surf(n, 6, (u, v) => { const [x, y] = own(s > 0 ? 1 - u : u); return [x * v, y * v, 0.06 * (1 - v * v)] }, { kind: LENS, side: s, open: true, uv: p => [p[0], p[1]] })
    // The arms disappear into the jelly.
    surf(10, 6, (u, v) => { const a = u * TAU; return [s * (r + 0.02 + 0.12 * v) + thick * cos(a) * 0.8, 0.28 + thick * 1.25 * sin(a), 0.02 - 1.5 * v] }, { kind, side: s })
  }
  // The bridge reaches from one lens to the other, however far apart they are.
  wire(20, u => { const t = 2 * u - 1; return [-t * r * 0.93, 0.1 + 0.16 * (1 - t * t), 0.02, t] }, thick * 0.9, { kind, ends: false }, 1.1)
}
export const GLASSES = {
  round: { rim: [1, 1], label: 'Round', color: '#2b2f3a', lens: ['#ffffff', 0.05], make: w => pair(w, u => [sin(u * TAU), cos(u * TAU)], 1, 0.085, ENAMEL) },
  shades: { rim: [1.18, 0.84], label: 'Sunglasses', color: '#15161c', lens: ['#0b0c12', 0.93], make: w => pair(w, u => { const [x, y] = box(1.16, 0.84, 3.6)(u); return [x * (1 + 0.1 * y), y - 0.02 + 0.05 * x] }, 1.18, 0.12, ENAMEL) },
  heart: { rim: [1.1, 0.95], label: 'Hearts', color: '#fff3f6', lens: ['#ff5c93', 0.3], make: w => pair(w, u => { const [x, y] = hearty(u); return [x * 1.26, y * 1.2 - 0.04] }, 1.18, 0.115, ENAMEL) },
  star: { rim: [1, 1], label: 'Stars', color: '#ffc400', lens: ['#ffd84d', 0.26], make: w => pair(w, u => { const [x, y] = starry(0.62)(u); return [x * 1.38, y * 1.38 - 0.06] }, 1.2, 0.115, ENAMEL, 100) },
}

const made = {}
export const wearMesh = (kind, name) => made[kind + name] ||= (() => { const w = workshop(); (kind === 'hat' ? HATS : GLASSES)[name].make(w); return w.done() })()

// --- on the jelly ---
// Where a hat sits: x, y, z on the body, which way it leans there, how big.
const HEAD = {
  gumdrop: [0, 0.86, 0, 0, 1.12], star: [0, 0.94, 0, 0, 0.88], heart: [0.5, 0.93, 0, -0.16, 0.82], kitty: [0, 0.66, 0, 0, 0.8],
  cloud: [-0.24, 0.7, 0, 0.1, 0.86], flower: [0, 0.85, 0, 0, 0.84], cube: [0, 0.85, 0, 0.09, 1.1], droplet: [0, 0.56, 0, 0, 0.92],
}
// Bows and flowers have no room inside for a pointed head, so there they sit in front of it.
const FRONT = { star: [0, 0.78, 0.3, 0, 0.8], droplet: [0, 0.52, 0.3, 0, 0.9] }
// On a logo: on its highest part.
const headOf = (d, shape) => HEAD[shape] || (d.head ||= (() => {
  const p = d.coarse.pos, up = []; let top = -9, at = 0
  for (let i = 0; i < p.length; i += 3) if (p[i + 1] > top) { top = p[i + 1]; at = p[i] }
  for (let i = 0; i < p.length; i += 3) if (p[i + 1] > top - 0.07 && abs(p[i] - at) < 0.4) up.push(p[i])
  return [up.reduce((a, b) => a + b, 0) / up.length, top - 0.07, 0, 0, 0.66]
})())

const matrix = (x, y, z, o) => new Float32Array([...x, 0, ...y, 0, ...z, 0, ...o, 1])
const turned = (x, y, a) => { const c = cos(a), s = sin(a); return [x.map((v, i) => v * c + y[i] * s), y.map((v, i) => v * c - x[i] * s)] }

/** The seat of a hat: its place, its directions, its size. `place` takes a point of the resting body to where it is now. */
function seat(d, shape, name, place, k) {
  const h = HATS[name], [hx, hy, hz, lean, big] = (h.flat && FRONT[shape]) || headOf(d, shape), x = hx + (h.aside || 0) * big, e = 0.13
  const q = (a, c) => place([x + a, hy - 0.05, hz + c], [0, 0, 0]), o = place([x, hy, hz], [0, 0, 0]), ax = sub(q(e, 0), q(-e, 0)), az = sub(q(0, e), q(0, -e))
  const Y = unit(cross(az, ax)), X = unit(sub(ax, Y.map(v => v * dot(ax, Y)))), part = v => k * big * clamp(mix(1, v / (2 * e * k), 0.6), 0.72, 1.4)
  const sx = part(size(ax)), sz = part(size(az)), [tx, ty] = turned(X, Y, lean + h.tilt)
  return { o, x: tx, y: ty, z: cross(tx, ty), k: [sx, k * big * clamp(k * k * big * big / (sx * sz), 0.75, 1.25), sz] }
}
/** Glasses rest on the skin around the eyes. */
function onNose(d, face, dims, place) {
  const [fx, fy, eye, w] = face, r = 0.205 * w, X = (eye + r * 0.5) / dims[0], Y = 0.12 * w / dims[1]
  const skin = (x, y) => { let a = 0, b = 2; if (d.f(x, y, 0) > 0) b = 0; for (let i = 0; i < 16 && b; i++) { const m = (a + b) / 2; d.f(x, y, m) < 0 ? a = m : b = m } return place([x, y, a], [0, 0, 0]) }
  const C = skin(fx, fy), L = skin(fx - X, fy), R = skin(fx + X, fy), T = skin(fx, fy + Y), B = skin(fx, fy - Y), ax = unit(sub(R, L)), up = sub(T, B), z = unit(cross(ax, up)), y = cross(z, ax)
  const M = L.map((v, i) => (v + R[i]) / 2), half = size(sub(R, L)) / 2, front = dot(sub(C, M), z), k = clamp(half / (eye + r * 0.5), 0.3, 2), s = r * k
  // Bent along the skin, and clear of it everywhere.
  const bend = clamp(front, 0, half * 0.8) / (half * half)
  return { o: M.map((v, i) => v + z[i] * (max(front, 0) + 0.045 * k)), x: ax, y, z, s, gap: eye * k / s, bend: bend * s }
}

const dyeOf = (table, name, own) => linear(own || table[name].color)
const hatPart = (name, q, dye, form = [0, 0, 0, 0], on = 1) => ({ rest: [...q.o, q.k[0] * 0.43 * on], kind: 'hat', name, at: matrix(q.x.map(v => v * q.k[0]), q.y.map(v => v * q.k[1]), q.z.map(v => v * q.k[2]), q.o), form, dye, lens: [1, 1, 1, 0] })
const eyePart = (name, q, dye, on = 1) => ({ rims: [...GLASSES[name].rim.map(v => v * 0.205), name === 'shades' ? 1 : 0, (name === 'shades' ? 0.5 : 0.3) * on], kind: 'glasses', name, at: matrix(q.x.map(v => v * q.s), q.y.map(v => v * q.s), q.z.map(v => v * q.s), q.o), form: [q.gap, q.bend, 0, 0], dye, lens: [...linear(GLASSES[name].lens[0]), GLASSES[name].lens[1]] })
const has = (o, k) => o[k] && o[k] !== 'none'

/** What a character wears while it stands still, for pictures. */
export function dressed(d, shape, o, face, place, k) {
  const out = []
  if (has(o, 'hat')) out.push(hatPart(o.hat, seat(d, shape, o.hat, place, k), dyeOf(HATS, o.hat, o.hatColor)))
  if (has(o, 'glasses')) out.push(eyePart(o.glasses, onNose(d, face, [o.wide, o.tall, o.deep], place), dyeOf(GLASSES, o.glasses, o.glassesColor)))
  return out
}
/** How far a hat reaches above the body, in the body's own size. */
export const hatHeight = (o, d, shape) => { if (!has(o, 'hat')) return 0; const [, y, , , big] = (HATS[o.hat].flat && FRONT[shape]) || headOf(d, shape), k = sqrt(o.wide * o.deep); return max(0, HATS[o.hat].tall * big * k - (d.fine.top - y) * o.tall) }

/** The wardrobe of a living jelly: hats fall onto its head, wobble, and fly off and back. */
export class Wardrobe {
  constructor(j) { this.j = j; this.hat = this.glasses = 'none'; this.lag = [0, 0]; this.lagV = [0, 0]; this.up = this.upV = 0; this.tall = 0; this.slip = 1; this.slipV = 0; this.dye = {}; this.fly = null; this.gone = null }
  set(o, now) {
    for (const k of ['hat', 'glasses']) if (has(o, k)) this.dye[k + 'To'] = dyeOf(k === 'hat' ? HATS : GLASSES, o[k], o[k + 'Color'])
    if (o.hat !== this.hat && o.hat) {
      if (o.hat === 'none') this.gone = { name: this.hat, t: 0 }
      else { this.gone = this.last = null; if (!now) { this.fly = { t: 0, long: 0.42, high: 0, from: null, drop: 1.15, spin: 0 }; this.lag = [0, 0] } this.dye.hat = [...this.dye.hatTo] }
      this.hat = o.hat; this.was = null; this.up = this.upV = 0
      if (now || this.j.calm) this.fly = null
    }
    if (o.glasses !== this.glasses && o.glasses) { this.glasses = o.glasses; if (has(o, 'glasses')) { this.dye.glasses = [...this.dye.glassesTo]; if (!now && !this.j.calm) { this.slip = 0; this.slipV = 0 } } }
  }
  get on() { return this.hat !== 'none' || this.glasses !== 'none' || !!this.gone }
  /** Off the head and back onto it: how high, how long it takes, how often it turns over. */
  toss(high, long, spin = 0) { if (this.hat === 'none' || this.fly || this.j.calm) return false; this.fly = { t: 0, long, high, from: this.last && { ...this.last.o }, px: this.j.px || 0, spin }; return true }
  seat(name) { const j = this.j; return seat(j.data, j.shape, name, (p, q) => j.place(p, q), j.scale() * sqrt(j.dims[0] * j.dims[2])) }
  /** Is the hat at this spot of the screen? */
  touched(x, y) {
    if (this.hat === 'none' || !this.last) return false
    const { o, d } = this.j.ray(x, y)
    const { o: at, y: up, k } = this.last, h = HATS[this.hat].tall * k[1] * 0.5, c = at.map((v, i) => v + up[i] * h), t = dot(sub(c, o), d), p = o.map((v, i) => v + d[i] * t)
    return size(sub(p, c)) < max(h, k[0] * 0.42) * 1.05
  }
  update(dt) {
    const j = this.j, ease = r => 1 - exp(-dt * r), want = hatHeight({ ...j.opt, hat: this.hat }, j.data, j.shape); this.tall += (want - this.tall) * ease(6)
    if (!this.on) return
    for (const k of ['hat', 'glasses']) if (this.dye[k + 'To']) this.dye[k] = this.dye[k].map((v, i) => v + (this.dye[k + 'To'][i] - v) * ease(9))
    if (this.gone && (this.gone.t += dt / 0.28) >= 1) this.gone = null
    this.slipV += ((1 - this.slip) * 300 - this.slipV * 20) * dt; this.slip += this.slipV * dt
    if (this.hat === 'none') return
    const s = this.seat(this.hat), px = j.px || 0, at = [s.o[0] + px, s.o[1], s.o[2]]
    if (this.was && dt > 0) {
      const v = at.map((c, i) => clamp((c - this.was[i]) / dt, -14, 14)), a = this.v ? v.map((c, i) => clamp((c - this.v[i]) / dt, -160, 160)) : [0, 0, 0]; this.v = v
      const n = max(1, Math.ceil(dt * 240)), h = dt / n
      for (let i = 0; i < n; i++) {
        // It lags behind, and it is only laid on: let the head drop away quickly and it floats for a moment.
        for (const [k, c] of [[0, 0], [1, 2]]) { this.lagV[k] += (-this.lag[k] * 260 - this.lagV[k] * 11 - a[c] * 0.55) * h; this.lag[k] = clamp(this.lag[k] + this.lagV[k] * h, -1, 1) }
        this.upV += (-15 - a[1] * 0.42) * h; this.up += this.upV * h
        if (this.up <= 0) { this.up = 0; this.upV = max(0, this.upV) } else if (this.up > 0.22) { this.up = 0.22; this.upV = min(0, this.upV) }
      }
    }
    this.was = at
    const f = this.fly
    if (f && (f.t += dt / f.long) >= 1) { this.fly = null; this.up = this.upV = 0; j.sV -= f.drop ? 1.7 : 1.2 + min(1.4, f.high); j.tell?.('hat', f.drop ? 0 : f.high) }
  }
  /** Everything it wears, ready to be drawn. */
  parts() {
    const j = this.j, out = []
    if (!this.on) return out
    const name = this.gone?.name || this.hat
    if (name !== 'none') {
      const q = this.seat(name), f = this.fly, h = HATS[name], k = q.k[1]
      for (let i = 0; i < 3; i++) q.o[i] += q.y[i] * this.up * (f ? 0 : 1)
      ;[q.x, q.y] = turned(q.x, q.y, clamp(this.lag[0] * 0.34, -0.3, 0.3)); [q.z, q.y] = turned(q.z, q.y, clamp(this.lag[1] * 0.34, -0.3, 0.3))
      if (f) {
        const t = min(1, f.t), px = j.px || 0
        if (f.drop) { q.o[1] += f.drop * (1 - t * t); const g = mix(0.55, 1, min(1, t * 2.2)); q.k = q.k.map(v => v * g) }
        else {
          const from = f.from ? [f.from[0] + f.px - px, f.from[1], f.from[2]] : q.o, e = t * t * (3 - 2 * t)
          q.o = q.o.map((v, i) => mix(from[i], v, e)); q.o[1] += f.high * 4 * t * (1 - t); q.o[2] += 0.3 * min(1, f.high) * sin(PI * t)
          if (f.spin) { const m = 0.32 * k; q.o = q.o.map((v, i) => v + q.y[i] * m); [q.x, q.y] = turned(q.x, q.y, f.spin * TAU * e); q.o = q.o.map((v, i) => v - q.y[i] * m) }
        }
      }
      if (this.gone) { const t = this.gone.t; q.o[1] += 0.7 * t; q.k = q.k.map(v => v * (1 - t * t)) } else this.last = { o: q.o, y: q.y, k: q.k }
      out.push(hatPart(name, q, this.dye.hat, [0, 0, this.lag[0] * -0.5 * h.tip, this.lag[1] * -0.5 * h.tip], this.gone ? 0 : f ? clamp(f.drop ? f.t * 3 - 2 : abs(2 * f.t - 1) * 3 - 2) : 1))
    }
    if (this.glasses !== 'none') {
      const q = onNose(j.data, j.faceOf(j.data, { ...j.opt, face: 'on' }, j.gaze.map(v => v * 0.8)), j.dims, (p, r) => j.place(p, r)), t = clamp(this.slip, 0, 1.3)
      q.o = q.o.map((v, i) => v + (q.y[i] * 0.4 + q.z[i] * 0.55) * (1 - t)); q.s *= mix(0.4, 1, t)
      out.push(eyePart(this.glasses, q, this.dye.glasses, clamp(t)))
    }
    return out
  }
}
