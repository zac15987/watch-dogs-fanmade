// Score and sound effects (docs/audio-design.md).
const TRACKS = ['civic', 'grid', 'night', 'pursuit'] // one per section, all 80 s at 96 bpm, so they swap on the beat
const LOOP = 80, PAD = .25, BEAT = .625              // each file carries PAD seconds of its own loop on both sides, which hides the codec's edge silence
const MUSIC = .62, SFX = .5
let ac = null, on = false, out, tone, music, fx, room, dest, hissBuf, epoch = 0, want = 0, now = null, timer = 0, bed = null
const cache = new Map(), last = {}

function setup() {
  ac = new AudioContext({ latencyHint: 'interactive' })
  const lim = new DynamicsCompressorNode(ac, { threshold: -8, knee: 6, ratio: 12, attack: .003, release: .18 })
  out = new GainNode(ac, { gain: 0 }); out.connect(lim).connect(ac.destination)
  music = new GainNode(ac, { gain: MUSIC }); tone = new BiquadFilterNode(ac, { type: 'lowpass', frequency: 20000, Q: .4 }); music.connect(tone).connect(out)
  fx = new GainNode(ac, { gain: SFX }); fx.connect(out)
  hissBuf = new AudioBuffer({ length: ac.sampleRate * 2, sampleRate: ac.sampleRate })
  const d = hissBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  // the terminal sits in a small hard room; dry blips sound like a phone menu
  const n = Math.round(ac.sampleRate * .7), ir = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: ac.sampleRate })
  for (const c of [0, 1]) { const b = ir.getChannelData(c); for (let i = 0; i < n; i++) b[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 7) * Math.min(1, i / 300) }
  room = new GainNode(ac); room.connect(fx); room.connect(new ConvolverNode(ac, { buffer: ir })).connect(new GainNode(ac, { gain: .32 })).connect(fx); dest = fx
}
const glide = (p, v, s) => { const t = ac.currentTime; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v, t + s) }

// Sound is wanted from the first frame. Chrome and Safari may hold it back until the visitor clicks, taps or presses a key
// (moving the mouse and scrolling don't count), so we ask at once and, if refused, let the first such gesture anywhere bring it in.
const audible = () => on && ac.state === 'running' // while held back nothing is scheduled, or it would all sound at once later
const poke = e => { if (!e.target.closest?.('#snd')) ac.resume() } // the switch has its own handler
const listen = v => { for (const g of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) window[v ? 'addEventListener' : 'removeEventListener'](g, poke, { capture: true, passive: true }) }
let tell = () => {}
function changed() {
  if (audible()) { listen(false); glide(out.gain, 1, now ? .4 : 1.2); swap() }
  else if (on && !document.hidden) listen(true)
  tell(audible() ? 'on' : on ? 'held' : 'off')
}
export function sound(v) {
  on = v
  if (on) { if (!ac) { setup(); ac.onstatechange = changed } ac.resume(); changed(); swap() }
  else if (ac) { listen(false); glide(out.gain, 0, .15); setTimeout(() => { if (!on) ac.suspend() }, 250); tell('off') }
}
/** Start on page load unless this visitor switched sound off before. onState gets 'on', 'held' or 'off'. */
export function autoplay(onState) {
  tell = onState; let off = false
  try { off = localStorage.getItem('sound') === 'off' } catch {}
  if (!off) sound(true)
}
export const flip = () => { const v = !(on && audible()); sound(v); try { localStorage.setItem('sound', v ? 'on' : 'off') } catch {} }
document.addEventListener('visibilitychange', () => { if (!on) return; if (document.hidden) ac.suspend(); else { listen(true); ac.resume() } })

// ---------- score
/** Which section is on screen. Waits a moment so scrolling past a section doesn't start its track. */
export function chapter(i) { want = i; clearTimeout(timer); timer = setTimeout(swap, 400) }

