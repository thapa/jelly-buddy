// A logo file from somebody's computer -> what the character needs to know
// about it. Everything happens in the browser; the file goes nowhere.
// @ts-ignore plain JavaScript
import { readLogo as read } from '../../../src/read-logo.js'
import { LOGO_FACE, START, bodyOf, type Character } from './engine'

const readLogo = read as (picture: ImageData, keep?: boolean, grown?: number) => { logo: string; color: string; color2: string; inks: string; puff: number; solid: boolean; thin: boolean } | null

/** What is remembered about a logo while the page is open. */
export type Art = { image: HTMLImageElement; keep: boolean; solid: boolean; thin: boolean; look: Partial<Character> }

export async function openPicture(file: File): Promise<HTMLImageElement> {
  let source: Blob = file
  if (/svg/.test(file.type) || /\.svgz?$/i.test(file.name)) {
    // Drawings come in any size, or none at all. Make them big enough to follow the curves.
    const svg = new DOMParser().parseFromString(await file.text(), 'image/svg+xml').documentElement, size = (k: string) => (/%$/.test(svg.getAttribute(k) || '%') ? 0 : parseFloat(svg.getAttribute(k)!))
    if (svg.nodeName.toLowerCase() !== 'svg') throw new Error('not a picture')
    let [, , w, h] = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number)
    if (!(w > 0 && h > 0)) { w = size('width') || 300; h = size('height') || 150; svg.setAttribute('viewBox', `0 0 ${w} ${h}`) }
    const k = 1000 / Math.max(w, h); svg.setAttribute('width', String(w * k)); svg.setAttribute('height', String(h * k))
    source = new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' })
  }
  const url = URL.createObjectURL(source), image = new Image()
  image.src = url
  try { await image.decode() } finally { setTimeout(() => URL.revokeObjectURL(url), 1000) }
  return image
}

const scale = ([, , w, h]: number[]) => Math.min(1100 / Math.max(w, h), Math.sqrt(250000 / (w * h)))
function pixels(image: HTMLImageElement, box: number[]): ImageData {
  const [x, y, w, h] = box, k = scale(box)
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k))
  const g = c.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; g.drawImage(image, x, y, w, h, 0, 0, c.width, c.height)
  return g.getImageData(0, 0, c.width, c.height)
}
// The part of the picture the logo covers, so a small one in a big empty picture is still read closely.
function crop({ data, width: w, height: h }: ImageData): number[] | null {
  const solid = [0, w - 1, (h - 1) * w, h * w - 1].every(i => data[i * 4 + 3] > 250)
  let x0 = w, x1 = -1, y0 = h, y1 = -1
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) if (solid ? Math.hypot(data[i] - data[0], data[i + 1] - data[1], data[i + 2] - data[2]) > 40 : data[i + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
  if (x1 < x0 || (x1 - x0 > w * 0.75 || y1 - y0 > h * 0.75)) return null
  const m = 4; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(w, x1 + m + 1); y1 = Math.min(h, y1 + m + 1)
  return [x0 / w, y0 / h, (x1 - x0) / w, (y1 - y0) / h]
}

/** Null when there is no logo to be found in the picture. */
export async function readPicture(image: HTMLImageElement, keep = false): Promise<Art | null> {
  const W = image.naturalWidth || 1000, H = image.naturalHeight || 1000, whole = [0, 0, W, H]
  let px = pixels(image, whole), box = whole; const part = keep ? null : crop(px); if (part) px = pixels(image, box = [part[0] * W, part[1] * H, part[2] * W, part[3] * H])
  let found = readLogo(px, keep, scale(box))
  // Nothing left without its background? Then the background is the logo.
  if (!found && !keep) { found = readLogo(pixels(image, whole), true, scale(whole)); keep = !!found?.solid }
  if (!found) return null
  const { solid, thin, ...own } = found, look: Partial<Character> = { shape: 'logo', ...own, blend: START.blend, tall: 1, wide: 1, deep: 1, ...LOGO_FACE }
  // A face only where there is room for one. It can always be turned on.
  look.face = (await bodyOf(look)).face.roomy ? 'on' : 'off'
  return { image, keep, solid, thin, look }
}
