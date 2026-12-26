'use client'

import { useEffect, useRef, useState } from 'react'
import { HOME, decode, type Character } from '@/lib/engine'
import { interrupt, jelly, startJourney, story } from '@/lib/journey'
import { guides } from '@/lib/snippets'
import { WALL } from '@/lib/wall'
import { Events } from './events'
import { Maker } from './maker'
import { Arrow, BASE, Code, Own, Slot, Stop, TabList, useJob, useStudioLink } from './parts'

const GITHUB = `https://github.com/${HOME}`
const CROWN = 'shape=logo&logo=f94UTQj7Egv3KeHu1fHr7fv3svj7~I0UYJERmKaIAKlHr1aHr1lIA3SUR&inks=ffc21a&color=ff8a00'
const PLACES: [string, string][] = [['Studio', 'studio'], ['Events', 'events'], ['Characters', 'gallery'], ['Install', 'install'], ['Questions', 'questions']]

const Logo = () => <a className="nav__logo" href="#top" aria-label="Jelly Lab"><img src={`${BASE}/icon.png`} alt="" width="30" height="30" /><span>Jelly Lab</span></a>
/** Stops everything that moves by itself. The jelly still looks at the pointer and can be poked. */
function Rest() {
  const [rest, setRest] = useState(false)
  useEffect(() => setRest(jelly.rest), [])
  const say = rest ? 'Play motion' : 'Pause motion'
  return <button type="button" className="nav__rest" aria-label={say} title={say} onClick={() => { jelly.rest = !rest; setRest(!rest) }}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="currentColor">{rest ? <path d="M4.5 2.6v10.8L13 8z" /> : <path d="M4 3h2.6v10H4zM9.4 3H12v10H9.4z" />}</svg></button>
}
function Nav() {
  const [at, setAt] = useState('')
  useEffect(() => {
    const watch = new IntersectionObserver(all => all.forEach(e => { if (e.isIntersecting) setAt(e.target.id) }), { rootMargin: '-45% 0px -50% 0px' })
    document.querySelectorAll('main > section, footer').forEach(s => watch.observe(s)); return () => watch.disconnect()
  }, [])
  const [open, setOpen] = useState(false), studio = useStudioLink()
  useEffect(() => { if (!open) return; const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }; document.documentElement.style.overflow = 'hidden'; addEventListener('keydown', key); return () => { document.documentElement.style.overflow = ''; removeEventListener('keydown', key) } }, [open])
  return (
    <header className={`nav nav--centre${open ? ' is-open' : ''}`}>
      <div className="wrap nav__bar">
        <a className="skip-link" href="#top">Skip to content</a>
        <Logo />
        <nav className="nav__links" aria-label="Main" onClick={() => setOpen(false)}>{PLACES.map(([name, id]) => <div key={id} className="nav__item"><a className="nav__link" href={'#' + id} aria-current={at === id ? 'true' : undefined}>{name}</a></div>)}</nav>
        <div className="nav__actions"><Rest /><a className="btn btn--primary" href={studio}>Try the studio</a></div>
        <button className="nav__toggle" type="button" aria-expanded={open} aria-label="Menu" onClick={() => setOpen(o => !o)}><svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d={open ? 'M4 4l10 10M14 4 4 14' : 'M2 5h14M2 13h14'} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg></button>
      </div>
    </header>
  )
}

const CREW: [string, string, string, number, number][] = [['drop', 'Green droplet', 'shape=droplet&color=35c948', 454, 510], ['star', 'Orange star with sprinkles', 'shape=star&color=ff8420&fill=sprinkles&mouth=grin', 550, 547], ['kitty', 'Blue kitty', 'shape=kitty&color=1fa2ff&mouth=cat', 562, 494], ['flower', 'Yellow flower', 'shape=flower&color=ffc91f', 540, 494]]
function Hero() {
  useJob('hero', () => ({ mood: 'idle', enter: story(async alive => { await alive(900); jelly.react('happy', 1.8) }) }))
  const studio = useStudioLink()
  return (
    <Stop name="hero" look="color=ff2f5b" ground="#ffffff" className="hero hero--product" data-enter="" aria-labelledby="hero-h">
      <div className="wrap"><div className="hero-text hero__in">
        <div className="hero__head">
          <div>
            <h1 id="hero-h">3D jelly characters for your website</h1>
            <p className="hero__lead">They follow the mouse, wobble when poked and react to what visitors do. Free, open source, one 50&nbsp;kB script.</p>
          </div>
          <div className="btn-row"><a className="btn btn--primary" href={studio}>Try the studio</a><a className="btn btn--secondary" href="#install">Get the code</a></div>
        </div>
        <div className="hero__stage"><div className="crew" data-product="">
          {CREW.map(([file, name, look, w, h]) => <a key={file} className={`crew__one crew__one--${file}`} href={`${BASE}/studio/#v=1&${look}`}><img src={`${BASE}/home/crew-${file}.webp`} alt={`${name}, opens in the studio`} width={w} height={h} /></a>)}
          <Slot className="crew__slot" say="A big red jelly that looks at the pointer" />
          <img className="crew__still" src={`${BASE}/home/crew-red.webp`} alt="" width="575" height="510" fetchPriority="high" />
        </div></div>
      </div></div>
    </Stop>
  )
}

