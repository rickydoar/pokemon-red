import { K, lerp, ss, TAU, spow, add, mad, norm, mix3, prof1, tint, col, mixc, spline, rrect, rotX } from './geo.js';
import { B } from './rig.js';
import { HC } from './head.js';
import { hairKit, scalp, out, SC } from './hair.js';
import { buildStyle } from './styles.js';
import { emblem, flower } from './hats.js';
import { PAINT, PAT } from './classes-paint.js';

// Hair and headwear for the trainer classes in cast-classes.js.
const PI = Math.PI;
const C = (x, y, z) => [x, HC[1] + y, HC[2] + z];
const both = (f) => { f(1); f(-1); };
const lowM = prof1([[0, 0.42], [0.7, 0.3], [1.05, -0.05], [1.25, -0.35], [1.4, -0.1], [1.75, -0.12], [2.1, -0.55], [2.6, -0.78], [3.15, -0.82]]);
const lowF = prof1([[0, 0.45], [0.7, 0.3], [1.1, -0.2], [1.5, -0.45], [2.2, -0.8], [3.15, -0.9]]);
const lowHigh = prof1([[0, 0.46], [0.5, 0.46], [0.9, 0.28], [1.15, -0.3], [1.4, -0.1], [1.75, -0.2], [2.1, -0.7], [2.6, -0.95], [3.15, -1.0]]);

// ---------- hair ----------
function back(H, { n = 10, end = -0.9, r = 1.1, w = 0.056, lift = 0.12, sharp = 1, capped = false, layer = true } = {}) {
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), az = lerp(1.3, TAU - 1.3, t);
    H.flow(az, capped ? 0.2 : 1.15, az, lerp(-0.35, end, ss(0, 0.35, Math.min(t, 1 - t))), r, w, 0.03, { lift, sharp, sway: 0.4, shade: 0.92 + 0.1 * H.R() });
  }
  if (layer && !capped) for (let i = 0; i < n - 2; i++) H.flow(lerp(1.3, TAU - 1.3, (i + 0.5) / (n - 2)), 1.4, lerp(1.3, TAU - 1.3, (i + 0.5) / (n - 2)) + 0.08, -0.05, r + 0.1, w, 0.03, { lift: lift + 0.05, sharp, sway: 0.4 });
}
const bangs = (H, list, o = {}) => { for (const [a, a2, e2, w] of list) H.flow(a, o.el ?? 1.15, a2, e2, o.r ?? 1.13, w, o.th ?? 0.024, { lift: o.lift ?? 0.15, sharp: o.sharp ?? 1, bone: B.hairF, sway: 0.5 }); };
const burns = (H, len = -0.55) => both((s) => H.flow(s * 1.14, 0.35, s * 1.1, len, 1.03, 0.03, 0.02, { lift: 0.08, sharp: 1.2 }));
const hangW = (v) => { const f = ss(0.35, 1, v); return [[B.head, 1 - f], [B.hairX, f * 0.7], [B.chest, f * 0.3]]; };

