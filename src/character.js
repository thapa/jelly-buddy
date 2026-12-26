// Everything that makes one character, in one table. The studio, the undo
// history, the share link and the embed all read this same list.
import { SHAPES } from './shapes.js'
import { GLASSES, HATS } from './wear.js'
export { shapeId } from './logo.js'

const pick = (start, ...choices) => ({ start, choices })
const range = (start, lo, hi) => ({ start, lo, hi })
const color = start => ({ start, color: true })
const text = (most, ok) => ({ start: '', most, ok })

export const FIELDS = {
  shape: pick('gumdrop', ...Object.keys(SHAPES), 'logo'),
  // Only for the shape "logo": its outlines, the colours besides the main one, how puffed up it is.
  logo: text(6000, /^[\w.~-]+$/), inks: text(48, /^[0-9a-f]{6}(-[0-9a-f]{6})*$/i), puff: range(0.4, 0, 1),
  tall: range(1, 0.75, 1.25), wide: range(1, 0.75, 1.25), deep: range(1, 0.7, 1.3), size: range(1, 0.6, 1.2),
  color: color('#ff2f5b'), color2: color(''), blend: range(0.45, 0.1, 0.9),
  fill: pick('none', 'none', 'glitter', 'sprinkles'), amount: range(0.6, 0.1, 1),
  eyes: pick('glossy', 'glossy', 'dots', 'tall', 'googly', 'sparkle', 'sleepy'),
  mouth: pick('smile', 'smile', 'cat', 'grin', 'fang', 'tongue', 'tiny'),
  face: pick('on', 'on', 'off'), faceSize: range(1, 0.4, 2.2), faceX: range(0, -0.9, 0.9), faceY: range(0, -0.9, 0.9), eyeGap: range(1, 0.75, 1.4), blush: range(1, 0, 1.6),
  hat: pick('none', 'none', ...Object.keys(HATS)), hatColor: color(''), glasses: pick('none', 'none', ...Object.keys(GLASSES)), glassesColor: color(''), // no color: the one it comes in
  softness: range(0.5, 0, 1), wobble: range(0.55, 0, 1), clear: range(0.72, 0, 1), gloss: range(1, 0, 1.4), bubbles: range(1, 0, 1), light: range(-35, -120, 120),
  nature: pick('friendly', 'friendly', 'calm', 'playful', 'shy'),
}
export const START = Object.fromEntries(Object.entries(FIELDS).map(([k, f]) => [k, f.start]))

// Only what differs from the start goes into the link, in plain words:
//   #v=1&shape=kitty&color=1fa2ff&eyes=dots
export function encode(c) {
  const out = ['v=1']
  for (const [k, f] of Object.entries(FIELDS)) {
    if (c[k] === f.start || c[k] === undefined) continue
    if (['logo', 'inks', 'puff'].includes(k) && c.shape !== 'logo') continue
    if ((k === 'blend' && !c.color2) || (k === 'amount' && c.fill === 'none') || (k === 'hatColor' && c.hat === 'none') || (k === 'glassesColor' && c.glasses === 'none')) continue // has no effect
    out.push(k + '=' + (f.color ? c[k].slice(1) : f.choices || f.ok ? c[k] : +c[k].toFixed(f.hi > 10 ? 0 : 3)))
  }
  return out.join('&')
}
// A link can be typed or edited by anyone, so nothing in it is trusted.
export function decode(text) {
  const given = new URLSearchParams(String(text).replace(/^[#?]/, '')), c = { ...START }
  for (const [k, f] of Object.entries(FIELDS)) {
    const v = given.get(k); if (v === null) continue
    if (f.color) { if (/^[0-9a-f]{6}$/i.test(v)) c[k] = '#' + v.toLowerCase() }
    else if (f.choices) { if (f.choices.includes(v)) c[k] = v }
    else if (f.ok) { if (v.length <= f.most && f.ok.test(v)) c[k] = v }
    else if (v.trim() !== '' && Number.isFinite(+v)) c[k] = Math.min(f.hi, Math.max(f.lo, +v))
  }
  if (c.shape === 'logo' && !c.logo) c.shape = 'gumdrop'
  return c
}

const hsl = (h, s, l) => {
  const f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0') }
  return '#' + f(0) + f(8) + f(4)
}
// A new character that still looks good: free where any choice works, held
// close to the middle where it would not.
export function surprise(now = START, rnd = Math.random) {
  const one = list => list[Math.floor(rnd() * list.length)], near = (a, b) => +(a + (b - a) * rnd()).toFixed(3), odds = p => rnd() < p
  const hue = rnd() * 360, mark = now.shape === 'logo'
  const tone = h => hsl((h + 360) % 360, near(0.86, 1), h > 45 && h < 170 ? near(0.46, 0.54) : near(0.55, 0.64))
  return {
    ...START,
    shape: one(Object.keys(SHAPES).filter(s => s !== now.shape)),
    tall: odds(0.45) ? near(0.86, 1.16) : 1, wide: odds(0.45) ? near(0.88, 1.16) : 1, deep: odds(0.3) ? near(0.85, 1.15) : 1,
    color: tone(hue), color2: odds(0.5) ? tone(hue + (odds(0.5) ? 1 : -1) * near(35, 80)) : '', blend: near(0.35, 0.6),
    fill: odds(0.45) ? one(['glitter', 'sprinkles']) : 'none', amount: near(0.4, 0.9),
    eyes: one(FIELDS.eyes.choices), mouth: one(FIELDS.mouth.choices),
    faceSize: near(0.92, 1.18), faceY: near(-0.05, 0.05), eyeGap: near(0.9, 1.15), blush: near(0.5, 1.4),
    softness: near(0.35, 0.7), wobble: near(0.4, 0.75), clear: near(0.5, 0.9), gloss: near(0.85, 1.15), bubbles: near(0.2, 1),
    nature: one(FIELDS.nature.choices),
    hat: odds(0.4) ? one(Object.keys(HATS)) : 'none', glasses: odds(0.22) ? one(Object.keys(GLASSES)) : 'none',
    // A logo stays that logo, in its own colours. A picked face stays where it was put.
    logo: now.logo, inks: now.inks, puff: now.puff,
    ...(mark ? { shape: 'logo', color: now.color, color2: now.color2, blend: now.blend, face: now.face, faceSize: now.faceSize, faceX: now.faceX, faceY: now.faceY } : {}),
  }
}
