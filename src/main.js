import { createCity } from './city.js'
import { createFx } from './fx.js'
import { boot } from './boot.js'
import { svg } from './blume.js'
import { bars, decode, smear, count, run, wait, calm, clamp, mix, smooth, F, ct } from './motion.js'
import { blip, sfx, autoplay, flip, chapter, hijack, carrier } from './sound.js'
import { stops, topics, cams } from './content.js'

const $ = id => document.getElementById(id), body = document.body
const secs = [...document.querySelectorAll('main section')], links = [...document.querySelectorAll('nav a')]
const fx = createFx($('fx'))
$('blume').innerHTML = svg()
secs.forEach(s => { s.style[s.id === 'connect' ? 'minHeight' : 'height'] = `calc(${s.dataset.len} * 100vh)` })
const foot = document.querySelector('footer'), lastPin = document.querySelector('#connect .pin')
const fitPin = () => {
  const st = document.documentElement.style
  st.setProperty('--fh', `${foot.offsetHeight}px`)
  st.setProperty('--pt', `${Math.min(0, innerHeight - lastPin.offsetHeight)}px`)
}
const pinWatch = new ResizeObserver(fitPin); pinWatch.observe(foot); pinWatch.observe(lastPin); addEventListener('resize', fitPin); fitPin()
history.scrollRestoration = 'manual'; if (!location.hash) scrollTo(0, 0)

// What this visit actually produced. Shown back in CONNECT, never sent anywhere.
const seen = { t0: performance.now(), px: 0, dist: 0, clicks: 0, agreed: new Set(), shown: 0, think: [] }
let mx = 0, my = 0, sx = 0, sy = 0, lastY = scrollY, lastM = null
addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; if (lastM) seen.dist += Math.hypot(e.clientX - lastM[0], e.clientY - lastM[1]); lastM = [e.clientX, e.clientY] })
addEventListener('click', () => { seen.clicks++; sfx.click() })
addEventListener('scroll', () => { seen.px += Math.abs(scrollY - lastY); lastY = scrollY }, { passive: true })

const pip = n => `<svg viewBox="0 0 16 16" aria-hidden="true">${[[[6, 6]], [[6, 2], [6, 10]], [[10, 2], [2, 10], [10, 10]], [[6, 2], [0, 10], [6, 10], [12, 10]]][n].map(([x, y]) => `<path d="M${x} ${y}h4v4h-4z"/>`).join('')}</svg>`

// ---------- wave: clay <-> data city
let city = null, wave = 4200, waveTo = 4200, waveTok = 0
function setNight(on, origin) {
  const to = on ? 4200 : -500
  if (to === waveTo) return
  waveTo = to; body.classList.toggle('night', on)
  if (city && origin) city.u.uOrigin.value.set(...origin)
  const from = wave, tok = ++waveTok
  if (calm) { wave = to; return }
  sfx.wave(on)
  run(f => { if (tok !== waveTok) return false; const k = clamp(f / 48); wave = mix(from, to, on ? k ** 1.7 : 1 - (1 - k) ** 2.2); return k < 1 })
}

// ---------- section plates: a label plus one live reading, decoded in when the plate comes on duty
const plates = secs.map(s => s.querySelector('.slab')).filter(Boolean)
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Chicago', hour: '2-digit', minute: '2-digit', second: '2-digit' })
const plate = i => [
  () => ['Chicago, IL', clock.format(new Date())],
  () => [`Node ${Math.max(0, stop) + 1} of ${stops.length}`, stops[Math.max(0, stop)].id],
  () => ['Consent on file', `${seen.agreed.size} of ${topics.length}`],
][i]()
function setPlate(i, fresh = true) {
  const el = plates[i]; if (!el) return
  const [a, b] = plate(i), out = el.querySelector('b')
  el.querySelector('small').textContent = a
  if (fresh) decode(out, b); else if (out.textContent !== b && !out.textContent.includes('*')) out.textContent = b
}
setInterval(() => { if (sec === 0) setPlate(0, false) }, 250)

