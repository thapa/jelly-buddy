// Every sound of the playground, made on the spot from a few waves and a bit of
// noise: nothing to download, and no two squishes are quite the same.
// Browsers allow sound only after a touch, so wake() is called on every one.

const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24] // five notes that always sound right together
const VOWEL: Record<string, [number, number]> = { a: [980, 1550], e: [640, 2300], i: [420, 2800], o: [560, 980], m: [320, 900] }
// Twinkle, twinkle: steps above C, and how long.
const LULLABY: [number, number][] = [[0, 1], [0, 1], [7, 1], [7, 1], [9, 1], [9, 1], [7, 2], [5, 1], [5, 1], [4, 1], [4, 1], [2, 1], [2, 1], [0, 2], [7, 1], [7, 1], [5, 1], [5, 1], [4, 1], [4, 1], [2, 2], [7, 1], [7, 1], [5, 1], [5, 1], [4, 1], [4, 1], [2, 2], [0, 1], [0, 1], [7, 1], [7, 1], [9, 1], [9, 1], [7, 2], [5, 1], [5, 1], [4, 1], [4, 1], [2, 1], [2, 1], [0, 3]]
const LOUD = 2.6
const any = (a: number, b: number) => a + (b - a) * Math.random()
const step = (n: number, base = 261.6) => base * 2 ** (n / 12)

export class Sounds {
  on = true
  private ctx: BaseAudioContext | null = null
  private out!: GainNode; private room!: GainNode; private hiss!: AudioBuffer
  private rub?: { osc: OscillatorNode; gain: GainNode }
  private tune?: ReturnType<typeof setTimeout>; private laughing = false; private was = 0; private woke = -1e9; private test = false
  /** With a context of its own it only writes to that, for the checks. */
  constructor(ctx?: BaseAudioContext) { if (ctx) { this.test = true; this.build(ctx) } }

  wake() {
    if (!this.on) return
    try {
      if (!this.ctx) { const C = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext; if (!C) return; this.build(new C({ latencyHint: 'interactive' })) }
      const c = this.ctx as AudioContext; if (c.state !== 'running') this.woke = performance.now(), c.resume().catch(() => {})
    } catch { this.ctx = null }
  }
  mute(yes: boolean) { this.on = !yes; if (this.ctx) this.out.gain.setTargetAtTime(yes ? 0 : LOUD, this.ctx.currentTime, 0.02); if (!yes) this.wake() }
  rest() { this.giggle(false); this.hush(); (this.ctx as AudioContext | null)?.suspend?.().catch(() => {}) }
  close() { this.giggle(false); this.hush(); (this.ctx as AudioContext | null)?.close?.().catch(() => {}); this.ctx = null; this.rub = undefined }

