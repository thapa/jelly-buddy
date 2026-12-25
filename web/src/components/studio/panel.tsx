'use client'

import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { COLORS } from '@/lib/flavour'
import { cn } from '@/lib/utils'
import { Colors, Reset, SKIN, Slide, Tiles, degrees, signed } from './controls'
import { studio, useStudio } from './store'

const NATURES: Record<string, [string, string]> = {
  friendly: ['Friendly', 'Looks at you and loves a good squish'],
  calm: ['Calm', 'Slow and quiet. Closes its eyes when you stroke it'],
  playful: ['Playful', 'Follows your mouse and can’t sit still'],
  shy: ['Shy', 'Hides when you come close, then peeks'],
}
const awake = () => { studio.mood('idle'); studio.jolt(1) }

function Group({ title, side, children }: { title: string; side?: React.ReactNode; children?: React.ReactNode }) {
  return <section className="grid gap-3"><div className="flex min-h-7 items-center justify-between"><h2 className="text-xl leading-none">{title}</h2>{side}</div>{children}</section>
}
function SecondColor() {
  const on = useStudio(s => !!s.now.color2)
  const flip = () => { const list = Object.values(COLORS), i = list.indexOf(studio.now.color); studio.change({ color2: studio.now.color2 ? '' : list[(i + 3) % list.length] }); studio.jolt() }
  return <Group title="Second color" side={<Switch checked={on} onCheckedChange={flip} aria-label="Second color" />}>{on && <><Colors field="color2" label="Second color" /><Slide field="blend" label="Where they meet" /></>}</Group>
}
function Amount() { return useStudio(s => s.now.fill) === 'none' ? null : <Slide field="amount" label="Amount" /> }
function Natures() {
  const nature = useStudio(s => s.now.nature)
  return Object.entries(NATURES).map(([k, [name, text]]) => (
    <button key={k} type="button" aria-pressed={nature === k} onClick={() => { studio.change({ nature: k }); studio.mood('idle'); studio.jelly?.hop(k === 'calm' || k === 'shy' ? 0.2 : 0.7) }}
      className="squish well grid cursor-pointer gap-1 rounded-xl px-5 py-4 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:bg-primary aria-pressed:text-primary-foreground">
      <strong className="font-heading text-lg leading-tight font-normal">{name}</strong><span className="text-sm opacity-75">{text}</span>
    </button>
  ))
}

const TABS = [['shape', 'Shape'], ['color', 'Color'], ['face', 'Face'], ['feel', 'Feel'], ['nature', 'Nature']] as const
export function Panel({ className }: { className?: string }) {
  const tab = useStudio(s => s.tab), page = 'no-scrollbar grid min-h-0 flex-1 content-start gap-7 overflow-y-auto overscroll-contain px-5 pt-5 pb-8 text-[15px] [&[hidden]]:hidden'
  return (
    <Tabs value={tab} onValueChange={v => studio.tab(v as string)} className={cn('flex min-h-0 flex-col gap-0', className)}>
      <div className="px-4 pt-4 max-md:pt-3"><TabsList aria-label="What to change" className="w-full">{TABS.map(([k, name]) => <TabsTrigger key={k} value={k} className="px-2">{name}</TabsTrigger>)}</TabsList></div>
      <TabsContent value="shape" keepMounted className={page}>
        <Tiles tab="shape" field="shape" watch={[...SKIN, 'eyes', 'mouth']} className="grid-cols-4" />
        <Group title="Size"><Slide field="tall" label="Height" /><Slide field="wide" label="Width" /><Slide field="deep" label="Depth" /><Slide field="size" label="Overall size" /></Group>
        <Reset fields={['tall', 'wide', 'deep', 'size']} />
      </TabsContent>
      <TabsContent value="color" keepMounted className={page}>
        <Group title="Main color"><Colors field="color" label="Main color" /></Group>
        <SecondColor />
        <Group title="Inside"><Tiles tab="color" field="fill" named watch={[...SKIN, 'shape', 'eyes', 'mouth']} /><Amount /></Group>
      </TabsContent>
      <TabsContent value="face" keepMounted className={page}>
        <Group title="Eyes"><Tiles tab="face" field="eyes" close watch={[...SKIN, 'shape', 'mouth']} after={awake} /></Group>
        <Group title="Mouth"><Tiles tab="face" field="mouth" close watch={[...SKIN, 'shape', 'eyes']} after={awake} /></Group>
        <Group title="Placement"><Slide field="faceSize" label="Face size" /><Slide field="faceY" label="Face height" text={signed} middle /><Slide field="eyeGap" label="Eye spacing" /><Slide field="blush" label="Blush" /></Group>
        <Reset fields={['faceSize', 'faceY', 'eyeGap', 'blush']} />
      </TabsContent>
      <TabsContent value="feel" keepMounted className={page}>
        <Group title="Touch"><Slide field="softness" label="Softness" /><Slide field="wobble" label="Wobble" /></Group>
        <Group title="Look"><Slide field="clear" label="See-through" /><Slide field="gloss" label="Shine" /><Slide field="bubbles" label="Air bubbles" /><Slide field="light" label="Light angle" text={degrees} middle /></Group>
        <Reset fields={['softness', 'wobble', 'clear', 'gloss', 'bubbles', 'light']} />
      </TabsContent>
      <TabsContent value="nature" keepMounted className={cn(page, 'gap-2.5')}><h2 className="pb-1 text-xl leading-none">How it acts around you</h2><Natures /></TabsContent>
    </Tabs>
  )
}
