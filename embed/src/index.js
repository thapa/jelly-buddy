// <jelly-buddy shape="star" color="#1fa2ff" mood="idle"></jelly-buddy>
// or, from code:  const jelly = mount(element, { shape: 'star' })
import { Buddy, FILL, ABOVE, backdropOf, brightness, clamp, hex, moods, shapes } from './buddy.js'
import { FIELDS, START, decode, encode } from '../../src/character.js'
import { shapeReady } from '../../src/renderer.js'
import { flatLogo } from '../../src/logo.js'
import { shapeId } from '../../src/character.js'
export { moods, shapes, decode, encode, START, FIELDS }

const STYLE = `<style>
:host{pointer-events:none;display:inline-block;position:relative;width:260px;aspect-ratio:1}
:host([hidden]){display:none}
canvas{position:absolute;left:0;bottom:0;width:100%;height:${100 * (1 + ABOVE)}%;pointer-events:none;-webkit-mask:var(--m);mask:var(--m);-webkit-mask-composite:source-in;mask-composite:intersect;
--m:linear-gradient(90deg,#0000,#000 9%,#000 91%,#0000),linear-gradient(#0000,#000 5%,#000 ${(100 - 12 / (1 + ABOVE)).toFixed(2)}%,#0000)}
i{position:absolute;left:50%;bottom:22%;width:calc(50%*var(--s));height:calc(48%*var(--s) + var(--h,0%));transform:translateX(-50%);border-radius:44%;pointer-events:auto;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent}
b{position:absolute;left:50%;bottom:24%;width:62%;height:56%;transform:translateX(-50%);border-radius:48% 48% 26% 26%;background:var(--c)}
svg{position:absolute;left:50%;bottom:24%;width:62%;transform:translateX(-50%)}
</style>`
// Friendlier names for two of the options, everywhere outside the engine.
const NICE = { clear: 'see-through', gloss: 'shine', puff: 'thickness' }
const WIDER = { size: [0.4, 1.4], light: [-180, 180] }
const MOOD = new Set(moods)

// Everything the engine should hear about, checked.
function clean(o, host) {
  const out = {}
  for (const [k, v] of Object.entries(o)) {
    if (v == null) continue
    const f = FIELDS[k]
    if (k === 'background') out.background = hex(v) || backdropOf(host)
    else if (k === 'dark') out.dark = !!v
    else if (!f) continue
    else if (f.choices) f.choices.includes(v) ? out[k] = v : console.warn(`jelly-buddy: no ${k} called "${v}". Try ${[...new Set(f.choices)].join(', ')}.`)
    else if (f.ok) v === '' || (String(v).length <= f.most && f.ok.test(v)) ? out[k] = String(v) : console.warn(`jelly-buddy: that is not a ${k} from the studio.`)
    else if (f.color) { const c = hex(v); c || (f.start === '' && v === '') ? out[k] = c || '' : console.warn(`jelly-buddy: "${v}" is not a color.`) }
    else if (v !== '' && Number.isFinite(+v)) out[k] = clamp(+v, ...(WIDER[k] || [f.lo, f.hi]))
  }
  if (out.background && !('dark' in out)) out.dark = brightness(out.background) < 0.16
  if ('size' in out) out.size *= FILL
  return out
}

