'use client'

// The playground. Made for small hands on a tablet: no words, no way out by
// accident, and everything on the screen does something when it is touched.
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Volume2Icon, VolumeXIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import { CLOTHES, FRUIT, Toy, colours, type Fruit, type Garment, type Look } from './toy'

const picture = (name: string) => `${process.env.NEXT_PUBLIC_BASE || ''}/play/${name}.webp`
const candy = 'pointer-events-none size-full object-contain select-none [-webkit-user-drag:none]'
const slot = 'squish well relative grid shrink-0 cursor-pointer touch-none place-items-center rounded-[28%] outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring'

type Thing = { picture: string; fruit?: Fruit; garment?: Garment }
const FOOD: Thing[] = FRUIT.map(fruit => ({ picture: fruit.name, fruit })), WARDROBE: Thing[] = CLOTHES.map(garment => ({ picture: 'wear-' + garment.name, garment }))

// A fruit, or something to wear, is dragged to the jelly or simply tapped: then it flies there by itself.
function Tray({ toy, look, dressing }: { toy: React.RefObject<Toy | null>; look: Look; dressing: boolean }) {
  const give = useCallback(({ fruit, garment }: Thing, img: HTMLElement, from: { x: number; y: number }, slow: boolean) => {
    const t = toy.current, to = garment ? t?.wearAt(garment) : t?.mouth(); if (!t || !to) return img.remove()
    if (fruit) t.hold({ x: to[0], y: to[1] })
    const go = (x: number, y: number, k: number) => `translate(${x}px,${y}px) translate(-50%,-50%) scale(${k})`, mid = [(from.x + to[0]) / 2, Math.min(from.y, to[1]) - (slow ? 110 : 10)]
    img.animate([{ transform: go(from.x, from.y, 1.15) }, { transform: go(mid[0], mid[1], 1.15), easing: 'ease-in' }, { transform: go(to[0], to[1], 0.35) }], { duration: slow ? 480 : 170, easing: 'ease-out', fill: 'forwards' })
      .finished.then(() => { if (fruit) t.eat(fruit); else if (garment && !t.wearing(garment)) t.wear(garment) }, () => {}).finally(() => img.remove())
  }, [toy])
  const take = (thing: Thing) => (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button) return
    const t = toy.current, home = e.currentTarget, r = home.getBoundingClientRect(), id = e.pointerId, start = { x: e.clientX, y: e.clientY }, lift = e.pointerType === 'mouse' ? 0 : 34
    if (!t?.jelly || home.dataset.out) return
    // What it wears already comes off again.
    if (thing.garment && t.wearing(thing.garment)) return t.wear(thing.garment)
    home.dataset.out = '1'; try { home.setPointerCapture(id) } catch {}
    const img = document.createElement('img'), at = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; let moved = false, near = false
    img.src = picture(thing.picture); img.alt = ''; img.className = 'pointer-events-none fixed top-0 left-0 z-30 object-contain drop-shadow-[0_14px_10px_#0003]'; img.style.width = img.style.height = `${r.width * 0.98}px`
    const show = () => { img.style.transform = `translate(${at.x}px,${at.y}px) translate(-50%,-50%) scale(1.15)` }; show(); document.body.append(img)
    const stop = new AbortController(), on = { signal: stop.signal }
    const move = (q: PointerEvent) => { if (q.pointerId !== id) return; if (Math.hypot(q.clientX - start.x, q.clientY - start.y) > 12) moved = true; if (!moved) return; at.x = q.clientX; at.y = q.clientY - lift; show(); near = thing.fruit ? t.hold(at) : t.fits(at) }
    const drop = (q: PointerEvent) => {
      if (q.pointerId !== id) return; stop.abort()
      setTimeout(() => { delete home.dataset.out }, 260)
      if (!moved || near) return give(thing, img, at, !moved)
      if (thing.fruit) t.hold(null)
      const now = home.getBoundingClientRect(), a = `translate(${at.x}px,${at.y}px) translate(-50%,-50%)`, b = `translate(${now.left + now.width / 2}px,${now.top + now.height / 2}px) translate(-50%,-50%)`
      img.animate([{ transform: a + ' scale(1.15)' }, { transform: b + ' scale(.82)' }], { duration: 260, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' }).finished.finally(() => img.remove())
    }
    addEventListener('pointermove', move, on); addEventListener('pointerup', drop, on); addEventListener('pointercancel', drop, on)
  }
  return (
    <div key={dressing ? 'clothes' : 'food'} role="group" aria-label={dressing ? 'Dress the jelly' : 'Feed the jelly'} className={cn('tray max-sm:order-last gap-(--gap) rounded-[calc(var(--slot)*.28+var(--gap)*1.2)] bg-card p-[calc(var(--gap)*1.2)] transition-colors duration-700', dressing ? 'tray-clothes' : 'flex')}>
      {(dressing ? WARDROBE : FOOD).map((thing, i) => {
        const { fruit, garment } = thing, worn = garment && look[garment.kind] === garment.name
        return (
          <button key={thing.picture} type="button" aria-label={(fruit || garment)!.label} aria-pressed={garment ? worn : undefined} style={{ '--i': i } as CSSProperties} onPointerDown={take(thing)}
            className={cn(slot, 'item size-(--item) transition-colors [&[data-out]>img]:scale-0 [&[data-out]>img]:duration-0', worn && 'worn')}
            onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); toy.current?.touch(); if (fruit) toy.current?.eat(fruit); else toy.current?.wear(garment!) } }}>
            <img src={picture(thing.picture)} alt="" draggable={false} className={cn(candy, 'p-[7%] transition-[scale] duration-500 ease-boing')} />
          </button>
        )
      })}
    </div>
  )
}

