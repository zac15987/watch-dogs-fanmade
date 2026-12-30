// Blume mark: redrawn by hand as flat polygons, so it can be folded open facet by facet.
// Coordinates are centred on the hexagon. [points, hinge edge, start frame]
const c = (pts) => pts.map(([x, y]) => [x - 350.5, y - 223])
const flip = pts => pts.map(([x, y]) => [701 - x, y])
const L1 = [[319.5, 171], [348.5, 187], [348.5, 221], [319.5, 206]], L2 = [[319.5, 206], [348.5, 221], [319.5, 238], [290, 222]]
const B1 = [[350.5, 226], [380, 243], [380, 274], [350.5, 258]], TOP = [[350.5, 151], [378, 167], [350.5, 183], [323, 167]]
const Q1 = [[288, 187], [315, 171], [315, 206], [288, 221]], Q2 = [[288, 227], [315, 243], [315, 275], [288, 259]]
const BOT = [[350.5, 263], [378, 279], [350.5, 295], [323, 279]]
const raw = [ // clockwise sweep: six inner facets, then six outer
  [B1, [0, 3]], [flip(B1), [0, 3]], [L2, [1, 2]], [L1, [1, 2]], [flip(L1), [1, 2]], [flip(L2), [1, 2]],
  [flip(Q2), [1, 2]], [BOT, [0, 1]], [Q2, [1, 2]], [Q1, [1, 2]], [TOP, [2, 3]], [flip(Q1), [1, 2]],
]
export const facets = raw.map(([p, h], i) => ({ p: c(p), h, s: i * 1.25 }))
export const svg = () => facets.map(f => `<path d="M${f.p.map(([x, y]) => `${x + 75} ${y + 76}`).join('L')}z"/>`).join('') +
  '<text y="183" font-size="24" font-weight="700" font-family="Heros" text-anchor="middle">' + [...'BLUME'].map((c, i) => `<tspan x="${9 + i * 33}">${c}</tspan>`).join('') + '</text>'

/** f = frames since start (assembled at 20), tilt 0..1 = the fly-through at the end */
export function draw(g, x, y, scale, f, tilt = 0) {
  const spin = -1.25 * (1 - Math.min(1, Math.max(0, f / 20))) ** 1.6, cs = Math.cos(spin), sn = Math.sin(spin)
  const ang = tilt * tilt * 1.15, ca = Math.cos(ang), sa = Math.sin(ang), z = scale * (1 + tilt ** 2.2 * 5)
  const P = (px, py) => { // rotate, lean back, project
    const a = px * cs - py * sn, b = px * sn + py * cs, w = 1 / Math.max(.15, 1 - b * sa / 190)
    return [x + a * z * w, y + b * ca * z * w]
  }
  g.strokeStyle = g.fillStyle; g.lineWidth = .7
  for (const { p, h, s } of facets) {
    const k = Math.min(1, Math.max(0, (f - s) / 6)); if (!k) continue
    const [ax, ay] = p[h[0]], [bx, by] = p[h[1]], L = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / L, uy = (by - ay) / L
    const open = Math.sin(k * Math.PI / 2) // foreshortened distance from the hinge
    g.beginPath()
    for (const [px, py] of p) {
      const d = (px - ax) * ux + (py - ay) * uy, qx = ax + ux * d, qy = ay + uy * d
      g.lineTo(...P(qx + (px - qx) * open, qy + (py - qy) * open))
    }
    g.closePath(); g.fill(); if (k === 1) g.stroke() // hairline closes the seam inside each chevron
  }
  g.globalAlpha *= Math.min(1, Math.max(0, (f - 4) / 18)) * (1 - tilt ** 1.5)
  g.font = `700 ${26 * z}px Heros`; g.textAlign = 'center'; g.letterSpacing = 17 * z + 'px'
  const [tx, ty] = P(0, 0); g.fillText('BLUME', tx + 8 * z, ty + 125 * z * (1 + tilt)); g.letterSpacing = '0px'; g.globalAlpha = 1
}
