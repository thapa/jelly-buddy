'use client'

import { memo, useEffect, useRef } from 'react'
import { RotateCcwIcon } from 'lucide-react'
import ElasticSlider from '@/components/react-bits/ElasticSlider'
import { Button } from '@/components/ui/button'
import { FIELDS, SHAPE_NAMES, START, WEAR_NAMES, type Character } from '@/lib/engine'
import { COLORS } from '@/lib/flavour'
import { cn } from '@/lib/utils'
import { studio, useStudio } from './store'

type Key = keyof Character
const NAMES: Record<string, string> = {
  ...SHAPE_NAMES, none: 'Nothing', glitter: 'Glitter', sprinkles: 'Sprinkles', glossy: 'Glossy', dots: 'Dots', tall: 'Tall', googly: 'Googly', sparkle: 'Sparkle', sleepy: 'Sleepy',
  smile: 'Smile', cat: 'Cat', grin: 'Grin', fang: 'Fang', tongue: 'Tongue', tiny: 'Tiny',
}

const nameOf = (field: Key, v: string) => WEAR_NAMES[field]?.[v] || NAMES[v]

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

const BODY = { tall: 1, wide: 1, deep: 1, hat: 'none', glasses: 'none' }, PLAIN = { ...BODY, face: 'on', faceSize: 1, faceX: 0, faceY: 0, eyeGap: 1, blush: 1 }
export const SKIN: Key[] = ['color', 'color2', 'blend']
/** Everything that changes how a logo looks in a picture. */
export const LOOK: Key[] = [...SKIN, 'shape', 'logo', 'inks', 'puff', 'eyes', 'mouth', 'face', 'faceSize', 'faceX', 'faceY']
export const LOGO_TILE = { ...BODY, shape: 'logo', fill: 'none' }
// One change per choice, made once, so the pictures know when nothing changed.
const changes = new Map<string, Record<string, unknown>>()
const changeFor = (key: Key, value: string) => { const id = key + value; if (!changes.has(id)) changes.set(id, { ...(key === 'hat' || key === 'glasses' ? { ...BODY, fill: 'none', [key + 'Color']: '' } : key === 'fill' ? { ...BODY, amount: 0.8 } : key === 'shape' ? { ...PLAIN, fill: 'none' } : PLAIN), [key]: value }); return changes.get(id)! }

export function Tiles({ tab, field, watch, close = false, named = false, className, after }: { tab: string; field: Key; watch: Key[]; close?: boolean; named?: boolean; className?: string; after?: () => void }) {
  const value = useStudio(s => s.now[field])
  return (
    <div className={cn('grid grid-cols-3 gap-2.5', className)}>
      {[...new Set(FIELDS[field].choices)].filter(v => v !== 'logo').map(v => (
        <button key={v} type="button" title={named ? undefined : nameOf(field, v)} aria-label={nameOf(field, v)} aria-pressed={v === value}
          onClick={() => { if (v === value) studio.jelly?.hop(0.6); else { if (field === 'shape') studio.shape(v); else studio.change({ [field]: v, ...(field === 'hat' || field === 'glasses' ? { [field + 'Color']: '' } : {}) }); after?.() } }}
          className={cn('squish group well relative grid cursor-pointer place-items-center overflow-hidden rounded-xl outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:after:shadow-[inset_0_0_0_3px_var(--foreground)]', close ? 'aspect-3/2' : named ? 'aspect-[.9]' : 'aspect-square')}>
          <Picture tab={tab} change={changeFor(field, v)} watch={watch} close={close} className={cn('absolute inset-0 size-full object-cover group-hover:scale-108', named && 'h-[calc(100%-22px)] object-contain')} />
          {named && <b className="absolute inset-x-0 bottom-2.5 text-center text-[13px] font-medium">{nameOf(field, v)}</b>}
        </button>
      ))}
    </div>
  )
}

const candy = 'block size-8 rounded-full shadow-[inset_0_-4px_6px_#0002,inset_0_5px_5px_#fff7] transition-[scale] duration-500 ease-boing group-hover:scale-112 group-aria-pressed:scale-118'
const well = 'squish group well relative grid aspect-square cursor-pointer place-items-center rounded-full outline-none aria-pressed:shadow-[inset_0_0_0_3px_var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring'
/** One color of your own choice. */
export const Pot = ({ label, value, shown = value, pressed, onChange }: { label: string; value: string; shown?: string; pressed?: boolean; onChange: (color: string) => void }) => (
  <label title={label} aria-pressed={pressed} className={well}>
    <i className={candy} style={{ background: shown }} />
    <input type="color" aria-label={label} value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
  </label>
)

export function Colors({ field, label }: { field: 'color' | 'color2' | 'hatColor' | 'glassesColor'; label: string }) {
  const value = useStudio(s => s.now[field]), own = !!value && !Object.values(COLORS).includes(value)
  return (
    <div role="group" aria-label={label} className="grid grid-cols-8 gap-1.5">
      {Object.entries(COLORS).map(([name, c]) => (
        <button key={c} type="button" title={name} aria-label={name} aria-pressed={c === value} className={well} onClick={() => { studio.change({ [field]: c }); studio.jolt() }}>
          <i className={candy} style={{ background: c }} />
        </button>
      ))}
      <Pot label="Your own color" pressed={own} value={value || '#ff2f5b'} shown={own ? value : 'conic-gradient(#ff3b5c,#ffb21f,#6fdc3c,#1fb6ff,#9a4dff,#ff3b5c)'} onChange={c => studio.change({ [field]: c }, field)} />
    </div>
  )
}

const percent = (v: number) => Math.round(v * 100) + '%'
export const signed = (v: number) => (v > 0.004 ? '+' : '') + Math.round(v * 100)
export const degrees = (v: number) => Math.round(v) + '°'
const TUBE = 'linear-gradient(180deg, color-mix(in srgb, var(--foreground) 20%, var(--muted)), var(--muted) 55%)'
const GEL = 'linear-gradient(180deg, color-mix(in srgb, var(--jelly), white 52%), var(--jelly) 42%, color-mix(in srgb, var(--jelly), black 14%))'

export function Slide({ field, label, text = percent, middle = false, within }: { field: Key; label: string; text?: (v: number) => string; middle?: boolean; within?: [number, number] }) {
  const f = FIELDS[field], [lo, hi] = within || [f.lo!, f.hi!], start = f.start as number, value = useStudio(s => s.now[field]) as number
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
