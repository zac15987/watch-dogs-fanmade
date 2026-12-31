// Boot sequence, a frame-for-frame study of the 2014 title: dither block, asterisk decode, bars, X strobe, Blume fold.
import { F, calm, clamp } from './motion.js'
import { draw } from './blume.js'
import { sfx, blip } from './sound.js'

export function boot(canvas, progress, onReveal) {
  const g = canvas.getContext('2d')
  let W, H, D
  const size = () => { D = Math.min(devicePixelRatio, 2); W = innerWidth; H = innerHeight; canvas.width = W * D; canvas.height = H * D }
  size(); addEventListener('resize', size)
  const skipBtn = document.getElementById('skip')
  let skip = calm, t0 = performance.now(), decoded = 0, T = null, revealed = false
  skipBtn.onclick = () => { skip = true }
  const done_ = new Set(), cue = (k, fn) => { if (!done_.has(k)) { done_.add(k); fn() } }
  const A = 'Module Initialized', B = 'Boot Sequence'
  return new Promise(done => {
    const tick = now => {
      const f = (now - t0) / F, u = clamp(W / 1280, .8, 1.6), fs = 20 * u, bh = 25 * u, x = W / 2 - 100 * u, y = H / 2, bw = 201 * u
      const p = progress()
      g.setTransform(D, 0, 0, D, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H)
      if (skip && p >= 1) { if (!revealed) onReveal(); removeEventListener('resize', size); return done() }
      const fold = T === null ? -1 : f - T - 74
      const tilt = clamp((fold - 28) / 22)
      g.globalAlpha = 1 - clamp((tilt - .55) / .4); g.fillStyle = '#0b0f0b'; g.fillRect(0, 0, W, H); g.globalAlpha = 1
      g.fillStyle = '#f2f3f0'; g.strokeStyle = '#f2f3f0'; g.lineWidth = 1.4; g.font = `400 ${fs}px Heros`; g.textAlign = 'left'; g.textBaseline = 'alphabetic'
      const row = i => y - bh * 2.35 + i * 30 * u
      const cross = r => { g.beginPath(); g.moveTo(W / 2 - r, y - r); g.lineTo(W / 2 + r, y + r); g.moveTo(W / 2 + r, y - r); g.lineTo(W / 2 - r, y + r); g.stroke() }
      const say = s => g.fillText(s, x + 2, row(2) + bh * .78)
      if (T === null) {
        if (f < 11) { if (Math.floor(f / 2) % 2) for (let i = 0; i < 64; i++) g.fillRect(x + (i % 8) * 3 * u, row(2) + (i >> 3) * 3 * u, 1.6, 1.6) }
        else if (f < 17 && p < 1 || f < 14) say('Module')
        else { // the asterisks really are the download
          decoded = Math.min(decoded + .55, 7 + p * 11.01)
          const n = Math.floor(decoded); if (n > 7) cue('a' + n, () => blip(1500 + (n * 397) % 900, .012, 'square', 1300, .03)); say(A.slice(0, n) + '*'.repeat(A.length - n))
          if (n >= A.length) T = f
        }
      } else {
        const k = f - T
        for (let i = 0; i < 4; i++) if (k > 12 + i * 2) cue('bar' + i, () => blip(180 + i * 60, .06, 'square', 120, .07))
        if (k > 18) cue('x', sfx.strobe)
        if (k > 50) cue('b', () => sfx.decode(10))
        if (fold > 0) cue('fold', sfx.fold)
        if (k < 12) say(A)
        else if (k < 40) {
          if (k < 18) say(A)
          for (let i = 0; i < 4; i++) {
            const a = clamp((k - 12 - i * 2) / .01), cut = clamp((k - 29 - i * 2) / 6)
            if (a && cut < 1) g.fillRect(x + bw * cut, row(i), bw * (1 - cut), bh)
          }
          if (k > 33) { g.save(); g.beginPath(); g.rect(x, row(2), bw * clamp((k - 33) / 6), bh); g.clip(); say(B); g.restore() }
          if (k > 18 && k < 30 && Math.floor((k - 18) / 2) % 2) cross(82 * u)
        } else if (k < 50) say(B)
        else if (k < 62) { const n = Math.floor((k - 50) * 1.2); say('*'.repeat(Math.min(n, B.length)) + B.slice(n)) }
        else if (k < 66) g.fillRect(x, row(2), bw, bh)
        else if (k < 70) cross(82 * u)
        else if (fold > 0) {
          draw(g, W / 2, y - 12 * u, u * .9, fold, tilt)
          if (tilt > .5 && !revealed) { revealed = true; onReveal() }
          if (tilt >= 1) { removeEventListener('resize', size); g.clearRect(0, 0, W, H); return done() }
        }
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
  })
}
