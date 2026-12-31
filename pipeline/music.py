"""Original score, synthesised from nothing: python music.py <track> <out.wav>
Every track is 32 bars at 96 bpm in D minor / F major (80 s), so any two can be crossfaded on the beat.
Everything is computed on a circle (notes wrap, reverb and delay are circular convolutions): the loop has no seam."""
import sys
import numpy as np, soundfile as sf, pyloudnorm as pyln
from numba import njit
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import resample_poly

SR, S16 = 48000, 7500                 # a 16th note is exactly 7500 samples
BEAT, BAR, N = S16 * 4, S16 * 16, S16 * 16 * 32
T = np.arange(N) / N                  # 0..1 over the loop
rng = np.random.default_rng(193)
hz = lambda m: 440 * 2 ** ((np.asarray(m, float) - 69) / 12)
db = lambda x: 10 ** (x / 20)

# ---------- oscillators and filter
@njit(cache=True)
def saw(f, ph=0.):
    y = np.empty(len(f))
    for i in range(len(f)):
        d = f[i] / 48000; v = 2 * ph - 1
        if ph < d: t = ph / d; v -= t + t - t * t - 1            # polyBLEP: no aliasing hiss
        elif ph > 1 - d: t = (ph - 1) / d; v -= t * t + t + t + 1
        y[i] = v; ph += d
        if ph >= 1: ph -= 1
    return y

@njit(cache=True)
def ladder(x, fc, k, drive):
    y = np.empty(len(x)); a = b = c = d = 0.
    for i in range(len(x)):
        g = np.tan(np.pi * min(fc[i], 20000.) / 48000); G = g / (1 + g)
        s = (G * G * G * a + G * G * b + G * c + d) / (1 + g)
        u = np.tanh(drive * (x[i] * (1 + .5 * k) - k * s) / (1 + k * G ** 4)) / drive
        v = (u - a) * G; u = v + a; a = u + v
        v = (u - b) * G; u = v + b; b = u + v
        v = (u - c) * G; u = v + c; c = u + v
        v = (u - d) * G; u = v + d; d = u + v
        y[i] = u
    return y

def lp(x, fc, k=.3, drive=1.):
    """loop-safe filter: warm the state up with the end of the loop first"""
    w = SR if len(x) == N else 0
    fc = np.broadcast_to(np.asarray(fc, float), x.shape)
    return ladder(np.concatenate([x[-w:], x]) if w else x, np.concatenate([fc[-w:], fc]) if w else np.ascontiguousarray(fc).copy(), k, drive)[w:]

def fftf(x, h):  # zero-phase circular filter, h(freq) -> gain
    return np.fft.irfft(np.fft.rfft(x, axis=0).T * h(np.fft.rfftfreq(len(x), 1 / SR)), len(x)).T
hp = lambda x, f, o=4: fftf(x, lambda q: 1 / np.sqrt(1 + (f / np.maximum(q, 1e-3)) ** o))
lo = lambda x, f, o=4: fftf(x, lambda q: 1 / np.sqrt(1 + (q / f) ** o))

def wander(cycles=9, seed=0):  # slow random walk that closes on itself, about -1..1
    r = np.random.default_rng(seed)
    return sum(np.sin(2 * np.pi * (k * T + r.random())) / k ** .5 for k in r.integers(1, cycles + 1, 5)) / 2.6
lfo = lambda n, ph=0.: .5 - .5 * np.cos(2 * np.pi * (n * T + ph))

def env(n, a, d, s, r, hold):
    """seconds; exponential-ish ADSR, n samples"""
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * (s + (1 - s) * np.exp(-np.maximum(0, t - a) / max(d, 1e-4)))
    return e * np.where(t < hold, 1, np.exp(-np.maximum(0, t - hold) / max(r, 1e-4)))  * np.minimum(1, (n - np.arange(n)) / 240)

def put(bus, x, at, gain=1., pan=0.):
    at = int(at) % N
    if x.ndim == 1: x = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * 1.414
    idx = np.arange(at, at + len(x)) % N
    np.add.at(bus, idx, x * gain) if len(x) > N else bus.__setitem__(idx, bus[idx] + x * gain)
new = lambda: np.zeros((N, 2))

