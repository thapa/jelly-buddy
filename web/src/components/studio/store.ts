// The studio's memory: which character is on the table, every step on the way
// there, and one way in for every change. Controls listen to the one field they
// show, so dragging a slider redraws that slider and nothing else.
import { useSyncExternalStore } from 'react'
import { START, decode, encode, surprise, type Character, type Jelly } from '@/lib/engine'
import { tokens, wrapper } from '@/lib/flavour'
import type { Art } from '@/lib/logo'

type State = { now: Character; undo: boolean; redo: boolean; dark: boolean; mood: string; tab: string; stage: 'loading' | 'ready' | 'failed'; problem: string; reading: boolean }
let state: State = { now: START, undo: false, redo: false, dark: false, mood: 'idle', tab: 'shape', stage: 'loading', problem: '', reading: false }
const listeners = new Set<() => void>(), first = state
const put = (patch: Partial<State>) => { state = { ...state, ...patch }; listeners.forEach(f => f()) }
const listen = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
/** Pick one plain value; the component redraws only when it changes. */
export const useStudio = <T,>(pick: (s: State) => T): T => useSyncExternalStore(listen, () => pick(state), () => pick(first))

let jelly: Jelly | null = null, past: Character[] = [START], at = 0, lastKey = '', lastTime = 0, saving: ReturnType<typeof setTimeout> | undefined

const paint = () => {
  const { now, dark } = state, root = document.documentElement
  for (const [k, v] of Object.entries(tokens(now.color, dark))) root.style.setProperty(k, v as string)
  root.style.colorScheme = dark ? 'dark' : 'light'; root.classList.toggle('night', dark)
  jelly?.set({ ...now, background: wrapper(now.color, dark).page, dark })
}
const remember = () => { clearTimeout(saving); saving = setTimeout(() => { try { history.replaceState(null, '', '#' + encode(state.now)) } catch {} }, 300) }
const show = (now: Character) => { put({ now, undo: at > 0, redo: at < past.length - 1 }); paint(); remember() }

const FACE = ['face', 'faceSize', 'faceX', 'faceY'] as const, faceOf = (c: Character) => Object.fromEntries(FACE.map(k => [k, c[k]])) as Partial<Character>
// Logos opened since the page did, by their outline, and how the last one wore its face.
const arts = new Map<string, Art>(); let worn: Partial<Character> = {}

export const studio = {
  get jelly() { return jelly },
  get now() { return state.now },
  change(patch: Partial<Character>, key = '') {
    const now = { ...state.now, ...patch }
    if (encode(now) !== encode(past[at])) {
      // One drag, or a burst on the same control, is one step back.
      const same = key && key === lastKey && performance.now() - lastTime < 900 && at > 0
      if (!same) at++
      past.length = at; past[at] = now
      if (past.length > 200) { past.shift(); at-- }
    }
    lastKey = key; lastTime = performance.now(); show(now)
  },
  // A logo's face sits elsewhere than on the other bodies, so each keeps its own.
  shape(name: string) {
    const was = state.now, off = was.shape === 'logo'; if (off) worn = faceOf(was)
    this.change({ shape: name, ...(name === 'logo' ? worn : off ? faceOf(START) : {}) })
  },
  /** What is known about the logo on the table. Nothing, if it came with a link. */
  art: (logo: string) => arts.get(logo),
  /** Reads a logo file, or the open one again. Returns what to tell the visitor if that does not work. */
  async logo(file: File | null, keep = false): Promise<string> {
    if (state.reading) return ''
    put({ reading: true })
    try {
      const { openPicture, readPicture } = await import('@/lib/logo'), old = arts.get(state.now.logo)
      const image = file ? await openPicture(file) : old?.image; if (!image) return ''
      const art = await readPicture(image, keep); if (!art) return 'There is no clear logo in that picture. Try a simpler one, or an SVG.'
      arts.set(art.look.logo!, art); this.change(art.look); this.tab('shape'); if (state.mood !== 'idle') this.mood('idle')
      return ''
    } catch (e) { console.warn(e); return 'That file could not be opened. Try an SVG, PNG or JPG.' } finally { put({ reading: false }) }
  },
  step(by: number) { if (!past[at + by]) return; at += by; lastKey = ''; show(past[at]); this.jolt(1) },
  jolt(power = 1.4) { if (jelly) jelly.sV -= power },
  mood(name: string) { if (name !== state.mood || name !== 'idle') jelly?.mood(name); put({ mood: name }) },
  surprise() { this.change(surprise(state.now)); this.mood('idle') },
  dark(on: boolean) { put({ dark: on }); paint() },
  tab(tab: string) { put({ tab }) },
  // The address bar holds the character: opening or editing a link changes it.
  open() {
    if (/v=1/.test(location.hash)) { const c = decode(location.hash); past = [c]; at = 0; put({ now: c, undo: false, redo: false }) }
    paint()
  },
  followLink() { const c = decode(location.hash); if (encode(c) !== encode(state.now)) this.change(c) },
  meet(j: Jelly | null, problem = '') { jelly = j; put({ stage: j ? 'ready' : problem ? 'failed' : 'loading', problem }); if (j) { paint(); if (state.mood !== 'idle') j.mood(state.mood) } },
}
