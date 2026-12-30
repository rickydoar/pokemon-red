// Instruments for the later campaign soundtrack. Each instrument is rendered once per
// pitch zone into a small AudioBuffer, so a sounding note costs two nodes (source + gain).

export const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const TAU = Math.PI * 2;
const SR = 24000;

export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------- building blocks ----------

// Adds a decaying sine. `dec` is the decay rate per second, `att` a linear fade-in.
function partial(d, sr, f, amp, dec, att = 0.002) {
  if (f >= sr * 0.45 || amp <= 0) return;
  const w = TAU * f / sr, c = 2 * Math.cos(w), k = Math.exp(-dec / sr), a = Math.max(1, att * sr);
  let y1 = 0, y2 = -Math.sin(w), g = amp;
  const end = Math.min(d.length, Math.ceil(Math.log(1e4) / dec * sr));
  for (let i = 0; i < end; i++) {
    d[i] += y1 * g * (i < a ? i / a : 1);
    const y = c * y1 - y2; y2 = y1; y1 = y; g *= k;
  }
}

// Two-operator FM voice with a decaying modulation index.
function fm(d, sr, f, ratio, i0, i1, idec, amp, dec, att = 0.003) {
  const wc = TAU * f / sr, wm = wc * ratio, k = Math.exp(-dec / sr), ki = Math.exp(-idec / sr), a = Math.max(1, att * sr);
  let g = amp, ix = i0 - i1;
  for (let i = 0; i < d.length; i++) {
    d[i] += Math.sin(wc * i + (i1 + ix) * Math.sin(wm * i)) * g * (i < a ? i / a : 1);
    g *= k; ix *= ki;
  }
}

// Single-cycle wavetable from harmonic amplitudes.
const TN = 2048;
function table(amps, f, sr) {
  const t = new Float32Array(TN + 1);
  for (let h = 1; h <= amps.length; h++) {
    const a = amps[h - 1]; if (!a || f * h > sr * 0.42) continue;
    const w = TAU * h / TN, c = 2 * Math.cos(w), p = 0.3 * h * h;
    let y1 = Math.sin(p), y2 = Math.sin(p - w);
    for (let i = 0; i < TN; i++) { t[i] += y1 * a; const y = c * y1 - y2; y2 = y1; y1 = y; }
  }
  t[TN] = t[0];
  return t;
}
const harm = (n, fn) => Array.from({ length: n }, (_, i) => fn(i + 1));
const saw = (n, roll = 1, cut = 99) => harm(n, (h) => 1 / h ** roll / Math.sqrt(1 + (h / cut) ** 4));
const pulse = (n, duty, cut = 99) => harm(n, (h) => Math.sin(Math.PI * h * duty) / h / Math.sqrt(1 + (h / cut) ** 4));
const formant = (n, f, peaks, roll = 0.6, base = 0.15) => harm(n, (h) => { const x = f * h; let a = base; for (const [c, bw, g] of peaks) a += g * Math.exp(-(((x - c) / bw) ** 2)); return a / h ** roll; });

// State-variable filter, in place. `fc` may be a number or a function of time.
export function svf(d, sr, fc, q = 0.7, mode = 'lp') {
  let lo = 0, bp = 0; const damp = 1 / Math.max(0.75, q), fn = typeof fc === 'function';
  let g = fn ? 0 : 2 * Math.sin(Math.PI * Math.min(fc, sr / 6.5) / sr);
  for (let i = 0; i < d.length; i++) {
    if (fn && (i & 15) === 0) g = 2 * Math.sin(Math.PI * Math.min(fc(i / sr), sr / 6.5) / sr);
    lo += g * bp; const hi = d[i] - lo - damp * bp; bp += g * hi;
    d[i] = mode === 'lp' ? lo : mode === 'bp' ? bp : hi;
  }
  return d;
}
export function noise(n, seed = 7) { const r = rng(seed), d = new Float32Array(n); for (let i = 0; i < n; i++) d[i] = r() * 2 - 1; return d; }
function mixNoise(d, sr, amp, dec, fc, mode = 'bp', q = 1, att = 0.001, seed = 3) {
  const n = noise(Math.min(d.length, Math.ceil((att + 7 / dec) * sr)), seed); svf(n, sr, fc, q, mode);
  const k = Math.exp(-dec / sr), a = Math.max(1, att * sr); let g = amp;
  for (let i = 0; i < n.length; i++) { d[i] += n[i] * g * (i < a ? i / a : 1); if (i >= a) g *= k; }
}
// Sine with a falling pitch.
export function sweep(d, sr, f0, f1, rate, amp, dec, at = 0) {
  const o = Math.floor(at * sr), k = Math.exp(-dec / sr), kp = Math.exp(-rate / sr);
  let ph = 0, g = amp, p = 1;
  for (let i = o; i < d.length && g > 1e-4; i++) {
    d[i] += Math.sin(ph) * g * Math.min(1, (i - o) / 24);
    ph += TAU * (f1 + (f0 - f1) * p) / sr; g *= k; p *= kp;
  }
}

