// One-shot animations. Each clip edits the pose P in place.
// u: normalized time 0..1, t: seconds since start.
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const env = (u, a, b, c, d) => ss(a, b, u) * (1 - ss(c, d, u));
const outBack = (t) => { t = clamp01(t) - 1; return 1 + 2.9 * t * t * t + 1.9 * t * t; };
const outC = (t) => 1 - (1 - clamp01(t)) ** 3;
const arc = (u, a, b) => { const t = clamp01((u - a) / (b - a)); return 4 * t * (1 - t); };
const ring = (u, a, f = 30, k = 8) => (u < a ? 0 : Math.exp(-(u - a) * k) * Math.cos((u - a) * f));
const sin = Math.sin, cos = Math.cos;

// Expand mirrored shorthand: az -> azL & azR, etc.
const MIR = ['az', 'el', 'bd', 'tw', 'fx', 'fy', 'fz', 'fp'];
function expand(o) { const r = {}; for (const k in o) { if (MIR.includes(k)) { r[k + 'L'] = o[k]; r[k + 'R'] = o[k]; } else r[k] = o[k]; } return r; }

// Keyframed clip. keys: [[u, {chan: value}], ...]. Channels absent from a key hold their previous value.
// A null pose returns to the underlying pose.
function track(keys) {
  const chans = new Set(), ks = keys.map(([u, o, e]) => { const x = o && expand(o); if (x) for (const k in x) chans.add(k); return { u, x, e }; });
  const list = [...chans].map((c) => {
    let prev = null;
    return { c, v: ks.map((k) => { if (!k.x) prev = null; else if (c in k.x) prev = k.x[c]; return prev; }) };
  });
  return (P, u) => {
    let i = 0; while (i < ks.length - 2 && u > ks[i + 1].u) i++;
    const A = ks[i], B = ks[i + 1]; let f = clamp01((u - A.u) / Math.max(1e-5, B.u - A.u));
    f = B.e ? B.e(f) : f * f * (3 - 2 * f);
    for (const { c, v } of list) { const a = v[i] ?? P[c], b = v[i + 1] ?? P[c]; P[c] = a + (b - a) * f; }
  };
}
const easeIn = (t) => t * t;

// ---------------- clips ----------------
const intro = track([
  [0, { y: 0.12, sq: -0.14, pitch: -0.1, hp: -0.15, az: 0.3, el: 0.7, bd: 0.2, fy: 0.05, fp: 0.5, fzL: 0.05, fzR: -0.03, tpitch: -0.3, open: 0.5, smile: 1, sur: 0.5 }],
  [0.08, { y: 0, sq: -0.1, el: 0.4, fy: 0, fp: 0, fz: 0 }, easeIn],
  [0.17, { y: 0, sq: 0.2, hy: -0.07, pitch: 0.28, hp: 0.12, az: 0.2, el: -0.5, bd: 0.3, fx: 0.03, tpitch: 0.3, open: 0.1, sur: 0, blink: 0.9 }, outC],
  [0.34, { sq: 0.06, hy: -0.05, pitch: 0.18, hp: -0.12, blink: 0, det: 0.7, smile: 0.5 }],
  [0.5, { sq: -0.08, hy: 0.0, pitch: -0.1, yaw: 0.25, hyaw: -0.25, hp: -0.18, hroll: 0.1, azL: 0.9, elL: 0.55, bdL: 0.5, azR: 0.2, elR: -0.5, bdR: 0.9, open: 0.85, smile: 1, det: 0.45, tpitch: 0.35, twag: 0.6 }, outBack],
  [0.8, { sq: 0, hy: -0.01, open: 0.7, elL: 0.65 }],
  [1, null],
]);

const WIND = { hz: -0.07, hy: -0.06, sq: 0.12, pitch: -0.22, yaw: 0.35, hyaw: -0.3, hp: 0.12, az: -0.3, el: -0.3, bd: 0.6, fzL: 0.05, fzR: -0.05, det: 1, smile: -0.2, open: 0, tpitch: 0.3, tcurl: 0.6 };
const STRIKE = { hz: 0.24, hy: 0.04, y: 0.08, sq: -0.12, pitch: 0.6, yaw: -0.45, hyaw: 0.35, hp: -0.15, hfwd: 0.03, azL: -0.5, elL: 0.1, bdL: 0.1, azR: 1.2, elR: 0.1, bdR: 0.9, fzL: -0.1, fzR: -0.14, fyL: 0.06, fyR: 0.09, fp: 0.7, det: 1, open: 0.6, smile: 0.2, tpitch: -0.1, tcurl: -0.3, tyaw: 0 };
const IMPACT = { hz: 0.22, hy: 0.0, y: 0.02, sq: 0.16, pitch: 0.38, hp: 0.05, open: 0.3, blink: 0.5 };
const RECOIL = { hz: 0.1, hy: -0.03, y: 0, sq: -0.03, pitch: 0.05, yaw: -0.1, hyaw: 0.1, hp: -0.1, hfwd: 0, az: 0.4, el: -0.2, bd: 0.5, fz: 0, fy: 0, fp: 0, blink: 0, open: 0.1, tcurl: 0 };
const attack = track([[0, null], [0.28, WIND], [0.42, STRIKE, outC], [0.5, IMPACT, outC], [0.72, RECOIL], [1, null]]);
const attackFast = track([[0, WIND], [0.16, STRIKE, outC], [0.36, IMPACT, outC], [0.7, RECOIL], [1, null]]);

