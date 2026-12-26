// Uses every button on the landing page. Load it with a script tag, then: await testLanding()
window.testLanding = async (part = 'all') => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), bad = [], all = (s, el = document) => [...el.querySelectorAll(s)], id = n => document.getElementById(n)
  const ok = (name, yes, more = '') => { if (!yes) bad.push(name + ' ' + more) }, until = async (f, ms = 6000) => { const t = performance.now(); while (!f() && performance.now() - t < ms) await wait(50); return !!f() }
  const button = (text, el) => all('button', el).find(b => b.textContent.trim() === text), go = async n => { id(n).scrollIntoView({ behavior: 'instant' }); await wait(1300) }
  const type = (input, text) => { input.focus(); input.value = text; input.dispatchEvent(new Event('input', { bubbles: true })) }
  const on = p => part === 'all' || part === p, body = () => { const r = document.querySelector('.traveller').getBoundingClientRect(); return [r.left + r.width / 2, r.bottom - 0.244 * r.width] } // where its feet are in its box
  const stands = s => { const slot = all(s).find(e => e.offsetParent), a = slot.getBoundingClientRect(), [x, y] = body(); return Math.abs(a.left + a.width / 2 - x) < 6 && Math.abs(a.bottom - y) < 30 }
  await until(() => document.documentElement.dataset.jelly === 'live', 15000); ok('live jelly', document.documentElement.dataset.jelly === 'live')
  if (on('hero')) {
    ok('stands in the hero', await until(() => stands('.crew__slot'), 2500)); ok('picture gone', await until(() => getComputedStyle(document.querySelector('.crew__still')).display === 'none', 1500))
    const b = document.querySelector('.nav__rest'); b.click(); await wait(200); ok('pause', b.getAttribute('aria-label') === 'Play motion'); await go('moods'); ok('stands while paused', await until(() => stands('.moods__slot'), 2500))
    const at = document.querySelector('.moods__line b').textContent; await wait(3000); ok('moods wait', document.querySelector('.moods__line b').textContent === at); b.click(); await wait(200); ok('play', b.getAttribute('aria-label') === 'Pause motion')
    for (const a of all('a')) ok('link', a.getAttribute('href') && !/undefined/.test(a.href) && (!/^#/.test(a.getAttribute('href')) || id(a.getAttribute('href').slice(1))), a.outerHTML.slice(0, 80))
    ok('one h1', all('h1').length === 1); ok('nothing sticks out', document.documentElement.scrollWidth <= innerWidth, document.documentElement.scrollWidth + '')
  }
  if (on('studio')) {
    await go('studio'); const el = id('studio'), open = () => all('a', el).find(a => /Open in studio/.test(a.textContent)).href
    ok('stands in the studio', await until(() => stands('.maker__slot'), 3000))
    for (const t of all('.tile', el)) { t.click(); await wait(60); ok('tile', t.getAttribute('aria-pressed') === 'true', t.textContent) }
    for (const d of all('.dot', el)) { d.click(); await wait(40); ok('color', d.getAttribute('aria-pressed') === 'true', d.getAttribute('aria-label')) }
    for (const s of all('.switch button', el)) { s.click(); await wait(40); ok('nature', s.getAttribute('aria-pressed') === 'true', s.textContent) }
    ok('link holds it', /shape=droplet/.test(open()) && /color=ff7ccf/.test(open()) && /eyes=/.test(open()) && /nature=shy/.test(open()), open())
    ok('photos', await until(() => all('.tile__pic img', el).every(p => p.classList.contains('is-done')), 9000), all('.tile__pic img:not(.is-done)', el).length + ' left')
  }
  if (on('events')) {
    await go('events'); const el = id('events'), tab = async n => { all('[role=tab]', el)[n].click(); await wait(900) }
    const f = el.querySelector('form'), { email, password } = f.elements, note = () => f.querySelector('[aria-live]').textContent
    type(email, 'me@example.com'); await wait(200); type(password, 'nope'); await wait(200); f.requestSubmit(); await wait(100); ok('wrong password', /Wrong/.test(note()), note())
    type(password, 'Jelly'); await wait(100); f.requestSubmit(); await wait(100); ok('right password', /Welcome/.test(note()), note()); ok('email kept', email.value === 'me@example.com', email.value); document.activeElement.blur()
    await tab(1); for (const q of ['Can I return these?', 'Do you ship to Nepal?']) { await until(() => !button(q, el).disabled); button(q, el).click(); await wait(300); ok('waits', button(q, el).disabled); ok('answer', await until(() => !button(q, el).disabled, 8000)) }
    ok('answers', /nine days/.test(el.textContent)); ok('three lines at most', all('.demo__log > p', el).length <= 3)
    await tab(2); await wait(2400); while (all('.demo__shop li:not(.demo__none)', el).length < 2) { button('Add gummies', el).click(); await wait(150) }
    ok('total', !!button('Pay $7.50', el)); button('Pay $7.50', el)?.click(); await wait(200); ok('thanks', /Thank you/.test(el.textContent)); ok('empty again', await until(() => /Nothing in here/.test(el.textContent) && button('Pay', el)?.disabled))
    await tab(3); ok('stands between the fours', await until(() => stands('.demo__zero'), 2500)); ok('code of the 404', /mood="sad"/.test(id('events-panel').textContent))
    all('[role=tab]', el)[3].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); ok('arrow keys', await until(() => all('[role=tab]', el)[0].getAttribute('aria-selected') === 'true' && document.activeElement === all('[role=tab]', el)[0], 1500))
  }
  if (on('moods')) {
    await go('moods'); const el = id('moods'), said = () => el.querySelector('.moods__line b').textContent
    for (const b of all('.chip', el)) { b.click(); await wait(120); ok('mood', b.getAttribute('aria-pressed') === 'true' && said() === `"${b.textContent}"`, b.textContent) }
    ok('nine moods', all('.chip', el).length === 9); await wait(3000); ok('choice stays', said() === '"idle"', said())
  }
  if (on('install')) {
    await go('install'); const el = id('install'), five = all('[role=tab]', el); ok('five guides', five.length === 5)
    for (const t of five) { t.click(); await wait(80); ok('guide', /jelly-buddy/.test(id('install-panel').textContent), t.textContent) }
    five[0].click(); await wait(80); el.querySelector('.code__copy').click(); await wait(300); ok('copy answers', /Copied|Selected/.test(el.querySelector('.code__copy').textContent), el.querySelector('.code__copy').textContent)
  }
  if (on('gallery')) {
    await go('gallery'); const links = all('.gallery a'), pics = all('.gallery img'); await until(() => pics.every(p => p.naturalWidth), 5000)
    ok('16 characters', new Set(links.map(a => a.href)).size === 16 && links.every(a => /\/studio\/#v=1&/.test(a.href))); ok('pictures', pics.every(p => p.naturalWidth === 380), pics.filter(p => !p.naturalWidth).length + ' missing')
    await go('contact'); ok('sleeps on the button', await until(() => stands('.closing__slot'), 2500))
  }
  return { bad }
}
