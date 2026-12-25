// Uses every button on the landing page. Load it with a script tag, then: await testLanding()
window.testLanding = async (part = 'all') => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), bad = [], all = (s, el = document) => [...el.querySelectorAll(s)], stop = n => document.querySelector(`[data-stop=${n}]`)
  const ok = (name, yes, more = '') => { if (!yes) bad.push(name + ' ' + more) }, until = async (f, ms = 6000) => { const t = performance.now(); while (!f() && performance.now() - t < ms) await wait(50); return !!f() }
  const button = (text, el) => all('button', el).find(b => b.textContent.trim() === text), go = async n => { stop(n).scrollIntoView({ behavior: 'instant', block: 'center' }); await wait(1300) }
  const type = (input, text) => { input.focus(); input.value = text; input.dispatchEvent(new Event('input', { bubbles: true })) }
  const on = p => part === 'all' || part === p
  if (on('moods')) {
    await go('moods'); const el = stop('moods')
    for (const f of ['happy', 'surprised', 'thinking', 'cheeky', 'excited', 'shy', 'sorry', 'asleep', 'at ease']) { const b = button(f, el); b?.click(); await wait(120); ok('mood', b?.getAttribute('aria-pressed') === 'true' && all('h2 .sr-only', el)[0]?.textContent === f, f) }
    const kept = button('at ease', el); await wait(3000); ok('choice stays', kept.getAttribute('aria-pressed') === 'true')
  }
  if (on('login')) {
    await go('login'); const f = stop('login').querySelector('form'), { email, password } = f.elements, note = () => f.querySelector('[aria-live]').textContent
    type(email, 'me@example.com'); await wait(200); type(password, 'nope'); await wait(200); f.requestSubmit(); await wait(100); ok('wrong password', /not it/.test(note()), note())
    type(password, 'Jelly'); await wait(100); f.requestSubmit(); await wait(100); ok('right password', /Welcome/.test(note()), note()); ok('email kept', email.value === 'me@example.com', email.value); document.activeElement.blur()
  }
  if (on('chat')) {
    await go('chat'); const el = stop('chat'); for (const q of ['Can I return these?', 'Do you ship to Nepal?']) { await until(() => !button(q, el).disabled); button(q, el).click(); await wait(300); ok('waits', button(q, el).disabled); ok('answer', await until(() => !button(q, el).disabled, 8000)) }
    ok('answers', /label right now/.test(el.textContent) && /nine days/.test(el.textContent)); ok('four lines at most', all('[aria-live] > p', el).length <= 4)
  }
  if (on('shop')) {
    await go('shop'); const el = stop('shop'); await wait(2200); while (all('li.flex', el).length < 2) { button('Add gummies', el).click(); await wait(150) }
    ok('total', !!button('Pay $7.50', el)); button('Pay $7.50', el)?.click(); await wait(200); ok('thanks', /Thank you/.test(el.textContent)); ok('empty again', await until(() => /Nothing in here/.test(el.textContent) && button('Pay', el)?.disabled))
  }
  if (on('code')) {
    for (const n of ['login', 'chat', 'shop', 'lost']) {
      await go(n); button('See the code', stop(n)).click(); ok('dialog', await until(() => document.querySelector('[role=dialog]')), n); await wait(350); const box = document.querySelector('[role=dialog]'), color = new URLSearchParams(stop(n).dataset.look).get('color'), own = new URLSearchParams(location.hash.slice(1)).get('color')
      for (const t of all('[role=tab]', box)) { t.click(); await wait(120); const text = all('[role=tabpanel]', box).filter(p => !p.hidden).map(p => p.textContent).join(''); ok('code', text.includes(own || color) && text.includes(t.textContent === 'React' ? "from 'jelly-buddy/react'" : '<jelly-buddy'), n + ' ' + t.textContent) }
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); ok('escape closes', await until(() => !document.querySelector('[role=dialog]'), 1500), n)
    }
    await go('get'); const el = stop('get'), five = all('[role=tab]', el); for (const t of five) { t.click(); await wait(80); ok('guide', all('[role=tabpanel]', el).filter(p => !p.hidden).some(p => p.textContent.includes('jelly-buddy')), t.textContent) } ok('five guides', five.length === 5)
    el.querySelector('summary').click(); await wait(100); ok('options', all('dt', el).length >= 15 && el.querySelector('details').open)
  }
  if (on('wall')) {
    const links = all('a[href*="/studio/#v=1"]'), pics = () => all('img[src*="/wall/"]').filter(p => { const r = p.getBoundingClientRect(); return r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight }); links[0]?.scrollIntoView({ behavior: 'instant', block: 'center' }); await wait(1500)
    ok('16 characters', new Set(links.map(a => a.href)).size === 16, links.length + ''); ok('pictures', pics().length > 5 && pics().every(p => p.complete && p.naturalWidth === 380), pics().filter(p => !p.naturalWidth).length + ' missing of ' + pics().length)
    ok('nothing sticks out', document.documentElement.scrollWidth <= innerWidth, document.documentElement.scrollWidth + '')
    for (const a of all('a')) ok('link', a.getAttribute('href') && !/undefined/.test(a.href), a.textContent)
  }
  return { bad }
}