const INHALE = { hz: -0.05, hy: 0.0, sq: -0.1, puff: 1, cheek: 1, pitch: -0.2, hp: -0.15, az: 0.1, el: 0.15, bd: 0.5, open: 0.25, round: 1, smile: 0, det: 0.8, tpitch: 0.3, fzL: 0.05, fzR: -0.05 };
const FIRE = { hz: 0.07, hy: -0.04, sq: -0.06, puff: -0.3, cheek: 0.2, pitch: 0.3, hp: -0.28, hfwd: 0.05, az: -0.45, el: -0.15, bd: 0.15, open: 1, round: 0.85, smile: 0, det: 1, tpitch: 0.15, fzL: 0.07, fzR: -0.07, tyaw: 0 };
const HOLD = { hz: 0.02, sq: 0.03, pitch: 0.22, hp: -0.22, hfwd: 0.04, puff: 0, cheek: 0 };
const shoot = track([[0, null], [0.26, INHALE], [0.36, FIRE, outC], [0.48, HOLD], [0.78, { hz: 0.0 }], [1, null]]);
const shootFast = track([[0, { ...FIRE, open: 0.6, pitch: 0.1 }], [0.08, FIRE, outC], [0.25, HOLD], [0.8, { hz: 0.0 }], [1, null]]);

const charge = track([
  [0, null],
  [0.25, { hy: -0.06, sq: 0.1, pitch: 0.12, hp: 0.05, az: 0.7, el: -0.35, bd: 1.2, fx: 0.035, det: 1, smile: -0.3, open: 0.15, wide: 0.85, puff: 0.6, glow: 0.6, tpitch: 0.35, tcurl: 0.5 }, outC],
  [0.8, { hy: -0.04, sq: -0.02, pitch: -0.08, hp: -0.12, el: -0.1, puff: 1, cheek: 0.6, glow: 1, open: 0.35 }],
  [1, null],
]);

const hit = track([
  [0, null],
  [0.1, { hz: -0.1, hy: 0.0, sq: 0.16, pitch: -0.38, roll: 0.12, hp: -0.3, hroll: 0.15, az: 0.9, el: 0.35, bd: 0.4, fzL: 0.08, fyL: 0.06, fpL: -0.4, hurt: 1, open: 0.55, smile: -0.8, wide: 0.8, det: 0, tpitch: -0.2 }, outC],
  [0.4, { hz: -0.08, sq: -0.05, pitch: -0.25, hp: -0.15, el: 0.1 }],
  [0.7, { hz: -0.02, hy: -0.04, sq: 0.06, pitch: 0.12, roll: 0, hp: 0.1, hroll: 0, az: 0.5, el: -0.5, fzL: 0, fyL: 0, fpL: 0, hurt: 0, det: 0.6, open: 0.1, smile: -0.2 }],
  [1, null],
]);

const DOWN = { y: -0.115, z: 0.15, flip: -1.35, spin: 0.3, sq: 0, hx: 0, hy: 0, hz: 0, pitch: 0, roll: 0, yaw: 0, free: 1, hp: 0.25, hyaw: 0.25, hroll: 0.2, hfwd: 0.02, az: 0.15, el: 0.25, bd: 0.2, fx: 0.05, fy: 0.03, fz: 0.08, fp: 0.3, tyaw: 0, tpitch: 0, tcurl: 0, tlay: 1, dizzy: 1, hurt: 0, det: 0, open: 0.35, round: 0.5, smile: 0, wide: 0.7 };
const faint = track([
  [0, null],
  [0.1, { pitch: -0.2, hp: -0.25, sq: 0.08, hurt: 1, det: 0, open: 0.4, smile: -0.6, el: 0.0, az: 0.6 }, outC],
  [0.45, { pitch: -0.05, hp: 0.1, sq: 0, hurt: 0, dizzy: 1, el: -0.9, az: 0.3, bd: 0, open: 0.3, round: 0.4 }],
  [0.74, { ...DOWN, sq: -0.06, el: 0.5, az: 0.8, fz: 0.12 }, easeIn],
  [0.8, { sq: 0.1, az: 0.1, el: 0.2, fz: 0.06 }, outC],
  [0.9, { sq: -0.02, y: -0.085, flip: -1.28, fzL: 0.12, fzR: 0.1 }],
  [1, DOWN],
]);

