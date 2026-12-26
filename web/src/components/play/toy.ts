// Everything that happens in the playground, apart from the page around it: what
// the jelly tells becomes sound and sparks, fruit goes in, bubbles come out.
import { START, WEAR_NAMES, decode, encode, makePlaymate, surprise, type Character, type Playmate } from '@/lib/engine'
import { tokens, wrapper } from '@/lib/flavour'
import { Effects } from './fx'
import { Sounds } from './sounds'

export const FRUIT = [
  { name: 'strawberry', label: 'Strawberry', color: '#ff2f5b' }, { name: 'orange', label: 'Orange', color: '#ff8420' }, { name: 'banana', label: 'Banana', color: '#ffc91f' },
  { name: 'apple', label: 'Green apple', color: '#4fcf3a' }, { name: 'blueberry', label: 'Blueberry', color: '#2f6bff' }, { name: 'grape', label: 'Grapes', color: '#9448ff' },
] as const
export type Fruit = (typeof FRUIT)[number]
export type Garment = { kind: 'hat' | 'glasses'; name: string; label: string }
export const CLOTHES: Garment[] = (['hat', 'glasses'] as const).flatMap(kind => Object.entries(WEAR_NAMES[kind]).filter(([n]) => n !== 'none').map(([name, label]) => ({ kind, name, label })))
export type Look = { color: string; night: boolean; hat: string; glasses: string }

// Day follows the jelly's own colour. Night is always the same deep, friendly blue.
const NIGHT = '#2a2f6e'
export const colours = (l: Look) => l.night ? { ...tokens('#5a5cff', true, 0), '--background': NIGHT, '--card': '#343a82', '--muted': '#424995', '--secondary': '#424995', '--jelly': l.color } : tokens(l.color)
const KEEP = 'jelly-play', PLAYFUL = { nature: 'playful', size: 1 } as const
const RAINBOW = ['#ff5a8a', '#ffd23f', '#5fe0b0', '#5bb8ff', '#b884ff']
const pale = (hex: string) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.55 + 115).toString(16).padStart(2, '0')).join('')
const recall = (): Character => {
  // A link made in the studio works here too: the same address, with /play/ in it.
  if (/v=1/.test(location.hash)) return { ...decode(location.hash), ...PLAYFUL }
  try { return { ...decode(localStorage.getItem(KEEP) || ''), ...PLAYFUL } } catch { return { ...START, ...PLAYFUL } }
}

export class Toy {
  now: Character; night = false; sounds = new Sounds(); fx: Effects; jelly: Playmate | null = null
  private last = 0; private over = false; private seen = false; private hungry: { x: number; y: number } | null = null; private timers = new Set<ReturnType<typeof setTimeout>>()
  /** Asked for every touch beside the jelly: is there something else there, like the sun? */
  onsky?: (x: number, y: number) => boolean

  constructor(private stage: HTMLElement, canvas: HTMLCanvasElement, sparks: HTMLCanvasElement, private onlook: (l: Look) => void, private done: (problem: string) => void) {
    this.now = recall(); onlook(this.look())
    this.fx = new Effects(sparks, () => this.sounds.bubble())
    makePlaymate(canvas, { ...this.now, background: this.page(), ...this.place() }).then(j => {
      if (this.over) return j.destroy()
      this.jelly = j; j.ontell = this.hear as Playmate['ontell']; j.onland = hit => { this.sounds.land(hit); if (hit > 5) { const w = j.where(); this.splash(w.x, w.y + w.ry, 6) } }
      this.fit(); j.onframe = this.frame
    }).catch(e => { console.error(e); if (!this.over) done(String(e?.message).startsWith('This ') ? e.message : 'The jelly could not be drawn. Please reload the page.') })
  }
  close() { this.over = true; this.timers.forEach(clearTimeout); this.sounds.close(); this.jelly?.destroy(); this.jelly = null }
  private later(ms: number, f: () => void) { const t = setTimeout(() => { this.timers.delete(t); if (!this.over) f() }, ms); this.timers.add(t) }

