// The gummies of the playground, as plain drawings. pictures.html hands them to
// the jelly, which casts them in jelly like any other logo.
const at = (n, r, f) => Array.from({ length: n }, (_, i) => f(Math.cos((i / n) * 2 * Math.PI) * r, Math.sin((i / n) * 2 * Math.PI) * r, i))
const svg = inner => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="1000" height="1000">${inner}</svg>`
const LEAF = '#2fae4e', STEM = '#8a4b21'
const wedge = (i, n, r0, r1, gap) => {
  const a = (i / n) * 2 * Math.PI + gap, b = ((i + 1) / n) * 2 * Math.PI - gap, p = (r, t) => `${(50 + r * Math.cos(t)).toFixed(1)} ${(50 + r * Math.sin(t)).toFixed(1)}`, m = (a + b) / 2
  return `M${p(r0, m)} L${p(r1, a)} A${r1} ${r1} 0 0 1 ${p(r1, b)} Z`
}
const ray = i => { const a = (i / 10) * 360; return `<rect x="44.5" y="3" width="11" height="22" rx="5.5" transform="rotate(${a} 50 50)"/>` }

export const CANDY = {
  strawberry: { puff: 0.7, svg: svg(`<path fill="#ff2f5b" d="M50 96 C30 88 9 62 10 43 C11 28 28 23 50 28 C72 23 89 28 90 43 C91 62 70 88 50 96 Z"/>
    <g fill="#ffe08a">${[[30, 46], [50, 50], [70, 46], [38, 63], [62, 63], [50, 78]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="3" ry="4.6"/>`).join('')}</g>
    <path fill="${LEAF}" d="M50 33 L38 42 L35 31 L20 31 L32 21 L27 10 L43 16 L50 4 L57 16 L73 10 L68 21 L80 31 L65 31 L62 42 Z" stroke="${LEAF}" stroke-width="4" stroke-linejoin="round"/>`) },
  orange: { puff: 0.6, svg: svg(`<circle cx="50" cy="50" r="46" fill="#ff8420"/><circle cx="50" cy="50" r="38" fill="#fff0d2"/><g fill="#ff9d2e" stroke="#ff9d2e" stroke-width="3" stroke-linejoin="round">${Array.from({ length: 8 }, (_, i) => `<path d="${wedge(i, 8, 7, 33, 0.11)}"/>`).join('')}</g>`) },
  banana: { puff: 0.9, svg: svg(`<path fill="#ffc91f" stroke="#ffc91f" stroke-width="7" stroke-linejoin="round" d="M20 16 C14 56 44 90 88 80 L89 68 C62 66 42 46 34 15 Z"/><path fill="${STEM}" stroke="${STEM}" stroke-width="7" stroke-linejoin="round" d="M21 15 L19 6 L30 5 L33 14 Z"/><path fill="${STEM}" stroke="${STEM}" stroke-width="6" stroke-linejoin="round" d="M89 69 L94 71 L93 78 L88 79 Z"/>`) },
  apple: { puff: 0.7, svg: svg(`<path fill="#5fd13a" d="M50 32 C40 22 10 22 9 52 C8 76 26 97 38 95 C44 94 46 92 50 92 C54 92 56 94 62 95 C74 97 92 76 91 52 C90 22 60 22 50 32 Z"/>
    <path fill="none" stroke="${STEM}" stroke-width="7" stroke-linecap="round" d="M50 35 C49 25 51 17 56 9"/><path fill="${LEAF}" stroke="${LEAF}" stroke-width="3" stroke-linejoin="round" d="M57 22 C62 6 80 4 90 8 C86 22 72 28 57 22 Z"/>`) },
  blueberry: { puff: 0.8, svg: svg(`<circle cx="50" cy="54" r="42" fill="#3a5bff"/><path fill="#1b2a96" stroke="#1b2a96" stroke-width="4" stroke-linejoin="round" d="M${at(10, 1, (c, s, i) => { const r = i % 2 ? 9 : 19, a = (i / 10) * 2 * Math.PI - Math.PI / 2; return `${(50 + r * Math.cos(a)).toFixed(1)} ${(46 + r * 0.82 * Math.sin(a)).toFixed(1)}` }).join(' L')} Z"/><ellipse cx="50" cy="46" rx="5" ry="4" fill="#3a5bff"/>
    <path fill="${LEAF}" stroke="${LEAF}" stroke-width="3" stroke-linejoin="round" d="M66 20 C70 5 84 3 95 7 C92 21 81 27 66 20 Z"/>`) },
  grape: { puff: 0.75, svg: svg(`${[[20, 40], [50, 38], [80, 40], [35, 63], [65, 63], [50, 86]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="16.5" fill="#6420c8"/>`).join('')}${[[20, 40], [50, 38], [80, 40], [35, 63], [65, 63], [50, 86]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="12.2" fill="#a565ff"/>`).join('')}
    <path fill="${LEAF}" stroke="${LEAF}" stroke-width="4" stroke-linejoin="round" d="M50 24 C50 14 56 2 80 5 C80 18 68 27 50 24 Z"/>`) },
  sun: { puff: 0.6, face: { mood: 'happy', faceSize: 1.25 }, svg: svg(`<g fill="#ffc21a">${Array.from({ length: 10 }, (_, i) => ray(i)).join('')}<circle cx="50" cy="50" r="33"/></g>`) },
  moon: { puff: 0.8, face: { mood: 'asleep', faceSize: 0.8 }, svg: svg(`<path fill="#ffe27a" stroke="#ffe27a" stroke-width="5" stroke-linejoin="round" d="M66 8 C38 6 12 24 12 52 C12 78 34 94 58 93 C72 92 84 84 89 74 C64 80 44 66 44 46 C44 30 52 16 66 8 Z"/>`) },
  egg: { puff: 0.8, svg: svg(`<clipPath id="e"><path d="M50 4 C72 4 88 38 88 60 C88 82 71 96 50 96 C29 96 12 82 12 60 C12 38 28 4 50 4 Z"/></clipPath><g clip-path="url(#e)"><rect width="100" height="100" fill="#ff6fb5"/>
    <path fill="none" stroke="#ffe24d" stroke-width="11" stroke-linejoin="round" d="M0 58 L14 44 L26 58 L38 44 L50 58 L62 44 L74 58 L86 44 L100 58"/><g fill="#52e0c4"><circle cx="50" cy="22" r="6.5"/><circle cx="33" cy="31" r="5"/><circle cx="67" cy="31" r="5"/><circle cx="50" cy="80" r="7"/><circle cx="29" cy="76" r="5.5"/><circle cx="71" cy="76" r="5.5"/></g></g>`) },
}
