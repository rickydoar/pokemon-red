// Sound effects for the later campaign. Each is synthesized into a buffer on first use.
import { hz, rng, svf, noise, sweep, toBuffer } from './synth.js';

const SR = 24000, TAU = Math.PI * 2;
const buf = (sec) => new Float32Array(Math.ceil(sec * SR));
const env = (t, att, dec) => (t < 0 ? 0 : t < att ? t / att : Math.exp(-(t - att) * dec));

function add(d, src, at, g, shape) {
  const o = Math.floor(at * SR);
  for (let i = 0; i < src.length && o + i < d.length; i++) d[o + i] += src[i] * g * shape(i / SR);
}
const hiss = (d, at, len, g, fc, mode, q, shape, seed) => add(d, svf(noise(Math.ceil(len * SR), seed), SR, fc, q, mode), at, g, shape);
function ping(d, at, f, g, dec, f1 = f, glide = 20) {
  const o = Math.floor(at * SR), n = Math.min(d.length - o, Math.ceil((7 / dec) * SR)); let ph = 0;
  for (let i = 0; i < n; i++) { const t = i / SR; d[o + i] += Math.sin(ph) * g * env(t, 0.003, dec); ph += (TAU * (f1 + (f - f1) * Math.exp(-t * glide))) / SR; }
}

// A bright, waking call in G: [midi, seconds]. One continuous breath with tongued attacks.
const FLUTE = [[74, 0.13], [79, 0.13], [83, 0.26], [81, 0.13], [83, 0.13], [86, 0.39], [84, 0.13], [81, 0.13], [78, 0.13], [81, 0.13], [79, 0.65]];
function flute() {
  const total = FLUTE.reduce((a, n) => a + n[1], 0), d = buf(total + 0.4), air = svf(svf(noise(d.length, 8), SR, 2200, 2, 'bp'), SR, 3000, 0.8, 'lp');
  let at = 0, ph = 0, f = hz(FLUTE[0][0]), amp = 0, o = 0;
  FLUTE.forEach(([m, len], k) => {
    const target = hz(m), last = k === FLUTE.length - 1, end = Math.floor((at + len) * SR), n = end - o;
    for (let i = 0; i < n; i++) {
      const t = i / SR; f += (target - f) * 0.01;
      const vib = 1 + 0.006 * Math.min(1, Math.max(0, (t - 0.12) * 5)) * Math.sin(TAU * 5.5 * t);
      ph += (TAU * f * vib) / SR;
      // tongued dip between notes, smoothed so the joins stay clean
      const want = t < 0.012 ? 0.35 : last ? Math.max(0, Math.min(1, (len - t - 0.02) / 0.35)) : 0.8 + 0.2 * Math.exp(-t * 8);
      amp += (want - amp) * 0.006;
      d[o + i] = amp * (Math.sin(ph) + 0.3 * Math.sin(2 * ph) + 0.1 * Math.sin(3 * ph) + air[o + i] * (0.12 + 0.5 * Math.exp(-t * 30)));
    }
    at += len; o = end;
  });
  const dry = d.slice();
  for (const [dl, g] of [[0.11, 0.2], [0.23, 0.1], [0.37, 0.05]]) { const k = Math.floor(dl * SR); for (let i = k; i < d.length; i++) d[i] += dry[i - k] * g; }
  return d;
}

function cut() {
  const d = buf(0.9), r = rng(4);
  // blade swish into a woody chop
  hiss(d, 0, 0.16, 1.6, (t) => 1200 + 2600 * (t / 0.16), 'bp', 2, (t) => (t / 0.16) ** 2, 1);
  hiss(d, 0.13, 0.2, 1.4, 3000, 'hp', 0.8, (t) => env(t, 0.002, 30), 2);
  ping(d, 0.13, 2900, 0.12, 25); ping(d, 0.13, 4170, 0.07, 35);
  ping(d, 0.14, 420, 0.7, 35, 190, 60); ping(d, 0.14, 760, 0.3, 50, 520, 60);
  hiss(d, 0.14, 0.12, 1.5, 1400, 'bp', 1.5, (t) => env(t, 0.001, 45), 3);
  // twigs snapping and leaves settling
  for (let i = 0; i < 7; i++) hiss(d, 0.2 + i * 0.045 + r() * 0.03, 0.05, 1.1 - i * 0.12, 1500 + r() * 1800, 'bp', 3, (t) => env(t, 0.001, 90), 10 + i);
  hiss(d, 0.22, 0.65, 0.7, 2800, 'bp', 0.8, (t) => env(t, 0.08, 7) * (0.6 + 0.4 * Math.sin(t * 70)), 5);
  return d;
}