// Scales to a target RMS over the loudest 150 ms, without letting peaks run away.
function level(d, sr, target = 0.25) {
  const w = Math.floor(sr * 0.15); let best = 0, acc = 0, pk = 0;
  for (let i = 0; i < d.length; i++) {
    acc += d[i] * d[i]; if (i >= w) acc -= d[i - w] * d[i - w];
    if (acc > best) best = acc; const a = Math.abs(d[i]); if (a > pk) pk = a;
  }
  const rms = Math.sqrt(best / Math.min(w, d.length)) || 1, s = Math.min(target / rms, 1.6 / (pk || 1));
  for (let i = 0; i < d.length; i++) d[i] *= s;
  return d;
}
function fadeTail(d, sr, sec = 0.08) { const n = Math.min(d.length, Math.floor(sec * sr)); for (let i = 0; i < n; i++) d[d.length - 1 - i] *= i / n; return d; }

// ---------- one-shot instruments ----------
// len: seconds rendered. rel: release after the written length (0 lets it ring out).
const shot = (len, rel, gen, o) => ({ len, rel, gen, ...o });

// ---------- sustained instruments ----------
// The buffer is [lead-in][seamless loop]. `voices` detunes extra copies by whole cycles per loop.
const held = (spec, o) => ({ held: true, spec, att: 0.03, rel: 0.12, ...o });

function renderHeld(I, f) {
  const sr = I.sr || SR, voices = I.voices || [0];
  const L = Math.round(sr * (I.loop || (voices.length > 1 ? Math.min(1.6, Math.max(0.7, 260 / f)) : I.vib ? 0.8 : 0.25)));
  const cyc = Math.max(4, Math.round(f * L / sr)), f0 = cyc * sr / L;
  const P = Math.round(sr * (I.pre || 0)), d = new Float32Array(P + L);
  const body = table(I.spec(f0), f0, sr), bite = I.bite ? table(I.bite(f0), f0, sr) : null;
  const vc = I.vib ? Math.max(1, Math.round(I.vib[0] * L / sr)) : 0;
  // vibrato depth in cents -> phase deviation in cycles
  const vd = I.vib ? (I.vib[1] / 1731) * cyc / (TAU * vc) : 0;
  const r = rng(Math.round(f));
  voices.forEach((dv, vi) => {
    const c = cyc + dv, off = r(), g = vi ? 0.8 : 1;
    for (let i = 0; i < d.length; i++) {
      const u = (i - P) / L;
      let ph = c * u + off; if (vd) ph += vd * Math.sin(TAU * vc * u + vi * 2);
      ph -= Math.floor(ph);
      const x = ph * TN, j = x | 0, fr = x - j;
      let s = body[j] + (body[j + 1] - body[j]) * fr;
      if (bite && i < P) { const m = 1 - i / P; s += (bite[j] + (bite[j + 1] - bite[j]) * fr - s) * m * m; }
      d[i] += s * g;
    }
  });
  if (I.air) { // breath noise, crossfaded so the loop stays seamless
    const X = 1200, n = svf(noise(L + X, 11), sr, Math.min(f0 * 2.5, 3000), 1.2, 'bp');
    let e = 0; for (let i = 0; i < d.length; i++) e += d[i] * d[i]; e = Math.sqrt(e / d.length);
    let q = 0; for (let i = 0; i < n.length; i++) q += n[i] * n[i]; q = (Math.sqrt(q / n.length) || 1) / (e * I.air);
    for (let i = 0; i < d.length; i++) {
      const k = (((i - P) % L) + L) % L; let s = n[k];
      if (k < X) s = n[k] * (k / X) + n[L + k] * (1 - k / X);
      d[i] += s / q;
    }
  }
  level(d, sr);
  return { d, sr, f0, ls: P / sr, le: (P + L) / sr };
}