// Long hair down the back. wave ripples each lock; blunt squares off the ends.
function mane(b, L, H, endY, { n = 11, rad = 0.15, flare = 0.19, wave = 0, sharp = 0.85, w = 0.062, rise = 0.04, back: bz = 0.07 } = {}) {
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), az = lerp(1.15, TAU - 1.15, t), sx = Math.sin(az), cz = Math.cos(az);
    const ey = endY + rise * Math.abs(t - 0.5) * 2 + (H.R() - 0.5) * 0.03;
    const pts = [scalp(az, H.clip ? 0.3 : 1.2, 0.95), scalp(az, H.clip ? 0.0 : 0.6, H.clip ? 1.1 : 1.2), [sx * flare * 0.92, 1.38, cz * flare * 0.92 - 0.03]];
    for (let k = 1; k <= 4; k++) {
      const f = k / 4, r = lerp(flare, rad * 1.08, f) + wave * Math.sin(f * 9 + i * 1.3), sw = wave * 0.8 * Math.cos(f * 9 + i);
      pts.push([sx * r + cz * sw, lerp(1.38, ey, f), Math.min(cz, 0.2) * r - lerp(0.03, bz, f) - sx * sw]);
    }
    const path = spline(pts);
    H.clump(pts[0], pts[0], pts[0], pts[6], w, 0.036, { path, sharp, full: 0.35, nv: wave ? 14 : 10, up: (tt, p) => norm([p[0], Math.max(0, p[1] - 1.42) * 1.5, p[2] + 0.01]), wfn: hangW, shade: 0.93 + 0.12 * H.R() });
  }
  b.sweep((t) => [0, lerp(1.45, endY + 0.05, t), lerp(-0.06, -0.11, t)], (t) => { const e = t > 0.99 ? 0 : 1; return [0.13 * (1 - 0.4 * t ** 3) * e, 0.065 * (1 - 0.5 * t) * e]; },
    { nu: 12, nv: 8, up: [0, 0, -1], c: tint(L.hair, 0.75), k: K.hair, f: 1, fn: (u, v, q) => { q.w = hangW(v); q.ao = 0.6; } });
}
function frame(H, endY, { x = 0.118, z = 0.07, w = 0.034, sharp = 1, dz = 0 } = {}) {
  both((s) => H.clump(scalp(s * 0.8, H.clip ? 0.4 : 0.9, 0.95), scalp(s * 1.15, H.clip ? 0 : 0.35, H.clip ? 1.12 : 1.28), [s * 0.155, lerp(1.4, endY, 0.4), z], [s * x, endY, z + dz], w, 0.022, { sharp, full: 0.35, nv: 10, bone: s > 0 ? B.hairL : B.hairR }));
}
function bun(b, L, H, c, r) {
  b.blob(c, [r, r * 0.92, r * 0.9], { c: tint(L.hair, 0.92), c2: L.hair2, k: K.hair, w: B.head, nu: 12, nv: 8, f: 1 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, d = [Math.cos(a), Math.sin(a), 0], e = [-d[1], d[0], 0];
    H.clump(mad(c, d, r * 0.6), add(mad(mad(c, d, r * 1.25), e, r * 0.4), [0, 0, -r * 0.5]), add(mad(c, e, r * 1.1), [0, 0, -r * 1.05]), add(mad(c, d, -r * 0.5), [0, 0, -r * 0.75]), r * 0.45, r * 0.3,
      { sway: 0, sharp: 0.8, up: (t, p) => norm([p[0] - c[0], p[1] - c[1], p[2] - c[2] - 0.001]), nb: 0.3 });
  }
}
// Locks combed from the hairline toward a point on the scalp.
function comb(H, to, lift = 1.18) {
  const p3 = scalp(to[0], to[1], 1.05);
  for (let i = 0; i < 9; i++) { const az = lerp(1.3, TAU - 1.3, i / 8); H.flow(az, -0.7 + 0.4 * (1 - Math.sin((i / 8) * PI)), lerp(az, to[0], 0.8), to[1], 1.05, 0.055, 0.026, { lift: 0.1, sharp: 0.6, sway: 0.1, r0: 0.95 }); }
  for (let i = 0; i < 7; i++) {
    const a = lerp(-1.1, 1.1, i / 6);
    H.clump(scalp(a, 0.45 - 0.3 * Math.abs(a), 0.97), scalp(a, 1.0, lift), add(mix3(scalp(a, 1.3, lift), p3, 0.5), [0, 0.06, -0.03]), p3, 0.052, 0.026, { sharp: 0.6, sway: 0.1, root: 0.6 });
  }
}
// Close-cropped stubble over the scalp.
function shaved(b, L, k = 0.55) {
  const c = mixc(L.skin, L.hair, k);
  b.grid(b.seg(36, 24), 8, (u, v, q) => {
    const az = (u - 0.5) * TAU;
    q.p = scalp(az, lerp(lowHigh(Math.abs(az)), 1.5707, v), 1.012);
    q.c = mixc(L.skin, c, ss(0, 0.25, v)); q.u = 0.25; q.v = 0.6;
  }, { c, c2: c, k: K.hair, w: B.head, wrap: true, in: SC, f: 1, line: 0 });
}
function lock(H, az, el, tip, w, th, o = {}) {
  const p0 = scalp(az, el, o.r0 ?? 0.9), p3 = C(...tip), n = out(p0), bend = o.bend ?? [0, 0.03, 0];
  H.clump(p0, mad(mad(p0, n, o.push ?? 0.06), bend, 0.6), mad(mix3(p0, p3, 0.68), bend, 1), p3, w, th, { sharp: 1.4, full: 0.3, up: norm(add(n, [0, 0.2, 0.5])), bone: B.hairT, nb: 0.35, sway: 0.5, ...o });
}

const HAIR = {
  // Tall rolled pompadour.
  pomp(b, L, H) {
    H.cap(lowHigh, 1.06);
    back(H, { end: -0.9, r: 1.08, lift: 0.08, layer: false });
    both((s) => { for (let i = 0; i < 4; i++) H.flow(s * (0.95 + i * 0.12), 0.5 - i * 0.2, s * 3.0, 0.5 - i * 0.32, 1.16, 0.05, 0.03, { lift: 0.12, sharp: 1.1, nv: 8 }); });
    b.blob(C(0, 0.15, 0.08), [0.115, 0.058, 0.13], { c: tint(L.hair, 0.85), c2: L.hair2, k: K.hair, w: B.head, nu: 14, nv: 10, f: 1, rot: rotX(-0.15) });
    for (let i = 0; i < 9; i++) {
      const x = lerp(-1, 1, i / 8), k = 1 - 0.3 * x * x, X = x * 0.11;
      const path = spline([C(X * 0.8, 0.07, 0.13 - 0.03 * x * x), C(X, 0.12, 0.15 + 0.08 * k), C(X * 1.05, 0.13 + 0.07 * k, 0.12 + 0.08 * k), C(X, 0.13 + 0.08 * k, 0.06), C(X * 0.8, 0.13, -0.12), C(X * 0.4, 0.02, -0.19)]);
      H.clump(path(0), path(0), path(0), path(1), 0.045, 0.03, { path, nv: 12, sharp: 0.9, full: 0.2, bone: B.hairT, sway: 0.3, shade: 0.95 + 0.07 * (i % 3), up: (t, p) => norm([p[0] * 1.5, p[1] - HC[1] - 0.1, p[2] - 0.02]) });
    }
    burns(H, -0.75);
  },
  // Shaved sides and a crest of spikes.
  mohawk(b, L, H) {
    shaved(b, L, 0.45);
    for (let i = 0; i < 8; i++) {
      const a = lerp(0.6, 3.5, i / 7), h = 0.2 - 0.1 * (i / 7);
      const p0 = C(0, 0.012 + Math.sin(a) * 0.14, -0.012 + Math.cos(a) * 0.145), d = norm([0, Math.sin(a) + 0.45, Math.cos(a) - 0.4]);
      H.clump(p0, mad(p0, d, h * 0.35), mad(p0, d, h * 0.7), mad(p0, d, h), 0.05, 0.04, { up: [0, -d[2], d[1]], sharp: 1.2, bone: B.hairT, sway: 0.4, nb: 0.2 });
      for (const s of [1, -1]) H.clump(add(p0, [s * 0.02, 0, 0]), add(mad(p0, d, h * 0.3), [s * 0.03, 0, 0]), add(mad(p0, d, h * 0.6), [s * 0.03, 0, 0]), add(mad(p0, d, h * 0.8), [s * 0.035, 0, 0]), 0.045, 0.03, { up: [s, 0.1, 0], sharp: 1.3, bone: B.hairT, sway: 0.4, nb: 0.2, shade: 0.92 });
    }
  },
  // Flat-topped crop.
  flattop(b, L, H) {
    H.cap(lowHigh, 1.05);
    back(H, { end: -0.85, r: 1.06, lift: 0.05, layer: false, sharp: 0.8 });
    b.blob(C(0, 0.12, -0.01), [0.14, 0.085, 0.15], { c: L.hair, c2: L.hair2, k: K.hair, w: B.head, nu: 20, nv: 10, e1: 0.35, e2: 0.75, f: 1, fn: (u, v, q) => { q.u = 0.25; q.v = 0.3 + v * 0.5; } });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU, x = spow(Math.sin(a), 0.75) * 0.13, z = spow(Math.cos(a), 0.75) * 0.14 - 0.01;
      H.clump(C(x * 0.95, 0.05, z * 0.95), C(x * 1.08, 0.1, z * 1.08), C(x * 1.1, 0.16, z * 1.1), C(x * 1.06, 0.205 + 0.006 * (i % 2), z * 1.06), 0.04, 0.02, { up: norm([x, 0.02, z]), sharp: 0.5, sway: 0.1, bone: B.hairT, shade: 0.95 + 0.1 * (i % 2) });
    }
    burns(H, -0.45);
  },
  bald() {},
  // Shrine-maiden cut: blunt fringe, cheek-length side locks, long straight back tied low.
  hime(b, L, H) {
    H.cap(lowF, 1.07);
    mane(b, L, H, L.hairLen ?? 0.98, { rad: 0.12, flare: 0.18, sharp: 0.5, rise: 0.02, back: 0.09 });
    const list = []; for (let i = 0; i < 9; i++) { const a = lerp(-0.95, 0.95, i / 8); list.push([a * 0.5, a, 0.06 - 0.04 * a * a, 0.046]); }
    bangs(H, list, { sharp: 0.4, r: 1.14 });
    frame(H, 1.29, { x: 0.122, w: 0.04, sharp: 0.35 });
    b.blob([0, 1.2, -0.17], [0.13, 0.022, 0.075], { c: L.tie ?? 0xffffff, w: [[B.hairX, 0.5], [B.head, 0.5]], nu: 10, nv: 6, e1: 0.5 });
  },
  // Long, heavy fringe that shades the eyes.
  veil(b, L, H) {
    H.cap(lowF, 1.07);
    mane(b, L, H, L.hairLen ?? 1.02, { rad: 0.17, flare: 0.2, sharp: 1.2, wave: 0.012, rise: 0.08 });
    const list = [[-0.4, -0.95, -0.4, 0.05], [-0.3, -0.68, -0.42, 0.05], [-0.2, -0.42, -0.5, 0.05], [-0.1, -0.16, -0.2, 0.045], [0.05, 0.12, -0.12, 0.042], [0.2, 0.62, -0.3, 0.045], [0.35, 0.95, -0.4, 0.05]];
    bangs(H, list, { sharp: 1.3, r: 1.16 });
    frame(H, 1.12, { x: 0.12, z: 0.08, dz: 0.06, w: 0.04, sharp: 1.1 });
  },
  // Voluminous waves.
  waves(b, L, H) {
    H.cap(lowF, 1.07, H.clip ? { top: 0.8 } : {});
    mane(b, L, H, L.hairLen ?? 1.08, { rad: 0.19, flare: 0.23, wave: 0.022, sharp: 0.8, w: 0.068, rise: 0.06 });
    bangs(H, [[-0.45, 0.98, -0.3, 0.06], [-0.4, 0.7, -0.12, 0.06], [-0.35, 0.4, -0.02, 0.056], [-0.35, 0.1, 0.06, 0.052], [-0.55, -0.75, -0.02, 0.054], [-0.6, -1.0, -0.28, 0.056]], H.clip ? { el: 0.6, r: 1.07, lift: 0.08, sharp: 0.9 } : { lift: 0.24, r: 1.17, sharp: 0.9, th: 0.03 });
    both((s) => {
      const path = spline([scalp(s * 0.85, H.clip ? 0.4 : 0.9, 0.95), scalp(s * 1.15, 0.2, H.clip ? 1.1 : 1.2), [s * 0.16, 1.34, 0.06], [s * 0.14, 1.27, 0.08], [s * 0.17, 1.2, 0.1], [s * 0.13, 1.12, 0.13]]);
      H.clump(path(0), path(0), path(0), path(1), 0.04, 0.026, { path, nv: 14, sharp: 0.9, full: 0.3, wfn: (v) => { const f = ss(0.4, 1, v); return [[B.head, 1 - f], [s > 0 ? B.hairL : B.hairR, f * 0.6], [B.chest, f * 0.4]]; } });
    });
  },
  // High, arcing ponytail with a sharp fringe.
  highpony(b, L, H) {
    H.cap(lowF, 1.07);
    comb(H, [PI, 0.75]);
    bangs(H, [[0.3, -0.95, -0.25, 0.05], [0.35, -0.62, -0.12, 0.052], [0.4, -0.3, -0.1, 0.05], [0.45, 0.02, 0.0, 0.048], [0.5, 0.5, -0.02, 0.05], [0.6, 0.92, -0.22, 0.048]], { sharp: 1.25, r: 1.15, lift: 0.18 });
    frame(H, 1.25, { sharp: 1.3, w: 0.032 });
    const r0 = scalp(PI, 0.8, 1.1);
    b.blob(r0, [0.04, 0.036, 0.036], { c: L.tie ?? 0xd83a48, k: K.gloss, w: B.head, nu: 10, nv: 8 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * TAU, o = [Math.cos(a) * 0.06, Math.sin(a) * 0.04, Math.sin(a) * 0.05];
      H.clump(r0, add(r0, mad([0.04, 0.24, -0.06], o, 0.7)), add(r0, mad([0.16, 0.0, -0.22], o, 1.5)), add(r0, mad([0.17, -0.4 + 0.05 * (i % 3), -0.12], o, 1.4)), 0.062, 0.044, { bone: B.hairX, sharp: 1.2, full: 0.4, root: 0.5, nv: 12, up: [o[0] * 10, 0.5, -1], nb: 0.25, shade: 0.92 + 0.14 * H.R() });
    }
  },
  // Windswept spikes raked to one side.
  rake(b, L, H) {
    H.cap(lowM, 1.06);
    back(H, { end: -0.95, r: 1.16, sharp: 1.3, lift: 0.14 });
    const fan = [[0, 1.1, [0.12, 0.3, -0.06], 0.07], [0.7, 0.95, [0.24, 0.24, -0.07], 0.068], [-0.7, 0.95, [-0.04, 0.31, -0.08], 0.068], [1.3, 0.7, [0.27, 0.13, -0.1], 0.062], [-1.3, 0.7, [-0.2, 0.2, -0.12], 0.062],
      [2.3, 0.9, [0.2, 0.22, -0.24], 0.068], [-2.3, 0.9, [-0.08, 0.24, -0.26], 0.068], [PI, 0.6, [0.08, 0.12, -0.32], 0.07], [2.1, 0.5, [0.26, 0.04, -0.2], 0.06], [-2.1, 0.5, [-0.2, 0.06, -0.24], 0.06], [2.7, 0.3, [0.14, 0.0, -0.3], 0.06]];
    fan.forEach(([az, el, tip, w], i) => lock(H, az, el, tip, w, w * 0.62, { bend: [-0.02, 0.04, 0.02], shade: 0.95 + (i % 3) * 0.06, bone: el > 0.6 ? B.hairT : B.hairB, up: norm([tip[0], 0.5, tip[2] > -0.15 ? 0.6 : -0.3]) }));
    bangs(H, [[-0.5, -0.95, -0.25, 0.05], [-0.4, -0.5, -0.05, 0.052], [-0.3, -0.1, -0.16, 0.052], [-0.2, 0.3, -0.04, 0.054], [-0.1, 0.65, -0.14, 0.054], [0.2, 1.0, -0.28, 0.05]], { sharp: 1.35, r: 1.17, lift: 0.2, th: 0.03 });
    burns(H, -0.65);
  },
  // Wild mane.
  wild(b, L, H) {
    H.cap(lowM, 1.07);
    const ring = (n, a0, a1, el, d, ln, w, o) => { for (let i = 0; i < n; i++) { const az = lerp(a0, a1, (i + 0.5) / n) + (H.R() - 0.5) * 0.15; H.spike(az, el, d, ln * (0.85 + H.R() * 0.3), w, w * 0.62, { sharp: 1.3, sway: 0.6, ...o }); } };
    ring(5, 0, TAU, 1.2, [0.7, 0.8, 0], 0.13, 0.065, { bone: B.hairT, bend: [0.1, 0.2, 0] });
    ring(9, 0, TAU, 0.75, [1, 0.35, 0], 0.14, 0.065, { bend: [0.1, 0.3, 0] });
    ring(9, 1.3, TAU - 1.3, 0.25, [0.8, -0.6, 0], 0.18, 0.065, { bend: [0.3, 0.1, 0], shade: 0.93, upY: 0.4 });
    ring(7, 1.8, TAU - 1.8, -0.3, [0.5, -1, 0], 0.18, 0.06, { bend: [0.3, 0, 0], shade: 0.85, upY: 0.2 });
    bangs(H, [[-0.3, -0.9, -0.2, 0.05], [-0.2, -0.45, 0.02, 0.05], [0, 0.05, -0.12, 0.05], [0.2, 0.5, 0.02, 0.05], [0.3, 0.92, -0.2, 0.05]], { sharp: 1.3, r: 1.16 });
    burns(H, -0.7);
  },
  // Asymmetric fringe covering one eye.
  mystic(b, L, H) {
    H.cap(lowM, 1.06);
    back(H, { end: -1.0, r: 1.14, sharp: 1.2, lift: 0.14 });
    bangs(H, [[0.5, -0.95, -0.35, 0.054], [0.5, -0.7, -0.62, 0.056], [0.55, -0.45, -0.66, 0.056], [0.6, -0.2, -0.4, 0.05], [0.65, 0.1, 0.0, 0.048], [0.7, 0.55, 0.08, 0.048], [0.8, 0.95, -0.2, 0.046]], { sharp: 1.2, r: 1.17, lift: 0.2, th: 0.028 });
    both((s) => H.flow(s * 1.12, 0.4, s * 1.08, -0.85, 1.08, 0.036, 0.022, { lift: 0.1, sharp: 1.2 }));
    for (let i = 0; i < 5; i++) H.spike(PI + lerp(-1, 1, i / 4), -0.4, [0.3, -1, 0], 0.12, 0.05, 0.03, { bend: [0.3, 0, 0], shade: 0.88, upY: 0.2 });
  },
  // Frazzled tufts around a bare crown.
  mad(b, L, H) {
    b.grid(24, 6, (u, v, q) => {
      const az = lerp(1.25, TAU - 1.25, u), edge = Math.sin(u * PI);
      q.p = scalp(az, lerp(-0.7, lerp(-0.3, 0.4, ss(0, 0.5, edge)), v), 0.96 + 0.12 * Math.sin(v * PI) * ss(0, 0.3, edge)); q.u = az; q.v = 0.5;
    }, { c: L.hair, c2: L.hair, k: K.hair, w: B.head, in: SC, f: 1 });
    for (let i = 0; i < 15; i++) {
      const t = i / 14, az = lerp(1.3, TAU - 1.3, t), side = 1 - Math.sin(t * PI);
      H.spike(az, 0.15 + 0.15 * (i % 2), [1, lerp(-0.3, 0.5, side) + (i % 3) * 0.25, 0.2 * ((i % 2) - 0.5)], 0.1 + 0.07 * side + 0.03 * H.R(), 0.055, 0.036, { bend: [0.1, 0.3, 0], sharp: 1.2, sway: 0.5 });
    }
    for (let i = 0; i < 7; i++) H.flow(PI + lerp(-1.3, 1.3, i / 6), 0.1, PI + lerp(-1.3, 1.3, i / 6), -0.85, 1.14, 0.05, 0.03, { lift: 0.12, sway: 0.3 });
  },
  // Soft set of curls.
  perm(b, L, H) {
    H.cap(lowF, 1.1);
    const n = 30;
    for (let i = 0; i < n; i++) {
      const az = i * 2.39996, el = lerp(-0.65, 1.45, (i + 0.5) / n), aw = Math.abs(((az + PI) % TAU) - PI);
      if (el < (aw < 1 ? 0.5 : lowF(aw) + 0.1)) continue;
      const c = scalp(az, el, 1.14), r = 0.05 + 0.012 * H.R();
      b.blob(c, [r, r * 0.9, r], { c: tint(L.hair, 0.9 + 0.15 * H.R()), c2: L.hair2, k: K.hair, w: B.head, nu: 8, nv: 6, f: 1, fn: (u, v, q) => { q.v = 0.35 + 0.6 * v; q.ao = 0.75 + 0.25 * v; } });
    }
    for (let i = 0; i < 7; i++) { const a = lerp(-1.1, 1.1, i / 6); H.flow(a - 0.2, 0.9, a + 0.2, 0.28 - 0.3 * a * a, 1.2, 0.045, 0.035, { lift: 0.25, lift2: 0.1, sharp: 0.6, bone: B.hairF, sway: 0.2 }); }
    for (let i = 0; i < 6; i++) { const a = lerp(-1.0, 1.0, i / 5), r = 0.042; b.blob(scalp(a, 0.62 - 0.25 * a * a, 1.16), [r, r * 0.9, r], { c: tint(L.hair, 1 + 0.08 * (i % 2)), c2: L.hair2, k: K.hair, w: B.head, nu: 8, nv: 6, f: 1, fn: (u, v, q) => { q.v = 0.35 + 0.6 * v; q.ao = 0.8 + 0.2 * v; } }); }
  },
  // Hair drawn back into a bun with a pin.
  updo(b, L, H) {
    H.cap(lowF, 1.07);
    comb(H, [PI, 0.35], 1.22);
    both((s) => {
      H.flow(s * 0.05, 1.2, s * 1.15, -0.05, 1.16, 0.055, 0.03, { lift: 0.22, sharp: 0.8, bone: B.hairF, sway: 0.3, nv: 8 });
      H.flow(s * 0.1, 1.0, s * 0.8, 0.18, 1.15, 0.05, 0.03, { lift: 0.22, sharp: 0.8, bone: B.hairF, sway: 0.3 });
    });
    const c = C(0, L.bunY ?? 0.16, -0.13);
    bun(b, L, H, c, 0.08);
    b.sweep((t) => add(c, [lerp(-0.12, 0.12, t), lerp(-0.05, 0.06, t), -0.01]), () => [0.006, 0.006], { nu: 5, nv: 2, c: 0x8a5a38, w: B.head, line: 0.4 });
    b.blob(add(c, [0.125, 0.062, -0.01]), [0.016, 0.016, 0.016], { c: L.tie ?? 0xc84a5a, k: K.gloss, w: B.head, nu: 8, nv: 6 });
  },
};

// ---------- hats ----------
// centre height, tilt, crown radius and height used to tuck hair inside
const SEAT = {
  dixie: [0.07, -0.16, 0.145, 0.12], tophat: [0.075, -0.1, 0.145, 0.12], bowler: [0.07, -0.1, 0.148, 0.13], flatcap: [0.065, -0.06, 0.145, 0.09],
  jester: [0.05, -0.16, 0.155, 0.14], knit: [0.045, -0.16, 0.155, 0.14], swimcap: [0.03, -0.3, 0.14, 0.13], bandana: [0.05, -0.2, 0.15, 0.14],
  beret: [0.08, -0.12, 0.145, 0.1], visor: [0.06, -0.12, 0, 0],
};
const seatOf = (name) => { const s = SEAT[name]; return s && { c: C(0, s[0], -0.01), tilt: s[1], r: s[2], h: s[3], R: rotX(s[1]) }; };
function clipFor(s) {
  if (!s || !s.r) return null;
  const ca = Math.cos(s.tilt), sa = Math.sin(s.tilt);
  return (p) => {
    const y = p[1] - s.c[1], z = p[2] - s.c[2], ly = y * ca + z * sa, lz = -y * sa + z * ca;
    if (ly < -0.03) return p;
    const k = ss(-0.03, 0.005, ly), r = Math.hypot(p[0] / s.r, Math.max(0, ly) / s.h, lz / (s.r * 1.06)), lim = lerp(1.8, 0.95, k);
    if (r <= lim) return p;
    const f = lim / r, ny = ly > 0 ? ly * f : ly, nz = lz * f;
    return [p[0] * f, s.c[1] + ny * ca - nz * sa, s.c[2] + ny * sa + nz * ca];
  };
}
const at = (s, x, y, z) => add(s.c, s.R([x, y, z]));
function lathe(b, s, pts, o = {}) {
  const P = o.hard ? (v) => { const f = v * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(f + 1e-6)), t = f - i; return [lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t)]; } : spline(pts.map(([r, y]) => [r, y, 0]));
  const zs = o.zs ?? 1.07;
  b.grid(o.nu ?? b.seg(36, 24), o.nv ?? (o.hard ? pts.length - 1 : b.seg(18, 12)), (u, v, q) => {
    const p = P(v), a = (u - 0.5) * TAU, r = Math.max(0, p[0]);
    let l = [Math.sin(a) * r, p[1], Math.cos(a) * r * zs];
    if (o.warp) l = o.warp(l, a, v, p);
    q.p = add(s.c, s.R(l)); q.u = a; q.v = v;
    if (v > 0.75) q.ao = 0.75;
    if (o.fn) o.fn(q, a, v, p, l);
  }, { w: B.head, wrap: true, in: add(s.c, [0, 0.02, 0]), ...o, fn: undefined });
}
const band = (b, s, r0, r1, y0, y1, c, o = {}) => b.grid(b.seg(32, 22), 2, (u, v, q) => {
  const a = u * TAU, r = lerp(r0, r1, v) + 0.003 * Math.sin(v * PI);
  q.p = at(s, Math.sin(a) * r, lerp(y0, y1, v), Math.cos(a) * r * 1.07);
}, { c, w: B.head, wrap: true, in: at(s, 0, y0, 0), line: 0.5, ...o });
// A dome over the skull. low(a) is the elevation of its rim.
function dome(b, low, r, o = {}) {
  b.grid(b.seg(36, 24), 12, (u, v, q) => {
    const a = (u - 0.5) * TAU, e0 = low(Math.abs(a)), k = v < 0.1 ? lerp(0.9, 1, v / 0.1) : 1;
    const el = lerp(e0, PI / 2, Math.max(0, (v - 0.1) / 0.9));
    q.p = scalp(a, el, r * k); q.u = a; q.v = v;
    if (o.fn) o.fn(q, a, v, el);
  }, { w: B.head, wrap: true, in: SC, ...o, fn: undefined });
}
export function mark(b, c, r, kind, c1, c2, o = {}) {
  const n0 = b.n;
  emblem(b, c, r, kind, c1, c2, o);
  if (kind >= 40) for (let i = n0; i < b.n; i++) b.S[i * 4 + 2] = PAINT;
}
export function feather(b, p0, dir, len, c, c2, w = B.head, o = {}) {
  const d = norm(dir), bend = o.bend ?? [0, 0.3, 0];
  b.sweep((t) => mad(mad(p0, d, len * t), bend, len * t * t), (t) => [(o.w ?? 0.022) * Math.pow(Math.sin(Math.min(1, 0.08 + t * 0.92) * PI), 0.7) + 0.002, 0.005],
    { nu: 6, nv: 8, up: o.up ?? [1, 0, 0.3], c, w, line: 0.6, fn: (u, v, q) => { q.c = mixc(c, c2, ss(0.55, 0.8, v)); } });
}

