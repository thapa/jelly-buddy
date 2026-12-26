'use client'

import { useEffect, useRef, useState } from 'react'
import { FIELDS, SHAPE_NAMES, decode, encode, type Character } from '@/lib/engine'
import { copyText } from '@/lib/copy'
import { COLORS, tasteOf } from '@/lib/flavour'
import { jelly } from '@/lib/journey'
import { BASE, Slot, Stop, useJob } from './parts'

// The real studio in small: the same engine, the same text for a character, the same little photos.
const PLAIN = { tall: 1, wide: 1, deep: 1, faceSize: 1, faceX: 0, faceY: 0, eyeGap: 1, blush: 1, face: 'on', hat: 'none', glasses: 'none' }
const PAINTS: [string, string][] = [...Object.entries(COLORS).filter(([n]) => n !== 'Grape'), ['Lagoon', '#14c8d8'], ['Bubblegum', '#ff7ccf']]
const NATURES: Record<string, string> = { friendly: 'Friendly', calm: 'Calm', playful: 'Playful', shy: 'Shy' }
const EYES: Record<string, string> = { glossy: 'Glossy', dots: 'Dots', tall: 'Tall', googly: 'Googly', sparkle: 'Sparkle', sleepy: 'Sleepy' }
const list = (k: keyof Character) => [...new Set(FIELDS[k].choices)].filter(v => v !== 'logo')

function Photo({ look, change, close = false }: { look: Character; change: Partial<Character>; close?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), turn = useRef(0), sign = [look.color, look.color2, look.shape, look.eyes, look.mouth].join()
  useEffect(() => {
    const mine = ++turn.current; let wait: ReturnType<typeof setTimeout>
    const ask = () => {
      const j = jelly.handle?.jelly
      if (mine !== turn.current) return
      if (!j || jelly.here !== 'studio') { wait = setTimeout(ask, 260); return }
      j.jobs.push(() => {
        if (mine !== turn.current || !canvas.current) return
        if (!j.still({ ...look, ...PLAIN, fill: 'none', ...change }, 176, close, canvas.current)) return false
        canvas.current.style.opacity = '1'; canvas.current.previousElementSibling?.classList.add('is-done')
      })
    }
    wait = setTimeout(ask, 60); return () => clearTimeout(wait)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sign])
  // Until the engine has drawn it, or where it cannot, a picture made beforehand stands in.
  return <span className="tile__pic"><img src={`${BASE}/home/${close ? 'eyes-' + change.eyes : 'shape-' + change.shape}.webp`} alt="" width="176" height="176" loading="lazy" /><canvas ref={canvas} width={176} height={176} aria-hidden="true" /></span>
}

export function Maker() {
  const [now, setNow] = useState<Character>(() => decode('shape=flower&color=ffc91f')), [copied, setCopied] = useState(false), first = useRef(true)
  useJob('studio', () => ({ mood: 'idle' }))
  const text = encode(now).replace(/^v=1&?/, ''), link = `${BASE}/studio/#v=1&${text}`
  useEffect(() => { if (first.current) { first.current = false; return } jelly.refresh('studio') }, [text])
  const set = (change: Partial<Character>, cheer = false) => { setNow(n => ({ ...n, ...change })); if (cheer) jelly.react('happy', 1.2); jelly.hop(0.55) }
  const copy = async () => { if (await copyText(new URL(link, location.href).href)) { setCopied(true); jelly.react('wink', 1.6); setTimeout(() => setCopied(false), 1800) } }
  return (
    <Stop name="studio" look={text} mine={false} className="section" id="studio" aria-labelledby="studio-h">
      <div className="wrap">
        <div className="section-head head-row">
          <h2 id="studio-h">Design a character in the studio</h2>
          <p>Pick a shape, two colors, a face and a nature. The link holds the whole design, so there is no account and nothing to save.</p>
        </div>
        <div className="app-frame maker fill" data-ui="studio" role="group" aria-label="A small version of the studio">
          <div className="maker__bar">
            <span className="maker__name"><i aria-hidden="true" />{tasteOf(now.color)} {SHAPE_NAMES[now.shape].toLowerCase()}</span>
            <button type="button" className="tool" onClick={copy}><span aria-live="polite">{copied ? 'Link copied' : 'Copy link'}</span></button>
            <a className="tool tool--ink" href={link}>Open in studio</a>
          </div>
          <div className="maker__panel">
            <fieldset><legend>Shape</legend><div className="tiles">
              {list('shape').map(v => <button key={v} type="button" className="tile" aria-pressed={now.shape === v} onClick={() => set({ shape: v })}><Photo look={now} change={{ shape: v }} /><span>{SHAPE_NAMES[v]}</span></button>)}
            </div></fieldset>
            <div className="maker__paints">
              <fieldset><legend>Color</legend><div className="dots">
                {PAINTS.map(([n, c]) => <button key={c} type="button" className="dot" style={{ '--c': c } as React.CSSProperties} aria-label={n} aria-pressed={now.color === c} onClick={() => set({ color: c })} />)}
              </div></fieldset>
              <fieldset><legend>Second color</legend><div className="dots">
                <button type="button" className="dot dot--none" aria-label="No second color" aria-pressed={!now.color2} onClick={() => set({ color2: '' })} />
                {PAINTS.slice(0, 7).map(([n, c]) => <button key={c} type="button" className="dot" style={{ '--c': c } as React.CSSProperties} aria-label={n} aria-pressed={now.color2 === c} onClick={() => set({ color2: c })} />)}
              </div></fieldset>
            </div>
            <fieldset className="maker__eyes"><legend>Eyes</legend><div className="tiles tiles--six">
              {list('eyes').map(v => <button key={v} type="button" className="tile tile--face" aria-label={EYES[v]} aria-pressed={now.eyes === v} onClick={() => set({ eyes: v })}><Photo look={now} change={{ eyes: v }} close /></button>)}
            </div></fieldset>
          </div>
          <div className="maker__stage">
            <Slot className="maker__slot" say="The character you are making" />
            <div className="switch" role="group" aria-label="Nature">{list('nature').map(v => <button key={v} type="button" aria-pressed={now.nature === v} onClick={() => set({ nature: v })}>{NATURES[v]}</button>)}</div>
          </div>
        </div>
      </div>
    </Stop>
  )
}
