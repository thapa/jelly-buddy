// Drops logos on the studio and checks everything they touch. Paste it in the console of /studio/, or load it with a script tag.
window.testLogo = async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), bad = [], all = (s, el = document) => [...el.querySelectorAll(s)], ok = (name, yes, more = '') => { if (!yes) bad.push(name + ' ' + more) }
  const named = (sel, name) => all(sel).find(b => (b.getAttribute('aria-label') || b.textContent).trim() === name), tab = name => all('[role=tab]').find(t => t.textContent === name).click()
  const now = () => Object.fromEntries(new URLSearchParams(location.hash.slice(1))), settle = () => wait(450)
  const drop = (name, type, body) => { const d = new DataTransfer(); d.items.add(new File([body], name, { type })); dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true })) }
  const until = async (f, ms = 6000) => { const t = performance.now(); while (!f() && performance.now() - t < ms) await wait(30); return Math.round(performance.now() - t) }
  const canvas = (w, h, draw, type, q) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return new Promise(r => c.toBlob(r, type, q)) }
  const key = async (el, k) => { el.focus(); el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); await settle() }
  const shield = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#5b2be0" d="M50 4 L90 18 V50 C90 74 72 88 50 97 C28 88 10 74 10 50 V18 Z"/><path fill="none" stroke="#ffd43b" stroke-width="11" d="M31 50 L45 64 L70 35"/></svg>'
  tab('Shape'); await settle(); const old = now().shape

  drop('shield.svg', 'image/svg+xml', shield); const ms = await until(() => now().shape === 'logo'); await settle(); const first = now()
  ok('svg', first.shape === 'logo' && first.color === '5b2be0' && first.inks === 'ffd43b' && first.logo?.length > 60, JSON.stringify(first)); ok('face', !first.face); ok('one step back', !named('button', 'Undo').disabled)
  named('button', 'Undo').click(); await settle(); ok('undo', now().shape === old, location.hash); named('button', 'Redo').click(); await settle(); ok('redo', now().logo === first.logo)
  await key(named('[role=slider]', 'Thickness'), 'End'); ok('thickness', now().puff === '1', now().puff)
  await until(() => false, 600); await key(named('[role=slider]', 'Thickness'), 'Home'); ok('thin', now().puff === '0', now().puff)

  tab('Face'); await wait(150); named('[role=switch]', 'Face').click(); await settle(); ok('face off', now().face === 'off' && !all('[role=slider]').some(s => s.ariaLabel === 'Face size' && s.offsetWidth))
  tab('Shape'); await wait(100); named('button', 'Star').click(); await settle(); ok('star', now().shape === 'star' && !now().logo && !now().face, JSON.stringify(now()))
  named('button', 'Your logo').click(); await settle(); ok('back to the logo', now().logo === first.logo && now().face === 'off')
  tab('Face'); await wait(150); named('[role=switch]', 'Face').click(); await settle(); ok('face on', !now().face); await key(named('[role=slider]', 'Side to side'), 'ArrowRight'); ok('sideways', +now().faceX > 0)

  tab('Color'); await wait(150); const pot = named('input', 'Logo color 2'), set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; ok('pot', !!pot); set.call(pot, '#00ff88'); pot.dispatchEvent(new Event('input', { bubbles: true })); await settle(); ok('ink', now().inks === '00ff88', now().inks)
  named('button', 'Original colors').click(); await settle(); ok('original colors', now().inks === 'ffd43b')
  for (let i = 0; i < 4; i++) named('button', 'Surprise me').click(); await settle(); ok('surprise keeps the logo', now().logo === first.logo && now().color === '5b2be0' && now().inks === 'ffd43b')

  // Everything there is in the picture: white around it, saved small and badly.
  tab('Shape'); drop('tile.jpg', 'image/jpeg', await canvas(300, 300, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 300); g.fillStyle = '#e11d48'; g.beginPath(); g.arc(150, 150, 60, 0, 7); g.fill() }, 'image/jpeg', 0.7))
  await until(() => now().logo !== first.logo); await settle(); const round = now(); ok('jpg', !round.inks && /^[de]/.test(round.color), round.color + round.inks); const sw = named('[role=switch]', 'Remove background'); ok('background switch', !!sw)
  sw.click(); await until(() => now().logo !== round.logo); await settle(); ok('background kept', now().logo.split(/~|%7E/).length === 2 || now().inks, now().inks); named('[role=switch]', 'Remove background').click(); await until(() => now().logo === round.logo); ok('background gone again', now().logo === round.logo)

  drop('lines.png', 'image/png', await canvas(500, 500, g => { g.lineWidth = 9; g.beginPath(); g.arc(250, 250, 230, 0, 7); g.moveTo(100, 300); g.lineTo(250, 120); g.lineTo(400, 300); g.stroke() }, 'image/png')); await until(() => now().logo !== round.logo); await settle()
  ok('fine lines', +now().puff > 0.6 && now().face === 'off' && document.body.textContent.includes('very fine'), JSON.stringify(now()).slice(-90)); const good = location.hash
  // Things that are no logo.
  drop('notes.txt', 'text/plain', 'hello'); await until(() => document.body.textContent.includes('could not be opened'), 3000); ok('text file', document.body.textContent.includes('could not be opened') && location.hash === good)
  drop('empty.png', 'image/png', await canvas(300, 300, () => {}, 'image/png')); await until(() => document.body.textContent.includes('no clear logo'), 3000); ok('empty picture', document.body.textContent.includes('no clear logo') && location.hash === good)
  // A photo-like picture may fail, but not hang.
  const t = performance.now(); drop('photo.jpg', 'image/jpeg', await canvas(1600, 1200, g => { for (let i = 0; i < 4000; i++) { g.fillStyle = `hsl(${(i * 47) % 360} 60% ${20 + (i * 13) % 60}%)`; g.beginPath(); g.arc((i * 397) % 1600, (i * 211) % 1200, 10 + (i % 90), 0, 7); g.fill() } }, 'image/jpeg', 0.8)); await wait(50); await until(() => !document.body.textContent.includes('Reading'), 9000); const photo = Math.round(performance.now() - t); ok('photo', photo < 5000, photo + ''); await settle()

  drop('shield.svg', 'image/svg+xml', shield); await until(() => now().logo === first.logo); await settle()
  named('button', 'Get code').click(); await wait(600); const box = document.querySelector('[role=dialog]'), code = box?.textContent || ''; ok('code', code.includes(first.logo) && code.includes('inks=ffd43b')); all('button', box).find(b => /close/i.test(b.textContent + b.ariaLabel))?.click(); await wait(500)
  const make = URL.createObjectURL, click = HTMLAnchorElement.prototype.click; let blob, file; URL.createObjectURL = b => { if (b.type === 'image/png') blob = b; return make.call(URL, b) }; HTMLAnchorElement.prototype.click = function () { this.download ? file = this.download : click.call(this) }
  named('button', 'PNG').click(); await until(() => blob && file, 8000); URL.createObjectURL = make; HTMLAnchorElement.prototype.click = click; ok('png', blob?.size > 5e4 && file === 'jelly-logo.png', file)
  window.lastPng = blob
  return { firstLogoMs: ms, photoMs: photo, png: blob?.size, bad }
}