const pluckGen = (n, roll, dec, damp, att = 0.003) => (d, sr, f) => {
  const sc = Math.min(1.6, Math.max(0.6, (260 / f) ** 0.35));
  for (let h = 1; h <= n; h++) partial(d, sr, f * h * (1 + 0.0002 * h * h), 1 / h ** roll, (dec + damp * (h - 1)) / sc, att);
};

export const INST = {
  // bells and mallets
  musicbox: shot(1.8, 0, (d, sr, f) => { partial(d, sr, f, 1, 2.6); partial(d, sr, f * 2, 0.25, 5); partial(d, sr, f * 3.01, 0.12, 9); partial(d, sr, f * 5.43, 0.16, 22); partial(d, sr, f * 1.004, 0.35, 2.4); }),
  celesta: shot(1.3, 0, (d, sr, f) => { fm(d, sr, f, 4, 1.1, 0.05, 9, 1, 3, 0.004); partial(d, sr, f * 2, 0.15, 6); }),
  bell: shot(4, 0, (d, sr, f) => { for (const [r, a, k] of [[0.5, 0.5, 0.9], [1, 1, 1.1], [1.19, 0.55, 1.5], [1.5, 0.3, 1.8], [2, 0.6, 1.7], [2.51, 0.3, 2.6], [3.01, 0.25, 3.2], [4.17, 0.2, 5], [5.43, 0.12, 8]]) partial(d, sr, f * r * 1.001, a, k); partial(d, sr, f * 2.006, 0.3, 1.6); }, { sr: 16000, zones: [50, 62] }),
  glass: shot(3, 0, (d, sr, f) => { partial(d, sr, f, 1, 1.5, 0.01); partial(d, sr, f * 1.006, 0.5, 1.4, 0.01); partial(d, sr, f * 2.76, 0.3, 3); partial(d, sr, f * 5.4, 0.1, 7); }, { zones: [72, 84] }),
  vibes: shot(1.6, 0.25, (d, sr, f) => { partial(d, sr, f, 1, 2.2); partial(d, sr, f * 4, 0.22, 9); partial(d, sr, f * 10, 0.04, 30); for (let i = 0; i < d.length; i++) d[i] *= 1 - 0.18 * (0.5 - 0.5 * Math.cos(TAU * 5.2 * i / sr)); }),
  marimba: shot(0.8, 0, (d, sr, f) => { const k = 6 * (f / 300) ** 0.4; partial(d, sr, f, 1, k, 0.002); partial(d, sr, f * 3.93, 0.35, k * 4, 0.001); partial(d, sr, f * 9.2, 0.08, 60, 0.001); mixNoise(d, sr, 0.5, 120, 1500); }),
  kalimba: shot(1.1, 0, (d, sr, f) => { partial(d, sr, f, 1, 4.5, 0.002); partial(d, sr, f * 2, 0.12, 8); partial(d, sr, f * 5.9, 0.3, 28, 0.001); partial(d, sr, f * 3.1, 0.08, 14); }),
  steel: shot(1.1, 0, (d, sr, f) => { partial(d, sr, f, 1, 4, 0.006); partial(d, sr, f * 2, 0.7, 5, 0.012); partial(d, sr, f * 3, 0.3, 8, 0.015); partial(d, sr, f * 4.02, 0.15, 12, 0.01); }),

  // keys and strings
  epiano: shot(1.8, 0.15, (d, sr, f) => { fm(d, sr, f, 1, 1.6, 0.25, 5, 1, 2.2); partial(d, sr, f * 7, 0.06, 25); partial(d, sr, f * 2.003, 0.15, 3); }),
  piano: shot(2.4, 0.3, (d, sr, f) => {
    const sc = Math.min(1.5, Math.max(0.55, (260 / f) ** 0.4));
    for (let h = 1; h <= 9; h++) { const fh = f * h * Math.sqrt(1 + 0.0003 * h * h), a = (h === 7 ? 0.4 : 1) / h ** 1.25; partial(d, sr, fh, a, (1.3 + 0.55 * h) / sc, 0.004); if (h < 4) partial(d, sr, fh * 1.0015, a * 0.5, (1.1 + 0.5 * h) / sc, 0.004); }
    mixNoise(d, sr, 0.25, 60, 900, 'lp');
  }),
  harp: shot(1.8, 0, pluckGen(7, 1.5, 2.2, 1.3, 0.004)),
  pizz: shot(0.5, 0.08, (d, sr, f) => { pluckGen(8, 1.1, 9, 3)(d, sr, f); mixNoise(d, sr, 0.3, 90, 1200); }),
  clav: shot(0.45, 0.05, (d, sr, f) => { pulse(14, 0.22, 10).forEach((a, i) => partial(d, sr, f * (i + 1), a, 7 + i * 1.6, 0.002)); }),
  spiccato: shot(0.4, 0.06, (d, sr, f) => { for (let h = 1; h <= 10; h++) { partial(d, sr, f * h, 1 / h ** 1.1, 8 + h, 0.012); if (h < 6) partial(d, sr, f * h * 1.006, 0.7 / h ** 1.1, 8 + h, 0.015); } }),
  stab: shot(0.5, 0.08, (d, sr, f) => { fm(d, sr, f, 1, 3.2, 0.8, 10, 1, 6, 0.012); fm(d, sr, f * 1.005, 1, 2.5, 0.6, 10, 0.6, 6, 0.015); }),

  // basses
  upright: shot(1.1, 0.08, (d, sr, f) => { partial(d, sr, f, 1, 3.2, 0.008); partial(d, sr, f * 2, 0.8, 4.5, 0.006); partial(d, sr, f * 3, 0.45, 7, 0.005); partial(d, sr, f * 4, 0.2, 10); mixNoise(d, sr, 0.4, 50, 500, 'lp'); }, { sr: 11025, zones: [36, 45] }),
  synthbass: shot(0.6, 0.05, (d, sr, f) => { partial(d, sr, f, 1, 3, 0.004); for (let h = 2; h <= 14; h++) partial(d, sr, f * h, 0.9 / h, 5 + h * 3.2, 0.003); }, { sr: 16000, zones: [36, 45] }),
  pickbass: shot(0.7, 0.05, (d, sr, f) => { fm(d, sr, f, 1, 2.6, 0.9, 12, 1, 3.5, 0.004); partial(d, sr, f, 0.6, 3, 0.004); }, { sr: 11025, zones: [36, 45] }),
  softbass: held(() => [1, 0.6, 0.3, 0.12], { sr: 11025, zones: [36, 45], att: 0.03, rel: 0.25 }),

  // sustained
  strings: held((f) => saw(18, 1.05, Math.max(4, 2600 / f)), { voices: [0, 1, -1], att: 0.14, rel: 0.35, sr: 22050 }),
  cello: held((f) => formant(16, f, [[280, 150, 1], [600, 250, 0.6], [1400, 500, 0.25]], 0.7), { voices: [0, 1], vib: [5, 8], att: 0.12, rel: 0.3, sr: 16000, zones: [43, 55] }),
  pad: held((f) => saw(10, 1.6, Math.max(3, 1400 / f)), { voices: [0, 1, -1], att: 0.4, rel: 0.7, sr: 16000 }),
  choir: held((f) => formant(24, f, [[700, 160, 1], [1150, 200, 0.6], [2700, 300, 0.15]], 0.5), { voices: [0, 1, -1], vib: [5, 10], att: 0.25, rel: 0.5, sr: 22050 }),
  ooh: held((f) => formant(14, f, [[330, 120, 1], [800, 150, 0.35]], 0.8), { voices: [0, 1], vib: [4.5, 10], att: 0.35, rel: 0.6, sr: 16000 }),
  drone: held((f) => saw(16, 1.0, Math.max(5, 800 / f)), { voices: [0, 1], loop: 2.4, att: 1.2, rel: 1.5, sr: 11025, zones: [36, 48] }),
  brass: held((f) => saw(16, 1.0, Math.max(4, 2200 / f)), { bite: (f) => saw(20, 0.8, Math.max(6, 4500 / f)), pre: 0.25, voices: [0, 1], sus: 0.8, vib: [5.5, 6], att: 0.035, rel: 0.12 }),
  horn: held((f) => saw(10, 1.5, Math.max(3, 1100 / f)), { bite: (f) => saw(12, 1.1, Math.max(4, 2000 / f)), pre: 0.3, sus: 0.85, vib: [5, 7], att: 0.06, rel: 0.2, sr: 16000 }),
  flute: held(() => [1, 0.32, 0.12, 0.04], { vib: [5, 10], air: 0.07, att: 0.05, rel: 0.12 }),
  panflute: held(() => [1, 0.15, 0.18, 0.03], { bite: () => [1, 0.5, 0.5, 0.3, 0.2], pre: 0.08, sus: 0.75, vib: [5.5, 12], air: 0.16, att: 0.02, rel: 0.1 }),
  clarinet: held((f) => harm(12, (h) => (h % 2 ? 1 : 0.12) / h ** 1.1 / Math.sqrt(1 + (h * f / 2500) ** 4)), { vib: [5, 6], att: 0.04, rel: 0.1 }),
  reed: held((f) => formant(16, f, [[250, 150, 0.8], [500, 200, 1], [1150, 300, 0.4]], 0.6, 0.3), { att: 0.02, rel: 0.06, sr: 16000, zones: [48, 60] }),
  muted: held((f) => formant(14, f, [[1300, 500, 1], [2400, 500, 0.35]], 0.6, 0.35), { sus: 0.8, vib: [5.5, 8], att: 0.025, rel: 0.08 }),
  theremin: held(() => [1, 0.18, 0.08], { vib: [6, 28], att: 0.18, rel: 0.5, glide: 0.16, sr: 16000 }),
  lead: held((f) => pulse(20, 0.3, Math.max(5, 3500 / f)), { bite: (f) => pulse(24, 0.4, Math.max(8, 6000 / f)), pre: 0.15, voices: [0, 1], sus: 0.8, vib: [6, 9], att: 0.008, rel: 0.06 }),
};

