// Clicks through the whole studio. Paste it in the console of /studio/, or load it with a script tag.
window.testStudio = async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), bad = [], all = (s, el = document) => [...el.querySelectorAll(s)], hash = () => location.hash, ok = (name, yes, more = '') => { if (!yes) bad.push(name + ' ' + more) }
  const button = name => all('button').find(b => (b.getAttribute('aria-label') || b.textContent).trim() === name), tab = name => all('[role=tab]').find(t => t.textContent === name)
  const settle = () => wait(380); let count = 0
  for (const name of ['Shape', 'Color', 'Face', 'Wear', 'Feel', 'Nature']) {
    tab(name).click(); await wait(80)
    const page = all('[role=tabpanel]').find(p => !p.hidden)
    // Every tile
    for (const b of all('button[aria-pressed]', page)) { b.click(); await wait(40); count++; ok(name + ' tile', b.getAttribute('aria-pressed') === 'true', b.getAttribute('aria-label') || b.textContent) }
    for (const sw of all('[role=switch]', page)) { const before = sw.getAttribute('aria-checked'); sw.click(); await wait(80); ok('switch', sw.getAttribute('aria-checked') !== before); count++; if (sw.ariaLabel === 'Face') { sw.click(); await wait(80) } } // back on, for the sliders below
    // Every slider, with the keyboard
    for (const s of all('[role=slider], input[type=range]', page)) {
      const value = () => s.getAttribute('aria-valuenow') ?? s.value, before = value(), h = hash(); s.focus(); s.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })); await settle()
      if (value() === before) { s.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })); await settle() }
      ok('slider', value() !== before && hash() !== h, (s.getAttribute('aria-label') || '?') + ' ' + before + ' → ' + value()); count++
    }
  }
  await settle()
  // Undo all the way, redo all the way: the same character again.
  const end = hash(); let steps = 0; while (!button('Undo').disabled && steps < 300) { button('Undo').click(); steps++; await wait(5) } await settle(); const start = hash(); while (!button('Redo').disabled) { button('Redo').click(); await wait(5) } await settle()
  ok('undo', start !== end && steps > 20, steps + ''); ok('redo', hash() === end)
  dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true })); await settle(); ok('Ctrl+Z', hash() !== end); dispatchEvent(new KeyboardEvent('keydown', { key: 'y', ctrlKey: true })); await settle(); ok('Ctrl+Y', hash() === end)
  const seen = new Set(); for (let i = 0; i < 6; i++) { button('Surprise me').click(); await settle(); seen.add(hash()) } ok('surprise', seen.size === 6, seen.size + '')
  for (const m of ['Idle', 'Happy', 'Wink', 'Surprised', 'Thinking', 'Notify', 'Shy', 'Asleep', 'Sad']) { const b = button(m); if (!b) { ok('mood', false, m); continue } b.click(); await wait(60); ok('mood', b.getAttribute('aria-pressed') === 'true', m); count++ }
  button('Dark background').click(); await wait(60); ok('dark', document.documentElement.classList.contains('night')); button('Dark background').click()
  // Dressed up: in the address, in the code and in the picture.
  tab('Wear').click(); await wait(80); button('Wizard hat').click(); button('Hearts').click(); await settle(); ok('worn', /hat=wizard/.test(hash()) && /glasses=heart/.test(hash()), hash())
  // The code holds this very character.
  button('Get code').click(); await wait(500); const box = document.querySelector('[role=dialog]'), mine = new URLSearchParams(hash().slice(1)).get('color'), langs = box ? all('[role=tab]', box) : []
  ok('dialog', !!box); for (const t of langs) { t.click(); await wait(60); const text = all('[role=tabpanel]', box).filter(p => !p.hidden).map(p => p.textContent).join(''); ok('code', text.includes('jelly') && (!mine || text.includes(mine)) && /hat/.test(text) && text.includes('wizard') && text.includes('heart'), t.textContent) }
  ok('five guides', langs.length === 5, langs.length + ''); all('button', box).find(b => /close/i.test(b.textContent + b.ariaLabel))?.click(); await wait(500); ok('dialog closes', !document.querySelector('[role=dialog]'))
  // The picture: caught before it is saved.
  const make = URL.createObjectURL, click = HTMLAnchorElement.prototype.click; let blob; URL.createObjectURL = b => { if (b.type === 'image/png') blob = b; return make.call(URL, b) }; HTMLAnchorElement.prototype.click = function () { this.download || click.call(this) }
  const t = performance.now(); button('PNG').click(); while (!blob && performance.now() - t < 8000) await wait(50); URL.createObjectURL = make; HTMLAnchorElement.prototype.click = click
  const pic = blob && await createImageBitmap(blob); ok('png', pic?.width === 2048 && blob.size > 5e4, pic ? pic.width + ' ' + blob.size : 'none')
  window.lastPicture = blob
  return { checked: count, undoSteps: steps, png: blob?.size, pngMs: Math.round(performance.now() - t), bad }
}
