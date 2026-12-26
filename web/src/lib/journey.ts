// One jelly for the whole page. It stands in the slot of the section you are
// looking at, and leaps to the next one when you scroll on, changing flavour in
// the air. One drawing surface, however long the page is.
import { decode, makeBuddy, prepare, type Buddy, type Character, type Jelly } from './engine'

export type Alive = (ms: number) => Promise<void>
export type Job = { mood?: string; enter?: () => void; leave?: () => void; land?: (power: number) => void }

const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t, clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const LEFT = Symbol('left')

type Stop = { readonly name: string; el: HTMLElement; readonly slot: HTMLElement }
type Spot = { x: number; y: number; box: number }
type Trip = { a: Spot; s: Stop; air: number; far: boolean; box: number; t: number; dressed: boolean }

const jobs = new Map<string, Job>()
// At rest the jelly only answers: no hops, no swaying, no blinking by itself. Visitors who ask for less motion start here.
let rest = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
let buddy: Buddy | null = null, here = '', turn = 0, tour: { refresh(name: string): void; restage(name: string): void; destroy(): void } | null = null

export const jelly = {
  get here() { return here },
  get handle() { return buddy },
  get rest() { return rest },
  set rest(on: boolean) { rest = on; if (buddy?.jelly) buddy.jelly.calm = on; turn++; if (here) { jobs.get(here)?.leave?.(); jobs.get(here)?.enter?.() } },
  set mood(name: string) { if (buddy) buddy.mood = name },
  react(name: string, seconds?: number) { buddy?.react(name, seconds) },
  hop(power?: number) { buddy?.hop(power) },
  look(target: Element) { buddy?.look(target) },
  /** The section it stands in has new colours or a new shape for it. */
  refresh(name: string) { tour?.refresh(name) },
  /** The section it stands in shows something else now: over to the new place. */
  restage(name: string) { tour?.restage(name) },
}
export function addJob(name: string, job: Job) { jobs.set(name, job); return () => { if (jobs.get(name) === job) jobs.delete(name) } }
// A little story that stops by itself once the jelly has moved on.
export const story = (fn: (alive: Alive) => Promise<void>) => async () => {
  const mine = ++turn, calm = rest
  const alive: Alive = async ms => { await wait(calm ? Math.min(ms, 300) : ms); if (mine !== turn) throw LEFT }
  try { await fn(alive) } catch (e) { if (e !== LEFT) throw e }
}
export const interrupt = () => { turn++ }

// The jelly's box is 1 / BODY times as wide as the jelly; its feet are FOOT of the way down.
const BODY = 0.53, FOOT = 0.756