// ---------- DISCOVER
let stop = -1, flagEls = []
$('stopDice').innerHTML = stops.map((_, i) => `<span>${pip(i)}</span>`).join('')
const flags = stops.map(s => s.flags.map(([t, x, y, z, w]) => {
  const e = document.createElement('div'); e.className = 'flag' + (w ? ' w' : ''); e.textContent = t; e._p = [x, y, z]; $('flags').append(e); return e
}))
function setStop(i) {
  if (i === stop) return
  stop = i; flagEls.forEach(e => e.classList.remove('show')); flagEls = []
  if (i < 0) return
  const s = stops[i], tok = i
  ;[...$('stopDice').children].forEach((d, j) => d.classList.toggle('on', j === i))
  bars($('stopT'), s.t); decode($('stopH'), s.h)
  $('stopP').innerHTML = ct(s.p); setPlate(1)
  flags[i].forEach((e, j) => setTimeout(() => { if (stop === tok) { e.classList.add('show'); flagEls.push(e); blip(1900, .02) } }, calm ? 0 : 420 + j * F * 5))
}

// ---------- IMAGINE
let topic = 0, shownAt = 0, target = null
$('topicDice').innerHTML = topics.map((t, i) => `<button type="button" role="tab" aria-label="${t.t}">${pip(i)}</button>`).join('')
const tabs = [...$('topicDice').children]
function fill(animate = true) {
  const t = topics[topic], ok = seen.agreed.has(topic)
  tabs.forEach((b, i) => { b.classList.toggle('on', i === topic); b.classList.toggle('ok', seen.agreed.has(i)); b.setAttribute('aria-selected', i === topic); b.tabIndex = i === topic ? 0 : -1 })
  $('topicT').textContent = t.t
  $('mode').innerHTML = ct(ok ? 'With ctOS' : 'Without ctOS')
  if (animate) bars($('say'), ok ? t.yes : t.no, { delay: 3 }); else $('say').innerHTML = ct(ok ? t.yes : t.no)
  $('agree').textContent = ok ? (seen.agreed.size === topics.length ? 'Continue' : 'Next') : 'Agree'
  $('agree').classList.toggle('done', ok)
  t.m.forEach(([l, a, b, u], i) => { const dec = (ok ? b : a) % 1 ? 1 : 0; $('l' + i).textContent = l; $('u' + i).textContent = u; count($('n' + i), ok ? a : 0, ok ? b : a, dec) })
  $('statusT').textContent = seen.agreed.size ? `Consent recorded ${seen.agreed.size} of ${topics.length}` : 'Verified operations online'
  shownAt = performance.now(); setPlate(2, animate)
}
const pick = i => { topic = i; smear($('case'), fill) }
tabs.forEach((b, i) => { b.onclick = () => i !== topic && pick(i) })
$('topicDice').onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { pick((topic + d + topics.length) % topics.length); tabs[topic].focus() } }
$('agree').onclick = e => {
  if (seen.agreed.has(topic)) {
    const next = topics.findIndex((_, i) => !seen.agreed.has(i))
    return next < 0 ? $('connect').scrollIntoView() : pick(next)
  }
  seen.think.push(performance.now() - shownAt); seen.agreed.add(topic)
  const r = e.currentTarget.getBoundingClientRect(); fx.ripple(r.x + r.width / 2, r.y + r.height / 2)
  sfx.agree(); fill()
}

