// 2D overlay: registration crosses, stray counters, data dashes, the node mesh, ripples.
import { clamp, calm, F } from './motion.js'
export function createFx(canvas) {
  const g = canvas.getContext('2d')
  let W, H, D
  const size = () => { D = Math.min(devicePixelRatio, 2); const w = canvas.clientWidth, h = canvas.clientHeight; if (w === W && h === H && canvas.width === Math.floor(w * D)) return; W = w; H = h; canvas.width = W * D; canvas.height = H * D }
  size(); addEventListener('resize', size)
  const R = Math.random
  const plus = Array.from({ length: 34 }, () => ({ x: R(), y: R(), z: .25 + R() * .75, n: R() < .12 ? String(7 + Math.floor(R() * 90)).padStart(2, '0') : '' }))
  const dash = Array.from({ length: 34 }, () => ({ x: R(), y: R(), v: .4 + R(), l: 5 + R() * 9 }))
  const node = Array.from({ length: 26 }, (_, i) => ({ x: (i + R()) / 26 * 1.16 - .08, y: R() ** 1.4, p: R() * 9 }))
  const rings = []
  return {
    ripple(x, y) { if (!calm) rings.push({ x, y, t: performance.now() }) },
    draw(t, { scroll, mx, my, night, mesh, target }) {
      g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H)
      const ink = night ? '#f5f5f5' : '#17171a'
      g.fillStyle = g.strokeStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 14px Heros'
      for (const p of plus) {
        const x = (p.x * W * 1.1 - W * .05) - mx * 46 * p.z, y = (((p.y - scroll * p.z * .5) % 1 + 1) % 1) * (H + 60) - 30 - my * 30 * p.z, r = Math.round(2 + p.z * 3)
        g.globalAlpha = .45 + p.z * .5
        g.fillRect(x - r, y - .75, r * 2, 1.5); g.fillRect(x - .75, y - r, 1.5, r * 2)
        if (p.n) g.fillText(p.n, x + 16, y - 14)
      }
      if (mesh > 0) {
        g.lineWidth = 1
        const P = node.map(n => [n.x * W + Math.sin(t * .23 + n.p) * 26 - mx * 30, H - (n.y * H * .27 + 8) * mesh + Math.cos(t * .19 + n.p * 2) * 12 + (1 - mesh) * 80 - my * 14])
        P.forEach((a, i) => {
          for (let j = i + 1; j < P.length; j++) {
            const b = P[j], d = Math.hypot(a[0] - b[0], (a[1] - b[1]) * 1.4), m = W * .17
            if (d < m) { g.globalAlpha = (1 - d / m) * .85 * mesh; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke() }
          }
          g.globalAlpha = mesh; g.beginPath(); g.arc(a[0], a[1], 2.3, 0, 7); g.fill()
        })
        if (target) for (const d of dash) { // dashes stream between the two readouts
          const k = (d.x + t * .055 * d.v) % 1, x = target.x0 + (target.x1 - target.x0) * k
          g.globalAlpha = mesh * Math.sin(k * Math.PI); g.fillRect(x, target.y + (d.y - .5) * 120, d.l, 1.2)
        }
      }
      const now = performance.now()
      for (let i = rings.length - 1; i >= 0; i--) {
        const f = (now - rings[i].t) / F, r = Math.max(0, f * f * .55 + f * 7)
        if (r > W * 1.2) { rings.splice(i, 1); continue }
        g.strokeStyle = '#3ac7f5'; g.globalAlpha = 1
        g.lineWidth = 3; g.beginPath(); g.arc(rings[i].x, rings[i].y, r, 0, 7); g.stroke()
        g.lineWidth = 1; g.beginPath(); g.arc(rings[i].x, rings[i].y, r * .58, 0, 7); g.stroke()
      }
      g.globalAlpha = 1
    },
  }
}
