'use client'

import { useEffect, useRef, useState } from 'react'
import { interrupt, jelly, story, type Alive } from '@/lib/journey'
import { Code, Slot, Stop, TabList, useJob } from './parts'

const still = () => jelly.rest

const REST = 'The password is jelly. Nothing is sent.'
function Login() {
  const form = useRef<HTMLFormElement>(null), done = useRef(false), [note, setNote] = useState(REST)
  const part = () => { const f = form.current!; return { f, email: f.elements.namedItem('email') as HTMLInputElement, password: f.elements.namedItem('password') as HTMLInputElement } }
  const type = async (input: HTMLInputElement, text: string, alive: Alive) => {
    input.dataset.on = ''
    try { for (let i = 1; i <= text.length; i++) { input.value = text.slice(0, i); if (input.name === 'email') jelly.look(input); await alive(85) } } finally { delete input.dataset.on }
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
    <form ref={form} autoComplete="off" noValidate className="demo__card demo__form"
      onFocus={e => { if (e.target instanceof HTMLInputElement) { mine(); jelly.mood = e.target.name === 'password' ? 'shy' : 'idle'; if (e.target.name === 'email') jelly.look(e.target) } }}
      onBlur={() => { jelly.mood = 'idle' }}
      onInput={e => { done.current = true; interrupt(); setNote(REST); if ((e.target as HTMLInputElement).name === 'email') jelly.look(e.target as Element) }}
      onSubmit={e => {
        e.preventDefault(); jelly.mood = 'idle'
        if (part().password.value.trim().toLowerCase() === 'jelly') { setNote('Welcome back.'); jelly.react('happy', 2.4); jelly.hop(1) } else { setNote('Wrong password. Try jelly.'); jelly.react('sad', 2.6) }
      }}>
      <label htmlFor="d-email">Email<input id="d-email" name="email" type="email" autoComplete="off" data-1p-ignore data-lpignore="true" /></label>
      <label htmlFor="d-password">Password<input id="d-password" name="password" type="password" autoComplete="new-password" data-1p-ignore data-lpignore="true" /></label>
      <button type="submit" className="demo__go">Log in</button>
      <p aria-live="polite" className="demo__note">{note}</p>
    </form>
  )
}

const ANSWERS: Record<string, string> = {
  'Where is my order?': 'It left the warehouse this morning. You should have it on Thursday.',
  'Can I return these?': 'Yes, within 30 days. I can make you a label right now.',
  'Do you ship to Nepal?': 'We do. It takes about nine days.',
}
function Chat() {
  const [log, setLog] = useState<{ id: number; who: 'me' | 'bot'; text: string }[]>([{ id: 0, who: 'bot', text: 'Hi! Ask me anything.' }]), [busy, setBusy] = useState(false), done = useRef(false), id = useRef(1)
  const say = (who: 'me' | 'bot', text: string) => { const n = id.current++; setLog(l => [...l, { id: n, who, text }].slice(-3)) }
  const ask = async (q: string) => {
    done.current = true; setBusy(true); let told = false
    await story(async alive => {
      say('me', q); jelly.mood = 'thinking'; await alive(2200)
      told = true; say('bot', ANSWERS[q]); jelly.mood = 'idle'; jelly.react('notify', 2.2)
    })()
    if (!told) say('bot', ANSWERS[q])
    setBusy(false)
  }
  useJob('chat', () => ({ mood: 'idle', enter: story(async alive => { if (done.current) return; await alive(700); ask('Where is my order?') }) }))
  return (
    <div className="demo__card demo__chat">
      <div aria-live="polite" className="demo__log">
        {log.map(m => <p key={m.id} data-who={m.who}>{m.text}</p>)}
        {busy && <p data-who="bot" className="demo__dots" aria-label="Thinking"><i /><i /><i /></p>}
      </div>
      <div className="demo__asks">{Object.keys(ANSWERS).map(q => <button key={q} type="button" disabled={busy} onClick={() => ask(q)}>{q}</button>)}</div>
    </div>
  )
}

