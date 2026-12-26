'use client'

import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { decode, encode, type Character } from '@/lib/engine'
import { copyText } from '@/lib/copy'
import { tint } from '@/lib/flavour'
import { addJob, type Job } from '@/lib/journey'

export const BASE = process.env.NEXT_PUBLIC_BASE || ''
/** The character somebody brought along from the studio, if any. It then plays every part. */
export const Own = createContext<Character | null>(null)
export const useStudioLink = (look?: string) => { const own = useContext(Own); return `${BASE}/studio/${look ? '#v=1&' + look : own ? '#' + encode(own) : ''}` }

/** A section the travelling jelly stops at. `ground` is what it stands in front of; without one, its own pale tint. */
export function Stop({ name, look, ground, dark = false, mine = true, as: Tag = 'section', children, style, ...rest }: { as?: 'section' | 'footer'; name: string; look: string; ground?: string; dark?: boolean; mine?: boolean } & React.ComponentProps<'section'>) {
  const own = useContext(Own), color = (mine && own ? own : decode(look)).color, pale = tint(color, dark)
  return <Tag data-stop={name} data-look={look} data-bg={ground || pale} data-dark={dark ? 1 : 0} data-own={mine ? undefined : 'no'} style={{ '--tint': pale, '--jelly': color, ...style } as React.CSSProperties} {...rest}>{children}</Tag>
}
/** The place where the jelly stands: as wide as the jelly, with its feet on the lower edge. */
export const Slot = ({ className = '', say }: { className?: string; say?: string }) => <i data-slot-for-jelly {...(say ? { role: 'img', 'aria-label': say } : { 'aria-hidden': true })} className={`slot ${className}`} />

export function useJob(name: string, make: () => Job) {
  const first = useRef(make)
  useEffect(() => addJob(name, first.current()), [name])
}

// Comments a little quieter, text in quotes a little brighter. That is all code needs here.
const paint = (code: string) => code.split(/((?:^|(?<=\s))\/\/ .*|"[^"\n]*"|'[^'\n]*')/gm).map((part, i) => i % 2 ? <span key={i} className={part.startsWith('//') ? 'code__note' : 'code__text'}>{part}</span> : part)

export function Code({ code, onCopy, label = 'Copy code' }: { code: string; onCopy?: () => void; label?: string }) {
  const [state, setState] = useState<'' | 'ok' | 'no'>(''), pre = useRef<HTMLPreElement>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const painted = useMemo(() => paint(code), [code])
  const copy = async () => {
    const ok = await copyText(code, pre.current?.parentElement || undefined)
    // Where copying is blocked, the code is left selected for the keyboard.
    if (!ok && pre.current) getSelection()?.selectAllChildren(pre.current)
    setState(ok ? 'ok' : 'no'); clearTimeout(timer.current); timer.current = setTimeout(() => setState(''), 2000); if (ok) onCopy?.()
  }
  return (
    <div className={code.includes('\n') ? 'code' : 'code code--line'} data-ui="code">
      <pre ref={pre} tabIndex={0} aria-label="Code">{painted}</pre>
      <button type="button" className="code__copy" onClick={copy}>
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{state === 'ok' ? <path d="m3 8.5 3.2 3.2L13 4.8" /> : <><rect x="5.5" y="5.5" width="8" height="8" rx="1.8" /><path d="M10.5 3.2v-.1A1.6 1.6 0 0 0 9 2.5H4.1a1.6 1.6 0 0 0-1.6 1.6V9a1.6 1.6 0 0 0 .7 1.4" /></>}</svg>
        <span aria-live="polite">{state === 'ok' ? 'Copied' : state === 'no' ? 'Selected, copy it' : label}</span>
      </button>
    </div>
  )
}
export const Arrow = () => <svg className="m-arrow" viewBox="0 0 12 12" aria-hidden="true"><path className="m-arrow__stem" d="M1 6h8" /><path className="m-arrow__head" d="M4.5 2.5 8 6l-3.5 3.5" /></svg>

/** Tabs that are worked with the arrow keys, as screen readers expect. */
export function TabList({ label, id, names, on, pick }: { label: string; id: string; names: string[]; on: number; pick: (i: number) => void }) {
  const row = useRef<HTMLDivElement>(null)
  const go = (i: number) => { const n = (i + names.length) % names.length; pick(n); row.current?.querySelectorAll<HTMLElement>('[role=tab]')[n]?.focus() }
  return (
    <div ref={row} className="tabs" role="tablist" aria-label={label} onKeyDown={e => { const step = { ArrowRight: on + 1, ArrowDown: on + 1, ArrowLeft: on - 1, ArrowUp: on - 1, Home: 0, End: names.length - 1 }[e.key]; if (step !== undefined) { e.preventDefault(); go(step) } }}>
      {names.map((n, i) => <button key={n} type="button" role="tab" id={`${id}-tab-${i}`} aria-controls={`${id}-panel`} aria-selected={on === i} tabIndex={on === i ? 0 : -1} className="tab" onClick={() => pick(i)}>{n}</button>)}
    </div>
  )
}