// ---------- CONNECT
const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`)
$('sign').onsubmit = async e => {
  e.preventDefault()
  const name = $('name').value.trim() || 'Unregistered', rec = $('record')
  if (name.toLowerCase() === 'dedsec') { $('name').value = ''; return dedsec(false) } // the back door, hinted at when a delete fails
  subject = $('name').value.trim()
  $('sign').classList.remove('in'); await wait(calm ? 0 : F * 13); $('sign').hidden = true
  const secsHere = Math.round((performance.now() - seen.t0) / 1000), n = seen.agreed.size
  const think = seen.think.length ? seen.think.reduce((a, b) => a + b) / seen.think.length / 1000 : 0
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unknown', cm = Math.round(seen.dist / 38)
  const [tag, cls] = n === 4 ? think < 4 ? ['Did not read the terms', ''] : ['Model citizen', 'good'] : n ? ['Partial consent', ''] : ['Withholds consent', 'bad']
  const risk = clamp(Math.round(88 - n * 17 + (think > 6 ? 9 : 0)), 7, 97)
  const word = ['Location', 'Local time', 'Language', 'Display', 'Processor threads', 'Device class', 'Attention span', 'Pointer habits', 'Consent history', 'Compliance']
  const vals = [tz.replace(/_/g, ' '), new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), navigator.language, `${screen.width} × ${screen.height}`, navigator.hardwareConcurrency || 'Hidden',
    matchMedia('(pointer:coarse)').matches ? 'Handheld' : 'Workstation', `${secsHere} s`, `${cm} cm travelled, ${seen.clicks} clicks`, `${n} of 4 agreed`, `${100 - risk}%`]
  const cell = i => i > 2 && i < 13 ? `<span>${word[i - 3]} / ${esc(String(vals[i - 3]))}</span>` : ''
  rec.innerHTML = `<div class="rows">${Array.from({ length: 20 }, (_, i) => `<div class="row" style="--i:${i};--a:${i > 2 && i < 13 ? 8 + (i * 7) % 11 : 0}%">${cell(i)}</div>`).join('')}</div>
  <div class="prof hid ${cls}"><p class="pn">${esc(name)}</p><p class="pt"></p>
  <div class="pm"><span>Risk</span><i><b style="width:${risk}%"></b></i><span>${risk}%</span></div>
  <dl class="pf"><dt>Read before agreeing</dt><dd>${n ? think.toFixed(1) + ' s' : 'Never agreed'}</dd><dt>Looking for the catch</dt><dd>${Math.round(seen.px).toLocaleString('en')} px scrolled</dd><dt>Last known location</dt><dd>${esc(tz.split('/').pop().replace(/_/g, ' '))}</dd></dl>
  <button class="agree recbtn" type="button">Delete my record</button></div>`
  rec.hidden = false; fitPin()
  // start at the top of the record; a closing phone keyboard moves the page, so settle once more unless the visitor scrolls
  let moved = false; const mark = () => { moved = true }
  const settle = () => { if (!moved && Math.abs(lastPin.getBoundingClientRect().top) > 1) scrollTo({ top: $('connect').offsetTop, behavior: 'instant' }) }
  settle(); for (const t of ['touchmove', 'wheel', 'keydown']) addEventListener(t, mark, { once: true, passive: true })
  if (!calm) sfx.rows(20)
  rec.classList.add('go'); rec.focus({ preventScroll: true })
  await wait(calm ? 0 : F * 36)
  settle()
  const p = rec.querySelector('.prof'), pn = p.querySelector('.pn')
  pn.style.setProperty('--em', (pn.offsetWidth - 24) / parseFloat(getComputedStyle(pn).fontSize)) // long names shrink to stay on one line
  p.classList.remove('hid')
  bars(rec.querySelector('.pn'), [name]); decode(rec.querySelector('.pt'), tag); sfx.verdict(cls)
  rec.querySelector('button').onclick = () => { sfx.purge(); dedsec(true) }
}

// ---------- DedSec
const MORSE = { a: '.-', b: '-...', e: '.', f: '..-.', g: '--.', i: '..', l: '.-..', n: '-.', o: '---', r: '.-.', u: '..-', v: '...-', w: '.--', y: '-.--' }
const morse = s => s.split('').map(c => c === ' ' ? '/' : MORSE[c]).join(' '), code = morse('youll never be free again'), freed = morse('now you are free')
/** Terminal output built from this visit. Each log entry is [html, pause after it in ms]. */
function report(asked) {
  const held = !asked && file, n = held ? held.n : seen.agreed.size, who = held ? held.who : subject || 'unregistered', slug = esc(who.toLowerCase())
  let h = 0x811c9dc5; for (const c of who) h = Math.imul(h ^ c.codePointAt(0), 0x01000193) >>> 0
  const id = h.toString(16).padStart(8, '0'), cmd = `<b>$ ctos-records delete --subject ${id} --all-stores</b>`
  let ms = 0, t0 = Date.now()
  const at = () => { ms += 7 + (h >>> (ms % 13)) % 60; const d = new Date(t0 + ms); return `${clock.format(d)}.${String(d.getMilliseconds()).padStart(3, '0')}` }
  const line = (lv, src, msg, gap = 70) => [`<span class="dim ts">${at()}  </span><span class="${{ INFO: 'i', WARN: 'w', DENY: 'e' }[lv]}">${lv}</span>  ${src.padEnd(9)}${msg}`, gap]
  const secsHere = Math.round((performance.now() - seen.t0) / 1000), tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown'
  const rows = held ? held.rows : [['identity', who.toLowerCase()], ['location', tz], ['locale', navigator.language], ['display', `${screen.width}x${screen.height}`], ['dwell', `${secsHere} s`],
    ['scroll', `${Math.round(seen.px)} px`], ['clicks', seen.clicks], ['consent', `${n}/${topics.length}`]]
  if (asked) file = { n, who, rows } // the back door opens this same record later
  const log = asked ? [
    [cmd, 420],
    line('INFO', 'auth', 'session accepted, role=citizen', 160), line('INFO', 'records', `subject ${id} resolved to "${slug}"`),
    line('INFO', 'records', `${rows.length} fields found in 3 stores`, 260), line('WARN', 'policy', 'retention=permanent, owner=blume', 560),
    line('DENY', 'records', 'delete refused: subject does not own this record', 760), ['<span class="dim">exit status 1</span>', 820],
  ] : [
    ['<b>$ ssh dedsec@ctos-chi-0193</b>', 420],
    line('INFO', 'sshd', 'key accepted, role=maintenance', 160), line('WARN', 'audit', 'login outside service window', 480),
    line('WARN', 'audit', 'alert suppressed by operator', 480), line('INFO', 'records', `${rows.length} fields open for "${slug}"`, 520),
  ]
  log.push(['', 60], ['<b>$ cat /srv/records/README.dedsec</b>', 420],
    [n ? `You agreed ${n} time${n > 1 ? 's' : ''}. Nobody made you.` : 'You never agreed. They kept a file anyway.', 260],
    ['They call it a smart city. We call it a witness.', 420], ['', 60], ['<b>Quis custodiet ipsos custodes?</b>', 420], ['', 60],
    [`<span class="dim">carrier 0193.4 kHz, repeating</span>`, 120], [`<span class="i">${code}</span>`, 200])
  const cut = v => { v = String(v); return esc(v.length > 22 ? v.slice(0, 21) + '~' : v) + ' '.repeat(Math.max(0, 24 - Math.min(22, v.length))) }
  const bytes = [...new TextEncoder().encode(rows.map(r => r.join('=')).join(';'))].slice(0, 96), side = [
    `<b>RECORD ${id}</b>`, '', `<span class="dim">${'FIELD'.padEnd(11)}${'VALUE'.padEnd(24)}STATE</span>`,
    ...rows.map(([k, v]) => `${k.padEnd(11)}${cut(v)}<span class="w">kept</span>`), '', '<b>RAW</b>', '']
  for (let i = 0; i < bytes.length; i += 8) {
    const b = bytes.slice(i, i + 8)
    side.push(`<span class="dim">${i.toString(16).padStart(6, '0')}</span>  ${b.map(x => x.toString(16).padStart(2, '0')).join(' ').padEnd(25)}${esc(b.map(x => x > 31 && x < 127 ? String.fromCharCode(x) : '.').join(''))}`)
  }
  // the same command again, this time with rights: each line may carry the index of the field it erases
  const erase = () => {
    t0 = Date.now(); ms = 0
    return [line('INFO', 'auth', 'session accepted, role=maintenance', 160), line('INFO', 'records', `subject ${id} resolved to "${slug}"`, 160),
      line('WARN', 'policy', 'retention=permanent, overridden by maintenance', 620),
      ...rows.map(([k], i) => [...line('INFO', 'erase', k, 190), i]), line('INFO', 'records', `${rows.length} of ${rows.length} fields erased`, 420), ['<span class="dim">exit status 0</span>', 520]]
  }
  const gone = i => { side[3 + i] = `${rows[i][0].padEnd(11)}<span class="wipe">${' '.repeat(22)}</span>  <span class="i">erased</span>` }
  const raw = 6 + rows.length, zero = i => { const len = Math.min(8, bytes.length - i * 8); side[raw + i] = `<span class="dim">${(i * 8).toString(16).padStart(6, '0')}  ${Array(len).fill('00').join(' ').padEnd(25)}${'.'.repeat(len)}</span>` }
  return { log, side, cmd, erase, gone, zero, slug, total: rows.length, stat: `${rows.length} fields  0 deleted  ${asked ? 'exit 1' : 'session open'}` }
}
let dedOn = false, subject = '', file = null, wiped = false
/** A real delete: everything this visit collected and the one thing kept in the browser. Nothing was ever sent anywhere. */
function forget() {
  Object.assign(seen, { t0: performance.now(), px: 0, dist: 0, clicks: 0, think: [] }); seen.agreed.clear()
  file = null; subject = ''; $('record').innerHTML = ''; wiped = true
  try { localStorage.removeItem('sound') } catch {}
}
async function dedsec(asked) {
  if (dedOn) return
  dedOn = true; body.classList.add('held'); $('ded').hidden = false; $('reboot').classList.add('hid'); $('run').hidden = true
  const c = $('dedc'), g = c.getContext('2d'); c.width = 320; c.height = Math.round(320 * innerHeight / innerWidth)
  let amp = 1
  run(() => { // horizontal slices and dither blocks, no fast full-screen flashing
    if (!dedOn) return false
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, c.width, c.height)
    const m = calm ? 0 : amp * 26 + 1.5
    for (let i = 0; i < m; i++) { const y = Math.random() * c.height | 0, w = Math.random() ** 2 * 200 | 0, x = Math.random() * 340 - 20 | 0, v = Math.random() < .12 ? '#3ac7f5' : `hsl(0 0% ${amp > .1 ? 20 + Math.random() * 65 : 16}%)`; g.fillStyle = v; for (let k = 0; k < w; k += 2) g.fillRect(x + k + (y & 1), y, 1, 1 + (Math.random() * 2 | 0)) }
    amp *= .965
  })
  hijack(true); sfx.glitch()
  const { log, side, stat, cmd, erase, gone, zero, slug, total } = report(asked)
  $('dLog').innerHTML = $('dSide').innerHTML = $('dEnd').innerHTML = ''; $('dStat').textContent = 'connecting'
  $('dHost').textContent = 'dedsec@ctos-chi-0193:/srv/records'
  const tick = () => { $('dClock').textContent = `${clock.format(new Date())} CHI` }
  tick(); const timer = setInterval(() => dedOn ? tick() : clearInterval(timer), 500)
  await wait(calm ? 0 : 500)
  const cursor = '<i class="cur"></i>', out = $('dLog'), lines = []
  const show = (tail = '') => { out.innerHTML = lines.map(l => l + '\n').join('') + tail + cursor; out.scrollTop = out.scrollHeight }
  const type = async html => {
    const c = html.slice(3, -4), ms = Math.min(950, c.length * 24)
    sfx.type(c.length, ms); await run(f => { const n = 2 + Math.floor(f * F / ms * c.length); show(`<b>${c.slice(0, n)}</b>`); return dedOn && n < c.length })
  }
  const print = async (entries, each) => { // commands are typed, output lands a line at a time with irregular gaps, the way a real tool prints it
    for (const [html, gap, mark] of entries) {
      if (!dedOn) return
      if (!calm) { if (html.startsWith('<b>$')) { await type(html); sfx.enter() } else sfx.line(html, gap) }
      lines.push(html); each?.(mark)
      if (!calm) { show(); await wait(gap) }
    }
    show()
  }
  const end = (cls, title, text) => { $('dEnd').innerHTML = `<p class="${cls}"><strong>${title}</strong><span>${text}</span></p>`; out.scrollTop = out.scrollHeight }
  const pause = ms => wait(calm ? 0 : ms), leave = () => { $('reboot').classList.remove('hid'); $('reboot').focus() }

  if (calm) $('dSide').innerHTML = side.join('\n')
  else { sfx.dump(side.length); run(f => { $('dSide').innerHTML = side.slice(0, Math.floor(f / 1.3)).join('\n'); return dedOn && f / 1.3 < side.length + 1 }) }
  await print(log.slice(0, -1)); carrier(code); await print(log.slice(-1))
  $('dStat').textContent = stat
  await pause(500)
  if (asked) {
    if (calm) sfx.denied(); else sfx.failed()
    end('', 'Delete failed', 'Your record was not deleted. ctOS owns it, and ctOS said no. Everything it knows about you is still on file.')
    await pause(1300); await print([['', 0], ['<span class="i">// front door is locked. sign in as us. - dedsec</span>', 400]])
    return leave()
  }
  sfx.ready(); end('ok', 'Access granted', 'DedSec let you in with maintenance rights. The same delete command is ready. This time it will work.')
  await pause(700); lines.push(''); if (!calm) await type(cmd); show(cmd)
  leave(); $('run').hidden = false; $('run').focus()
  $('run').onclick = async () => {
    $('run').hidden = true; $('reboot').classList.add('hid'); out.focus({ preventScroll: true }); $('dEnd').innerHTML = ''; $('dStat').textContent = 'deleting'
    carrier(''); sfx.enter(); lines.push(cmd); show(); await pause(420)
    const paint = () => { $('dSide').innerHTML = side.join('\n') }
    let done = 0
    await print(erase(), i => { if (i === undefined) return; gone(i); paint(); sfx.erase(i); $('dStat').textContent = `${total} fields  ${++done} deleted` })
    const n = side.length - 6 - total
    for (let i = 0; i < n; i++) { zero(i); if (!calm) { paint(); sfx.erase(total); await wait(F * 1.5) } }
    lines.forEach((l, i) => { lines[i] = l.replace(`"${slug}"`, () => `<span class="wipe">${' '.repeat(9)}</span>`) }); show() // the name goes from the log too
    paint(); forget(); $('dStat').textContent = `${total} fields  ${total} deleted  exit 0`
    await pause(500); sfx.freed(); end('ok', 'Record deleted', 'ctOS no longer knows who you are.')
    await pause(1600); carrier(freed, true); await print([['', 0], [`<span class="i">${freed}</span>`, 0]])
    await pause(2000); leave()
  }
}
$('reboot').onclick = () => {
  dedOn = false; hijack(false); sfx.reboot(); $('ded').hidden = true; body.classList.remove('held')
  seen.agreed.clear(); seen.think = []; topic = 0; fill(false)
  $('record').hidden = true; $('record').classList.remove('go'); $('sign').hidden = wiped; $('none').hidden = !wiped; $('name').value = ''; subject = ''
  scrollTo({ top: 0, behavior: 'instant' }); sec = -1; ded.reveal()
}
addEventListener('keydown', e => { if (!dedOn) return; if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === $('reboot') && !$('run').hidden ? $('run') : $('reboot')).focus() } else if (e.key === 'Escape' && !$('reboot').classList.contains('hid')) $('reboot').click() })
$('again').onclick = () => { wiped = false; $('none').hidden = true; $('sign').hidden = false; $('sign').classList.add('in'); $('name').focus({ preventScroll: true }) }
let typed = ''
addEventListener('keydown', e => { if (e.target.id === 'name' || e.key.length > 1) return; typed = (typed + e.key.toLowerCase()).slice(-6); if (typed === 'dedsec') dedsec(false) })
$('snd').onclick = flip
autoplay(st => { $('snd').className = st; $('snd').querySelector('.st').textContent = st === 'on' ? 'Sound on' : 'Sound off' })

// ---------- scroll state
const ded = { reveal: () => bars(document.querySelector('#believe h1'), ['ctOS:', 'Building', 'Smart Cities'], { delay: 8 }) }
let sec = -1, live = false
const cam = [...cams.hero], path = [cams.hero, ...stops.map(s => s.cam)]
const lerpK = (a, b, k) => a.map((v, i) => mix(v, b[i], k))
function state() {
  const vh = innerHeight, y = scrollY
  let i = secs.findLastIndex(s => y >= s.offsetTop - vh * .45); if (i < 0) i = 0
  const s = secs[i], p = clamp((y - s.offsetTop) / Math.max(1, s.offsetHeight - vh)), enter = clamp((y - s.offsetTop + vh * .45) / (vh * .45))
  let want
  if (i === 0) want = lerpK(cams.hero, cams.heroEnd, smooth(p))
  else if (i === 1) { // dwell on each stop, travel between them
    const q = p * stops.length, k = Math.min(stops.length - 1, Math.floor(q)), fr = q - k
    want = k < stops.length - 1 ? lerpK(path[k + 1], path[k + 2], smooth(clamp((fr - .62) / .38)) * .5) : [...path[k + 1]]
    if (live) setStop(k)
  } else if (i === 2) want = lerpK(cams.night, cams.nightEnd, p)
  else want = [...cams.top]
  if (i !== 1) setStop(-1)
  if (i !== sec && live) {
    sec = i; links.forEach((l, j) => { l.classList.toggle('on', j === i); j === i ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current') })
    chapter(i); setNight(i > 1, i > 1 ? [-200, 0, -100] : undefined)
    if (i === 2) fill(); else if (i === 0) setPlate(0)
    body.classList.toggle('top', i === 3)
    for (const id of ['sign', 'none']) $(id).classList.toggle('in', i === 3)
  }
  $('pAll').style.transform = `scaleX(${clamp(y / (document.documentElement.scrollHeight - vh))})`
  $('pSec').style.transform = `scaleX(${.18 * p})`
  return { i, p, enter, want }
}

let rz = 0
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (sec === 2) fill(false) }, 150) }) // re-wrap the bar lines

let mesh = 0, last = performance.now()
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now
  const st = state(), ease = calm ? 1 : 1 - Math.exp(-dt * 3.4)
  sx += (mx - sx) * (1 - Math.exp(-dt * 4)); sy += (my - sy) * (1 - Math.exp(-dt * 4))
  for (let k = 0; k < 6; k++) cam[k] += (st.want[k] - cam[k]) * ease
  mesh += ((st.i === 2 && live ? 1 : 0) - mesh) * (calm ? 1 : 1 - Math.exp(-dt * 5))
  if (st.i === 2) { const a = document.querySelectorAll('.orb b'), r0 = a[0].getBoundingClientRect(), r1 = a[1].getBoundingClientRect(); target = { x0: r0.right, x1: r1.left, y: (r0.top + r1.bottom) / 2 } }
  if (city) {
    city.u.uWave.value = wave
    city.view(cam, calm ? 0 : sx, calm ? 0 : sy); city.render(calm ? 3 : t % 3600)
    const wide = innerWidth > 760, box = $('stopP').closest('.stop').getBoundingClientRect()
    const clear = (e, [x, y]) => wide ? x > $('stopP').getBoundingClientRect().right + 16 : y < box.top || y - 44 > box.bottom || x > box.right || x + e.offsetWidth < box.left
    for (const e of flagEls) {
      const p = city.project(e._p)
      e.style.visibility = p && clear(e, p) ? '' : 'hidden'
      if (p) e.style.transform = `translate(${p[0].toFixed(1)}px,${(p[1] - 40).toFixed(1)}px)`
    }
  }
  fx.draw(calm ? 3 : t, { scroll: scrollY / innerHeight, mx: calm ? 0 : sx, my: calm ? 0 : sy, night: body.classList.contains('night'), mesh, target: st.i === 2 ? target : null })
  // the status lamp blinks the old site's hidden Morse line
  const u = code[Math.floor(t * 5) % code.length]; $('lamp').style.backgroundColor = u === '-' ? '#c8d300' : u === '.' ? '#8a9200' : ''
}

let prog = 0
const loading = createCity($('gl'), import.meta.env.BASE_URL, p => { prog = p * .97 }).then(c => { city = c; prog = 1 }, err => { console.error('City unavailable, continuing without 3D:', err); body.classList.add('nogl'); prog = 1 })
await document.fonts.load('400 20px Heros'); await document.fonts.load('700 20px Heros')
plates.forEach((_, i) => setPlate(i, false)); fill(false); requestAnimationFrame(frame)
await boot($('boot'), () => prog, () => {
  body.classList.remove('booting'); live = true
  const h = secs.find(s => '#' + s.id === location.hash); if (h && h !== secs[0]) h.scrollIntoView({ behavior: 'instant' })
  setNight(false); state(); ded.reveal()
})
body.classList.add('booted'); await loading