# ---------- space
def hall(x, rt=4., bright=1., pre=.03, seed=1):
    """convolution with synthetic decaying noise; highs die sooner, lows are kept out"""
    n = int(SR * min(12, rt * 1.6)); r = np.random.default_rng(seed); t = np.arange(n) / SR
    q = np.fft.rfftfreq(n, 1 / SR); ir = np.zeros((n, 2))
    for f, k in ((180, 1.1), (360, 1.1), (720, 1.), (1440, .85), (2880, .62 * bright), (5760, .4 * bright), (11520, .22 * bright)):
        band = np.exp(-.5 * (np.log2(np.maximum(q, 1) / f) / .55) ** 2)
        nz = np.fft.irfft(np.fft.rfft(r.standard_normal((n, 2)), axis=0) * band[:, None], n, axis=0)
        ir += nz / nz.std() * np.exp(-6.91 * t / (rt * k))[:, None] * (f / 720) ** -.25
    ir *= np.minimum(1, t / .02)[:, None]
    ir = np.concatenate([np.zeros((int(pre * SR), 2)), ir]); ir /= np.sqrt((ir ** 2).sum(0))
    full = np.zeros((N, 2)); full[:len(ir)] = ir
    return hp(np.fft.irfft(np.fft.rfft(x, axis=0) * np.fft.rfft(full, axis=0), N, axis=0), 220)

def pong(x, steps=3, fb=.5, tone=2600):
    """ping-pong delay, darker on every repeat"""
    out, y, side = new(), x.sum(1) / 2, 0
    for k in range(1, 9):
        y = np.roll(lo(y, tone, 2), int(steps * S16)) * (fb if k > 1 else 1); out[:, side] += y; side ^= 1
    return hp(out, 250)

# ---------- instruments
def pad(notes, n, cut, a=1.5, r=1.8, voices=5, det=.11, k=.25, seed=0):
    """detuned saws spread across the stereo field; cut is a (start, peak) sweep in Hz"""
    m = n + int(r * 3 * SR); r_ = np.random.default_rng(seed); out = np.zeros((m, 2)); t = np.arange(m) / SR
    for note in notes:
        for v in range(voices):
            d = (v / (voices - 1) * 2 - 1); vib = .035 * np.sin(2 * np.pi * (r_.uniform(.08, .3) * t + r_.random()))
            s = saw(hz(note + d * det + vib), r_.random()); p = d * .85 * (1 if note % 2 else -1)
            out += np.stack([s * np.cos((p + 1) * np.pi / 4), s * np.sin((p + 1) * np.pi / 4)], 1)
    sw = cut[0] + (cut[1] - cut[0]) * np.sin(np.pi * np.minimum(1, t / (n / SR + r))) ** 1.5
    e = env(m, a, 99, 1, r, n / SR)
    return np.stack([ladder(out[:, c] / (len(notes) * voices ** .5), sw, k, .8) for c in (0, 1)], 1) * e[:, None]

def pluck(note, cut, dec=.18, k=1.2, n=S16 * 3, wave='saw', glide=0):
    t = np.arange(n) / SR; f = hz(note + glide * np.exp(-t * 40))
    x = saw(f, .13) if wave == 'saw' else saw(f, .13) - saw(f, .13 + .37)
    x = x * .6 + .4 * np.sin(2 * np.pi * np.cumsum(f / 2) / SR)
    return ladder(x, 90 + cut * np.exp(-t / dec), k, 1.4) * env(n, .003, dec * 1.6, .12, .05, n / SR * .7)

def fm(note, n, ratio=3.5, idx=2., dec=1., bright=.25):
    t = np.arange(n) / SR; w = 2 * np.pi * hz(note) * t
    return np.sin(w + idx * np.exp(-t / (dec * bright)) * np.sin(w * ratio)) * env(n, .002, dec, 0, .05, 99)

def sub(note, n, a=.03, r=.2):
    m = n + int(r * 4 * SR); t = np.arange(m) / SR; w = 2 * np.pi * hz(note) * t
    return np.tanh(1.3 * (np.sin(w) + .22 * np.sin(2 * w) + .08 * np.sin(3 * w))) * env(m, a, 99, 1, r, n / SR)

def kick(n=S16 * 5, lo_=43, dec=.28, click=.25):
    t = np.arange(n) / SR; f = lo_ + 110 * np.exp(-t / .022) + 260 * np.exp(-t / .004)
    return np.tanh(1.8 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, .001, dec, 0, .05, 99)) + click * rng.standard_normal(n) * np.exp(-t / .002) * .5

