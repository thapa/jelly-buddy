// Every jelly is wrapped in the colour of the next flavour over: strawberry on
// apricot, lemon on lime, grape on rose. All other colours follow from that.
import type { CSSProperties } from 'react'

export const COLORS: Record<string, string> = { Strawberry: '#ff2f5b', Peach: '#ff7f6e', Orange: '#ff8420', Lemon: '#ffc91f', Lime: '#4fcf3a', 'Blue raspberry': '#1fa2ff', Grape: '#9448ff' }

const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const srgb = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)
function lch(hex: string): [number, number, number] {
  const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16) / 255))
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(A, B), (Math.atan2(B, A) * 180) / Math.PI]
}
function hex(L: number, C: number, h: number): string {
  for (; ; C *= 0.97) {
    const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180)
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
    const o = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    if (C < 0.002 || o.every(v => v > -0.0005 && v < 1.0005)) return '#' + o.map(v => Math.round(255 * srgb(Math.min(1, Math.max(0, v)))).toString(16).padStart(2, '0')).join('')
  }
}

export type Wrapper = { page: string; card: string; well: string; ink: string; soft: string; onInk: string; jelly: string }
export function wrapper(color: string, dark = false, shift = 55): Wrapper {
  const [, c, h] = lch(color), k = Math.min(1, c / 0.1), H = k < 0.2 ? 80 : h + shift
  // Yellows need more light, or they turn to olive.
  const near = Math.exp(-((((H % 360) + 360) % 360 - 108) ** 2) / 700)
  return dark
    ? { page: hex(0.25, 0.06 * k, H), card: hex(0.305, 0.055 * k, H), well: hex(0.37, 0.055 * k, H), ink: hex(0.955, 0.025 * k, H), soft: hex(0.78, 0.05 * k, H), onInk: hex(0.24, 0.06 * k, H), jelly: color }
    : { page: hex(0.87 + 0.05 * near, 0.12 * k, H), card: hex(0.972, 0.028 * k, H), well: hex(0.925, 0.055 * k, H), ink: hex(0.27, 0.095 * k, h), soft: hex(0.45, 0.085 * k, h), onInk: hex(0.975, 0.03 * k, H), jelly: color }
}

/** The pale ground a jelly of this colour stands on when the page around it is white. */
export function tint(color: string, dark = false): string { const [, c, h] = lch(color), k = Math.min(1, c / 0.1); return dark ? hex(0.27, 0.035 * k, h) : hex(0.955, 0.03 * k, h) }

// The same colours under the names shadcn/ui knows.
export function tokens(color: string, dark = false, shift = 55): CSSProperties {
  const w = wrapper(color, dark, shift)
  return {
    '--background': w.page, '--foreground': w.ink, '--card': w.card, '--card-foreground': w.ink, '--popover': w.card, '--popover-foreground': w.ink,
    '--primary': w.ink, '--primary-foreground': w.onInk, '--secondary': w.well, '--secondary-foreground': w.ink, '--muted': w.well, '--muted-foreground': w.soft,
    '--accent': w.well, '--accent-foreground': w.ink, '--border': `color-mix(in srgb, ${w.ink} 16%, transparent)`, '--input': `color-mix(in srgb, ${w.ink} 24%, transparent)`, '--ring': w.ink, '--jelly': w.jelly,
  } as CSSProperties
}

// What a colour tastes like.
const TASTES: Record<string, string> = { ...COLORS, Bubblegum: '#ff7ccf', Cherry: '#b8102f', Melon: '#ff9f8a', Apricot: '#ffb066', Honey: '#d99a1c', Apple: '#a5e02f', Pear: '#d3ea78', Kiwi: '#4c9a2a', Mint: '#4be3b4', Lagoon: '#1fd0dc', Blueberry: '#3a4be0', Lavender: '#c3a6ff', Plum: '#6a1f8a', Fig: '#b13fd6', Cola: '#6b3318', Caramel: '#c07a3e', Coconut: '#f3efe8', Licorice: '#1f1b22', Pebble: '#8d8a90' }
const lab = (c: string) => { const [L, C, h] = lch(c); return [L * 1.1, C * Math.cos((h * Math.PI) / 180), C * Math.sin((h * Math.PI) / 180)] }
const places = Object.entries(TASTES).map(([name, c]) => ({ name, at: lab(c) }))
export function tasteOf(color: string): string {
  const p = lab(color)
  return places.reduce((best, q) => { const d = Math.hypot(...q.at.map((v, i) => v - p[i])); return d < best.d ? { name: q.name, d } : best }, { name: '', d: 9 }).name
}
