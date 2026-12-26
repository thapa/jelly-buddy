// The code shown on the site. test/snippets.html runs every one of these for real.
import { FIELDS, HOME, SHAPE_NAMES, SRC, encode, type Character } from './engine'

type Say = (j: Character) => string

const load = `<script type="module" src="${SRC}"></script>`
// A plain jelly is spelled out. One made in the studio travels as the text of its link.
const who: Say = j => { const text = encode(j).replace(/^v=1&?/, ''); return /^(shape=\w+)?&?(color=\w+)?$/.test(text) ? `shape="${j.shape}" color="${j.color}"` : `character="${text}"` }
const tag = (j: Character, extra = '') => `<jelly-buddy ${who(j)}${extra}></jelly-buddy>`
const find = `  const jelly = document.querySelector('jelly-buddy')`
const comp = (j: Character, extra = '') => `<Jelly ${who(j)}${extra} />`

export const snippets: Record<string, { html: Say; react: Say }> = {
  login: {
    html: j => `${load}
${tag(j)}

<script>
${find}
  const { email, password } = document.forms.login

  email.oninput = () => jelly.look(email)
  password.onfocus = () => jelly.mood = 'shy'
  password.onblur = () => jelly.mood = 'idle'
  // Wrong password?  jelly.react('sad')
</script>`,
    react: j => `import { useRef, useState } from 'react'
import { Jelly } from 'jelly-buddy/react'

export function Login() {
  const jelly = useRef(null)
  const [mood, setMood] = useState('idle')
  return (
    <form>
      ${comp(j, ' ref={jelly} mood={mood}')}
      <input type="email" onChange={e => jelly.current.look(e.target)} />
      <input type="password"
        onFocus={() => setMood('shy')} onBlur={() => setMood('idle')} />
    </form>
  )
}`,
  },
  chat: {
    html: j => `${load}
${tag(j)}

<script>
${find}

  async function ask(question) {
    jelly.mood = 'thinking'
    const answer = await yourBot(question)
    jelly.mood = 'idle'
    jelly.react('notify')
    return answer
  }
</script>`,
    react: j => `import { Jelly } from 'jelly-buddy/react'

export function Assistant({ waiting }) {
  return ${comp(j, ` mood={waiting ? 'thinking' : 'idle'}`)}
}`,
  },
  upload: {
    html: j => `${load}
${tag(j, ' style="position: relative"')}

<script>
${find}

  function progress(percent) {
    jelly.mood = 'thinking'
    jelly.style.left = percent + '%'
    jelly.style.translate = -percent + '%'
    if (percent < 100) return
    jelly.mood = 'idle'
    jelly.react('happy')
  }
</script>`,
    react: j => `import { Jelly } from 'jelly-buddy/react'

export function Upload({ percent }) {
  return (
    ${comp(j, `
      mood={percent < 100 ? 'thinking' : 'happy'}
      style={{ position: 'relative', left: percent + '%', translate: -percent + '%' }}`)}
  )
}`,
  },
  order: {
    html: j => `${load}
${tag(j)}

<script>
${find}

  function orderPlaced() {
    jelly.react('wink', 3)
    jelly.hop(1.4)
  }
</script>`,
    react: j => `import { useEffect, useRef } from 'react'
import { Jelly } from 'jelly-buddy/react'

export function ThankYou() {
  const jelly = useRef(null)
  useEffect(() => {
    jelly.current.react('wink', 3)
    jelly.current.hop(1.4)
  }, [])
  return ${comp(j, ' ref={jelly}')}
}`,
  },
  cart: {
    html: j => `${load}
${tag(j, ' mood="asleep"')}

<script>
${find}

  function cartChanged(items) {
    jelly.mood = items.length ? 'idle' : 'asleep'
  }
</script>`,
    react: j => `import { Jelly } from 'jelly-buddy/react'

export function CartJelly({ items }) {
  return ${comp(j, ` mood={items.length ? 'idle' : 'asleep'}`)}
}`,
  },
  lost: {
    html: j => `${load}
${tag(j, ' mood="sad"')}`,
    react: j => `import { Jelly } from 'jelly-buddy/react'

export default function NotFound() {
  return ${comp(j, ' mood="sad"')}
}`,
  },
  corner: {
    html: j => `${load}
${tag(j, `
  style="position: fixed; right: 16px; bottom: 16px; width: 150px"`)}

<script>
${find}

  function newOffer() {
    jelly.react('notify', 5)
  }
</script>`,
    react: j => `import { Jelly } from 'jelly-buddy/react'

export function CornerJelly({ offer }) {
  return (
    ${comp(j, `
      mood={offer ? 'notify' : 'idle'}
      style={{ position: 'fixed', right: 16, bottom: 16, width: 150 }}`)}
  )
}`,
  },
}

const paste: Say = j => `${load}
${tag(j)}`
export const guides: { name: string; steps: [string, Say][] }[] = [
  { name: 'Any website', steps: [['Paste this where the jelly should stand.', paste]] },
  { name: 'React', steps: [
    ['Add it to your project.', () => `npm install github:${HOME}`],
    ['Use it like any other component. It works in Next.js too.', j => `import { Jelly } from 'jelly-buddy/react'

export default function Page() {
  return ${comp(j)}
}`]] },
  { name: 'Webflow', steps: [['Drag a Code Embed element onto the page and paste this into it. The jelly shows up once you publish.', paste]] },
  { name: 'Shopify', steps: [['In the theme editor, add a Custom Liquid section or block and paste this into it.', paste]] },
  { name: 'WordPress', steps: [['Add a Custom HTML block to the page and paste this into it.', paste]] },
]
const list = (k: keyof Character) => [...new Set(FIELDS[k].choices)].join(', ')
export const options: [string, string, string][] = [
  ['shape', 'The body', Object.keys(SHAPE_NAMES).filter(s => s !== 'logo').join(', ')], ['color', 'Any CSS color', '#1fa2ff, tomato'],
  ['color2', 'A second color to blend in', '#9448ff, gold'], ['fill', 'What floats inside', list('fill')],
  ['eyes', 'Eye style', list('eyes')], ['mouth', 'Mouth style', list('mouth')], ['nature', 'How it treats the mouse', list('nature')],
  ['hat', 'What it wears on its head', list('hat')], ['glasses', 'What it wears on its nose', list('glasses')], ['hat-color, glasses-color', 'Another color for them, any CSS color', '#1fa2ff, tomato'],
  ['face', 'With a face or without', 'on, off'], ['mood', 'How it feels', 'idle, happy, wink, surprised, thinking, notify, shy, asleep, sad'], ['size', 'How much of its box it fills', '0.4 to 1.4'],
  ['tall, wide, deep', 'Stretch the body', '0.75 to 1.25'], ['softness', 'Firm or squishy', '0 to 1'], ['wobble', 'How long it jiggles', '0 to 1'],
  ['character', 'All of it in one piece, as Get code writes it. Your own logo travels this way', 'shape=star&color=ffc91f'],
  ['see-through', 'Milky or clear', '0 to 1'], ['shine', 'Matte or wet', '0 to 1.4'], ['bubbles', 'Air bubbles inside', '0 to 1'], ['light', 'Where the light comes from, in degrees', '-180 to 180'],
]