const HATS = {
  dixie(b, L, s) {
    const c = L.hat ?? 0xf6f6f2;
    lathe(b, s, [[0, 0.17], [0.08, 0.162], [0.13, 0.12], [0.15, 0.05], [0.15, 0.0]], { c, nv: 10, fn: (q, a, v) => { q.ao = v > 0.6 ? 0.8 : 1; } });
    lathe(b, s, [[0.14, 0.0], [0.16, -0.012], [0.172, 0.0], [0.198, 0.1], [0.196, 0.11], [0.186, 0.105], [0.155, 0.02]], { c, hard: true, fn: (q, a, v) => { q.ao = v > 0.8 ? 0.8 : 1; } });
    band(b, s, 0.196, 0.2, 0.078, 0.092, L.hat2 ?? 0x2e4a8a);
    if (L.acc) mark(b, at(s, 0, 0.042, 0.2), 0.028, PAT.anchor, c, L.acc, { pitch: 0.25, line: 0, d: 0.004 });
  },
  tophat(b, L, s) {
    const c = L.hat, h = L.hatH ?? 0.24;
    lathe(b, s, [[0, h], [0.1, h], [0.158, h], [0.166, h - 0.008], [0.152, h * 0.5], [0.158, 0.01], [0.17, 0.0], [0.235, 0.012], [0.24, 0.004], [0.23, -0.004], [0.15, -0.012], [0.13, 0.03]],
      { c, k: K.leather, hard: true, warp: (l, a, v, p) => [l[0], l[1] + 0.02 * Math.abs(Math.sin(a)) * ss(0.17, 0.24, p[0]), l[2]] });
    band(b, s, 0.163, 0.16, 0.008, 0.06, L.hat2 ?? 0xa83a48);
  },
  bowler(b, L, s) {
    const c = L.hat;
    lathe(b, s, [[0, 0.17], [0.1, 0.155], [0.155, 0.09], [0.165, 0.01], [0.175, 0], [0.215, 0.0], [0.228, 0.018], [0.228, 0.006], [0.21, -0.012], [0.15, -0.01], [0.13, 0.03]],
      { c, k: K.leather, warp: (l, a, v, p) => [l[0], l[1] + 0.015 * Math.abs(Math.sin(a)) * ss(0.17, 0.23, p[0]), l[2]] });
    band(b, s, 0.171, 0.169, 0.006, 0.04, L.hat2 ?? 0x2a2a30);
  },
  flatcap(b, L, s) {
    const c = L.hat;
    lathe(b, s, [[0, 0.115], [0.1, 0.11], [0.165, 0.075], [0.18, 0.045], [0.165, 0.0], [0.14, 0.0], [0.13, 0.03]],
      { c, c2: L.hat2 ?? tint(c, 0.7), k: PAINT, e: PAT.check, warp: (l, a, v, p) => { const f = Math.max(0, Math.cos(a)), k = ss(0.02, 0.1, p[1]) * ss(0.05, 0.18, p[0]); return [l[0], l[1] - 0.04 * f * k + 0.015 * (1 - f) * k, l[2] + 0.05 * f * k]; },
        fn: (q, a, v, p, l) => { q.u = l[0] * 1.3; q.v = (l[2] + l[1]) * 1.3; } });
    visor(b, s, 0.16, 0.12, tint(c, 0.6), K.cloth, 0.4);
    b.blob(at(s, 0, 0.117, 0), [0.016, 0.008, 0.016], { c: tint(c, 0.8), w: B.head, nu: 8, nv: 4 });
  },
  beret(b, L, s) {
    const c = L.hat;
    lathe(b, s, [[0, 0.11], [0.12, 0.105], [0.21, 0.07], [0.215, 0.045], [0.16, 0.0], [0.14, 0.0], [0.13, 0.03]], { c, warp: (l, a, v, p) => { const k = ss(0.0, 0.08, p[1]); return [l[0] + 0.05 * k, l[1] - 0.25 * l[0] * k, l[2]]; } });
    band(b, s, 0.166, 0.168, -0.005, 0.02, L.hat2 ?? tint(c, 0.7));
  },
  visor(b, L, s) {
    band(b, s, 0.176, 0.17, -0.015, 0.035, L.hat2 ?? 0x2a5a40);
    visor(b, s, 0.168, 0.17, L.hat, K.gloss, 0.32);
  },
  jester(b, L, s) {
    dome(b, (a) => lerp(0.3, -0.5, ss(0.8, 2.6, a)), 1.2, { c: L.hat, fn: (q, a) => { q.c = a > 0.001 ? L.hat2 : L.hat; } });
    b.sweep((t) => { const a = t * TAU; return scalp(a, lerp(0.3, -0.5, ss(0.8, 2.6, Math.abs(Math.atan2(Math.sin(a), Math.cos(a))))) + 0.06, 1.22); }, () => [0.018, 0.01], { nu: 6, nv: 28, shape: rrect(0.6), up: (t, p) => out(p), c: L.acc ?? 0xf0c040, w: B.head });
    for (const [sx, c] of [[1, L.hat2], [-1, L.hat], [0, L.acc ?? 0xf0c040]]) {
      const path = spline(sx ? [C(sx * 0.06, 0.1, -0.01), C(sx * 0.16, 0.24, -0.01), C(sx * 0.28, 0.22, 0.0), C(sx * 0.32, 0.08, 0.02)] : [C(0, 0.12, -0.06), C(0, 0.25, -0.14), C(0, 0.22, -0.27), C(0, 0.1, -0.31)]);
      const bone = sx > 0 ? B.hairL : sx < 0 ? B.hairR : B.hairB;
      b.sweep(path, (t) => { const r = lerp(0.085, 0.012, Math.pow(t, 0.9)); return [r, r]; }, { nu: 10, nv: 10, c, up: [0, 0, 1], fn: (u, v, q) => { const f = ss(0.3, 1, v) * 0.7; q.w = [[B.head, 1 - f], [bone, f]]; } });
      b.blob(add(path(1), [0, -0.015, 0]), [0.028, 0.028, 0.028], { c: 0xf0c040, k: K.metal, w: [[B.head, 0.3], [bone, 0.7]], nu: 10, nv: 6 });
    }
  },
  knit(b, L, s) {
    const c = L.hat;
    lathe(b, s, [[0, 0.165], [0.1, 0.15], [0.155, 0.09], [0.168, 0.0], [0.14, 0.0], [0.13, 0.03]], { c, k: K.knit, warp: (l, a) => { const k = 1 + 0.012 * Math.sin(a * 12); return [l[0] * k, l[1], l[2] * k]; }, fn: (q) => { q.v = 0.8; } });
    band(b, s, 0.177, 0.177, -0.005, 0.05, L.hat2 ?? tint(c, 0.8), { k: K.knit });
  },
  swimcap(b, L) {
    dome(b, (a) => lerp(0.4, -0.95, ss(0.5, 1.7, a)), 1.13, { c: L.hat, k: K.gloss });
    for (const x of [-0.035, 0.035]) b.sweep((t) => { const a = lerp(0.5, 3.8, t); return [x, SC[1] + Math.sin(a) * 0.152 * 1.11, SC[2] + Math.cos(a) * (Math.cos(a) > 0 ? 0.162 : 0.15) * 1.11]; }, () => [0.012, 0.004], { nu: 4, nv: 14, up: (t, p) => out(p), c: L.hat2 ?? 0xffffff, k: K.gloss, w: B.head, line: 0 });
  },
  bandana(b, L) {
    const low = (a) => lerp(0.36, -0.45, ss(0.7, 2.8, a));
    dome(b, low, 1.14, { c: L.hat, c2: L.hat2 ?? 0xffffff, k: PAINT, e: PAT.dots, fn: (q, a, v) => { q.u = a * 0.2; q.v = v * 0.25; } });
    const k0 = scalp(PI, -0.35, 1.18);
    b.blob(k0, [0.03, 0.026, 0.026], { c: L.hat, w: B.head, nu: 8, nv: 6 });
    both((sx) => b.sweep((t) => add(k0, [sx * 0.07 * t, -0.13 * t, -0.05 * t]), (t) => [0.03 * (1 - 0.6 * t), 0.006], { nu: 6, nv: 6, up: [0, 0.2, -1], c: L.hat, fn: (u, v, q) => (q.w = [[B.head, 1 - v], [B.hairX, v]]) }));
  },
};
function visor(b, s, r, reach, c, k = K.cloth, droop = 0.3) {
  const rows = [[0, 1], [0.5, 1], [1, 1], [1.04, 0], [1, -1], [0.5, -1], [0, -1]];
  b.grid(14, rows.length - 1, (u, v, q, i, j) => {
    const x = u * 2 - 1, a = x * 1.2, [t, sd] = rows[j], d = reach * Math.pow(Math.max(0, Math.cos((x * PI) / 2)), 0.6) * t;
    q.p = at(s, Math.sin(a) * (r + d * 0.4), -d * droop + sd * 0.006, Math.cos(a) * r * 1.07 + d);
  }, { c, k, w: B.head, flip: true });
}

