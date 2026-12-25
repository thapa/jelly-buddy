'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { CodeIcon, DownloadIcon, LinkIcon, MoonIcon, Redo2Icon, SparklesIcon, Undo2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { Install } from '@/components/code'
import ClickSpark, { type ClickSparkHandle } from '@/components/react-bits/ClickSpark'
import Dock from '@/components/react-bits/Dock'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { copyText } from '@/lib/copy'
import { SHAPE_NAMES, encode, makeJelly } from '@/lib/engine'
import { tasteOf } from '@/lib/flavour'
import { toPng } from '@/lib/png'
import { cn } from '@/lib/utils'
import { Picture, SKIN } from './controls'
import { Panel, openLogo } from './panel'
import { studio, useStudio } from './store'

const MOODS = [['idle', 'Idle'], ['happy', 'Happy'], ['wink', 'Wink'], ['wide', 'Surprised'], ['thinking', 'Thinking'], ['notify', 'Notify'], ['shy', 'Shy'], ['asleep', 'Asleep'], ['failed', 'Sad']] as const
const FACES = Object.fromEntries(MOODS.map(([k]) => [k, { mood: k, fill: 'none' }])), FACE_WATCH = [...SKIN, 'shape', 'eyes', 'mouth', 'faceSize', 'faceY', 'eyeGap', 'blush'] as const

function Tip({ text, children }: { text: string; children: React.ReactElement }) {
  return <Tooltip><TooltipTrigger render={children} /><TooltipContent side="bottom" sideOffset={8}>{text}</TooltipContent></Tooltip>
}

// What it says on the bag, in letters as wide as the stage.
function Label() {
  const taste = useStudio(s => tasteOf(s.now.color)), shape = useStudio(s => SHAPE_NAMES[s.now.shape])
  return (
    <p aria-live="polite" className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center pb-[25cqh] text-center font-heading leading-[.86] text-[color-mix(in_srgb,var(--background),var(--foreground)_11%)] select-none">
      {[taste, shape].map((word, i) => <span key={i} className="whitespace-nowrap" style={{ fontSize: `min(${Math.min(34, 168 / word.length).toFixed(1)}cqw, 37cqh)` }}>{word} </span>)}
    </p>
  )
}

function Moods() {
  const mood = useStudio(s => s.mood), [small, setSmall] = useState(false)
  useEffect(() => { const q = matchMedia('(max-width: 819px)'), f = () => setSmall(q.matches); f(); q.addEventListener('change', f); return () => q.removeEventListener('change', f) }, [])
  const items = useMemo(() => MOODS.map(([k, label]) => ({ label, active: k === mood, onClick: () => studio.mood(k), icon: <Picture change={FACES[k]} watch={FACE_WATCH as never} close size={120} className="size-full object-cover" /> })), [mood])
  return (
    <Dock items={items} label="Try a mood" baseItemSize={small ? 44 : 50} magnification={small ? 44 : 74} panelHeight={small ? 56 : 66} gap={small ? 5 : 8} distance={150} roundness={1} accentColor="var(--foreground)"
      style={{ '--dock-panel': 'var(--card)', '--dock-panel-edge': 'transparent', '--dock-panel-highlight': 'transparent', '--dock-panel-shadow': '0 0 #0000', '--dock-tile': 'var(--muted)', '--dock-tile-edge': 'transparent', '--dock-tile-highlight': 'transparent', '--dock-tile-shadow': 'inset 0 2px 5px #0002', '--dock-label': 'var(--primary)', '--dock-label-ink': 'var(--primary-foreground)', '--dock-dot': 'var(--foreground)', '--dock-ink': 'var(--foreground)' } as React.CSSProperties} />
  )
}