const load = name => {
  if (!cache.has(name)) cache.set(name, fetch(`${import.meta.env.BASE_URL}audio/${name}.mp3`)
    .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer() }).then(b => ac.decodeAudioData(b)).catch(e => { cache.delete(name); throw e }))
  return cache.get(name)
}
async function swap() {
  const name = TRACKS[want]
  if (!on || now?.name === name) return
  let buffer
  try { buffer = await load(name) } catch (e) { console.warn('Music unavailable, effects only:', e); return }
  for (const k of cache.keys()) if (k !== name && k !== now?.name) cache.delete(k) // a decoded track is about 30 MB
  if (!audible() || TRACKS[want] !== name || now?.name === name) return
  const t = ac.currentTime + .05, first = !now
  if (first) epoch = t
  const at = first ? t : epoch + Math.ceil((t - epoch) / BEAT) * BEAT, len = first ? .6 : BEAT * 4
  const src = new AudioBufferSourceNode(ac, { buffer, loop: true, loopStart: PAD, loopEnd: PAD + LOOP }), gain = new GainNode(ac, { gain: 0 })
  src.connect(gain).connect(music); src.start(at, PAD + (at - epoch) % LOOP)
  gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(1, at + len)
  if (now) { const g = now.gain.gain; g.cancelScheduledValues(0); g.setValueAtTime(g.value, at); g.linearRampToValueAtTime(0, at + len); now.src.stop(at + len + .1) }
  now = { name, src, gain }
}

/** DedSec cuts the score dead. What is left is the room: quiet enough that every line on the terminal stands clear of it. */
export function hijack(v) {
  if (!ac) return
  glide(music.gain, v ? 0 : MUSIC, v ? .04 : 1.2)
  if (v && audible() && !bed) {
    const all = new GainNode(ac, { gain: 1 }), air = new GainNode(ac, { gain: 1 }), src = []; air.connect(all)
    const add = (s, type, f, Q, gain, at = .5, to = air) => { s.connect(new BiquadFilterNode(ac, { type, frequency: f, Q })).connect(new GainNode(ac, { gain })).connect(to); s.start(ac.currentTime + at); src.push(s); return s }
    add(new OscillatorNode(ac, { type: 'sawtooth', frequency: 55 }), 'lowpass', 300, 1, .05)      // mains
    add(new OscillatorNode(ac, { type: 'sine', frequency: 1076 }), 'lowpass', 4000, 1, .004)       // spindle whine, as measured on an old disk
    add(new AudioBufferSourceNode(ac, { buffer: hissBuf, loop: true }), 'bandpass', 1800, .5, .012) // fan
    all.connect(fx); bed = { all, air, add, stop: () => src.forEach(s => s.stop(ac.currentTime + .2)) }
  } else if (!v && bed) { glide(bed.all.gain, 0, .15); bed.stop(); bed = null }
}
/** The carrier starts when its line appears on screen and keys `morse` until the reboot; an empty string stops it. The last message is sent once while the room dies away. */
export function carrier(morse, last = false) {
  if (!audible() || !bed) return
  bed.key?.stop(); bed.key = null
  if (!morse) return
  if (last) glide(bed.air.gain, 0, 3)
  const sr = ac.sampleRate, u = Math.round(sr * (last ? .055 : .08)), marks = []; let n = 0
  for (const c of morse) { const len = c === '.' ? u : c === '-' ? u * 3 : 0; if (len) { marks.push([n, len]); n += len + u } else n += u * 2 }
  const buffer = new AudioBuffer({ length: n + u * 12, sampleRate: sr }), d = buffer.getChannelData(0), e = sr * .004
  for (const [at, len] of marks) for (let k = 0; k < len; k++) d[at + k] = Math.sin(2 * Math.PI * 1174.7 * k / sr) * Math.min(1, k / e, (len - k) / e)
  bed.key = bed.add(new AudioBufferSourceNode(ac, { buffer, loop: !last }), 'bandpass', 1174, 1, .11, .1, bed.all)
}

