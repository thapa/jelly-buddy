'use client'

import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { interrupt, jelly, story, type Alive } from '@/lib/journey'
import { cn } from '@/lib/utils'
import { Slot, useJob } from './parts'

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const CARD = 'rounded-2xl bg-card p-6 text-card-foreground md:p-8'
const FIELD = 'well h-13 w-full rounded-full px-5 text-base outline-none placeholder:text-muted-foreground/70 focus:outline-2 focus:outline-ring data-[on]:outline-2 data-[on]:outline-ring'
const REST = 'A demo. Nothing is sent. The password is jelly.'

export function Login() {
  const form = useRef<HTMLFormElement>(null), done = useRef(false), [note, setNote] = useState(REST)
  const part = () => { const f = form.current!; return { f, email: f.elements.namedItem('email') as HTMLInputElement, password: f.elements.namedItem('password') as HTMLInputElement } }
  const type = async (input: HTMLInputElement, text: string, alive: Alive) => {
    input.dataset.on = ''
    try { for (let i = 1; i <= text.length; i++) { input.value = text.slice(0, i); if (input.name === 'email') jelly.look(input); await alive(95) } } finally { delete input.dataset.on }
  }
  useJob('login', () => ({
    mood: 'idle',
    enter: story(async alive => {
      if (done.current || still()) return
      const { f, email, password } = part()
      await alive(700); await type(email, 'momo@jelly.example', alive)
      await alive(350); jelly.mood = 'shy'; await alive(250); await type(password, 'gummy', alive)
      await alive(500); jelly.mood = 'idle'; done.current = true; f.requestSubmit()
    }),
  }))
  // The moment somebody touches the form, it is theirs.
  const mine = () => { if (!done.current) { done.current = true; const { f, email } = part(); if (email.value.startsWith('momo')) f.reset() } interrupt() }
  return (
    <form ref={form} autoComplete="off" className={cn(CARD, 'grid gap-4')}
      onFocus={e => { if (e.target instanceof HTMLInputElement) { mine(); jelly.mood = e.target.name === 'password' ? 'shy' : 'idle'; if (e.target.name === 'email') jelly.look(e.target) } }}
      onBlur={() => { jelly.mood = 'idle' }}
      onInput={e => { done.current = true; interrupt(); setNote(REST); if ((e.target as HTMLInputElement).name === 'email') jelly.look(e.target as Element) }}
      onSubmit={e => {
        e.preventDefault(); jelly.mood = 'idle'
        if (part().password.value.trim().toLowerCase() === 'jelly') { setNote('Welcome back.'); jelly.react('happy', 2.4); jelly.hop(1) } else { setNote('That is not it. The password is jelly.'); jelly.react('sad', 2.6) }
      }}>
      <label className="grid gap-2 font-medium">Email<input name="email" type="email" autoComplete="off" placeholder="you@example.com" data-1p-ignore data-lpignore="true" className={FIELD} /></label>
      <label className="grid gap-2 font-medium">Password<input name="password" type="password" autoComplete="new-password" data-1p-ignore data-lpignore="true" className={FIELD} /></label>
      <Button type="submit" size="lg" className="mt-1">Log in</Button>
      <p aria-live="polite" className="text-center text-sm text-muted-foreground">{note}</p>
    </form>
  )
}