function Stage() {
  const box = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null), spark = useRef<ClickSparkHandle>(null), [life, setLife] = useState(0), [hint, setHint] = useState(true)
  const stage = useStudio(s => s.stage), problem = useStudio(s => s.problem), color = useStudio(s => s.now.color)
  useEffect(() => {
    const canvas = document.createElement('canvas'), stop = new AbortController(), on = { signal: stop.signal }
    canvas.tabIndex = 0; canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Your jelly character. Press Enter to make it hop.')
    canvas.className = 'absolute inset-0 size-full rounded-xl outline-none focus-visible:outline-3 focus-visible:-outline-offset-6 focus-visible:outline-ring'
    host.current!.append(canvas); studio.open()
    const place = () => {
      const r = box.current!.getBoundingClientRect(), high = box.current!.querySelector('header')!.getBoundingClientRect().bottom - r.top, low = r.height - (r.width < 700 ? 76 : 104)
      studio.jelly?.set({ shift: [0, 1 - (high + low + 24) / r.height], room: [1, Math.max(0.2, (low - high) / r.height)] })
    }
    const seen = new ResizeObserver(place); seen.observe(box.current!)
    makeJelly(canvas, { ...studio.now }).then(j => {
      if (stop.signal.aborted) return j.destroy()
      studio.meet(j); place()
      canvas.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); j.hop(1) } }, on)
      // A poke squeezes out a few drops.
      canvas.addEventListener('pointerdown', e => { setHint(false); if (j.grab) { const r = box.current!.getBoundingClientRect(); spark.current?.spark(e.clientX - r.left, e.clientY - r.top) } }, on)
      // Phones take the graphics card away from pages in the background. Start over when that happens.
      canvas.addEventListener('webglcontextlost', () => setTimeout(() => { if (!stop.signal.aborted) setLife(n => n + 1) }, 400), on)
    }).catch(e => { console.error(e); if (!stop.signal.aborted) studio.meet(null, String(e?.message).startsWith('This ') ? e.message : 'The jelly could not be drawn. Please reload the page.') })
    return () => { stop.abort(); seen.disconnect(); studio.jelly?.destroy(); studio.meet(null); canvas.remove() }
  }, [life])
  return (
    <main ref={box} className="@container-size relative min-h-0 min-w-0 overflow-hidden">
      <Label />
      <div ref={host} className="absolute inset-0" />
      <div className="pointer-events-none absolute inset-0"><ClickSpark ref={spark} shape="dot" sparkColor={[color, `color-mix(in srgb, ${color}, white 45%)`]} sparkCount={9} sparkSize={9} sparkRadius={74} sparkWidth={5} duration={620} gravity={0.9} randomness={0.9} /></div>
      <Bar />
      {stage === 'failed' ? <p role="alert" className="absolute inset-x-6 top-1/2 mx-auto max-w-sm -translate-y-1/2 rounded-2xl bg-card p-6 text-center">{problem}</p> : <>
        {hint && <p className="pointer-events-none absolute inset-x-0 bottom-[96px] text-center text-[15px] max-md:hidden">Poke it, pull it, or drag the empty space to spin it</p>}
        <Moods />
      </>}
    </main>
  )
}

function Bar() {
  const undo = useStudio(s => s.undo), redo = useStudio(s => s.redo), dark = useStudio(s => s.dark)
  return (
    <header className="absolute inset-x-0 top-0 flex items-center gap-1.5 p-3 md:gap-2 md:p-5">
      <Link href="/" className="mr-auto rounded-md font-heading text-2xl leading-none md:text-[28px]">Jelly Lab</Link>
      <Tip text="Undo"><Button variant="card" size="icon" aria-label="Undo" disabled={!undo} onClick={() => studio.step(-1)}><Undo2Icon /></Button></Tip>
      <Tip text="Redo"><Button variant="card" size="icon" aria-label="Redo" disabled={!redo} onClick={() => studio.step(1)}><Redo2Icon /></Button></Tip>
      <Tip text="Dark background"><Button variant={dark ? 'default' : 'card'} size="icon" aria-label="Dark background" aria-pressed={dark} onClick={() => studio.dark(!dark)}><MoonIcon /></Button></Tip>
      <Button variant="card" aria-label="Surprise me" className="max-lg:size-11 max-lg:px-0" onClick={() => studio.surprise()}><SparklesIcon /><span className="max-lg:hidden">Surprise me</span></Button>
    </header>
  )
}