  private look(): Look { return { color: this.now.color, night: this.night, hat: this.now.hat, glasses: this.now.glasses } }
  private page() { return this.night ? NIGHT : wrapper(this.now.color).page }
  private paint(patch: Record<string, unknown> = {}) { this.jelly?.set({ ...patch, background: this.page(), dark: this.night }); this.onlook(this.look()) }
  private keep() { try { localStorage.setItem(KEEP, encode(this.now)) } catch {} }

  private tray = 0; private moving = false
  private trayTo() { return parseFloat(getComputedStyle(this.stage).getPropertyValue('--tray')) || 130 }
  // The jelly stands on the hill, above the tray, with air around it to fly through.
  private place() {
    const r = this.stage.getBoundingClientRect(), tray = this.tray ||= this.trayTo(), half = Math.max(2.5, (2.15 * r.height) / r.width), feet = (tray + Math.max(36, r.height * 0.085)) / r.height
    return { room: [1, Math.min(1, 1.36 / half)], shift: [0, 2 * (feet - 0.5) + 1.02 / half] }
  }
  fit() { this.tray = 0; this.fx.fit(); if (this.jelly) { this.jelly.rect = null; this.jelly.set(this.place()) } }

  /** The tray got higher or lower: the jelly glides along. */
  settle() { this.moving = true }

  private splash(x: number, y: number, n: number, power = 1) { this.fx.burst('drop', x, y, n, [this.now.color, pale(this.now.color)], power) }
  private frame = () => {
    const j = this.jelly; if (!j) return
    const t = performance.now(), dt = Math.min(0.05, (t - (this.last || t)) / 1000); this.last = t
    // The graphics card may still be getting ready. Only then is there something to show.
    if (!this.seen && j.r.ready()) { this.seen = true; this.done('') }
    if (this.moving) { const to = this.trayTo(), far = to - this.tray; this.tray = Math.abs(far) < 0.5 ? to : this.tray + far * (1 - Math.exp(-dt * 11)); this.moving = this.tray !== to; j.set(this.place()) }
    this.fx.step(dt, j.where()); this.sounds.stretch(j.stretch, dt)
    if (this.hungry) j.offer(this.hungry.x, this.hungry.y)
    // It follows the nearest bubble with its eyes.
    else if (this.fx.bubbles.length && !this.night) { const w = j.where(), b = this.fx.bubbles.reduce((a, q) => (Math.hypot(q.x - w.x, q.y - w.y) < Math.hypot(a.x - w.x, a.y - w.y) ? q : a)); j.watch(b.x, b.y) }
  }

  private hear = (name: string, a?: unknown, b?: unknown, c?: unknown, d?: unknown): unknown => {
    const s = this.sounds, j = this.jelly!, n = a as number
    switch (name) {
      case 'poke': s.poke(n); this.splash(c as number, d as number, 5, 0.8); break
      case 'release': s.letGo(a as string, b as number); break
      case 'pop': s.pop(); break
      case 'throw': s.fly(n); break
      case 'bump': { s.bump(n); const w = j.where(), side = b as number; this.splash(w.x + side * w.rx, side ? w.y : w.y - w.ry, 8, 1.1); break }
      case 'toss': s.toss(); break
      case 'hat': { s.hat(n); const [x, y] = j.wearAt('hat'); this.fx.burst('star', x, y, n > 0.3 ? 7 : 4, RAINBOW, 0.8); break }
      case 'tickle': s.giggle(!!a); if (a) { const w = j.where(); this.fx.burst('heart', w.x, w.y - w.ry * 0.6, 4, ['#ff5a8a', '#ff9ec0']) } break
      case 'chew': { s.chew(n); const [x, y] = j.mouthAt(); this.fx.burst('drop', x, y, 6, [this.taste], 0.6); break }
      case 'swallow': { s.swallow(); this.now = { ...this.now, color: a as string, color2: '' }; this.paint(); this.keep(); const w = j.where(); this.fx.burst('heart', w.x, w.y - w.ry * 0.5, 6, ['#ff5a8a', '#ff9ec0', '#fff']); break }
      case 'burp': { s.burp(); const [x, y] = j.mouthAt(); for (let i = 0; i < 4; i++) this.fx.bubble(x, y, 16 + i * 7, (Math.random() - 0.5) * 260, -150 - 50 * i); break }
      case 'wake': this.day(); break
      case 'sky': {
        const x = a as number, y = b as number, hit = this.fx.at(x, y)
        if (hit) { this.fx.pop(hit); return true }
        if (this.onsky?.(x, y)) return true
        if (this.night) { this.fx.burst('star', x, y, 5, ['#fff6c9', '#ffe27a', '#fff']); s.star() } else { this.fx.bubble(x, y, undefined, undefined, -20); s.blow() }
      }
    }
  }