function splash() {
  const d = buf(1.3), r = rng(12);
  ping(d, 0, 260, 0.8, 14, 90, 25);
  hiss(d, 0, 1.2, 1.6, (t) => 500 + 2800 * Math.exp(-t * 5), 'lp', 0.8, (t) => env(t, 0.015, 5), 1);
  hiss(d, 0.03, 1.1, 0.9, (t) => 1800 + 1200 * Math.sin(t * 9), 'bp', 1, (t) => env(t, 0.06, 4.5), 2);
  hiss(d, 0.12, 1, 0.35, 3200, 'hp', 0.8, (t) => env(t, 0.1, 5), 3);
  // droplets: short rising chirps
  for (let i = 0; i < 16; i++) { const f = 500 + r() * 1100, at = 0.08 + r() * 0.85; ping(d, at, f, (0.1 + r() * 0.15) * (1.2 - at), 45, f * 1.8, 40); }
  return d;
}

function push() {
  const len = 0.85, d = buf(len + 0.25), r = rng(21);
  const body = (t) => Math.min(1, t / 0.08) * Math.min(1, Math.max(0, (len - t) / 0.15));
  // stick-slip grinding: noise gated by an uneven rumble
  const grit = new Float32Array(64).map(() => 0.3 + r());
  const g = (t) => { const x = t * 38, i = x | 0, u = x - i; return grit[i & 63] * (1 - u) + grit[(i + 1) & 63] * u; };
  hiss(d, 0, len, 3, (t) => 260 + 80 * Math.sin(t * 11), 'lp', 1.2, (t) => body(t) * g(t), 1);
  hiss(d, 0, len, 1.6, (t) => 650 + 200 * Math.sin(t * 7), 'bp', 1.4, (t) => body(t) * g(t + 0.4) ** 2, 2);
  hiss(d, 0, len, 0.5, 1700, 'bp', 2, (t) => body(t) * g(t * 1.3) ** 3, 3);
  let ph = 0; for (let i = 0; i < len * SR; i++) { const t = i / SR; ph += (TAU * (68 + 6 * Math.sin(t * 13))) / SR; d[i] += (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.3 * Math.sin(3 * ph)) * 0.35 * body(t) * (0.6 + 0.4 * g(t)); }
  for (let i = 0; i < 10; i++) hiss(d, 0.05 + r() * 0.7, 0.04, 0.8, 900 + r() * 1200, 'bp', 4, (t) => env(t, 0.001, 100), 30 + i);
  sweep(d, SR, 140, 60, 25, 0.6, 16, len - 0.12);
  return d;
}

function teleport() {
  const len = 0.9, d = buf(1.3);
  // rising, wobbling sweep with a shimmering fifth above it
  let p1 = 0, p2 = 0, p3 = 0;
  for (let i = 0; i < len * SR; i++) {
    const t = i / SR, u = t / len, f = 220 * 2 ** (u * 3.2) * (1 + 0.04 * Math.sin(TAU * (14 + 20 * u) * t));
    p1 += (TAU * f) / SR; p2 += (TAU * f * 1.5) / SR; p3 += (TAU * f * 2.01) / SR;
    const a = Math.min(1, t / 0.05) * Math.min(1, (len - t) / 0.2) * (0.75 + 0.25 * Math.sin(TAU * 22 * t));
    d[i] += a * (0.5 * Math.sin(p1 + 1.2 * Math.sin(p3)) + 0.25 * Math.sin(p2) + 0.15 * Math.sin(p3));
  }
  hiss(d, 0, len, 0.8, (t) => 400 + 3200 * (t / len) ** 2, 'bp', 3, (t) => Math.sin((Math.PI * t) / len), 6);
  [84, 88, 91, 96, 100].forEach((m, i) => ping(d, 0.5 + i * 0.07, hz(m), 0.16, 9));
  ping(d, 0.78, 1600, 0.3, 12, 300, 18);
  return d;
}

// [generator, output level]
const GEN = { flute: [flute, 0.075], cut: [cut, 0.23], splash: [splash, 0.26], push: [push, 0.2], teleport: [teleport, 0.18] };

const cache = new WeakMap();
export function makeSfx(getCtx, getBus) {
  const out = {};
  for (const [name, [gen, vol]] of Object.entries(GEN)) {
    out[name] = () => {
      const ctx = getCtx(); let c = cache.get(ctx); if (!c) cache.set(ctx, (c = {}));
      if (!c[name]) {
        const d = gen(); let pk = 0; for (let i = 0; i < d.length; i++) pk = Math.max(pk, Math.abs(d[i]));
        const tail = SR * 0.05, drive = name === 'cut' ? 2.5 : 1, norm = vol / Math.tanh(drive);
        for (let i = 0; i < d.length; i++) d[i] = Math.tanh((drive * d[i]) / (pk || 1)) * norm * Math.min(1, (d.length - 1 - i) / tail);
        c[name] = toBuffer(ctx, d, SR);
      }
      const s = ctx.createBufferSource(); s.buffer = c[name]; s.connect(getBus()); s.onended = () => s.disconnect(); s.start();
    };
  }
  return out;
}