export function mount(host, options = {}) {
  const root = host.shadowRoot || host.attachShadow({ mode: 'open' })
  // `character` is the text of a share link from the studio.
  const open = ({ character, ...o }) => (character == null ? o : { ...decode(character), ...o })
  let kept = { ...START, background: 'auto', ...open(options) }, mood = MOOD.has(options.mood) ? options.mood : 'idle'
  let j = null, seen = true, eye = null, dead = false, tries = 0, begun = false
  const run = () => { if (j) seen || kept.always ? j.resume() : j.pause() }

  const start = async () => {
    // Shapes are worked out in the background, so the page around never freezes.
    const { shape = 'gumdrop', logo = '', puff } = clean(kept, host), first = { shape, logo, puff }
    await shapeReady(shapeId(first)); if (dead) return
    root.innerHTML = STYLE + '<canvas></canvas><i></i>'
    host.style.setProperty('--s', kept.size)
    const canvas = root.querySelector('canvas')
    try { j = new Buddy(canvas, { ...clean(kept, host), ...first }) } catch (e) {
      // No 3D here: a flat jelly in the same color beats an empty hole.
      j = null; console.warn('jelly-buddy:', e.message)
      root.innerHTML = STYLE + (first.logo && first.shape === 'logo' ? flatLogo(first.logo, 'var(--c)', clean(kept, host).inks || '') : '<b></b>'); host.style.setProperty('--c', hex(kept.color) || '#ff2f5b'); begun = true; kept.onReady?.(null); return
    }
    j.onpoke = () => { kept.onPoke?.(); host.dispatchEvent(new CustomEvent('poke', { bubbles: true })) }
    if (mood !== 'idle') j.feel(mood)
    j.set(clean(kept, host)) // whatever changed while it was being made
    // Phones take the graphics card away from pages in the background. Start over when that happens.
    canvas.addEventListener('webglcontextlost', () => {
      if (dead || tries > 4) return
      tries++; const old = j; j = null; cancelAnimationFrame(old.raf); old.offs.forEach(f => f()); setTimeout(() => { if (!dead) start() }, 400)
    })
    run(); begun = true; kept.onReady?.(j)
  }
  start()
  eye = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; run() }, { rootMargin: '80px' }); eye.observe(host)

  return {
    get jelly() { return j },
    get mood() { return mood }, set mood(name) { if (!MOOD.has(name)) return console.warn(`jelly-buddy: no mood called "${name}". Try ${moods.join(', ')}.`); if (name !== mood) { mood = name; j?.feel(name) } },
    set(given) {
      const o = open(given); Object.assign(kept, o)
      if (o.mood) this.mood = o.mood
      if (o.onReady && begun) o.onReady(j)
      if (!j && o.color) host.style.setProperty('--c', hex(o.color) || '#ff2f5b')
      if ('size' in o) host.style.setProperty('--s', o.size)
      j?.set(clean(o, host)); if ('always' in o) run()
      return this
    },
    react(name, seconds) { MOOD.has(name) ? j?.react(name, seconds) : console.warn(`jelly-buddy: no mood called "${name}".`) },
    hop(strength = 1) { j?.hop(strength) },
    look(target, y) { j?.watch(target, y) },
    destroy() { dead = true; eye.disconnect(); if (j) { j.canvas.style.cursor = ''; j.destroy() } j = null; root.innerHTML = '' },
  }
}

const kebab = k => NICE[k] || k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())
const ATTR = Object.fromEntries([...Object.keys(FIELDS), 'background', 'mood', 'character'].map(k => [kebab(k), k]))

// The guard keeps the import harmless on a server, where there is no HTMLElement.
export class JellyBuddy extends (globalThis.HTMLElement ?? class {}) {
  static observedAttributes = Object.keys(ATTR)
  #h = null
  connectedCallback() {
    if (this.#h) return
    // A mood set before this script arrived.
    if (Object.hasOwn(this, 'mood')) { const m = this.mood; delete this.mood; this.setAttribute('mood', m) }
    if (!this.hasAttribute('role')) { this.setAttribute('role', 'img'); this.setAttribute('aria-label', this.getAttribute('aria-label') || 'Jelly character') }
    const o = {}; for (const [a, k] of Object.entries(ATTR)) if (this.hasAttribute(a)) o[k] = this.getAttribute(a)
    this.#h = mount(this, o)
  }
  disconnectedCallback() { setTimeout(() => { if (!this.isConnected) { this.#h?.destroy(); this.#h = null } }) }
  attributeChangedCallback(a, was, now) { if (this.#h && was !== now && now != null) a === 'mood' ? this.#h.mood = now : this.#h.set({ [ATTR[a]]: now }) }
  get handle() { return this.#h }
  get mood() { return this.#h?.mood ?? this.getAttribute('mood') ?? 'idle' }
  set mood(name) { this.setAttribute('mood', name) }
  react(name, seconds) { this.#h?.react(name, seconds) }
  hop(strength) { this.#h?.hop(strength) }
  look(target, y) { this.#h?.look(target, y) }
}
if (globalThis.customElements && !customElements.get('jelly-buddy')) customElements.define('jelly-buddy', JellyBuddy)
