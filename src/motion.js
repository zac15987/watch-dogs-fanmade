// Motion primitives, timed in frames at 30 fps as measured in the reference footage (docs/motion-analysis.md).
import { sfx } from './sound.js'

export const F = 1000 / 30
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = t => t * t * (3 - 2 * t)
export const wait = ms => new Promise(r => setTimeout(r, ms))

/** run fn(frame) every animation frame until it returns false */
export const run = fn => new Promise(done => {
  const t0 = performance.now()
  const tick = t => fn(Math.max(0, t - t0) / F) === false ? done() : requestAnimationFrame(tick)
  requestAnimationFrame(tick)
})

const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`)
export const ct = s => esc(s).replace(/ctOS/g, '<span class="ct">ct</span>OS')

/** Split text into the lines the browser would wrap to. */
function wrap(el, text) {
  el.innerHTML = text.split(' ').map(w => `<span style="display:inline-block">${ct(w)}</span>`).join(' ')
  const out = []
  let y = null
  ;[...el.children].forEach((s, i) => {
    const w = text.split(' ')[i]
    if (y === null || s.offsetTop - y > 12) { out.push(w); y = s.offsetTop } else out[out.length - 1] += ' ' + w
  })
  return out
}

/** Title bars. Lines start 6f apart; bar fills in 5f, holds to f11, then leaves at 6.25% of viewport width per frame. */
export function bars(el, lines, { delay = 0 } = {}) {
  const token = el._bars = {}
  if (typeof lines === 'string') lines = wrap(el, lines)
  el.innerHTML = lines.map(l => `<span class="ln pre" data-t="${esc(l.replace(/ctOS/g, 'ᴄᴛOS'))}"><span>${ct(l)}</span></span> `).join('')
  const ls = [...el.children]
  if (calm) { ls.forEach(l => l.classList.remove('pre')); return Promise.resolve() }
  sfx.bars(ls.length)
  const em = parseFloat(getComputedStyle(el).fontSize)
  const w = ls.map((l, i) => l.offsetWidth + em * (i % 2 ? 1.5 : .8)), v = innerWidth * .0625
  return run(fr => {
    if (el._bars !== token) return false
    let live = false
    ls.forEach((l, i) => {
      const f = fr - delay - i * 6
      if (f < 0) { live = true; return }
      const out = Math.max(0, f - 11) * v
      if (out > innerWidth * 1.2) { l.classList.remove('run', 'pre', 'first'); return }
      live = true
      l.classList.remove('pre'); l.classList.add('run'); l.classList.toggle('first', out === 0)
      l.style.setProperty('--l', out + 'px')
      l.style.setProperty('--r', w[i] * clamp(f / 5) + out + 'px')
      l.style.setProperty('--b', (f < 5 || out ? em * .28 : 0) + 'px')
    })
    return live
  })
}

/** Asterisk decode: Module I*********** -> Module Initialized, one character per 1.5f. */
export function decode(el, text) {
  const token = el._dec = {}
  if (calm) { el.innerHTML = ct(text); return Promise.resolve() }
  sfx.decode(text.length)
  return run(f => {
    if (el._dec !== token) return false
    const n = Math.floor(f / 1.5)
    if (n >= text.length) { el.innerHTML = ct(text); return false }
    el.textContent = text.slice(0, n) + '*'.repeat(text.length - n)
  })
}

/** Horizontal smear used for every ctOS screen change: 3f out, swap, 4f in. */
export async function smear(el, swap) {
  sfx.smear()
  if (calm) { swap(); return }
  const b = document.getElementById('smearBlur')
  const set = (k, d) => { b.setAttribute('stdDeviation', `${k * 70} 0`); el.style.transform = `translateX(${d * k * 60}px) scaleX(${1 + k * .12})`; el.style.opacity = 1 - k * .55 }
  el.classList.add('smear')
  await run(f => { set(clamp(f / 3), -1); return f < 3 })
  swap()
  await run(f => { const k = 1 - clamp(f / 4); set(k * k, 1); return f < 4 })
  el.classList.remove('smear'); el.style.transform = el.style.opacity = ''
}

export function count(el, from, to, dec = 0, frames = 16) {
  const token = el._cnt = {}
  if (calm) { el.textContent = to.toFixed(dec); return }
  run(f => { if (el._cnt !== token) return false; const k = clamp(f / frames); el.textContent = mix(from, to, 1 - (1 - k) ** 3).toFixed(dec); return k < 1 })
}