const MOODS = ['happy', 'surprised', 'thinking', 'wink', 'notify', 'shy', 'sad', 'asleep', 'idle']
function Moods() {
  const [on, setOn] = useState(0), now = useRef({ on: 0, picked: false })
  const feel = (i: number) => { now.current.on = i; setOn(i); jelly.mood = MOODS[i] }
  const play = story(async alive => { for (let i = now.current.on; ; i = (i + 1) % MOODS.length) { feel(i); await alive(2400) } })
  useJob('moods', () => ({ mood: 'happy', enter: () => { if (now.current.picked || jelly.rest) feel(now.current.on); else play() } }))
  const pick = (i: number) => { now.current.picked = true; interrupt(); feel(i) }
  return (
    <Stop name="moods" look="color=ff2f5b&eyes=sparkle" ground="#ffffff" className="section" id="moods" aria-labelledby="moods-h">
      <div className="wrap">
        <div className="section-head head-row"><h2 id="moods-h">A character with nine moods</h2><p>Your page sets the word, the jelly does the acting. A mood can stay, or last a few seconds and pass.</p></div>
        <div className="moods fill">
          <div className="moods__show" role="img" aria-label="The jelly acting out the mood, above the attribute that sets it">
          <Slot className="moods__slot" />
          <p className="moods__line" aria-hidden="true"><span>mood=</span><b>"{MOODS[on]}"</b></p>
          </div>
          <div className="chips" role="group" aria-label="Pick a mood">
            {MOODS.map((m, i) => <button key={m} type="button" className="chip" aria-pressed={on === i} onClick={() => pick(i)}>{m}</button>)}
          </div>
        </div>
      </div>
    </Stop>
  )
}

function Brand() {
  useJob('logo', () => ({ mood: 'idle', enter: story(async alive => { await alive(300); jelly.react('happy', 1.8) }) }))
  return (
    <Stop name="logo" look={CROWN} mine={false} className="section" id="logo" aria-labelledby="logo-h">
      <div className="wrap">
        <div className="section-head head-row"><h2 id="logo-h">Turn your logo into jelly</h2><p>Give the studio an SVG, PNG or JPG. The outline becomes the body and the colors stay in place. The file is read in your browser and never uploaded.</p></div>
        <div className="grid fill brand">
          <div className="span-6 brand__half brand__half--flat">
            <svg viewBox="0 0 200 200" role="img" aria-label="A flat orange crown logo"><path fill="#ff8a00" d="M22 56l42 34 36-58 36 58 42-34-14 92H36z" /><path fill="#ffc21a" d="M34 134h132l-5 36H39z" /></svg>
          </div>
          <div className="span-6 brand__half"><Slot className="brand__slot" say="The same crown as a smiling jelly" /></div>
        </div>
      </div>
    </Stop>
  )
}

/* Client slot: public/home/playground-tablet.jpg, 2560 x 1120, a child's hand poking a jelly on a tablet. Until it is there, a picture of the page holds its place; its label shows on the dev server only. */
const Playground = () => (
  <section className="section" id="playground" aria-labelledby="playground-h">
    <div className="wrap">
      <div className="section-head head-row"><h2 id="playground-h">A jelly playground for small hands</h2><div><p>Poke it, throw it, feed it candy, dim the lights and it falls asleep. Made for children on a tablet, with no ads and no links out.</p><p><a className="link" href={`${BASE}/play/`}>Start the playground</a></p></div></div>
      <a className="slot-photo fill m-zoom" href={`${BASE}/play/`} aria-label="Start the playground"><img src={`${BASE}/home/playground.webp`} alt="The playground: a red jelly in a warm landscape above a row of fruit candy" width="1920" height="840" loading="lazy" />{process.env.NODE_ENV === 'development' && <span>Placeholder: playground-tablet.jpg, 2560 × 1120</span>}</a>
    </div>
  </section>
)

const Gallery = () => (
  <section className="section ground-inverse" id="gallery" aria-labelledby="gallery-h">
    <div className="wrap">
      <div className="section-head head-row"><h2 id="gallery-h">Sixteen <span className="nowrap">ready-made</span> characters</h2><p>Pick one to open it in the studio, then change whatever you like. Eight shapes, two colors, glitter, sprinkles and 36 faces give you plenty to change.</p></div>
      <ul className="gallery fill">{WALL.map(([name, look], i) => <li key={name}><a className="card gallery__one m-zoom" href={`${BASE}/studio/#v=1&${look}`}><img src={`${BASE}/wall/${i}.webp`} alt="" width="380" height="380" loading="lazy" /><span>{name}</span></a></li>)}</ul>
    </div>
  </section>
)