const happy = track([
  [0, null],
  [0.1, { hy: -0.06, sq: 0.14, pitch: 0.15, hp: 0.1, az: 0.3, el: -0.8, happy: 1, det: 0, smile: 1, open: 0.4, blush: 0.8, twag: 1, tpitch: 0.3 }],
  [0.9, {}],
  [1, null],
]);

const guard = track([
  [0, null],
  [0.07, { sq: -0.06, hy: 0.01, sur: 0.8, det: 0, el: 0.1, open: 0.3, round: 1 }, outC],
  [0.2, { hide: 1, y: 0.02, hy: 0, pitch: 0, yaw: 0, roll: 0, flip: 1.0, sq: 0.05, sur: 0, open: 0, free: 1 }, outC],
  [0.3, { y: -0.19, flip: 1.5, sq: 0.15 }, easeIn],
  [0.4, { y: -0.17, sq: -0.05 }],
  [0.62, { y: -0.185, sq: 0, flip: 1.5 }],
  [0.74, { hide: 0, y: 0.1, flip: 0, sq: -0.14, free: 0.3, el: 0.6, az: 0.4, fy: 0.04, det: 0.6, open: 0.6, round: 0, smile: 1, pitch: -0.1, hp: -0.15 }, outC],
  [0.86, { y: 0, sq: 0.1, free: 0, fy: 0, el: -0.3, pitch: 0.08, hp: 0, open: 0.2 }, easeIn],
  [1, null],
]);

const taunt = track([
  [0, null],
  [0.2, { spin: 2.3, yaw: 0.15, hyaw: -1.25, pitch: 0.3, hp: -0.1, hroll: -0.15, hy: -0.03, az: 0.6, el: -0.5, bd: 1.1, tyaw: 0.5, tpitch: 0.5, twag: 1.8, tcurl: -0.2, happy: 1, det: 0, open: 0.6, smile: 1, blush: 0.6 }, outBack],
  [0.8, { spin: 2.35 }],
  [1, null],
]);

// idle fidgets
const look = track([
  [0, null],
  [0.15, { hyaw: 0.75, yaw: 0.15, hroll: 0.08, hp: -0.08, ex: 0.9 }],
  [0.4, { hyaw: 0.8, hroll: 0.12 }],
  [0.58, { hyaw: -0.75, yaw: -0.15, hroll: -0.1, ex: -0.9 }],
  [0.82, { hyaw: -0.8, hp: -0.12 }],
  [1, null],
]);
const scratch = track([
  [0, null],
  [0.2, { azR: 0.55, elR: 1.0, bdR: 1.6, hroll: 0.48, hyaw: -0.1, hp: 0.14, hup: -0.04, roll: 0.1, happy: 1, smile: 0.9, open: 0.25, hx: 0.015 }],
  [0.8, {}],
  [1, null],
]);
const hop = track([
  [0, null],
  [0.2, { hy: -0.05, sq: 0.12, el: -0.9, happy: 1, open: 0.3, smile: 1 }],
  [0.32, { y: 0.08, hy: 0, sq: -0.12, el: 0.5, az: 0.4, fy: 0.03, fp: 0.4, open: 0.7 }],
  [0.48, { y: 0.16, sq: 0 }, outC],
  [0.64, { y: 0, sq: -0.06, fy: 0, fp: 0, el: 0.1 }, easeIn],
  [0.72, { sq: 0.12, hy: -0.04, el: -0.6 }, outC],
  [1, null],
]);
const stretch = track([
  [0, null],
  [0.3, { sq: -0.08, hy: 0.01, pitch: -0.12, hp: -0.3, az: 0.3, el: 1.0, bd: 0.3, shut: 1, open: 0.8, round: 0.8, tpitch: 0.4 }],
  [0.7, { el: 1.1, sq: -0.1 }],
  [1, null],
]);

