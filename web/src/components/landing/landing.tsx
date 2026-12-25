'use client'

import { useContext, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { PlusIcon } from 'lucide-react'
import { Install } from '@/components/code'
import LogoLoop, { type LogoItem } from '@/components/react-bits/LogoLoop'
import RotatingText, { type RotatingTextRef } from '@/components/react-bits/RotatingText'
import { Button, buttonVariants } from '@/components/ui/button'
import { HOME, decode, encode, type Character } from '@/lib/engine'
import { interrupt, jelly, startJourney, story } from '@/lib/journey'
import { softLetters, type Letters } from '@/lib/letters'
import { options } from '@/lib/snippets'
import { cn } from '@/lib/utils'
import { WALL } from '@/lib/wall'
import { Chat, Login, Shop } from './demos'
import { Band, Own, Say, SeeCode, Slot, Title, Wide, useJob } from './parts'

const BASE = process.env.NEXT_PUBLIC_BASE || '', GITHUB = `https://github.com/${HOME}`
const LOOK = {
  hero: 'color=ff2f5b', moods: 'shape=flower&color=ffc91f', login: 'shape=kitty&color=1fa2ff&mouth=cat', chat: 'shape=cloud&color=9448ff', shop: 'shape=star&color=ff7a1a&fill=sprinkles',
  lost: 'shape=droplet&color=35c948', wall: 'color=ff5fb7', install: 'shape=heart&color=ff5a7d&eyes=sparkle', night: 'shape=cloud&color=5b6cff',
}

/** Letters that give way when something lands on them. */
function useLetters() {
  const word = useRef<HTMLElement>(null), letters = useRef<Letters>(null)
  useEffect(() => { const l = letters.current = softLetters([...word.current!.querySelectorAll<HTMLElement>('[data-letter]')]); return () => l.destroy() }, [])
  return { word, hit: (i: number, power: number) => letters.current?.hit(i, power) }
}
const Letter = ({ children, className }: { children: React.ReactNode; className?: string }) => <span data-letter className={cn('relative inline-block origin-[50%_93.6%] cursor-pointer touch-manipulation will-change-transform', className)}>{children}</span>

function StudioLink({ children, className, size = 'lg', variant }: { children: React.ReactNode; className?: string; size?: 'lg' | 'default' | 'sm'; variant?: 'default' | 'outline' | 'card' }) {
  const own = useContext(Own)
  return <Link href={`/studio${own ? '#' + encode(own) : ''}`} className={cn(buttonVariants({ size, variant }), className)}>{children}</Link>
}

function Hero() {
  const { word, hit } = useLetters()
  useJob('hero', () => ({ mood: 'idle', enter: () => hit(1, 2.2), land: power => hit(1, Math.min(3.4, power * 0.8)) }))
  return (
    <Band name="hero" look={LOOK.hero} className="flex min-h-svh flex-col overflow-hidden">
      <header className="relative z-30 flex items-center gap-2 px-5 py-4 md:px-8 md:py-6">
        <Link href="/" className="mr-auto font-heading text-2xl leading-none md:text-[28px]">Jelly Lab</Link>
        <a href={GITHUB} className={cn(buttonVariants({ variant: 'ghost' }), 'max-sm:hidden')}>GitHub</a>
        <StudioLink size="default" variant="card">Studio</StudioLink>
      </header>
      {/* Everything is measured in the size of the big word: --s */}
      <div className="flex flex-1 flex-col justify-center px-4 pb-10 [--s:min(62svh,calc((100vw-32px)/1.84))] md:px-8 md:[--s:min(66svh,calc((100vw-64px)/1.84))] lg:justify-end lg:pb-[calc(var(--s)*.155+22px)]">
        <h1 className="relative w-full text-[length:var(--s)] leading-none" aria-label="Put a little jelly on your website.">
          <span aria-hidden className="block text-[.29em] leading-none max-lg:mb-[.62em] lg:absolute lg:top-[-.82em] lg:left-[5.2em] lg:text-[.165em]">Put a little</span>
          <span aria-hidden ref={word} className="block w-max whitespace-nowrap select-none">
            <Letter>j</Letter><Letter>e<Slot className="pointer-events-none absolute bottom-[.572em] left-1/2 h-[.5em] w-[.66em] -translate-x-1/2 lg:w-[.6em]" /></Letter><Letter>l</Letter><Letter>l</Letter><Letter>y</Letter>
          </span>
          <span aria-hidden className="absolute left-[.285em] text-[.125em] whitespace-nowrap max-lg:bottom-[-1.18em] max-lg:left-[2.25em] lg:top-[7.68em] lg:left-[2.25em]">on your website.</span>
        </h1>
        <div className="mt-[calc(var(--s)*.155+34px)] grid max-w-[480px] gap-6 lg:absolute lg:top-[calc(100%-var(--s)*1.155+var(--s)*.02)] lg:left-[calc(32px+var(--s)*1.33)] lg:mt-0 lg:w-[calc(100%-var(--s)*1.33-64px)] wide:top-auto wide:bottom-[calc(var(--s)*.22+22px)] wide:left-[calc(32px+var(--s)*1.93)] wide:w-[calc(100%-var(--s)*1.93-64px)] wide:max-w-[560px] wide:gap-8">
          <p className="text-lg leading-normal wide:text-[clamp(18px,1.45vw,28px)]">A soft 3D character that watches the mouse, wobbles when you poke it and reacts to what people do. Free, one line of code.</p>
          <div className="flex flex-wrap gap-2.5"><StudioLink>Make your own</StudioLink><a href="#get" className={buttonVariants({ size: 'lg', variant: 'outline' })}>Get the code</a></div>
        </div>
      </div>
    </Band>
  )
}

const MOODS = ['happy', 'surprised', 'thinking', 'wink', 'notify', 'shy', 'sad', 'asleep', 'idle'], FEELS = ['happy', 'surprised', 'thinking', 'cheeky', 'excited', 'shy', 'sorry', 'asleep', 'at ease']
function Moods() {
  const words = useRef<RotatingTextRef>(null), [on, setOn] = useState(0), chosen = useRef(-1)
  const feel = (i: number) => { setOn(i); words.current?.jumpTo(i); jelly.mood = MOODS[i] }
  useJob('moods', () => ({
    mood: 'happy',
    enter: story(async alive => { if (chosen.current >= 0) return feel(chosen.current); for (let i = 0; ; i = (i + 1) % MOODS.length) { feel(i); await alive(2500) } }),
  }))
  return (
    <Band name="moods" look={LOOK.moods} turn className="crimp py-24 md:py-32">
      <Wide className="grid items-center gap-12 md:grid-cols-[1.15fr_1fr]">
        <div className="grid gap-7">
          <Title>Right now<br />it feels<br /><RotatingText ref={words} texts={FEELS} auto={false} effect="drop" staggerDuration={0.022} splitBy="characters" highlight highlightColor="var(--primary)" mainClassName="overflow-hidden rounded-[.34em] px-[.26em] pt-[.08em] pb-[.2em] -ml-[.06em] mt-[.12em] text-primary-foreground" /></Title>
          <Say>Nine moods. Your page picks one, the jelly does the acting.</Say>
          <div role="group" aria-label="Pick a mood" className="flex max-w-[520px] flex-wrap gap-2">
            {FEELS.map((f, i) => <Button key={f} size="sm" variant={on === i ? 'default' : 'card'} aria-pressed={on === i} onClick={() => { interrupt(); chosen.current = i; feel(i) }}>{f}</Button>)}
          </div>
        </div>
        <div className="grid place-items-center pt-10"><Slot className="h-[clamp(220px,30vw,380px)] w-[clamp(200px,28vw,360px)]" /></div>
      </Wide>
    </Band>
  )
}

function FourOhFour() {
  const { word, hit } = useLetters()
  useJob('lost', () => ({ mood: 'sad', enter: () => { hit(0, 0.7); hit(1, 0.7) }, land: power => { hit(0, power * 0.4); hit(1, power * 0.4) } }))
  return (
    <div ref={word as React.RefObject<HTMLDivElement>} aria-hidden className="flex items-end justify-center font-heading text-[length:min(44vw,58svh,520px)] leading-none select-none"><Letter>4</Letter><Slot className="mb-[.06em] h-[.6em] w-[.6em]" /><Letter>4</Letter></div>
  )
}
function Lost() {
  return (
    <Band name="lost" look={LOOK.lost} className="crimp overflow-x-clip pt-16 pb-24">
      <Wide>
        <FourOhFour />
        <div className="mt-6 grid items-end gap-6 md:grid-cols-[1.3fr_1fr]">
          <Title>It feels bad about lost pages</Title>
          <div className="grid justify-items-start gap-6"><Say>Put it on your 404 page instead of an apology.</Say><SeeCode job="lost" look={LOOK.lost} /></div>
        </div>
      </Wide>
    </Band>
  )
}

const picture = (i: number) => `${BASE}/wall/${i}.webp`
const wall: LogoItem[] = WALL.map(([name, look], i) => ({ src: picture(i), alt: `${name}, open in the studio`, title: name, href: `${BASE}/studio/#v=1&${look}`, width: 240, height: 240 }))
const ROWS = [wall.filter((_, i) => i % 2 === 0), wall.filter((_, i) => i % 2 === 1)]
function Wall() {
  return (
    <Band look={LOOK.wall} dark className="crimp overflow-x-clip py-24 md:py-32">
      <Wide className="mb-14 grid items-end gap-6 md:grid-cols-[1.3fr_1fr]">
        <Title>No two have to be alike</Title>
        <div className="grid justify-items-start gap-6"><Say>Eight shapes, any two colors, glitter, sprinkles, thirty-six faces and four natures. Pick one to open it, or start your own.</Say><StudioLink>Open the studio</StudioLink></div>
      </Wide>
      {ROWS.map((row, i) => <LogoLoop key={i} logos={row} speed={i ? 38 : 46} direction={i ? 'right' : 'left'} logoHeight={190} gap={26} pauseOnHover scaleOnHover intro={false} ariaLabel="Ready-made characters" className="mb-3" />)}
    </Band>
  )
}

function Get() {
  const own = useContext(Own), who: Character = own || decode(LOOK.install)
  useJob('get', () => ({ mood: 'idle', enter: story(async alive => { await alive(200); jelly.react('happy', 1.8) }) }))
  return (
    <Band name="get" id="get" look={LOOK.install} turn className="crimp scroll-mt-0 py-24 md:py-32">
      <Wide className="grid items-center gap-12 lg:grid-cols-[1fr_1.15fr]">
        <div className="grid justify-items-start gap-6">
          <Title>Put it on your site</Title>
          <Say>Paste it where the jelly should stand. It rests when nobody can see it, and it never gets in the way of scrolling or clicking.</Say>
          <StudioLink variant="outline" size="default">{own ? 'Change this one' : 'Make your own first'}</StudioLink>
        </div>
        <div className="min-w-0">
        <Slot className="relative z-10 mr-10 -mb-1 ml-auto h-[180px] w-[180px]" />
        <div className="rounded-2xl bg-card p-5 md:p-8">
          <Install who={who} onCopy={() => { jelly.react('happy', 1.6); jelly.hop(0.9) }} />
          <details className="group mt-6 border-t pt-2">
            <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg py-3 text-lg font-medium outline-none focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">Everything you can change<PlusIcon className="transition-transform duration-500 ease-boing group-open:rotate-45" /></summary>
            <dl className="grid gap-x-5 gap-y-4 pt-2 text-[15px] sm:grid-cols-[auto_1fr]">
              {options.map(([name, what, values]) => <div key={name} className="contents"><dt className="font-mono text-sm leading-6">{name}</dt><dd>{what}<span className="block text-sm text-muted-foreground">{values}</span></dd></div>)}
            </dl>
          </details>
        </div>
        </div>
      </Wide>
    </Band>
  )
}

function Night() {
  const own = useContext(Own)
  const { word, hit } = useLetters()
  useJob('night', () => ({ mood: 'asleep', enter: () => { hit(3, 1.6); hit(4, 1.6) } }))
  return (
    <Band name="night" look={LOOK.night} dark className="crimp overflow-x-clip pt-28">
      <Wide className="grid justify-items-center text-center">
        <Slot className="relative z-10 -mb-[clamp(6px,1.4vw,18px)] h-[clamp(140px,17vw,220px)] w-[clamp(170px,20vw,260px)]" />
        <p ref={word as React.RefObject<HTMLParagraphElement>} aria-label="Good night" className="font-heading text-[clamp(64px,15.5vw,230px)] leading-[.8] whitespace-nowrap select-none">{[...'Good night'].map((c, i) => c === ' ' ? ' ' : <Letter key={i}>{c}</Letter>)}</p>
      </Wide>
      <Wide className="mt-14 flex flex-wrap items-center gap-x-7 gap-y-3 pb-10 text-muted-foreground">
        <span className="mr-auto max-sm:w-full">Free to use, also for your clients.</span>
        <Link href={`/studio${own ? '#' + encode(own) : ''}`} className="underline-offset-4 hover:underline">Studio</Link><a href={GITHUB} className="underline-offset-4 hover:underline">GitHub</a><a href={`${GITHUB}/blob/main/LICENSE`} className="underline-offset-4 hover:underline">License</a>
      </Wide>
    </Band>
  )
}

const Job = ({ name, look, turn, flip, title, say, code, children }: { name: string; look: string; turn?: boolean; flip?: boolean; title: string; say: string; code: string; children: React.ReactNode }) => (
  <Band name={name} look={look} turn={turn} className="crimp py-24 md:py-32">
    <Wide className="grid items-center gap-12 md:grid-cols-2 lg:gap-24">
      <div className={cn('grid justify-items-start gap-7', flip && 'md:order-2')}><Title>{title}</Title><Say>{say}</Say><SeeCode job={code} look={look} /></div>
      <div className="mx-auto w-full max-w-[480px]">{children}</div>
    </Wide>
  </Band>
)

const Traveller = ({ host }: { host: React.RefObject<HTMLDivElement | null> }) => <div ref={host} role="img" aria-label="A jelly character. It moves along as you scroll." className="pointer-events-none !absolute top-0 left-0 z-20 transition-opacity" />

/** The page for addresses that lead nowhere. It does what it says on the landing page. */
export function LostPage() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => { const trip = startJourney(host.current!, null); return () => trip.destroy() }, [])
  return (
    <div className="relative overflow-x-clip">
      <Traveller host={host} />
      <Band name="lost" look={LOOK.lost} className="grid min-h-svh content-center overflow-x-clip py-16">
        <Wide>
          <h1 className="sr-only">404: this page does not exist</h1>
          <FourOhFour />
          <div className="mt-6 grid items-end gap-6 md:grid-cols-[1.3fr_1fr]">
            <Title>This page does not exist</Title>
            <div className="flex flex-wrap gap-2.5"><Link href="/" className={buttonVariants({ size: 'lg' })}>Back to the start</Link><StudioLink variant="outline">Open the studio</StudioLink></div>
          </div>
        </Wide>
      </Band>
    </div>
  )
}