// ---------- effects: two voices, everything else is a recipe
export function blip(freq = 1400, len = .025, type = 'square', to = freq, vol = .06, wait = 0) {
  if (!audible()) return
  const t = ac.currentTime + wait, o = new OscillatorNode(ac, { type, frequency: freq }), g = new GainNode(ac, { gain: 0 })
  o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + len + .002)
  o.connect(g).connect(dest); o.start(t); o.stop(t + len + .01)
}
function hiss(from, to, len, vol, { q = 1.2, rise = .1, wait = 0 } = {}) {
  if (!audible()) return
  const t = ac.currentTime + wait, s = new AudioBufferSourceNode(ac, { buffer: hissBuf, loop: true }), f = new BiquadFilterNode(ac, { type: 'bandpass', frequency: from, Q: q }), g = new GainNode(ac, { gain: 0 })
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * rise); g.gain.exponentialRampToValueAtTime(.0001, t + len)
  s.connect(f).connect(g).connect(dest); s.start(t, Math.random()); s.stop(t + len + .02)
}
const thud = (vol = .5, wait = 0) => blip(150, .16, 'sine', 42, vol, wait)
const often = (k, ms) => { const t = performance.now(); if (t - (last[k] ?? -1e9) < ms) return false; last[k] = t; return true } // simultaneous copies would only add up to noise

const inRoom = fn => (...a) => { if (!audible()) return; dest = room; fn(...a); dest = fx }
const semi = n => 2 ** ((Math.random() * 2 - 1) * n / 12) // never the same hit twice
/** One keystroke: a bright 10 ms contact over a low knock, then the smaller, higher click of the key coming back up. */
const key = (vol, wait = 0, up = .078) => {
  const p = semi(1.5)
  hiss(5200 * p, 3600 * p, .014, vol, { q: .7, rise: .05, wait }); hiss(1500 * p, 1100 * p, .022, vol * .9, { q: 1.4, rise: .05, wait }); blip(330 * p, .02, 'triangle', 170, vol * .7, wait)
  if (up) hiss(4300 * p, 5200 * p, .011, vol * .38, { q: .9, rise: .05, wait: wait + up * semi(2) })
}
const relay = (vol, wait = 0) => { hiss(8200 * semi(1), 6500, .012, vol, { q: .8, rise: .04, wait }); blip(1900, .006, 'square', 1500, vol * .2, wait) }
/** An alert that holds its level for `len` and carries on small speakers: two squares a little apart, so it buzzes. */
const tone2 = (f, len, vol, wait = 0, spread = 1.012) => {
  for (const k of [1, spread]) {
    const t = ac.currentTime + wait, o = new OscillatorNode(ac, { type: 'square', frequency: f * k }), g = new GainNode(ac, { gain: 0 })
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol / 2, t + .004); g.gain.setValueAtTime(vol / 2, t + len - .02); g.gain.linearRampToValueAtTime(0, t + len)
    o.connect(new BiquadFilterNode(ac, { type: 'lowpass', frequency: 4200 })).connect(g).connect(dest); o.start(t); o.stop(t + len + .02)
  }
}
/** Text arriving: one pip per character pair, silent on spaces, so it has the rhythm of the words. Returns nothing; stops at `ms`. */
const readout = (text, ms, f, vol, step = .042) => {
  const n = Math.min(Math.floor(ms / 1000 / step), Math.ceil(text.length / 2))
  for (let i = 0; i < n; i++) if (!text.slice(i * 2, i * 2 + 2).includes(' ')) blip(f * semi(1), step * .72, 'triangle', f, vol, i * step)
}