function Sky({ night, sun }: { night: boolean; sun: React.RefObject<HTMLDivElement | null> }) {
  const stars = [[8, 17, 20], [17, 36, 11], [27, 9, 14], [35, 26, 22], [46, 12, 10], [55, 30, 14], [63, 8, 19], [71, 37, 11], [91, 44, 15], [4, 48, 13], [82, 53, 10], [40, 43, 9]]
  const move = 'absolute inset-0 size-full object-contain transition-[translate,opacity,rotate] duration-[1100ms] ease-[cubic-bezier(.45,0,.2,1)]'
  return (
    <div aria-hidden className="absolute inset-0 overflow-hidden transition-colors duration-700" style={{ background: night ? 'color-mix(in srgb, var(--background), #05060f 42%)' : 'color-mix(in srgb, var(--background), white 48%)' }}>
      {stars.map(([x, y, r], i) => <i key={i} className={cn('star absolute bg-[#fff1b0] transition-opacity duration-1000', night ? 'animate-pulse opacity-90' : 'opacity-0')} style={{ left: `${x}%`, top: `${y}%`, width: r, height: r, animationDelay: `${i * 0.37}s`, animationDuration: `${2.4 + (i % 4) * 0.7}s` }} />)}
      <div ref={sun} className="absolute top-[max(3vmin,env(safe-area-inset-top))] right-[4vmin] size-[clamp(96px,19vmin,176px)]">
        <img src={picture('sun')} alt="" draggable={false} className={cn(move, night && 'translate-y-[60vh] rotate-90 opacity-0')} />
        <img src={picture('moon')} alt="" draggable={false} className={cn(move, !night && '-translate-y-[34vh] -rotate-45 opacity-0')} />
      </div>
      {/* Hills. The nearest one has the colour the jelly's own floor blends into. */}
      <svg viewBox="0 0 1200 600" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[74%] w-full [&_path]:transition-[fill] [&_path]:duration-700">
        <path d="M0 190 C160 60 330 70 470 170 C620 275 760 60 930 90 C1060 112 1140 190 1200 230 V600 H0 Z" style={{ fill: night ? 'color-mix(in srgb, var(--background), #05060f 24%)' : 'color-mix(in srgb, var(--background), white 30%)' }} />
        <path d="M0 300 C220 170 420 250 610 262 C820 276 1010 160 1200 250 V600 H0 Z" style={{ fill: night ? 'color-mix(in srgb, var(--background), #05060f 11%)' : 'color-mix(in srgb, var(--background), white 15%)' }} />
        <path d="M0 372 C260 300 420 296 640 300 C880 304 1040 322 1200 376 V600 H0 Z" style={{ fill: 'var(--background)' }} />
      </svg>
    </div>
  )
}