// ---------- drums ----------
const drum = (len, gen, sr = SR) => ({ len, gen, sr });
const metal = (d, sr, amp, dec, base = 1) => { for (const f of [263, 400, 421, 474, 587, 845]) { const w = f * base * 5.3; for (let i = 0, g = amp, k = Math.exp(-dec / sr); i < d.length; i++, g *= k) d[i] += ((i * w / sr) % 1 < 0.5 ? g : -g); } };
export const DRUMS = {
  kick: drum(0.35, (d, sr) => { sweep(d, sr, 180, 58, 28, 1, 11); sweep(d, sr, 1200, 250, 150, 0.3, 70); }, 16000),
  softkick: drum(0.35, (d, sr) => sweep(d, sr, 120, 55, 25, 1, 11), 11025),
  snare: drum(0.3, (d, sr) => { sweep(d, sr, 260, 185, 40, 0.9, 22); sweep(d, sr, 400, 330, 40, 0.3, 30); mixNoise(d, sr, 2.2, 18, 2600, 'bp', 0.75); mixNoise(d, sr, 0.5, 22, 3000, 'hp', 0.8, 0.001, 5); }),
  rim: drum(0.1, (d, sr) => { partial(d, sr, 820, 1, 70, 0.0005); partial(d, sr, 1650, 0.5, 90, 0.0005); mixNoise(d, sr, 0.6, 120, 2500); }),
  snap: drum(0.12, (d, sr) => { mixNoise(d, sr, 1, 60, 2300, 'bp', 3); partial(d, sr, 1900, 0.15, 90, 0.0005); }),
  hat: drum(0.08, (d, sr) => mixNoise(d, sr, 1, 60, 7000, 'hp', 0.8), 32000),
  ohat: drum(0.35, (d, sr) => mixNoise(d, sr, 1, 11, 6500, 'hp', 0.8), 32000),
  ride: drum(0.6, (d, sr) => { metal(d, sr, 0.08, 7); svf(d, sr, 4000, 0.7, 'hp'); mixNoise(d, sr, 0.5, 9, 7000, 'hp'); partial(d, sr, 3150, 0.12, 10); }, 32000),
  crash: drum(1.8, (d, sr) => { metal(d, sr, 0.05, 2.5, 1.3); svf(d, sr, 3000, 0.7, 'hp'); mixNoise(d, sr, 1, 2.6, 3500, 'hp', 0.7, 0.003); }),
  brush: drum(0.3, (d, sr) => { mixNoise(d, sr, 1, 14, 2400, 'bp', 0.9, 0.03); svf(d, sr, 3600, 0.8, 'lp'); }),
  shaker: drum(0.12, (d, sr) => mixNoise(d, sr, 1, 45, 6000, 'bp', 1.2, 0.015), 32000),
  tomlo: drum(0.5, (d, sr) => { sweep(d, sr, 150, 88, 18, 1, 8); mixNoise(d, sr, 0.3, 40, 800, 'lp'); }, 16000),
  tomhi: drum(0.4, (d, sr) => { sweep(d, sr, 230, 140, 18, 1, 10); mixNoise(d, sr, 0.3, 40, 1200, 'lp'); }, 16000),
  taiko: drum(0.9, (d, sr) => { sweep(d, sr, 150, 75, 14, 1, 5.5); sweep(d, sr, 240, 125, 20, 0.5, 9); sweep(d, sr, 330, 190, 20, 0.2, 14); mixNoise(d, sr, 1.2, 18, 700, 'lp'); }, 11025),
  conga: drum(0.35, (d, sr) => { sweep(d, sr, 260, 205, 50, 1, 13); sweep(d, sr, 420, 330, 50, 0.25, 30); mixNoise(d, sr, 0.5, 90, 1800); }, 16000),
  bongo: drum(0.22, (d, sr) => { sweep(d, sr, 480, 390, 60, 1, 22); sweep(d, sr, 760, 640, 60, 0.3, 40); mixNoise(d, sr, 0.5, 110, 2600); }, 16000),
  log: drum(0.3, (d, sr) => { partial(d, sr, 330, 1, 18, 0.001); partial(d, sr, 330 * 2.7, 0.3, 40, 0.001); partial(d, sr, 196, 0.5, 16, 0.001); }, 16000),
  block: drum(0.12, (d, sr) => { partial(d, sr, 1050, 1, 55, 0.0005); partial(d, sr, 1580, 0.4, 70, 0.0005); }, 16000),
  tri: drum(0.8, (d, sr) => { partial(d, sr, 4200, 1, 6); partial(d, sr, 5650, 0.6, 7); partial(d, sr, 7300, 0.4, 9); }),
  // slow noise textures
  wave: drum(4.5, (d, sr) => { const n = noise(d.length, 21); svf(n, sr, (t) => 300 + 1300 * Math.sin(Math.PI * Math.min(1, t / 4.5)) ** 2, 0.7, 'lp'); for (let i = 0; i < d.length; i++) d[i] = n[i] * Math.sin(Math.PI * i / d.length) ** 2; }, 11025),
  wind: drum(6, (d, sr) => { const n = noise(d.length, 5); svf(n, sr, (t) => 500 + 250 * Math.sin(t * 1.3) + 120 * Math.sin(t * 3.1), 5, 'bp'); for (let i = 0; i < d.length; i++) d[i] = n[i] * Math.sin(Math.PI * i / d.length) ** 2; }, 11025),
  swell: drum(1.5, (d, sr) => { const n = svf(noise(d.length, 4), sr, 3500, 0.7, 'hp'); for (let i = 0; i < d.length; i++) d[i] = n[i] * (i / d.length) ** 3; }),
};

