'use client'

import { memo, useEffect, useRef } from 'react'
import { RotateCcwIcon } from 'lucide-react'
import ElasticSlider from '@/components/react-bits/ElasticSlider'
import { Button } from '@/components/ui/button'
import { FIELDS, SHAPE_NAMES, START, type Character } from '@/lib/engine'
import { COLORS } from '@/lib/flavour'
import { cn } from '@/lib/utils'
import { studio, useStudio } from './store'

type Key = keyof Character
const NAMES: Record<string, string> = {
  ...SHAPE_NAMES, none: 'Nothing', glitter: 'Glitter', sprinkles: 'Sprinkles', glossy: 'Glossy', dots: 'Dots', tall: 'Tall', googly: 'Googly', sparkle: 'Sparkle', sleepy: 'Sleepy',
  smile: 'Smile', cat: 'Cat', grin: 'Grin', fang: 'Fang', tongue: 'Tongue', tiny: 'Tiny',
}

/** A small photo of the character, taken between two frames once somebody can see it. */
export const Picture = memo(function Picture({ tab, change, watch, close = false, size = 160, className }: { tab?: string; change: Record<string, unknown>; watch: Key[]; close?: boolean; size?: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null), done = useRef(''), turn = useRef(0)
  const sign = useStudio(s => watch.map(k => s.now[k]).join() + s.dark), open = useStudio(s => s.stage === 'ready' && (!tab || s.tab === tab))
  useEffect(() => {
    if (!open || done.current === sign) return
    const wait = setTimeout(() => {
      const mine = ++turn.current
      studio.jelly?.jobs.push(() => {
        if (mine !== turn.current || !canvas.current || !studio.jelly) return
        if (!studio.jelly.still(change, size, close, canvas.current)) return false
        done.current = sign; canvas.current.style.opacity = '1'; canvas.current.style.scale = '1'
      })
    }, 90)
    return () => clearTimeout(wait)
  }, [open, sign, change, close, size])
  return <canvas ref={canvas} width={size} height={size} aria-hidden style={{ opacity: 0, scale: 0.7 }} className={cn('transition-[opacity,scale] duration-500 ease-boing', className)} />
})

const PLAIN = { tall: 1, wide: 1, deep: 1, faceSize: 1, faceY: 0, eyeGap: 1, blush: 1 }
export const SKIN: Key[] = ['color', 'color2', 'blend']
// One change per choice, made once, so the pictures know when nothing changed.
const changes = new Map<string, Record<string, unknown>>()
const changeFor = (key: Key, value: string) => { const id = key + value; if (!changes.has(id)) changes.set(id, { ...PLAIN, ...(key === 'shape' ? { fill: 'none' } : key === 'fill' ? { amount: 0.8 } : {}), [key]: value }); return changes.get(id)! }

export function Tiles({ tab, field, watch, close = false, named = false, className, after }: { tab: string; field: Key; watch: Key[]; close?: boolean; named?: boolean; className?: string; after?: () => void }) {
  const value = useStudio(s => s.now[field])
  return (
    <div className={cn('grid grid-cols-3 gap-2.5', className)}>
      {[...new Set(FIELDS[field].choices)].map(v => (
        <button key={v} type="button" title={named ? undefined : NAMES[v]} aria-label={NAMES[v]} aria-pressed={v === value}
          onClick={() => { if (v === value) studio.jelly?.hop(0.6); else { studio.change({ [field]: v }); after?.() } }}
          className={cn('squish group well relative grid cursor-pointer place-items-center overflow-hidden rounded-xl outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:after:shadow-[inset_0_0_0_3px_var(--foreground)]', close ? 'aspect-3/2' : named ? 'aspect-[.9]' : 'aspect-square')}>
          <Picture tab={tab} change={changeFor(field, v)} watch={watch} close={close} className={cn('absolute inset-0 size-full object-cover group-hover:scale-108', named && 'h-[calc(100%-22px)] object-contain')} />
          {named && <b className="absolute inset-x-0 bottom-2.5 text-center text-[13px] font-medium">{NAMES[v]}</b>}
        </button>
      ))}
    </div>
  )
}

export function Colors({ field, label }: { field: 'color' | 'color2'; label: string }) {
  const value = useStudio(s => s.now[field]), own = !!value && !Object.values(COLORS).includes(value)
  const candy = 'block size-8 rounded-full shadow-[inset_0_-4px_6px_#0002,inset_0_5px_5px_#fff7] transition-[scale] duration-500 ease-boing group-hover:scale-112 group-aria-pressed:scale-118'
  const well = 'squish group well relative grid aspect-square cursor-pointer place-items-center rounded-full outline-none aria-pressed:shadow-[inset_0_0_0_3px_var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring'
  return (
    <div role="group" aria-label={label} className="grid grid-cols-8 gap-1.5">
      {Object.entries(COLORS).map(([name, c]) => (
        <button key={c} type="button" title={name} aria-label={name} aria-pressed={c === value} className={well} onClick={() => { studio.change({ [field]: c }); studio.jolt() }}>
          <i className={candy} style={{ background: c }} />
        </button>
      ))}
      <label title="Your own color" aria-pressed={own} className={well}>
        <i className={candy} style={{ background: own ? value : 'conic-gradient(#ff3b5c,#ffb21f,#6fdc3c,#1fb6ff,#9a4dff,#ff3b5c)' }} />
        <input type="color" aria-label="Your own color" value={value || '#ff2f5b'} onChange={e => studio.change({ [field]: e.target.value }, field)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
      </label>
    </div>
  )
}

const percent = (v: number) => Math.round(v * 100) + '%'
export const signed = (v: number) => (v > 0.004 ? '+' : '') + Math.round(v * 100)
export const degrees = (v: number) => Math.round(v) + '°'
const TUBE = 'linear-gradient(180deg, color-mix(in srgb, var(--foreground) 20%, var(--muted)), var(--muted) 55%)'
const GEL = 'linear-gradient(180deg, color-mix(in srgb, var(--jelly), white 52%), var(--jelly) 42%, color-mix(in srgb, var(--jelly), black 14%))'

export function Slide({ field, label, text = percent, middle = false }: { field: Key; label: string; text?: (v: number) => string; middle?: boolean }) {
  const f = FIELDS[field], lo = f.lo!, hi = f.hi!, start = f.start as number, value = useStudio(s => s.now[field]) as number
  return (
    <div>
      <div className="flex justify-between text-[15px]"><span>{label}</span><span className="text-muted-foreground tabular-nums">{text(value)}</span></div>
      <ElasticSlider className="!w-full px-2" ariaLabel={label} value={value} startingValue={lo} maxValue={hi} isStepped stepSize={(hi - lo) / 100} fillFrom={middle ? start : undefined}
        // Coming back near the starting point, it settles right on it.
        onChange={v => studio.change({ [field]: studio.now[field] !== start && Math.abs(v - start) < (hi - lo) * 0.015 ? start : v }, field)}
        formatValue={text} valuePosition="none" thickness={12} activeThickness={16} maxStretch={26} bounce={0.6} restOpacity={1} thumb thumbColor="var(--foreground)" trackColor={TUBE} rangeColor={GEL} fillContentColor="transparent" />
    </div>
  )
}

export function Reset({ fields }: { fields: Key[] }) {
  const same = useStudio(s => fields.every(k => s.now[k] === START[k]))
  return same ? null : <Button variant="secondary" size="sm" className="w-full" onClick={() => studio.change(Object.fromEntries(fields.map(k => [k, START[k]])))}><RotateCcwIcon />Reset sliders</Button>
}