export const hasHair = (n) => !!HAIR[n];
export const hasHat = (n) => !!HATS[n];

// Replaces buildStyle for looks with their own hair or a hat from this file.
export function buildClassHair(b, L, H) {
  if (hasHat(L.hatStyle)) H.clip = clipFor(seatOf(L.hatStyle));
  if (HAIR[L.hairStyle]) HAIR[L.hairStyle](b, L, H);
  else buildStyle(b, L, H, L.hairStyle, !!H.clip);
  return true;
}

export function buildClassHead(b, L) {
  if (HATS[L.hatStyle]) HATS[L.hatStyle](b, L, seatOf(L.hatStyle));
  if (L.plume) {
    const [c, c2] = L.plume, p = C(0.165, 0.1, 0.02);
    feather(b, p, [0.25, 0.8, -0.6], 0.24, c, c2, B.head, { bend: [0.1, -0.1, -0.3], w: 0.028 });
    feather(b, p, [0.35, 0.5, -0.8], 0.17, c2, c, B.head, { bend: [0.1, -0.1, -0.2], w: 0.022 });
  }
  if (L.monocle) {
    const c = L.monocle, y = -0.04, z = 0.148;
    b.sweep((t) => C(0.056 + Math.cos(t * TAU) * 0.036, y + Math.sin(t * TAU) * 0.034, z - 0.014 * Math.max(0, Math.cos(t * TAU))), () => [0.005, 0.005], { nu: 5, nv: 20, up: [0, 0, 1], c, k: K.metal, w: B.head, line: 0.3 });
    b.sweep(spline([C(0.09, y - 0.01, 0.135), C(0.12, -0.12, 0.11), C(0.1, -0.2, 0.1)]), () => [0.0025, 0.0025], { nu: 4, nv: 8, c, k: K.metal, w: B.head, line: 0 });
  }
  if (L.handlebar) {
    const H = hairKit(b, L), c = col(L.handlebar === 1 ? L.hair : L.handlebar), o = { c, c2: mixc(c, L.hair2, 0.5), nb: 0.2, sway: 0, bone: B.head, up: [0, 0.4, 1], sharp: 1, nv: 10 };
    both((s) => { const path = spline([C(s * 0.002, -0.084, 0.132), C(s * 0.03, -0.09, 0.146), C(s * 0.062, -0.1, 0.13), C(s * 0.085, -0.088, 0.115), C(s * 0.088, -0.068, 0.112)]); H.clump(path(0), path(0), path(0), path(1), 0.015, 0.012, { ...o, path }); });
  }
  if (L.circlet) {
    b.sweep((t) => { const a = lerp(-1.5, 1.5, t); return scalp(a, 0.42 + 0.02 * Math.abs(a) - 0.14 * Math.exp(-a * a * 10), 1.24); }, () => [0.008, 0.005], { nu: 6, nv: 20, up: (t, p) => out(p), c: L.circlet, k: K.metal, w: B.head });
    b.blob(scalp(0, 0.26, 1.25), [0.016, 0.024, 0.012], { c: L.gem ?? 0xff60c0, k: K.glow, w: B.head, nu: 8, nv: 6, line: 0.4 });
  }
  if (L.hairFlower) { const r = L.flowerFit ?? 1.2; flower(b, scalp(1.0, 0.3, r), 0.05, L.hairFlower, [0.8, 0.3, 0.6]); flower(b, scalp(1.35, 0.05, r), 0.032, 0xfff4e0, [1, 0.2, 0.3]); }
  if (L.hoops) b.sweep((t) => C(0.136, -0.1 + Math.cos(t * TAU) * 0.02, -0.01 + Math.sin(t * TAU) * 0.02), () => [0.004, 0.004], { nu: 4, nv: 12, up: [1, 0, 0], c: L.hoops, k: K.metal, w: B.head, mirror: {}, line: 0.3 });
  if (L.hatMark) {
    const [kind, c1, c2, y = 0.08, z = 0.18] = L.hatMark, s = seatOf(L.hatStyle) || { c: C(0, 0.06, -0.01), R: rotX(-0.12) };
    mark(b, at(s, 0, y, z), 0.03, kind, c1, c2, { pitch: -0.45, d: 0.006 });
  }
}