// ---------- cache ----------
const caches = new WeakMap();
export function toBuffer(ctx, d, sr) { const b = ctx.createBuffer(1, d.length, sr); b.getChannelData(0).set(d); return b; }

export function zoneOf(name, midi) {
  const z = INST[name].zones; if (z) return z.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a));
  return Math.max(36, Math.min(96, Math.round(midi / 9) * 9));
}
export function sample(ctx, name, zone) {
  let c = caches.get(ctx); if (!c) caches.set(ctx, (c = new Map()));
  const key = zone === undefined ? name : name + zone; let s = c.get(key); if (s) return s;
  if (zone === undefined) {
    const D = DRUMS[name], d = new Float32Array(Math.ceil(D.len * D.sr)); D.gen(d, D.sr); fadeTail(level(d, D.sr), D.sr, Math.min(0.05, D.len / 4));
    s = { buf: toBuffer(ctx, d, D.sr) };
  } else {
    const I = INST[name], f = hz(zone);
    if (I.held) { const r = renderHeld(I, f); s = { buf: toBuffer(ctx, r.d, r.sr), f0: r.f0, ls: r.ls, le: r.le }; }
    else { const sr = I.sr || SR, d = new Float32Array(Math.ceil(I.len * sr)); I.gen(d, sr, f); s = { buf: toBuffer(ctx, fadeTail(level(d, sr), sr, Math.min(0.3, I.len / 4)), sr), f0: f }; }
  }
  c.set(key, s); return s;
}