def noise(n, lo_, hi_, dec, seed=None):
    r = rng if seed is None else np.random.default_rng(seed)
    x = r.standard_normal(n); q = np.fft.rfftfreq(n, 1 / SR)
    x = np.fft.irfft(np.fft.rfft(x) * (q > lo_) * np.exp(-(q / hi_) ** 4), n); x /= x.std() * 3
    return x * np.exp(-np.arange(n) / SR / dec) * np.minimum(1, (n - np.arange(n)) / 200) * np.minimum(1, np.arange(n) / 24)

def duck(hits, depth=.6, rel=.22):
    """sidechain curve from kick positions"""
    g = np.ones(N); m = int(rel * 4 * SR); c = 1 - depth * np.exp(-np.arange(m) / SR / rel) * np.minimum(1, np.arange(m) / 200)
    for h in hits: i = np.arange(h, h + m) % N; g[i] = np.minimum(g[i], c)
    return g[:, None]

# ---------- mastering
EDGES = [28, 60, 120, 250, 500, 1000, 2000, 4000, 8000, 16000]
SLOPE = np.array([-9, -6, -7, -8, -10, -13.5, -18, -22, -28.])      # band power of a typical finished mix, dB re total

def balance(x, dark=0., amount=.75, limit=9.):
    """broad tonal match: one gentle curve, octave-wide, never more than `limit` dB"""
    q = np.fft.rfftfreq(N, 1 / SR); mid = np.sqrt(np.array(EDGES[:-1]) * EDGES[1:]); total = 0
    for _ in range(2):
        P = np.abs(np.fft.rfft(x.mean(1))) ** 2
        have = np.array([10 * np.log10(P[(q >= a) & (q < b)].sum() / P.sum() + 1e-12) for a, b in zip(EDGES, EDGES[1:])])
        want = SLOPE - dark * np.linspace(0, 1, 9); step = np.clip(total + (want - have) * amount, -limit, limit) - total
        total = total + step; g = np.interp(np.log2(np.maximum(q, 1)), np.log2(mid), step)
        x = np.fft.irfft(np.fft.rfft(x, axis=0) * db(g)[:, None], N, axis=0)
    print('eq', np.round(total, 1)); return x

def master(x, lufs=-18., tp=-1.5, dark=0.):
    x = balance(x, dark)
    m, s = x.mean(1), (x[:, 0] - x[:, 1]) / 2
    m, s = hp(m, 30), hp(s, 160)                                          # low end mono
    x = np.stack([m + s, m - s], 1); x *= .2 / x.std()
    lvl = np.sqrt(uniform_filter1d((x ** 2).mean(1), int(.12 * SR), mode='wrap')) # gentle 2:1 glue
    g = np.minimum(1, (lvl / .2 + 1e-9) ** -.5); x = x * uniform_filter1d(g, int(.05 * SR), mode='wrap')[:, None]
    x = np.tanh(x * .9) / .9
    meter = pyln.Meter(SR)
    for _ in range(3):
        x *= db(lufs - meter.integrated_loudness(x))
        up = np.abs(resample_poly(np.concatenate([x, x[:480]]), 4, 1, axis=0))[:N * 4].max(1).reshape(-1, 4).max(1)
        w = 480; need = np.minimum(1, db(tp) / np.maximum(maximum_filter1d(up, w * 2 + 1, mode='wrap'), 1e-9))
        x *= uniform_filter1d(need, w, mode='wrap')[:, None]              # look-ahead limiter
    return x