export function Playground() {
  const stage = useRef<HTMLElement>(null), body = useRef<HTMLDivElement>(null), sparks = useRef<HTMLCanvasElement>(null), sun = useRef<HTMLDivElement>(null), toy = useRef<Toy | null>(null)
  const [look, setLook] = useState<Look>({ color: '#ff2f5b', night: false, hat: 'none', glasses: 'none' }), [ready, setReady] = useState(false), [problem, setProblem] = useState(''), [quiet, setQuiet] = useState(false), [life, setLife] = useState(0)

  useEffect(() => {
    const canvas = document.createElement('canvas'), stop = new AbortController(), on = { signal: stop.signal }
    canvas.tabIndex = 0; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'A jelly to play with. Press Enter to make it hop.'); canvas.className = 'absolute inset-0 size-full outline-none'
    body.current!.append(canvas)
    const t = toy.current = new Toy(stage.current!, canvas, sparks.current!, setLook, p => { setProblem(p); setReady(true) })
    Object.assign(canvas, { toy: t }) // for the checks
    t.onsky = (x, y) => { const r = sun.current!.getBoundingClientRect(), hit = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2) < r.width * 0.55; if (hit) t.sleep(!t.night); return hit }
    let muted = false; try { muted = localStorage.getItem('jelly-quiet') === '1' } catch {}
    setQuiet(muted); t.sounds.mute(muted)
    const seen = new ResizeObserver(() => t.fit()); seen.observe(stage.current!)
    canvas.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); t.touch(); t.jelly?.hop(1) } }, on)
    // Tablets take the graphics card away from pages in the background. Start over when that happens.
    canvas.addEventListener('webglcontextlost', () => setTimeout(() => { if (!stop.signal.aborted) { setReady(false); setLife(n => n + 1) } }, 400), on)
    for (const e of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(e, () => t.touch(), { ...on, capture: true, passive: true })
    document.addEventListener('visibilitychange', () => { if (document.hidden) t.sounds.rest() }, on)
    // Nothing on this page scrolls, zooms or opens a menu.
    for (const e of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(e, q => q.preventDefault(), { ...on, passive: false })
    document.addEventListener('touchmove', q => q.preventDefault(), { ...on, passive: false })
    const root = document.documentElement; root.classList.add('playing')
    return () => { stop.abort(); seen.disconnect(); t.close(); toy.current = null; canvas.remove(); root.classList.remove('playing') }
  }, [life])

  const silence = () => { const q = !quiet; setQuiet(q); toy.current?.sounds.mute(q); try { localStorage.setItem('jelly-quiet', q ? '1' : '0') } catch {} }
  const [egg, setEgg] = useState(0), [puff, setPuff] = useState(0), [dressing, setDressing] = useState(false)
  useEffect(() => { toy.current?.settle() }, [dressing])
  const swap = () => { setDressing(d => !d); toy.current?.sounds.bubble() }
  const side = cn(slot, 'size-[calc(var(--slot)*1.18)] rounded-full transition-colors duration-700')
  return (
    <main ref={stage} className={cn('play fixed inset-0 overflow-hidden bg-background text-foreground select-none', dressing && 'dressing')} style={{ ...colours(look), colorScheme: look.night ? 'dark' : 'light' } as CSSProperties}>
      <h1 className="sr-only">Jelly playground</h1>
      <Sky night={look.night} sun={sun} />
      <div ref={body} className={cn('absolute inset-0 transition-opacity duration-300', !ready && 'opacity-0')} />
      <canvas ref={sparks} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
      {!ready && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[calc(var(--tray)+9%)] mx-auto size-20 animate-bounce rounded-[46%_46%_38%_38%] bg-jelly" />}
      {problem && <p role="alert" className="absolute inset-x-6 top-1/3 mx-auto max-w-sm rounded-2xl bg-card p-6 text-center">{problem}</p>}

      <button type="button" aria-label="Sound" aria-pressed={!quiet} onClick={silence} className="squish absolute top-[max(14px,env(safe-area-inset-top))] left-[max(14px,env(safe-area-inset-left))] grid size-12 cursor-pointer place-items-center rounded-full bg-card/60 outline-none focus-visible:outline-3 focus-visible:outline-ring">{quiet ? <VolumeXIcon className="size-5" /> : <Volume2Icon className="size-5" />}</button>
      <button type="button" className="sr-only" onClick={() => toy.current?.sleep(!toy.current.night)}>{look.night ? 'Wake the jelly' : 'Put the jelly to sleep'}</button>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-wrap-reverse items-start landscape:items-center justify-center gap-x-[calc(var(--gap)*2)] gap-y-(--gap) px-(--gap) pb-[max(calc(var(--gap)*1.3),env(safe-area-inset-bottom))] *:pointer-events-auto">
        <button type="button" aria-label="Hats and glasses" aria-pressed={dressing} className={cn(side, 'mb-(--gap) bg-card max-sm:order-2 max-sm:mr-auto')} onPointerDown={swap} onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) swap() }}>
          <img key={String(dressing)} src={picture(dressing ? 'strawberry' : 'wear-crown')} alt="" draggable={false} className={cn(candy, 'p-[14%] motion-safe:animate-[puff_.6s_var(--ease-boing)]')} />
        </button>
        <button type="button" aria-label="Blow bubbles" className={cn(side, 'mb-(--gap) bg-card max-sm:order-1 max-sm:mr-auto', dressing && 'landscape:hidden')} onPointerDown={() => { setPuff(n => n + 1); toy.current?.blow() }} onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) toy.current?.blow() }}>
          <span key={puff} className={cn('relative size-[74%]', puff && 'motion-safe:animate-[puff_.6s_var(--ease-boing)]')}><i className="soap absolute bottom-0 left-0 size-[66%]" /><i className="soap absolute top-0 right-0 size-[50%]" /><i className="soap absolute right-[8%] bottom-[6%] size-[27%]" /></span>
        </button>
        <Tray toy={toy} look={look} dressing={dressing} />
        <button type="button" aria-label="A new jelly" className={cn(side, 'mb-(--gap) bg-card max-sm:order-3', dressing && 'landscape:hidden')} onPointerDown={() => { setEgg(n => n + 1); toy.current?.fresh() }} onKeyDown={e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { setEgg(n => n + 1); toy.current?.fresh() } }}>
          <img key={egg} src={picture('egg')} alt="" draggable={false} className={cn(candy, 'p-[11%]', egg && 'motion-safe:animate-[hatch_.95s_ease-in-out]')} />
        </button>
      </div>
    </main>
  )
}