export const sfx = {
  click: () => { key(.4, 0); blip(1400, .03, 'square', 1100, .08) },
  purge: () => { thud(.7); for (let i = 0; i < 12; i++) blip(1900 * .86 ** i, .03, 'square', 1700 * .86 ** i, .13, i * .024); hiss(7000, 200, .5, .4, { rise: .05 }) },
  // terminal, shaped after recordings of the real things (docs/audio-design.md)
  type: inRoom((n, ms) => { for (let t = 0; t < ms - 40; t += 58 + Math.random() * 62) key(.5 + Math.random() * .22, t / 1000) }),
  enter: inRoom(() => { key(.95, 0, .1); thud(.35); for (let i = 0; i < 5; i++) { hiss(2600, 1800, .02, .2, { q: 1, rise: .05, wait: .16 + i * .055 * semi(1) }); blip(230 * semi(2), .03, 'triangle', 170, .2, .16 + i * .055) } }), // the disk answers
  line: inRoom((html, gap) => {
    const text = html.replace(/<[^>]+>/g, '').replace(/&#\d+;/g, 'x').replace(/^[\d:.\s]+/, '')
    if (!text) return
    if (html.includes('>DENY<')) return sfx.denied()
    relay(.4)
    if (html.includes('>WARN<')) { tone2(988, .1, .3, .01); tone2(740, .17, .3, .125) }
    else if (text === 'exit status 1') { tone2(392, .13, .34, .02); tone2(277, .34, .38, .17); thud(.6, .17) }
    else if (html.includes('>INFO<')) readout(text.slice(16), Math.max(gap, 130), 1750, .24)
    else readout(text, gap, 1320, .22)
  }),
  dump: inRoom(n => { for (let i = 0; i < n; i++) relay(.16 + Math.random() * .1, i * .0433) }),
  failed: inRoom(() => { thud(1); hiss(3000, 200, .4, .35, { rise: .04 }); tone2(311, .2, .34); tone2(233, .6, .4, .22); thud(.9, .22) }),
  erase: inRoom(i => { relay(.5); blip(587 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][i] / 12), .11, 'triangle', 587 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][i] / 12), i > 7 ? .1 : .26, .02) }), // the scale climbs as the file empties
  freed: inRoom(() => { thud(.7); [294, 440, 587, 740, 880, 1175].forEach((f, i) => { blip(f, 2.6 - i * .15, 'triangle', f, .26, i * .09); blip(f * 1.004, 2.2, 'sine', f * 1.004, .12, i * .09) }) }),
  ready: inRoom(() => { blip(880, .07, 'square', 880, .12); blip(1320, .16, 'square', 1320, .12, .09) }),
  reboot: () => { thud(.7); hiss(300, 6500, .9, .3, { rise: .8 }); blip(70, .9, 'sawtooth', 560, .13); thud(.6, .92) },
  bars: n => { if (often('bars', 180)) for (let i = 0; i < Math.min(3, n); i++) { hiss(500, 2600, .17, .16, { rise: .8, wait: i * .2 }); hiss(2600, 7000, .2, .09, { wait: i * .2 + .37 }) } },
  decode: n => { if (often('decode', 200)) for (let i = 0; i < Math.min(12, n); i++) blip(1500 + (i * 397) % 900, .012, 'square', 1300, .022, i * .05) },
  smear: () => hiss(5000, 700, .24, .22, { rise: .3 }),
  wave: up => { hiss(up ? 120 : 5000, up ? 5000 : 120, 1.5, .34, { q: .9, rise: up ? .85 : .08 }); blip(up ? 55 : 220, 1.4, 'sawtooth', up ? 220 : 55, .05); if (up) thud(.5, 1.42) },
  agree: () => { blip(587, .22, 'sine', 587, .16); blip(880, .4, 'sine', 880, .14, .09); hiss(1200, 5200, .5, .06, { rise: .5 }) },
  rows: n => { for (let i = 0; i < n; i++) { hiss(900 + i * 130, 2400 + i * 130, .09, .26, { wait: i * .05 }); blip(240 + i * 22, .03, 'square', 200 + i * 22, .07, i * .05) } },
  verdict: cls => { thud(.8); hiss(3200, 300, .22, .42); const [a, b, t] = { good: [587, 880, 'triangle'], bad: [220, 156, 'sawtooth'] }[cls] ?? [440, 415, 'triangle']; blip(a, .18, t, a, .24, .14); blip(b, .45, t, b, .24, .3) },
  denied: inRoom(() => { for (const w of [0, .15, .3]) { relay(.6, w); tone2(466, .115, .42, w, 1.06); blip(233, .115, 'sawtooth', 226, .4, w) } thud(.9, .3) }),
  glitch: () => { thud(.9, .06); for (let i = 0; i < 12; i++) hiss(400 + Math.random() * 6000, 300 + Math.random() * 3000, .03 + Math.random() * .09, .55 * (1 - i / 15), { q: 2, wait: .06 + i * .045 + Math.random() * .03 }); blip(180, .7, 'sawtooth', 50, .26, .06) },
  strobe: () => { for (let i = 0; i < 3; i++) blip(2100, .02, 'square', 2100, .05, i * .133) },
  fold: () => { for (let i = 0; i < 6; i++) blip(294 * 1.1892 ** i, .05, 'triangle', 294 * 1.1892 ** i, .1, i * .12); thud(.5, .9); blip(587, 1.1, 'sine', 587, .1, .9); blip(880, 1.3, 'sine', 880, .08, .9) },
}