  private build(ctx: BaseAudioContext) {
    this.ctx = ctx
    // Never louder than this, however many fingers play.
    const cap = ctx.createDynamicsCompressor(); cap.threshold.value = -14; cap.ratio.value = 12; cap.attack.value = 0.002; cap.release.value = 0.15; cap.connect(ctx.destination)
    this.out = ctx.createGain(); this.out.gain.value = LOUD; this.out.connect(cap)
    this.hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = this.hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    // A small bathroom around everything.
    const wet = ctx.createConvolver(), tail = ctx.createBuffer(2, Math.floor(ctx.sampleRate * 0.7), ctx.sampleRate)
    for (let k = 0; k < 2; k++) { const t = tail.getChannelData(k); for (let i = 0; i < t.length; i++) t[i] = (Math.random() * 2 - 1) * (1 - i / t.length) ** 3.2 }
    wet.buffer = tail; this.room = ctx.createGain(); this.room.gain.value = 0.1; this.room.connect(wet); wet.connect(this.out)
  }
  private ready() { return !!this.ctx && this.on && (this.test || this.ctx.state === 'running' || performance.now() - this.woke < 250) }
  private env(at: number, long: number, loud: number, attack = 0.004) {
    const g = this.ctx!.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(loud, at + attack); g.gain.exponentialRampToValueAtTime(0.0004, at + Math.max(long, attack + 0.02))
    g.connect(this.out); g.connect(this.room); return g
  }
  // One wave that slides through some pitches.
  private tone(pitches: number[], long: number, loud: number, o: { type?: OscillatorType; wait?: number; attack?: number; dull?: number } = {}) {
    const c = this.ctx!, at = c.currentTime + (o.wait || 0), w = c.createOscillator(); w.type = o.type || 'sine'
    w.frequency.setValueAtTime(pitches[0], at); pitches.slice(1).forEach((p, i) => w.frequency.exponentialRampToValueAtTime(p, at + (long * (i + 1)) / (pitches.length - 1)))
    const g = this.env(at, long, loud, o.attack)
    if (o.dull) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.dull; w.connect(f); f.connect(g) } else w.connect(g)
    w.start(at); w.stop(at + long + 0.05); return w
  }
  private noise(band: number[], long: number, loud: number, o: { q?: number; wait?: number; attack?: number } = {}) {
    const c = this.ctx!, at = c.currentTime + (o.wait || 0), n = c.createBufferSource(), f = c.createBiquadFilter(); n.buffer = this.hiss; n.loop = true
    f.type = 'bandpass'; f.Q.value = o.q ?? 1.2; f.frequency.setValueAtTime(band[0], at); band.slice(1).forEach((p, i) => f.frequency.exponentialRampToValueAtTime(p, at + (long * (i + 1)) / (band.length - 1)))
    n.connect(f); f.connect(this.env(at, long, loud, o.attack)); n.start(at, Math.random() * 0.8); n.stop(at + long + 0.05)
  }
  // A tiny voice: a buzz shaped by a mouth.
  private voice(pitches: number[], long: number, loud: number, from: keyof typeof VOWEL, to = from, wait = 0, attack = 0.02) {
    const c = this.ctx!, at = c.currentTime + wait, w = c.createOscillator(), g = this.env(at, long, loud, attack); w.type = 'sawtooth'
    w.frequency.setValueAtTime(pitches[0], at); pitches.slice(1).forEach((p, i) => w.frequency.linearRampToValueAtTime(p, at + (long * (i + 1)) / (pitches.length - 1)))
    for (const k of [0, 1]) { const f = c.createBiquadFilter(), v = c.createGain(); f.type = 'bandpass'; f.Q.value = 7; f.frequency.setValueAtTime(VOWEL[from][k], at); f.frequency.linearRampToValueAtTime(VOWEL[to][k], at + long * 0.8); v.gain.value = k ? 0.6 : 1.5; w.connect(f); f.connect(v); v.connect(g) }
    w.start(at); w.stop(at + long + 0.05)
  }
  private spring(pitch: number, long: number, loud: number, sway = 0.3, wait = 0) {
    const c = this.ctx!, at = c.currentTime + wait, w = c.createOscillator(), n = 90, line = new Float32Array(n); w.type = 'triangle'
    for (let i = 0; i < n; i++) { const t = (i / n) * long; line[i] = pitch * (1 + sway * Math.exp(-4.5 * t) * Math.sin(2 * Math.PI * 12 * t) + 0.25 * t) }
    w.frequency.setValueCurveAtTime(line, at, long); w.connect(this.env(at, long, loud, 0.006)); w.start(at); w.stop(at + long + 0.05)
  }
  private bell(n: number, loud: number, wait = 0, long = 1.1) { const f = step(n, 523.25); this.tone([f, f], long, loud, { wait }); this.tone([f * 2.01, f * 2.01], long * 0.6, loud * 0.35, { wait }); this.tone([f * 5.4, f * 5.4], long * 0.16, loud * 0.16, { wait }) }

  // --- what the jelly does ---
  /** A finger on the jelly. The higher the finger, the higher the note. */
  poke(high: number) {
    if (!this.ready()) return
    const f = step(SCALE[Math.min(SCALE.length - 1, Math.max(0, Math.round(high * (SCALE.length - 1))))])
    this.tone([f * 1.5, f, f], 0.42, 0.26); this.tone([f * 3.9, f * 3.9], 0.07, 0.05); this.noise([any(900, 1200), 320], 0.11, 0.16)
  }
  letGo(how: string, far: number) {
    if (!this.ready()) return
    if (how === 'pull' && far > 0.25) this.spring(any(190, 230) + far * 90, 0.45 + far * 0.2, Math.min(0.26, 0.1 + far * 0.13), 0.2 + far * 0.15)
    else this.tone([210, 420], 0.1, 0.18)
  }
  /** Rubber, only while it is being stretched further or let back. */
  stretch(now: number, dt: number) {
    const fast = Math.min(1, Math.abs(now - this.was) / Math.max(dt, 0.004) / 5); this.was = now
    if (!this.ready() || (!this.rub && fast < 0.05)) return
    const c = this.ctx!
    if (!this.rub) { const osc = c.createOscillator(), gain = c.createGain(), f = c.createBiquadFilter(); osc.type = 'triangle'; f.type = 'bandpass'; f.frequency.value = 620; f.Q.value = 0.8; gain.gain.value = 0; osc.connect(f); f.connect(gain); gain.connect(this.out); osc.start(); this.rub = { osc, gain } }
    this.rub.osc.frequency.setTargetAtTime(170 * 2 ** (now * 1.5), c.currentTime, 0.03); this.rub.gain.gain.setTargetAtTime(fast * 0.09 * Math.min(1, now * 3), c.currentTime, 0.04)
  }
  pop() { if (!this.ready()) return; this.tone([260, 980], 0.1, 0.4); this.noise([2400, 900], 0.05, 0.2) }
  fly(speed: number) { if (!this.ready() || speed < 2.5) return; const k = Math.min(1, speed / 11); this.noise([420, 1500, 500], 0.42, 0.18 * k, { attack: 0.08, q: 1.6 }); if (speed > 4.5) this.voice([560, 820, 760, 600], 0.62, 0.2 * k, 'i', 'e', 0.03, 0.06) }
  bump(hit: number) { if (!this.ready()) return; const k = Math.min(1, hit / 10); this.spring(any(250, 330), 0.4, 0.1 + 0.16 * k, 0.36); this.tone([170, 70], 0.13, 0.3 * k); this.noise([700, 240], 0.1, 0.2 * k) }
  land(hit: number) { if (!this.ready() || hit < 1.7) return; const k = Math.min(1, (hit - 1.2) / 8); this.tone([150, 58], 0.17, 0.12 + 0.36 * k); this.noise([620, 210], 0.12, 0.05 + 0.2 * k); if (hit > 4) this.spring(any(150, 190), 0.42, 0.13 * k, 0.3, 0.03) }
  /** Something to wear goes on, comes off, flies up, or lands on the head. */
  wear() { if (!this.ready()) return; this.noise([700, 2600], 0.13, 0.13, { attack: 0.03 }); [7, 12].forEach((n, i) => this.bell(n, 0.08, 0.2 + i * 0.09, 0.5)) }
  bare() { if (!this.ready()) return; this.tone([330, 720], 0.12, 0.24); this.noise([1800, 700], 0.08, 0.1) }
  toss(high = 0.6) { if (!this.ready()) return; this.tone([430, 900 + 500 * Math.min(1, high), 640], 0.5, 0.11, { attack: 0.03, type: 'triangle' }); this.noise([900, 2400], 0.16, 0.08, { attack: 0.04 }) }
  hat(high: number) { if (!this.ready()) return; this.tone([240, 120], 0.12, 0.26); this.noise([900, 380], 0.09, 0.14); if (high > 0.3) this.spring(any(300, 360), 0.3, 0.09, 0.25, 0.03) }
  giggle(yes: boolean) {
    if (yes === this.laughing) return; this.laughing = yes
    const go = () => {
      if (!this.laughing) return
      const n = 4 + Math.floor(any(0, 4)), top = any(560, 700)
      if (this.ready()) for (let i = 0; i < n; i++) { const f = top * (1 - 0.045 * i) * any(0.96, 1.05); this.voice([f * 1.12, f * 0.86], 0.105, 0.2, i % 2 ? 'e' : 'i', 'e', i * 0.125, 0.012) }
      setTimeout(go, n * 125 + any(90, 230))
    }
    if (yes) go()
  }
  chew(i: number) { if (!this.ready()) return; for (const k of [0, 0.045, 0.085]) this.noise([any(1500, 2600), any(700, 1100)], 0.045, 0.24, { wait: k, q: 0.9 }); this.tone([190 - i * 15, 110], 0.09, 0.2) }
  swallow() { if (!this.ready()) return; this.tone([430, 170, 330], 0.17, 0.26); this.voice([400, 520, 390], 0.42, 0.2, 'm', 'a', 0.17, 0.06) }
  burp() { if (!this.ready()) return; const line = Array.from({ length: 14 }, (_, i) => any(88, 118) * (1 - i * 0.018)); this.voice(line, 0.5, 0.75, 'o', 'e', 0, 0.02); this.voice(line.map(f => f * 1.5), 0.42, 0.2, 'a', 'o', 0.02) }
  blow(i = 0) { if (!this.ready()) return; this.tone([any(260, 340), any(560, 760)], 0.13, 0.2, { wait: i * 0.09 }) }
  bubble() { if (!this.ready()) return; const f = any(520, 900); this.tone([f, f * 2.6], 0.07, 0.34); this.noise([3200, 1800], 0.03, 0.12) }
  star() { if (!this.ready()) return; this.bell(SCALE[Math.floor(any(3, 10))], 0.13) }
  egg() { if (!this.ready()) return; for (const k of [0, 0.12, 0.24]) this.noise([1900, 1200], 0.04, 0.2, { wait: k }); [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.bell(n, 0.075, 0.36 + i * 0.06, 0.7)) }
  wakeUp() { this.hush(); if (!this.ready()) return; this.voice([380, 720, 660], 0.26, 0.3, 'o', 'a', 0, 0.02); [0, 7, 12].forEach((n, i) => this.bell(n, 0.1, 0.12 + i * 0.08, 0.6)) }
  /** A yawn, then a music box that plays once and stops. */
  lullaby() {
    this.hush(); if (this.ready()) this.voice([330, 470, 430, 240], 1.05, 0.24, 'o', 'a', 0.1, 0.25)
    let i = 0; const next = () => { const [n, long] = LULLABY[i++]; if (this.ready()) this.bell(n, 0.11, 0, 1.5); if (i < LULLABY.length) this.tune = setTimeout(next, long * 520) }
    this.tune = setTimeout(next, 1500)
  }
  hush() { clearTimeout(this.tune) }
}
