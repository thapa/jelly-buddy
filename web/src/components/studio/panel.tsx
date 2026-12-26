'use client'

import { ImageUpIcon, TriangleAlertIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { COLORS } from '@/lib/flavour'
import { cn } from '@/lib/utils'
import { Colors, LOGO_TILE, LOOK, Picture, Pot, Reset, SKIN, Slide, Tiles, degrees, signed } from './controls'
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

export const openLogo = async (file?: File | null, keep = false) => { if (file === undefined) return; const problem = await studio.logo(file, keep); if (problem) toast(problem) }
const FileInput = () => <input type="file" aria-label="Choose your logo" accept="image/svg+xml,image/png,image/jpeg,image/webp" className="absolute inset-0 size-full cursor-pointer opacity-0 file:cursor-pointer" onChange={e => { openLogo(e.target.files?.[0]); e.target.value = '' }} />
function Logo() {
  const logo = useStudio(s => s.now.logo), on = useStudio(s => s.now.shape === 'logo'), reading = useStudio(s => s.reading), art = studio.art(logo)
  const ring = 'outline-none has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring'
  if (!logo) return (
    <label className={cn('squish well relative flex cursor-pointer items-center gap-4 rounded-xl px-5 py-4', ring)}>
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><ImageUpIcon className="size-[22px]" /></span>
      <span className="grid gap-1"><strong className="font-heading text-lg leading-tight font-normal">{reading ? 'Setting your logo' : 'Your logo as jelly'}</strong><span className="text-sm text-muted-foreground">SVG, PNG or JPG. The file stays on your device.</span></span>
      <FileInput />
    </label>
  )
  return (
    <section className="grid gap-4">
      <div className="flex items-center gap-4">
        <button type="button" aria-label="Your logo" aria-pressed={on} onClick={() => { if (on) studio.jelly?.hop(0.6); else studio.shape('logo') }}
          className="squish group well relative size-[88px] shrink-0 cursor-pointer overflow-hidden rounded-xl outline-none after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring aria-pressed:after:shadow-[inset_0_0_0_3px_var(--foreground)]">
          <Picture tab="shape" change={LOGO_TILE} watch={LOOK} className="absolute inset-0 size-full object-cover group-hover:scale-108" />
        </button>
        <div className="grid justify-items-start gap-2.5"><h2 className="text-xl leading-none">Your logo</h2>
          <Button variant="secondary" size="sm" nativeButton={false} disabled={reading} render={<label className={cn('relative overflow-hidden', ring)} />}><ImageUpIcon />{reading ? 'Reading' : 'Change logo'}<FileInput /></Button>
        </div>
      </div>
      {on && <Slide field="puff" label="Thickness" />}
      {on && art?.solid && <div className="flex min-h-7 items-center justify-between"><span>Remove background</span><Switch checked={!art.keep} disabled={reading} onCheckedChange={v => openLogo(null, !v)} aria-label="Remove background" /></div>}
      {on && art?.thin && <p className="flex gap-2.5 text-sm text-muted-foreground"><TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />Some parts of this logo are very fine. Add thickness, or use a simpler version without small text.</p>}
    </section>
  )
}
function LogoColors() {
  const inks = useStudio(s => (s.now.shape === 'logo' ? s.now.inks : '')), first = useStudio(s => { const l = s.now.shape === 'logo' ? studio.art(s.now.logo)?.look : null; return !!l && (l.color !== s.now.color || l.color2 !== s.now.color2 || l.inks !== s.now.inks) })
  if (!inks && !first) return null
  const list = inks ? inks.split('-') : [], art = studio.art(studio.now.logo)?.look
  return (
    <Group title="Logo colors" side={first && <Button variant="secondary" size="sm" onClick={() => studio.change({ color: art!.color, color2: art!.color2, inks: art!.inks, blend: art!.blend })}>Original colors</Button>}>
      {!!list.length && <div className="grid grid-cols-8 gap-1.5">{list.map((c, i) => <Pot key={i} label={`Logo color ${i + 2}`} value={'#' + c} onChange={v => studio.change({ inks: list.map((o, k) => (k === i ? v.slice(1) : o)).join('-') }, 'ink' + i)} />)}</div>}
    </Group>
  )
}
function Placement() {
  const logo = useStudio(s => s.now.shape === 'logo'), on = useStudio(s => s.now.face === 'on'), far: [number, number] = logo ? [-0.9, 0.9] : [-0.25, 0.25]
  if (!on) return null
  return <>
    <Group title="Eyes"><Tiles tab="face" field="eyes" close watch={[...SKIN, 'shape', 'mouth']} after={awake} /></Group>
    <Group title="Mouth"><Tiles tab="face" field="mouth" close watch={[...SKIN, 'shape', 'eyes']} after={awake} /></Group>
    <Group title="Placement"><Slide field="faceSize" label="Face size" within={logo ? undefined : [0.7, 1.35]} /><Slide field="faceY" label="Face height" text={signed} middle within={far} /><Slide field="faceX" label="Side to side" text={signed} middle within={far} /><Slide field="eyeGap" label="Eye spacing" /><Slide field="blush" label="Blush" /></Group>
    <Reset fields={['faceSize', 'faceY', 'faceX', 'eyeGap', 'blush']} />
  </>
}
function FaceSwitch() {
  const on = useStudio(s => s.now.face === 'on')
  return <Group title="Face" side={<Switch checked={on} onCheckedChange={v => { studio.change({ face: v ? 'on' : 'off' }); studio.jolt(1) }} aria-label="Face" />} />
}
function SecondColor() {
  const on = useStudio(s => !!s.now.color2)
  const flip = () => { const list = Object.values(COLORS), i = list.indexOf(studio.now.color); studio.change({ color2: studio.now.color2 ? '' : list[(i + 3) % list.length] }); studio.jolt() }
  return <Group title="Second color" side={<Switch checked={on} onCheckedChange={flip} aria-label="Second color" />}>{on && <><Colors field="color2" label="Second color" /><Slide field="blend" label="Where they meet" /></>}</Group>
}
// It comes in its own color; another one can be picked, and taken back.
function Wear({ field, title }: { field: 'hat' | 'glasses'; title: string }) {
  const on = useStudio(s => s.now[field] !== 'none'), dye = field === 'hat' ? 'hatColor' : 'glassesColor', dyed = useStudio(s => !!s.now[dye])
  return <>
    <Group title={title}><Tiles tab="wear" field={field} close={field === 'glasses'} watch={LOOK} /></Group>
    {on && <Group title={title + ' color'} side={dyed && <Button variant="secondary" size="sm" onClick={() => studio.change({ [dye]: '' })}>Original color</Button>}><Colors field={dye} label={title + ' color'} /></Group>}
  </>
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

const TABS = [['shape', 'Shape'], ['color', 'Color'], ['face', 'Face'], ['wear', 'Wear'], ['feel', 'Feel'], ['nature', 'Nature']] as const
export function Panel({ className }: { className?: string }) {
  const tab = useStudio(s => s.tab), page = 'no-scrollbar grid min-h-0 flex-1 content-start gap-7 overflow-y-auto overscroll-contain px-5 pt-5 pb-8 text-[15px] [&[hidden]]:hidden'
  return (
    <Tabs value={tab} onValueChange={v => studio.tab(v as string)} className={cn('flex min-h-0 flex-col gap-0', className)}>
      <div className="px-4 pt-4 max-md:pt-3"><TabsList aria-label="What to change" className="w-full">{TABS.map(([k, name]) => <TabsTrigger key={k} value={k} className="px-2">{name}</TabsTrigger>)}</TabsList></div>
      <TabsContent value="shape" keepMounted className={page}>
        <Logo />
        <Tiles tab="shape" field="shape" watch={[...SKIN, 'eyes', 'mouth']} className="grid-cols-4" />
        <Group title="Size"><Slide field="tall" label="Height" /><Slide field="wide" label="Width" /><Slide field="deep" label="Depth" /><Slide field="size" label="Overall size" /></Group>
        <Reset fields={['tall', 'wide', 'deep', 'size']} />
      </TabsContent>
      <TabsContent value="color" keepMounted className={page}>
        <Group title="Main color"><Colors field="color" label="Main color" /></Group>
        <LogoColors />
        <SecondColor />
        <Group title="Inside"><Tiles tab="color" field="fill" named watch={LOOK} /><Amount /></Group>
      </TabsContent>
      <TabsContent value="face" keepMounted className={page}>
        <FaceSwitch />
        <Placement />
      </TabsContent>
      <TabsContent value="wear" keepMounted className={page}>
        <Wear field="hat" title="Hat" />
        <Wear field="glasses" title="Glasses" />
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
