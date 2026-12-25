// The big word is soft too: press a letter, or let the jelly land on it, and it
// squashes and springs back, taking its neighbours along a little.
export type Letters = { hit(index: number, power: number): void; destroy(): void }

export function softLetters(spans: HTMLElement[]): Letters {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  const s = spans.map(() => ({ y: 1, v: 0, held: false })), off: (() => void)[] = []
  let raf = 0, last = 0
  const frame = (t: number) => {
    const dt = Math.min(0.033, last ? (t - last) / 1000 : 1 / 60), n = Math.ceil(dt * 240), h = dt / n
    last = t; let moving = false
    s.forEach((q, i) => {
      for (let k = 0; k < n; k++) { q.v += ((q.held ? 0.8 : 1) - q.y) * 620 * h; q.v *= Math.exp(-h * 9.5); q.y = Math.max(0.55, Math.min(1.35, q.y + q.v * h)) }
      const rest = Math.abs(q.v) < 0.004 && Math.abs(q.y - (q.held ? 0.8 : 1)) < 0.0006
      if (rest && !q.held) { q.y = 1; q.v = 0; spans[i].style.transform = '' } else { spans[i].style.transform = `scale(${(1 / Math.sqrt(q.y)).toFixed(4)},${q.y.toFixed(4)})`; moving ||= !rest }
    })
    raf = moving ? requestAnimationFrame(frame) : 0
    if (!moving) last = 0
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame) }
  const hit = (index: number, power: number) => {
    if (calm) return
    s.forEach((q, i) => { q.v -= power * Math.exp(-1.15 * Math.abs(i - index)) }); wake()
  }
  spans.forEach((el, i) => {
    const down = () => { if (calm) return; s[i].held = true; hit(i, 1.2) }, up = () => { if (s[i].held) { s[i].held = false; s[i].v += 1.4; wake() } }
    el.addEventListener('pointerdown', down); addEventListener('pointerup', up); addEventListener('pointercancel', up)
    off.push(() => { el.removeEventListener('pointerdown', down); removeEventListener('pointerup', up); removeEventListener('pointercancel', up) })
  })
  return { hit, destroy() { cancelAnimationFrame(raf); off.forEach(f => f()) } }
}