const ANSWERS: Record<string, string> = {
  'Where is my order?': 'It left the warehouse this morning. You should have it on Thursday.',
  'Can I return these?': 'Yes, within 30 days. I can make you a label right now.',
  'Do you ship to Nepal?': 'We do. It takes about nine days.',
}
export function Chat() {
  const [log, setLog] = useState<{ id: number; who: 'me' | 'bot'; text: string }[]>([{ id: 0, who: 'bot', text: 'Hi! Ask me anything.' }]), [busy, setBusy] = useState(false), done = useRef(false), id = useRef(1)
  const say = (who: 'me' | 'bot', text: string) => { const n = id.current++; setLog(l => [...l, { id: n, who, text }].slice(-4)) }
  const ask = async (q: string) => {
    done.current = true; setBusy(true); let told = false
    await story(async alive => {
      say('me', q); jelly.mood = 'thinking'; await alive(2400)
      told = true; say('bot', ANSWERS[q]); jelly.mood = 'idle'; jelly.react('notify', 2.2)
    })()
    if (!told) say('bot', ANSWERS[q])
    setBusy(false)
  }
  useJob('chat', () => ({ mood: 'idle', enter: story(async alive => { if (done.current) return; await alive(900); ask('Where is my order?') }) }))
  return (
    <div className={cn(CARD, 'grid gap-5')}>
      <div aria-live="polite" className="flex min-h-[272px] flex-col justify-end gap-2.5">
        {log.map(m => <p key={m.id} className={cn('max-w-[82%] animate-in rounded-[22px] px-5 py-3 duration-500 ease-boing zoom-in-75', m.who === 'me' ? 'origin-bottom-right self-end rounded-br-md bg-primary text-primary-foreground' : 'well origin-bottom-left self-start rounded-bl-md')}>{m.text}</p>)}
        {busy && <p aria-label="Thinking" className="well flex gap-1.5 self-start rounded-[22px] rounded-bl-md px-5 py-4">{[0, 1, 2].map(i => <i key={i} className="size-2 animate-bounce rounded-full bg-foreground/60" style={{ animationDelay: `${i * 0.13}s` }} />)}</p>}
      </div>
      <div className="flex flex-wrap gap-2">{Object.keys(ANSWERS).map(q => <Button key={q} variant="secondary" size="sm" disabled={busy} onClick={() => ask(q)}>{q}</Button>)}</div>
    </div>
  )
}

const GOODS = [['Sour cola bottles', 4], ['Peach rings', 3.5]] as const
const money = (n: number) => '$' + n.toFixed(2)
export function Shop() {
  const [count, setCount] = useState(0), [thanks, setThanks] = useState(false), touched = useRef(false), now = useRef(0)
  const fill = (n: number) => { now.current = n; setCount(n) }
  const add = () => { if (now.current >= GOODS.length) return jelly.react('happy', 1.5); fill(now.current + 1); jelly.mood = 'idle'; jelly.react('happy', 1.8); jelly.hop(0.8) }
  const place = story(async alive => {
    setThanks(true)
    try { jelly.react('wink', 3); jelly.hop(1.4); await alive(3400) } finally { setThanks(false); fill(0); if (jelly.here === 'shop') jelly.mood = 'asleep' }
  })
  useJob('shop', () => ({ mood: 'asleep', enter: story(async alive => { if (now.current) { jelly.mood = 'idle'; return } if (touched.current || still()) return; await alive(2600); add() }) }))
  const mine = () => { touched.current = true; interrupt() }
  return (
    <div className={cn(CARD, 'grid gap-5')}>
      <h3 className="text-3xl leading-none">{thanks ? 'Thank you!' : 'Your cart'}</h3>
      <div className="well relative grid h-60 place-items-center rounded-xl"><Slot className="mt-5 h-32 w-36" /></div>
      <ul className="grid min-h-[88px] content-start gap-2">
        {count === 0 && <li className="grid h-[88px] place-items-center text-muted-foreground">Nothing in here yet.</li>}
        {GOODS.slice(0, count).map(([name, price]) => <li key={name} className="flex h-10 animate-in items-center justify-between text-lg duration-500 ease-boing slide-in-from-top-4 fade-in"><span>{name}</span><span className="tabular-nums">{money(price)}</span></li>)}
      </ul>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" size="lg" className="px-3 text-base" disabled={thanks} onClick={() => { mine(); add() }}>Add gummies</Button>
        <Button size="lg" className="px-3 text-base" disabled={!count || thanks} onClick={() => { mine(); place() }}>{count ? `Pay ${money(GOODS.slice(0, count).reduce((n, g) => n + g[1], 0))}` : 'Pay'}</Button>
      </div>
      <p className="text-center text-sm text-muted-foreground">A demo shop. No money moves.</p>
    </div>
  )
}