function Take() {
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false), now = useStudio(s => s.now)
  const link = async () => { toast((await copyText(location.href.split('#')[0] + '#' + encode(studio.now))) ? 'Link copied. It opens this exact jelly.' : 'Could not copy. The link is in the address bar.') }
  const save = () => {
    const j = studio.jelly; if (!j) return
    setBusy(true)
    j.jobs.unshift(() => { toPng(j.picture(2048)).then(blob => {
      setBusy(false); if (!blob) return toast('Could not save the picture. Please try again.')
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `jelly-${studio.now.shape}.png`; a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast(`Saved as ${a.download}`)
    }) })
  }
  return (
    <div className="grid grid-cols-[1.25fr_1fr_1fr] gap-2 border-t p-4 max-md:p-3 max-md:pb-[max(12px,env(safe-area-inset-bottom))]">
      <Button className="px-2" onClick={() => { studio.jelly?.release(); setOpen(true) }}><CodeIcon />Get code</Button>
      <Button variant="secondary" className="px-2" onClick={link}><LinkIcon />Link</Button>
      <Button variant="secondary" className="px-2" disabled={busy} onClick={save}><DownloadIcon />PNG</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent><div className="grid gap-2"><DialogTitle>Put it on your website</DialogTitle><DialogDescription>The code carries this exact character.</DialogDescription></div>{open && <Install who={now} />}</DialogContent>
      </Dialog>
    </div>
  )
}

// A logo can be dropped anywhere on the page.
function DropZone() {
  const [over, setOver] = useState(false)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>; const stop = new AbortController(), on = { signal: stop.signal }, files = (e: DragEvent) => e.dataTransfer?.types.includes('Files')
    addEventListener('dragover', e => { if (!files(e)) return; e.preventDefault(); setOver(true); clearTimeout(timer); timer = setTimeout(() => setOver(false), 250) }, on)
    addEventListener('drop', e => { if (!files(e)) return; e.preventDefault(); setOver(false); if (!document.querySelector('[role=dialog]')) openLogo(e.dataTransfer!.files[0]) }, on)
    return () => { stop.abort(); clearTimeout(timer) }
  }, [])
  return <div aria-hidden className={cn('pointer-events-none fixed inset-0 z-40 grid place-items-center bg-background/80 transition-opacity duration-200', over ? 'opacity-100' : 'opacity-0')}><p className={cn('rounded-2xl bg-primary px-10 py-7 font-heading text-3xl text-primary-foreground transition-[scale] duration-500 ease-boing', !over && 'scale-80')}>Drop your logo here</p></div>
}

export function Studio() {
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || document.querySelector('[role=dialog]')) return
      const k = e.key.toLowerCase(); if (k !== 'z' && k !== 'y') return
      e.preventDefault(); studio.step(k === 'y' || e.shiftKey ? 1 : -1)
    }, link = () => studio.followLink()
    addEventListener('keydown', keys); addEventListener('hashchange', link)
    return () => { removeEventListener('keydown', keys); removeEventListener('hashchange', link) }
  }, [])
  return (
    <TooltipProvider>
      <div className="fixed inset-0 grid grid-cols-[minmax(0,1fr)_400px] bg-background transition-colors duration-300 max-md:portrait:grid-cols-1 max-md:portrait:grid-rows-[minmax(0,1fr)_minmax(320px,47dvh)] max-lg:grid-cols-[minmax(0,1fr)_350px]">
        <Stage />
        <aside aria-label="Customize" className="m-3 ml-0 flex min-h-0 flex-col overflow-hidden rounded-2xl bg-card max-md:portrait:m-0 max-md:portrait:rounded-b-none">
          <Panel className="flex-1" /><Take />
        </aside>
        <DropZone />
      </div>
    </TooltipProvider>
  )
}