export function startJourney(host: HTMLElement, own: Character | null) {
  // A section can show one of several things, each with its own name and its own place for the jelly.
  const stops: Stop[] = [...document.querySelectorAll<HTMLElement>('[data-stop]')].map(el => ({
    el, get name() { return el.dataset.stop! },
    get slot() { const all = [...el.querySelectorAll<HTMLElement>('[data-slot-for-jelly]')]; return all.find(s => s.offsetParent) || all[0] },
  }))
  const look = (s: Stop) => ({ ...((s.el.dataset.own !== 'no' && own) || decode(s.el.dataset.look || '')), size: 1, background: s.el.dataset.bg, dark: s.el.dataset.dark === '1' })
  const spot = (s: Stop): Spot => { const r = s.slot.getBoundingClientRect(); return { x: r.left + r.width / 2 + scrollX, y: r.bottom + scrollY, box: Math.round(s.slot.offsetWidth / BODY) } }
  let stop = stops[0], next: Stop | null = null, since = 0, trip: Trip | null = null, still = false, now: Spot = { x: 0, y: 0, box: 0 }, dead = false, drawn = 0

  const put = (x: number, y: number, box: number) => {
    if (box !== now.box) host.style.width = box + 'px'
    if (x !== now.x || y !== now.y || box !== now.box) host.style.transform = `translate3d(${(x - box / 2).toFixed(1)}px,${(y - box * FOOT).toFixed(1)}px,0)`
    now = { x, y, box }
  }
  const nearest = () => {
    let best = stops[0], least = Infinity
    for (const s of stops) { const r = s.slot.getBoundingClientRect(), d = Math.abs((r.top + r.bottom) / 2 - innerHeight * 0.5); if (d < least) { least = d; best = s } }
    return best
  }
  const arrive = (s: Stop) => { here = s.name; const job = jobs.get(here); if (buddy) buddy.mood = job?.mood || 'idle'; job?.enter?.() }
  const leave = () => { jobs.get(here)?.leave?.(); turn++; here = ''; if (buddy) buddy.mood = 'idle' }

  const travel = async (s: Stop) => {
    const j = buddy?.jelly; leave(); stop = s
    if (rest || !j) {
      still = true; host.style.opacity = '0'; await wait(200); if (dead) return
      if (j) j.set(look(s)); else buddy?.set({ color: look(s).color })
      const b = spot(s); put(b.x, b.y, b.box); host.style.opacity = '1'; still = false; arrive(s); return settle()
    }
    // If it was left far behind, it drops in from the edge of the window.
    const a = { ...now }, b = spot(s), edge = clamp(a.y, scrollY + b.box * 0.3, scrollY + innerHeight + b.box * 0.3), far = edge !== a.y
    const air = clamp(0.48 + Math.hypot(b.x - a.x, b.y - edge) / 3600, 0.5, 0.7)
    trip = { a: { ...a, y: edge }, s, air, far, box: Math.max(a.box, b.box), t: -1, dressed: false }
    j.release(true); j.at[1] = 0; j.v[1] = 0; j.jump = 0; j.hop(((air * 7.5) / 3.1) ** 2)
  }
  const frame = (j: Jelly) => {
    if (drawn < 3 && ++drawn === 3) document.documentElement.dataset.jelly = 'live' // seen by now: the picture that stood in may go
    if (rest) j.blinkIn = 9
    if (still) return
    if (!trip) {
      const b = spot(stop); put(b.x, b.y, b.box)
      if (j.grab || j.spin) return
      const n = nearest(); if (n !== next) { next = n; since = performance.now() }
      if (n !== stop && performance.now() - since > 90) travel(n)
      return
    }
    const { a, s, air, box, far } = trip
    if (trip.t < 0) { if (j.at[1] <= 0) return; trip.t = j.time; host.style.width = box + 'px'; now.box = 0 }
    const b = spot(s), u = clamp((j.time - trip.t) / air), down = b.y > a.y
    if (u > 0.42 && !trip.dressed) { trip.dressed = true; const { size: _, ...dress } = look(s); j.set(dress) }
    const e = down ? u ** (far ? 0.85 : 1.5) : 1 - (1 - u) ** 1.6, lift = (far && down ? 0 : 50 + Math.abs(b.x - a.x) * 0.16 + (down ? 0 : 60)) * 4 * u * (1 - u)
    j.ground = Math.max(1 - u * 5, (u - 0.78) * 4.6)
    j.set({ size: lerp(a.box, b.box, u * u * (3 - 2 * u)) / box })
    put(lerp(a.x, b.x, u * (2 - u) * 0.4 + u * 0.6), lerp(a.y, b.y, e) - lift, box)
    if (u >= 1) { trip = null; j.ground = 1; j.set({ size: 1 }); now.box = 0; put(b.x, b.y, b.box); arrive(s) }
  }
  // Without 3D there are no frames, so the flat stand-in follows the scrolling instead.
  const settle = () => { if (!buddy || buddy.jelly || trip) return; const n = nearest(); if (n !== stop) travel(n); else { const b = spot(stop); put(b.x, b.y, b.box) } }

  stop = nearest(); { const b = spot(stop); put(b.x, b.y, b.box) }
  const first = look(stop)
  makeBuddy(host, {
    ...first, size: 0.8, always: true,
    // Runs again if the graphics card was taken away and given back.
    onReady: (j: Jelly | null) => queueMicrotask(() => {
      if (dead) return; if (!j || !buddy) return settle()
      trip = null; j.entrance = false; j.calm = rest; drawn = 0; j.set({ ...look(stop) }); j.onframe = frame; j.onland = power => { if (!trip) jobs.get(here)?.land?.(power) }
      arrive(stop)
      // The other flavours get ready while nobody is waiting for them.
      if (!own) prepare([...new Set(stops.map(s => decode(s.el.dataset.look || '').shape))])
    }),
  }).then(b => { if (dead) return b.destroy(); buddy = b })
  addEventListener('scroll', settle, { passive: true }); addEventListener('resize', settle)

  return tour = {
    // Dress the jelly again, for instance after a section changed its colours.
    refresh(name: string) { if (stop.name === name && !trip) { const { size: _, ...dress } = look(stop); if (buddy?.jelly) buddy.jelly.set(dress); else buddy?.set({ color: dress.color }) } },
    restage(name: string) { if (stop.name === name && !trip) travel(stop) },
    destroy() { dead = true; delete document.documentElement.dataset.jelly; tour = null; removeEventListener('scroll', settle); removeEventListener('resize', settle); turn++; here = ''; buddy?.destroy(); buddy = null },
  }
}