# ---------- the four sketches
def grid():
    """Berlin-school sequencer: one key, few chords, the filter does the storytelling"""
    dry, wet, low = new(), new(), new()
    roots = [38, 34, 31, 33]                                               # D, Bb, G, A: eight bars each
    scale = [[0, 12, 7, 12, 15, 12, 10, 7], [0, 12, 7, 12, 16, 12, 11, 7], [0, 12, 7, 12, 15, 14, 10, 7], [0, 12, 7, 12, 17, 12, 10, 7]]
    arc = .12 + .88 * lfo(1) ** 1.2; seq = new()
    for i in range(512):
        sec, st = i // 128, i % 16; p = roots[sec] + 12 + scale[sec][i % 8] + (12 if st == 14 and i // 16 % 4 == 3 else 0)
        acc = 1. if st in (0, 6, 11) else .62 + .1 * rng.random(); c = (900 + 7500 * arc[i * S16]) * acc
        rat = 3 if (i // 16 % 8 == 7 and st in (12, 15)) else 1             # ratchets announce the next section
        for r in range(rat): put(seq, pluck(p, c, .13, 1.7, S16 * 2 // rat + 600), i * S16 + r * S16 // rat, .5 * acc, .12)
    six = new()                                                            # second line in six against eight
    for i in range(128, 448):
        sec = i // 128; p = roots[sec] + 36 + [0, 7, 10, 14, 7, 12][i % 6]
        if (i * 7) % 5 != 0: put(six, pluck(p if sec != 1 or i % 6 != 2 else p + 1, 2200 + 4500 * arc[i * S16], .1, .8, wave='pulse'), i * S16, .16 * min(1, (i - 128) / 64, (448 - i) / 48), -.4)
    chords = [[50, 57, 60, 65], [50, 53, 58, 65], [50, 55, 58, 62], [52, 55, 57, 62]]
    pads = new()
    for s in range(4): put(pads, pad(chords[s], BAR * 8 - BEAT, (500, 3800), 3.5, 2.2, seed=s), s * BAR * 8, .55)
    for s in range(4):
        for b in range(8): put(low, sub(roots[s] if roots[s] > 32 else roots[s] , BEAT * 3), (s * 8 + b) * BAR, .2)
    lead = new(); mel = [(16, 0, 69, 6), (17, 8, 67, 5), (18, 4, 65, 7), (20, 0, 62, 10), (22, 8, 65, 6), (24, 0, 64, 7), (25, 8, 67, 6), (26, 8, 69, 9), (28, 8, 64, 12)]
    prev = 69
    for bar, st, p, ln in mel:
        n = ln * S16; m = n + SR; t = np.arange(m) / SR
        f = hz(p + (prev - p) * np.exp(-t * 14) + .16 * np.sin(2 * np.pi * 4.7 * t) * np.minimum(1, t / .9)); prev = p
        put(lead, ladder(saw(f) + saw(f * 1.004, .4), 1300 + 3000 * np.exp(-t * .8), .9, 1.2) * env(m, .09, 99, 1, .3, n / SR), bar * BAR + st * S16, .17, .1)
    hats = new()
    for i in range(192, 480):
        if i % 4 == 2 or (i % 16 == 15): put(hats, noise(S16, 7000, 15000, .022), i * S16, .24 * min(1, (i - 192) / 64, (480 - i) / 32), .3)
    ks = [i * BEAT for i in range(32, 120)]; kk = new()
    for j, h in enumerate(ks): put(kk, kick(dec=.2, click=.1), h, .42 * min(1, (j + 1) / 16, (88 - j) / 8))
    g = duck(ks, .35); side = seq + six * 1.1
    x = (side + pads * .8 + low) * g + kk + hats + lead
    return x + pong(side + lead * 1.4 + hats * .5, 3, .5) * .42 * g + hall(side * .5 + pads + lead * 1.3 + hats * .4, 4.2, .9) * .5 * g

def night():
    """no beat: a drone, slow brass, a city heard through glass, and the old site's Morse line far away"""
    base = new()
    for v, (p, d) in enumerate([(26, -.09), (26, .08), (38, .05), (38, -.06), (45, .03)]):
        f = hz(p + d + .05 * wander(7, v)); f *= (round(f.sum() / SR) / (f.sum() / SR))      # whole cycles: closes on itself
        s = lp(saw(f, rng.random()), 240 + 900 * lfo(2, v * .17) + 180 * wander(12, 40 + v), .5, 1.6); base += np.stack([s * (1 - .3 * (v % 2)), s * (.7 + .3 * (v % 2))], 1) * .3
    sw = new(); ch = [[50, 57, 64, 65], [46, 53, 57, 64], [43, 55, 58, 65], [45, 52, 57, 62]]
    for i in range(8):
        c = ch[i // 2]; put(sw, pad(c if i % 2 == 0 else [c[0], c[1] + 12, c[2], c[3]], int(BAR * 2.4), (300, 2600 + 1800 * (i in (3, 4, 5))), 2.6, 2.6, 5, .13, .5, seed=9 + i), i * BAR * 4, .75)
    bell = new()
    for bar, st, p in [(1, 6, 81), (3, 0, 76), (6, 10, 77), (9, 4, 74), (10, 12, 81), (14, 2, 76), (17, 8, 79), (19, 0, 74), (22, 6, 82), (23, 14, 81), (27, 4, 76), (30, 0, 69)]:
        put(bell, fm(p, SR * 4, 3.51, 1.3, 1.6), bar * BAR + st * S16, .15, rng.uniform(-.6, .6))
    wind = new()
    for c in (0, 1):
        z = np.random.default_rng(70 + c).standard_normal(N); wind[:, c] = lp(hp(z, 180), 1100 + 2200 * lfo(3, c * .2) + 250 * wander(14, 60 + c), .8, .5) * (.4 + .6 * lfo(2, .3 + c * .1))
    boom = new()
    for b in (0, 8, 16, 24): put(boom, np.tanh(kick(SR * 3, 33, .9, .02) * 1.2), b * BAR, .5)
    MORSE = '-.-- --- ..- .-.. .-.. / -. . ...- . .-. / -... . / ..-. .-. . . / .- --. .- .. -.'
    mo, at = new(), 12 * BAR
    for ch_ in MORSE:
        if ch_ in '.-':
            n = 3600 * (1 if ch_ == '.' else 3); t = np.arange(n) / SR; put(mo, np.sin(2 * np.pi * 1174.7 * t) * np.minimum(1, np.minimum(t, t[::-1]) / .004), at, .035, .55); at += n + 3600
        else: at += 7200
    return base + sw * .8 + bell * .5 + wind * .16 + boom + hall(base * .15 + sw + bell * 1.5 + boom * .5 + mo * 2, 7.5, .8) * .75 + mo * .35 + pong(bell + mo, 6, .55, 1800) * .4

def pursuit():
    """claustrophobic: broken half-time beat, growling bass that ducks under the kick, metal"""
    ks, sn, x = [], new(), new(); kk = new()
    for b in range(32):
        for st, v in ((0, 1), (6, .55), (10, .9)) + (((15, .5),) if b % 4 == 3 else ()):
            if b % 8 == 7 and st == 10: continue
            ks.append(b * BAR + st * S16); put(kk, kick(dec=.26, click=.3), ks[-1], .7 * v)
        if b >= 4: put(sn, noise(S16 * 4, 700, 7500, .09) + .5 * np.sin(2 * np.pi * 185 * np.arange(S16 * 4) / SR) * np.exp(-np.arange(S16 * 4) / SR / .06), b * BAR + 8 * S16, .5)
    bass = new(); roots = [26, 26, 29, 24]; pat = [0, None, 0, 0, None, 12, 0, None, 0, None, 0, 1, None, 0, 12, 10]
    for i in range(512):
        p = pat[i % 16]
        if p is None: continue
        t = np.arange(S16 + 1800) / SR; q = roots[i // 32 % 4] + p; c = 500 + (2200 + 3600 * lfo(4, .1)[i * S16]) * (.5 + .5 * ((i * 5) % 7) / 6)
        w = saw(hz(np.full(len(t), q + .10)), .2) + saw(hz(np.full(len(t), q - .10)), .7)
        y = ladder(w * .5, 80 + c * np.exp(-t / .09), 1.5, 2.6) * env(len(t), .004, .2, .5, .03, S16 / SR * .85)
        put(bass, y, i * S16, .75)
    low = new()
    for i in range(64): put(low, sub(roots[i // 4 % 4] if roots[i // 4 % 4] > 25 else 24, BEAT * 2 - 3000, .02, .06), i * BEAT * 2, .16)
    hat = new()
    for i in range(64, 512):
        a = [1, .25, .55, .3, .8, .2, .6, .45][i % 8]
        for r in range(3 if i % 32 == 27 else 1): put(hat, noise(S16, 6500, 14000, .018 if i % 8 != 6 else .07), i * S16 + r * S16 // 3, .17 * a, .25 * (-1) ** i)
    met = new()
    for i in range(512):
        if (i * 11 + i // 16 * 3) % 13 == 4: put(met, fm(62 + [0, 1, 6, 8, 13][i % 5], S16 * 4, 5.37, 4, .12, .8), i * S16, .13, np.sin(i * 1.7) * .8)
    stab = new()
    for b in range(2, 32, 4): put(stab, pad([50, 56, 57, 63], S16 * 3, (900, 6000), .004, .25, 5, .16, .9, seed=b), b * BAR + 3 * S16, .75); put(stab, pad([50, 56, 57, 62], S16 * 2, (700, 4500), .004, .2, 5, .16, .9, seed=b + 1), b * BAR + 14 * S16, .5)
    air = new(); put(air, pad([38, 45, 51], BAR * 30, (400, 2400), 6, 4, 5, .15, .4, seed=5), 0, .6)
    rise = new()
    for b in (7, 15, 23, 31):
        n = BAR; t = np.arange(n) / n; z = np.random.default_rng(b).standard_normal(n); put(rise, ladder(z * .5, 300 * 22 ** t, 1.6, 1.) * t ** 2.2 * np.minimum(1, (1 - t) * 60), b * BAR, .22)
    g = duck(ks, .72, .16)
    return kk + sn * .9 + (bass + low) * g + hat + met * .8 + stab * .7 * g ** .5 + air * .7 * g + rise + hall(sn * .5 + met + stab + air * .5 + rise, 1.9, 1.1, .012) * .42 * g ** .5 + pong(met + stab * .5, 3, .55, 2200) * .35

def civic():
    """Blume's own promo music: clean, friendly, faintly wrong. Tape wow creeps in toward the end of the loop"""
    ch = [[53, 60, 64, 67, 69], [52, 60, 62, 67, 71], [50, 57, 60, 64, 65], [46, 57, 60, 62, 65]]; bs = [41, 36, 38, 34]
    keys, pads, low = new(), new(), new()
    wrong = np.clip((T - .72) / .2, 0, 1) * np.clip((1 - T) / .03, 0, 1)
    order = [0, 2, 3, 4, 1, 3, 2, 4]
    for i in range(512):
        c = ch[i // 32 % 4]; st = i % 16; full = 64 <= i < 448
        if not full and i % 2: continue
        if (i * 3) % 8 == 5: continue
        p = c[order[(i // (1 if full else 2)) % 8]] + 12; v = (.95 if st % 4 == 0 else .6) + rng.uniform(-.06, .06); n = S16 * 6; t = np.arange(n) / SR
        det = -.35 * wrong[i * S16] * (1 + np.sin(i * .9)) / 2
        y = fm(p + det, n, 4.0, .9 * v, .38, .12) + .35 * fm(p + det - 12, n, 1., .5, .5, .4); put(keys, y, i * S16 + rng.integers(0, 260), .24 * v, .55 * np.sin(i * 2.4))
    for b in range(0, 32, 2):
        put(pads, pad([q for q in ch[b // 2 % 4]], BAR * 2 - BEAT // 2, (900, 5200 if 4 <= b < 28 else 2800), .9, .9, 5, .08, .1, seed=b), b * BAR, .5)
        for h, l in ((0, 6), (10, 4), (16, 6), (26, 5)): put(low, sub(bs[b // 2 % 4], l * S16 - 2000, .012, .09), b * BAR + h * S16, .2)
    ks = [i * BEAT for i in range(16, 112)]; kk, hat, clap = new(), new(), new()
    for h in ks: put(kk, kick(dec=.16, lo_=48, click=.08), h, .5)
    for i in range(128, 448):
        if i % 4 == 2: put(hat, noise(S16, 8000, 15000, .03), i * S16, .13, -.2)
        elif i % 2: put(hat, noise(S16, 9000, 15000, .012), i * S16, .05, .3)
        if i % 8 == 4: put(clap, noise(S16 * 2, 1200, 6500, .05), i * S16, .16)
    top = new()
    for bar, st, p in [(8, 0, 84), (8, 6, 83), (9, 0, 79), (10, 0, 79), (10, 6, 76), (12, 0, 77), (12, 6, 76), (13, 0, 72), (14, 8, 74), (16, 0, 84), (16, 6, 88), (17, 0, 86), (18, 0, 83), (20, 0, 81), (20, 6, 79), (21, 0, 76), (22, 0, 77), (23, 0, 74)]:
        put(top, fm(p, SR * 2, 2.0, .7, .9, .3), bar * BAR + st * S16, .12)
    g = duck(ks, .42, .15)
    return (keys + pads * .62 + low) * g + kk + hat + clap + top + hall(keys * .7 + pads * .6 + top * 1.3 + clap, 2.8, 1.2) * .4 * g + pong(keys * .5 + top, 3, .42, 3800) * .34

if __name__ == '__main__':
    track, out = sys.argv[1:3]
    x = master({'grid': grid, 'night': night, 'pursuit': pursuit, 'civic': civic}[track](), dark={'night': 7, 'pursuit': 0, 'grid': 2, 'civic': 0}[track])
    q = SR // 4                                                              # a quarter second of wrap on both sides, see PAD in src/sound.js
    sf.write(out, np.concatenate([x[-q:], x, x[:q]]), SR, subtype='PCM_24'); print(track, 'ok', len(x) / SR, 's')