export function Landing() {
  const host = useRef<HTMLDivElement>(null), [own, setOwn] = useState<Character | null>(null), [ready, setReady] = useState(false)
  // Opened with a link from the studio, the whole page is about that character.
  useEffect(() => {
    const read = () => { if (/^#v=1/.test(location.hash)) setOwn(decode(location.hash)) }
    read(); setReady(true); addEventListener('hashchange', read); return () => removeEventListener('hashchange', read)
  }, [])
  useEffect(() => { if (!ready) return; const trip = startJourney(host.current!, own); return () => trip.destroy() }, [ready, own])
  return (
    <Own.Provider value={own}>
      <div className="relative overflow-x-clip">
        <Traveller host={host} />
        <main>
          <Hero />
          <Moods />
          <Job name="login" look={LOOK.login} flip code="login" title="It never looks at your password" say="It reads along while you type your email, and shuts its eyes for the rest. Get it wrong and it droops.">
            <Slot className="relative z-10 mr-8 -mb-1 ml-auto h-[170px] w-[180px]" /><Login />
          </Job>
          <Job name="chat" look={LOOK.chat} turn code="chat" title="It thinks while your bot thinks" say="Change its mood when the question goes out, and again when the answer comes in.">
            <Slot className="relative z-10 -mb-1 ml-8 h-[150px] w-[200px]" /><Chat />
          </Job>
          <Job name="shop" look={LOOK.shop} flip code="cart" title="It naps until somebody buys" say="Asleep in an empty cart, awake when something lands in it, and very pleased when the order goes through."><Shop /></Job>
          <Lost />
          <Wall />
          <Get />
        </main>
        <footer><Night /></footer>
      </div>
    </Own.Provider>
  )
}