export const CLIPS = {
  intro: { dur: 1.3, fn: (P, u) => { intro(P, u); P.sq += 0.04 * ring(u, 0.17, 40, 10); P.y = Math.max(0, P.y); } },
  attack: { dur: 0.8, fn: (P, u, t, o) => (o.fast ? attackFast : attack)(P, u) },
  shoot: {
    dur: 1.1, fn: (P, u, t, o) => {
      (o.fast ? shootFast : shoot)(P, u);
      const a = o.fast ? 0.08 : 0.36, k = env(u, a, a + 0.05, 0.75, 0.85);
      const kick = u > a ? Math.exp(-(u - a) * 14) : 0;
      P.hz -= 0.05 * kick; P.pitch -= 0.12 * kick;
      P.hz += sin(t * 55) * 0.006 * k; P.hp += sin(t * 47) * 0.02 * k; P.elL += sin(t * 40) * 0.06 * k; P.elR += cos(t * 43) * 0.06 * k;
      P.open += sin(t * 30) * 0.06 * k;
    },
  },
  charge: {
    dur: 1.0, fn: (P, u, t) => {
      charge(P, u); const k = env(u, 0.15, 0.3, 0.8, 1);
      P.hx += sin(t * 70) * 0.006 * k; P.roll += sin(t * 53) * 0.02 * k; P.glow *= 0.8 + 0.2 * sin(t * 20);
      P.elL += sin(t * 60) * 0.05 * k; P.elR += sin(t * 64) * 0.05 * k;
    },
  },
  hit: { dur: 0.6, fn: (P, u, t, o) => { hit(P, u); P.roll += sin(t * 45) * 0.08 * (1 - u) * (0.5 + o.power); } },
  faint: {
    dur: 1.4, hold: true, fn: (P, u, t) => {
      faint(P, u); const k = env(u, 0.08, 0.18, 0.45, 0.58);
      P.roll += sin(u * 28) * 0.14 * k; P.hroll += cos(u * 28) * 0.2 * k; P.hx += sin(u * 28) * 0.03 * k;
      if (u >= 1) { P.fzL += Math.max(0, sin(t * 2.2)) * 0.02; P.puff = sin(t * 2) * 0.3; }
    },
  },
  happy: {
    dur: 1.8, fn: (P, u, t) => {
      happy(P, u);
      const k = env(u, 0.08, 0.14, 0.86, 0.94);
      // three hops
      const ph = clamp01((u - 0.1) / 0.8) * 3, n = Math.min(2, Math.floor(ph)), f = ph - n;
      const air = arc(f, 0.22, 0.9), hgt = n === 1 ? 0.3 : 0.2;
      const crouch = f < 0.22 ? sin((f / 0.22) * Math.PI) : f > 0.9 ? sin(((f - 0.9) / 0.1) * Math.PI) * 0.6 : 0;
      const side = n === 1 ? -1 : 1;
      P.y += air * hgt * k;
      P.sq += (crouch * 0.08 - air * 0.16 + (f > 0.22 && f < 0.4 ? -0.06 : 0)) * k - 0.1 * k;
      P.hy += (-crouch * 0.02 + air * 0.07) * k;
      P.pitch -= air * 0.28 * k; P.hp -= air * 0.3 * k;
      P.roll += side * 0.14 * air * k; P.hroll += side * 0.15 * air * k;
      if (n === 1) P.spin += ss(0.2, 0.9, f) * Math.PI * 2;
      const up = ss(0.15, 0.4, f) * (1 - ss(0.85, 1, f));
      P.elL += (up * 1.6 + sin(t * 25) * 0.15) * k; P.elR += (up * 1.6 + cos(t * 25) * 0.15) * k;
      P.open += up * 0.5 * k;
      P.fyL += air * (side > 0 ? 0.07 : 0.03) * k; P.fyR += air * (side > 0 ? 0.03 : 0.07) * k;
      P.fpL += air * 0.5 * k; P.fpR += air * 0.5 * k;
    },
  },
  guard: {
    dur: 1.6, fn: (P, u, t) => {
      guard(P, u); const k = env(u, 0.3, 0.36, 0.55, 0.64);
      P.roll += sin(t * 22) * 0.08 * k; P.yaw += sin(t * 17) * 0.06 * k;
      P.sq += 0.05 * ring(u, 0.86, 60, 20);
    },
  },
  taunt: {
    dur: 1.5, fn: (P, u, t) => {
      taunt(P, u); const k = env(u, 0.15, 0.25, 0.78, 0.9);
      P.yaw += sin(t * 16) * 0.16 * k; P.hx += sin(t * 16) * 0.025 * k; P.roll += sin(t * 16) * 0.08 * k;
      P.hy += Math.abs(sin(t * 8)) * 0.015 * k;
      P.y += arc(u, 0.02, 0.2) * 0.08 + arc(u, 0.8, 0.98) * 0.06;
    },
  },
};

export const FIDGETS = {
  look: { dur: 3.2, fn: (P, u) => look(P, u) },
  scratch: { dur: 2.4, fn: (P, u, t) => { scratch(P, u); const k = env(u, 0.2, 0.3, 0.7, 0.8); P.bdR += sin(t * 28) * 0.25 * k; P.elR += sin(t * 28) * 0.06 * k; P.hroll += sin(t * 28) * 0.02 * k; } },
  hop: { dur: 0.9, fn: (P, u) => hop(P, u) },
  stretch: { dur: 2.4, fn: (P, u, t) => { stretch(P, u); P.roll += sin(t * 5) * 0.04 * env(u, 0.3, 0.4, 0.6, 0.7); } },
};