  // --- what the page asks for ---
  touch() { this.sounds.wake() }
  private taste = '#fff'
  /** A fruit in the hand. True while the mouth is close enough. */
  hold(at: { x: number; y: number } | null): boolean {
    this.hungry = at; const j = this.jelly; if (!j) return false
    const near = !!at && j.offer(at.x, at.y); j.open(near && !this.night); return near
  }
  mouth() { return this.jelly?.mouthAt() }
  eat(fruit: Fruit) { this.hungry = null; const j = this.jelly; if (!j) return; if (this.night) this.day(); this.taste = fruit.color; j.eat(fruit.color) }

  /** Something to wear in the hand: near enough to be put on? */
  fits(at: { x: number; y: number }) { return !!this.jelly?.fits(at.x, at.y) }
  wearing(g: Garment) { return this.now[g.kind] === g.name }
  wearAt(g: Garment) { return this.jelly?.wearAt(g.kind) }
  /** Puts it on. What it wears already comes off. */
  wear(g: Garment) {
    const j = this.jelly; if (!j) return
    const off = this.wearing(g), patch = { [g.kind]: off ? 'none' : g.name, [g.kind + 'Color']: '' }
    this.now = { ...this.now, ...patch }; this.paint(patch); this.keep()
    if (off) this.sounds.bare(); else { this.sounds.wear(); if (!this.night) j.feel('happy', 1.4); if (g.kind === 'glasses') { const [x, y] = j.wearAt('glasses'); this.fx.burst('star', x, y, 6, RAINBOW, 0.8) } }
  }

  sleep(on: boolean) { if (on === this.night || !this.jelly) return; if (on) { this.night = true; this.fx.bubbles.slice().forEach(b => this.fx.pop(b)); this.jelly.nap(true); this.sounds.lullaby(); this.paint() } else { this.jelly.nap(false); this.day() } }
  private day() { if (!this.night) return; this.night = false; this.sounds.wakeUp(); this.paint() }

  blow() {
    const j = this.jelly; if (!j) return
    if (this.night) this.sleep(false)
    j.blow(0.9)
    for (let i = 0; i < 7; i++) this.later(120 + i * 105, () => { const [x, y] = j.mouthAt(); this.fx.bubble(x, y, undefined, (Math.random() - 0.5) * 520, -110 - Math.random() * 190); this.sounds.blow() })
  }
  fresh() {
    const j = this.jelly; if (!j) return
    if (this.night) this.sleep(false)
    this.sounds.egg()
    this.later(380, () => {
      this.now = { ...surprise(this.now), ...PLAYFUL }; this.paint({ ...this.now }); this.keep()
      const w = j.where(); this.fx.burst('star', w.x, w.y, 16, RAINBOW, 1.5); this.splash(w.x, w.y, 10, 1.3); j.feel('happy', 1.6); j.hop(1.2)
    })
  }
}