function Install({ own }: { own: Character | null }) {
  const [on, setOn] = useState(0), who = own || decode('shape=heart&color=ff5a7d&eyes=sparkle'), g = guides[on], cheer = () => { jelly.react('happy', 1.6); jelly.hop(0.9) }
  useJob('get', () => ({ mood: 'idle', enter: story(async alive => { await alive(200); jelly.react('happy', 1.8) }) }))
  return (
    <Stop name="get" look="shape=heart&color=ff5a7d&eyes=sparkle" ground="#ffffff" className="section" id="install" aria-labelledby="install-h">
      <div className="wrap">
        <div className="grid fill install">
          <div className="span-5 install__words">
            <h2 id="install-h">Install a jelly with one script</h2>
            <p className="t-lead">Paste the code where the jelly should stand. It loads after your page and never blocks a click or a scroll.</p>
            <dl className="facts">
              <div><dt>Size</dt><dd>50 kB gzipped, no dependencies</dd></div>
              <div><dt>React</dt><dd>A component with types, works in Next.js</dd></div>
              <div><dt>Off screen</dt><dd>Stops drawing until it is seen again</dd></div>
              <div><dt>License</dt><dd>MIT, client work included</dd></div>
            </dl>
          </div>
          <div className="span-6 start-7 install__code">
            <TabList id="install" label="Your kind of website" names={guides.map(x => x.name)} on={on} pick={setOn} />
            <div role="tabpanel" id="install-panel" aria-labelledby={`install-tab-${on}`} className="install__panel">{g.steps.map(([say, code]) => <div key={say}><p>{say}</p><Code code={code(who)} onCopy={cheer} /></div>)}</div>
            <Slot className="install__slot" say="A pink heart that hops when you copy the code" />
          </div>
        </div>
      </div>
    </Stop>
  )
}

const ASKED: [string, string][] = [
  ['Is Jelly Lab free for client work?', 'Yes. It has the MIT license, so use it on paid projects and change what you like.'],
  ['Will a jelly slow my page down?', 'It loads after your page and stops drawing off screen. On a slow device it lowers its own resolution.'],
  ['Does the jelly work on phones?', 'Yes. A tap pokes it, a drag stretches it, and a swipe beside it scrolls the page.'],
  ['What if a browser has no 3D?', 'The visitor sees a flat drawing of the jelly in the same color.'],
  ['Can a jelly sit still?', 'Yes. With reduced motion on, it stops hopping and swaying. Only its face still answers.'],
  ['Which logos make a good jelly?', 'Bold shapes in a few colors. Hairlines and small text get lost, and the studio tells you so.'],
]
const Questions = () => {
  useJob('asked', () => ({ mood: 'thinking' }))
  return (
  <Stop name="asked" look="shape=cube&color=14c8d8&eyes=tall" ground="#ffffff" className="section" id="questions" aria-labelledby="questions-h">
    <div className="wrap"><div className="grid questions">
      <div className="span-5 questions__head"><h2 id="questions-h">Questions before you install</h2><p className="t-lead">Something else? <a href={`${GITHUB}/issues`}>Send it as an issue</a> on GitHub.</p><Slot className="questions__slot" say="A thinking jelly cube" /></div>
      <div className="span-6 start-7 faq">{ASKED.map(([q, a]) => <div key={q} className="faq__item"><h3>{q}</h3><p>{a}</p></div>)}</div>
    </div></div>
  </Stop>
  )
}

function Closing() {
  const studio = useStudioLink()
  useJob('night', () => ({ mood: 'asleep' }))
  return (
    <Stop as="footer" name="night" look="shape=cloud&color=3b7bff" ground="#17130f" dark className="footer closing footer--dark ground-inverse" id="contact" aria-labelledby="close-h">
        <div className="wrap">
          <div className="closing__cta close--type">
            <div className="section-head"><h2 id="close-h">Make a jelly character for your site</h2><p>Free, without an account.</p></div>
            <div className="closing__go"><Slot className="closing__slot" say="A cloud asleep on the button" />
            <a className="btn btn--primary btn--xl btn--wide" href={studio}>Try the studio<Arrow /></a></div>
          </div>
          <div className="closing__links">
            <div className="grid">
              <div className="span-6 stack-4"><Logo /><p className="footer__lede">Soft 3D characters for the web, free and open source.</p></div>
              <div className="span-2 footer__col"><h3>Product</h3><ul><li><a href="#studio">Studio</a></li><li><a href="#events">Events</a></li><li><a href="#gallery">Characters</a></li></ul></div>
              <div className="span-2 footer__col"><h3>Build</h3><ul><li><a href="#install">Install</a></li><li><a href={GITHUB}>GitHub</a></li><li><a href={`${GITHUB}/blob/main/LICENSE`}>License</a></li></ul></div>
              <div className="span-2 footer__col"><h3>Play</h3><ul><li><a href="#playground">Playground</a></li><li><a href="#moods">Moods</a></li></ul></div>
            </div>
            <div className="footer__legal"><span>&copy; 2026 Jelly Lab</span></div>
          </div>
        </div>
    </Stop>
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
      <Nav />
      <main id="top"><Hero /><Maker /><Events /><Moods /><Brand /><Playground /><Gallery /><Install own={own} /><Questions /></main>
      <Closing />
      <div className="track" aria-hidden="true"><div ref={host} className="traveller" /></div>
    </Own.Provider>
  )
}
