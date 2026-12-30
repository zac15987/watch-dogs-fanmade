// Tiny synth. Silent until the visitor turns it on.
let ac = null, on = false
export const toggle = () => { on = !on; if (on) { ac ??= new AudioContext(); ac.resume(); blip(880, .05) } return on }
export function blip(freq = 1400, len = .025, type = 'square', to = freq, vol = .035) {
  if (!on) return
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len)
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len)
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len)
}
export const sweep = up => blip(up ? 60 : 900, 1.1, 'sawtooth', up ? 900 : 60, .03)
