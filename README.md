# Jelly Buddy

A soft 3D jelly character for any website. It watches the mouse, squishes when
you poke it, and reacts to what people do on your page. One file, no other
libraries.

**[See it](https://thapa.github.io/jelly-buddy/)** · **[Make your own in the studio](https://thapa.github.io/jelly-buddy/studio/)**

![A red jelly standing on the word jelly](web/public/share.jpg)

## Any website

Paste this where the jelly should stand:

```html
<script type="module" src="https://cdn.jsdelivr.net/gh/thapa/jelly-buddy/dist/jelly.js"></script>
<jelly-buddy shape="star" color="#1fa2ff"></jelly-buddy>
```

In Webflow use a Code Embed, in Shopify a Custom Liquid block, in WordPress a
Custom HTML block.

## React

```
npm install github:thapa/jelly-buddy
```

```jsx
import { Jelly } from 'jelly-buddy/react'

export default function Page() {
  return <Jelly shape="star" color="#1fa2ff" style={{ width: 300 }} />
}
```

It works in Next.js too.

## Make it react

```js
const jelly = document.querySelector('jelly-buddy')

jelly.mood = 'thinking'      // stays until you change it
jelly.react('happy', 2)      // for 2 seconds, then back
jelly.hop()
jelly.look(emailField)       // an element, or x and y. In a text field it follows the typing
jelly.addEventListener('poke', () => {})
```

In React, `mood` and `onPoke` are props, and a ref has `react`, `hop` and `look`.

Moods: `idle`, `happy`, `wink`, `surprised`, `thinking`, `notify`, `shy`,
`asleep`, `sad`.

## Your own logo

Open the studio and drop an SVG, PNG or JPG on it. The logo becomes a jelly in its own
colors, with a face if there is room for one. **Get code** then writes something like
`<jelly-buddy character="shape=logo&logo=...">`. The file is read in your browser and never
uploaded: its outlines and colors travel inside that text, so it is longer than for other
shapes. Clear shapes work best. Very small text is too fine for jelly.

Use only logos you have the right to use.

## Options

| Attribute | Values |
|---|---|
| `shape` | `gumdrop`, `star`, `heart`, `kitty`, `cloud`, `flower`, `cube`, `droplet` |
| `color`, `color2` | Any CSS color. The second one blends in from below. |
| `blend` | 0.1 to 0.9, where the two colors meet |
| `fill` | `none`, `glitter`, `sprinkles` |
| `amount` | 0.1 to 1, how much glitter or sprinkles |
| `face` | `on`, `off` |
| `eyes` | `glossy`, `dots`, `tall`, `googly`, `sparkle`, `sleepy` |
| `mouth` | `smile`, `cat`, `grin`, `fang`, `tongue`, `tiny` |
| `face-size`, `eye-gap` | About 0.75 to 1.35 |
| `face-x`, `face-y` | -0.25 to 0.25, sideways and up |
| `blush` | 0 to 1.6 |
| `hat` | `none`, `party`, `crown`, `beanie`, `chef`, `cowboy`, `wizard`, `bow`, `flower` |
| `glasses` | `none`, `round`, `shades`, `heart`, `star` |
| `hat-color`, `glasses-color` | Any CSS color. Left out, they keep the color they come in. |
| `nature` | `friendly`, `calm`, `playful`, `shy` |
| `tall`, `wide`, `deep` | About 0.75 to 1.25 |
| `size` | 0.4 to 1.4, how much of its box it fills |
| `softness`, `wobble`, `see-through`, `bubbles` | 0 to 1 |
| `shine` | 0 to 1.4 |
| `light` | -180 to 180 degrees, where the light comes from |
| `character` | The text of a studio link, instead of the options above |

In React, names with a dash are written like `seeThrough` and `faceSize`. Set the size of the box with CSS
`width`.

One or two jellies on a page is plenty: each one runs its own 3D. A jelly nobody
can see stops by itself, and where 3D is missing a flat one in the same color
takes its place.

## Working on it

| Folder | What it is |
|---|---|
| `src` | The character: shapes, soft body, drawing. Plain WebGL 2, no libraries. |
| `embed`, `react.js` | The `<jelly-buddy>` element and the React component. |
| `dist` | The finished file that websites load. |
| `web` | The landing page and the studio: Next.js, Tailwind, shadcn/ui, React Bits. |

`npm run build` makes `dist/jelly.js`, and `npm test` checks the soft body.

The site:

```
cd web
npm install
npm run dev            # http://localhost:3000
npm run build:pages    # plain files in web/out, for GitHub Pages
npm run pictures       # draws the ready-made characters and icons again
```

## License

MIT. Use it for anything, also in paid work.

One folder is not covered by it: `web/src/components/react-bits` comes from
[React Bits](https://reactbits.dev) and keeps
[its own license](web/src/components/react-bits/LICENSE.md) (MIT with the Commons
Clause). It is part of the site only, never of the character you put on yours.