const GOODS = [['Sour cola bottles', 4], ['Peach rings', 3.5]] as const
const money = (n: number) => '$' + n.toFixed(2)
function Shop() {
  const [count, setCount] = useState(0), [thanks, setThanks] = useState(false), touched = useRef(false), now = useRef(0)
  const fill = (n: number) => { now.current = n; setCount(n) }
  const add = () => { if (now.current >= GOODS.length) return jelly.react('happy', 1.5); fill(now.current + 1); jelly.mood = 'idle'; jelly.react('happy', 1.8); jelly.hop(0.8) }
  const place = story(async alive => {
    setThanks(true)
    try { jelly.react('wink', 3); jelly.hop(1.4); await alive(3400) } finally { setThanks(false); fill(0); if (jelly.here === 'shop') jelly.mood = 'asleep' }
  })
  useJob('shop', () => ({ mood: 'asleep', enter: story(async alive => { if (now.current) { jelly.mood = 'idle'; return } if (touched.current || still()) return; await alive(2000); add() }) }))
  const mine = () => { touched.current = true; interrupt() }
  return (
    <div className="demo__card demo__shop">
      <p className="demo__title">{thanks ? 'Thank you!' : 'Your cart'}</p>
      <ul>
        {count === 0 && <li className="demo__none">Nothing in here yet</li>}
        {GOODS.slice(0, count).map(([name, price]) => <li key={name}><span>{name}</span><span>{money(price)}</span></li>)}
      </ul>
      <div className="demo__pay">
        <button type="button" className="demo__soft" disabled={thanks} onClick={() => { mine(); add() }}>Add gummies</button>
        <button type="button" className="demo__go" disabled={!count || thanks} onClick={() => { mine(); place() }}>{count ? `Pay ${money(GOODS.slice(0, count).reduce((n, g) => n + g[1], 0))}` : 'Pay'}</button>
      </div>
    </div>
  )
}

const Lost = () => { useJob('lost', () => ({ mood: 'sad' })); return <div className="demo__lost" aria-hidden="true"><span>4</span><Slot className="demo__zero" /><span>4</span></div> }

const EVENTS = [
  { job: 'login', tab: 'Watch a login', look: 'shape=kitty&color=1fa2ff&mouth=cat', say: 'It reads along while the email is typed and shuts its eyes for the password. A wrong password makes it droop.',
    code: `email.oninput = () => jelly.look(email)\npassword.onfocus = () => jelly.mood = 'shy'\npassword.onblur = () => jelly.mood = 'idle'\nonWrongPassword(() => jelly.react('sad'))` },
  { job: 'chat', tab: 'Answer a question', look: 'shape=cloud&color=2fd9a8', say: 'Set its mood to thinking while your chat bot works. It perks up when the answer arrives.',
    code: `jelly.mood = 'thinking'\nconst answer = await yourBot(question)\njelly.mood = 'idle'\njelly.react('notify')` },
  { job: 'shop', tab: 'Take an order', look: 'shape=star&color=ff8420&fill=sprinkles', say: 'Asleep over an empty cart, awake when something lands in it, and very pleased when the order goes through.',
    code: `cart.onchange = () => {\n  jelly.mood = cart.items.length ? 'idle' : 'asleep'\n}\nonOrder(() => jelly.react('wink', 3))` },
  { job: 'lost', tab: 'Catch a lost page', look: 'shape=droplet&color=ff6f5e', say: 'It stands in for the zero on your 404 page and looks sorry about it.',
    code: `<h1 aria-label="404">\n  4<jelly-buddy shape="droplet"\n     color="#ff6f5e" mood="sad"></jelly-buddy>4\n</h1>` },
]

export function Events() {
  const [on, setOn] = useState(0), first = useRef(true), e = EVENTS[on]
  useEffect(() => { if (first.current) { first.current = false; return } jelly.restage(EVENTS[on].job) }, [on])
  return (
    <Stop name={e.job} look={e.look} className="section" id="events" aria-labelledby="events-h">
      <div className="wrap">
        <div className="grid fill events">
          <div className="span-5 events__words">
            <h2 id="events-h">Reacts to events on your page</h2>
            <TabList id="events" label="Where the jelly works" names={EVENTS.map(x => x.tab)} on={on} pick={setOn} />
            <div role="tabpanel" id="events-panel" aria-labelledby={`events-tab-${on}`} className="events__panel">
              <p className="events__say">{e.say}</p>
              <Code key={e.job} code={e.code} onCopy={() => jelly.react('happy', 1.4)} />
            </div>
          </div>
          <div className="span-6 start-7 demo" data-ui="demo" data-show={e.job}>
            {[<Login key="login" />, <Chat key="chat" />, <Shop key="shop" />, <Lost key="lost" />].map((d, i) => (
              <div key={i} className="demo__scene" hidden={on !== i}>{i < 3 && <Slot className="demo__slot" say="A jelly that reacts to the example" />}{d}</div>
            ))}
          </div>
        </div>
      </div>
    </Stop>
  )
}
