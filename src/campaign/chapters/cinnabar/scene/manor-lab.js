import { F, mul, mix, HP, TAU, seg } from './manor-kit.js';
import { PAINT } from './manor-art.js';
import { f, sci, curve, sag } from './manor-props.js';

// Equipment of the sealed research wing. Pieces stand at the origin facing +Z.

export const L = { dark: 0x2e3242, mid: 0x565e74, steel: 0x8e98ac, pale: 0xb8c0cc, enamel: 0x9aa8ac, violet: 0xa860ff, teal: 0x38e0c8, pink: 0xe070d0, warn: 0xd8a838, red: 0xff4060 };
const metal = (K, c = L.mid) => K.s(c, 'plain', F.metal);
const enamel = (K, c = L.enamel) => K.s(c, 'plain', F.gloss);

export function glassCyl(R, x, y, z, r, h, col = 0xbfe8ff, a = 0.05) { const G = R.G; G.mat(col, 'plain', a); G.phase = 0; G.lathe(x, y, z, [[r, 0], [r, h]], seg(18, 10)); }
export function glassBox(R, x, y, z, w, h, d, col = 0xbfe8ff, a = 0.05) { const G = R.G; G.mat(col, 'plain', a); G.phase = 0; G.box(x, y, z, w, h, d, { b: 0, skip: 'y' }); }

export function fluid(R, x, y, z, r, h, col, k = 1) { const G = R.G; G.mat(mul(col, k), 'plain', 0); G.phase = -1; G.cyl(x, y, z, r, r, h, seg(18, 10), { b: 0 }); G.phase = 0; }

/** Jagged ring of broken glass. keep(a) -> height 0..1 left standing at angle a. */
export function brokenGlass(R, x, y, z, r, h, keep, col = 0xc8b0ff, hang = false, rim = 0) {
  const G = R.G, K = R.K, n = Math.max(9, Math.round(r * (rim ? 6 : 9))), dir = hang ? -1 : 1;
  const P = (a, t, o = 0) => [x + Math.cos(a) * (r + o), y + dir * t * h, z + Math.sin(a) * (r + o)];
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU, am = a0 + (a1 - a0) * R.rnd(0.25, 0.75);
    const k = Math.min(1, keep(am) * R.rnd(0.55, 1.3)), base = Math.min(k, 0.04 + k * R.rnd(0.2, 0.5));
    if (k < 0.03) continue;
    G.mat(col, 'plain', rim ? 0.22 : 0.16); G.phase = 1;
    const v = (a, t, e, o = 0) => G.rawUV(G.v(...P(a, t, o), Math.cos(a), 0, Math.sin(a)), a * r, e);
    const o = R.rnd(0, 0.12) * r * (1 - Math.min(1, k));
    const A = v(a0, 0, 0), B = v(a1, 0, 0), C = v(a1, base, 0.5), D = v(a0, base, 0.5), T = v(am, k, 1, o);
    G.quad(A, B, C, D); G.otri(D, C, T);
    if (rim) { K.lit(col, rim, F.soft); K.rod(P(a0, base), P(am, k, o), 0.03, 0.015, 3); K.rod(P(am, k, o), P(a1, base), 0.015, 0.03, 3); }
  }
  G.phase = 0;
}

/** Specimen tank. state: 'full' | 'half' | 'broken' */
export function tank(R, r = 0.8, h = 2.4, col = L.teal, state = 'full', inside = 0) {
  const K = R.K, n = seg(18, 10), y0 = 0.6, y1 = y0 + h;
  metal(K, L.dark); K.lathe(0, 0, 0, [[r * 1.3, 0, 0.7], [r * 1.3, 0.3], [r * 1.15, 0.45], [r * 1.12, y0], [0, y0]], n);
  metal(K, L.steel); K.cyl(0, 0.3, 0, r * 1.32, r * 1.32, 0.06, n, { top: false });
  K.lit(col, 0.8); K.cyl(0, 0.14, 0, r * 1.315, r * 1.315, 0.07, n, { top: false });
  metal(K, L.dark); K.lathe(0, y1, 0, [[0, 0], [r * 1.12, 0], [r * 1.2, 0.1], [r * 1.2, 0.35], [r * 0.7, 0.6], [r * 0.3, 0.65], [r * 0.3, 1.0], [0, 1.0]], n);
  metal(K, L.steel);
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; K.rod([Math.cos(a) * r * 1.08, y0, Math.sin(a) * r * 1.08], [Math.cos(a) * r * 1.08, y1, Math.sin(a) * r * 1.08], 0.05, 0.05, 5); }
  if (state === 'broken') {
    brokenGlass(R, 0, y0, 0, r, h, (a) => 0.15 + 0.5 * Math.max(0, Math.sin(a + 1)), col);
    brokenGlass(R, 0, y1, 0, r, h, () => 0.2, col, true);
    K.lit(col, 0.6, F.liquid); K.cyl(0, y0, 0, r * 0.95, r * 0.95, 0.06, n, { b: 0 });
    K.lit(col, 0.35, F.liquid); K.patch(r * 0.8, 0.03, r * 1.2, r * 1.3, r, 12, 0.3, 1, 0.5);
    R.light(0, r, col, 0.8, 5);
    return;
  }
  const lv = state === 'half' ? h * 0.5 : h;
  fluid(R, 0, y0, 0, r * 0.96, lv, col);
  if (lv < h) glassCyl(R, 0, y0 + lv, 0, r, h - lv, mix(col, 0xffffff, 0.5), 0.08);
  if (inside && state === 'full') specimenShape(K, 0, y0 + h * 0.5, 0, r * 0.95, inside, mul(col, 0.06));
  K.lit(mix(col, 0xffffff, 0.4), 0.9, F.soft); K.ring(0, y0 + 0.05, 0, r * 0.98, 0.04, n, 4); K.ring(0, y0 + lv - 0.03, 0, r * 0.98, 0.04, n, 4);
  R.fx(4, 10, 0, y0 + 0.1, 0, mix(col, 0xffffff, 0.5), 0.06, { a: lv - 0.2, b: r * 1.02, k: 1.2 });
  R.glow(0, y0 + h / 2, 0, col, r * 2.6, 0.35, 0.04);
  R.light(0, 0.6, col, 1.5, 7);
}
function specimenShape(K, x, y, z, s, kind, c) {
  K.push(x, y, z, 0, 0, 0.15, s);
  K.s(c, 'plain', F.void);
  if (kind === 1) { K.ball(0, 0.3, 0, 0.4, 0.34, 0.4); K.ball(0, -0.2, 0, 0.25, 0.32, 0.25); for (const d of [-1, 1]) K.rod([d * 0.2, 0.5, 0], [d * 0.4, 0.8, 0], 0.12, 0.02, 5); K.tube(curve([[0, -0.4, 0], [0.3, -0.8, 0], [0.6, -0.5, 0], [0.55, 0, 0]], 8), 0.04, 4); }
  else if (kind === 2) { K.ball(0, 0, 0, 0.5, 0.45, 0.5); for (let i = 0; i < 6; i++) K.ball(Math.cos(i) * 0.5, Math.sin(i) * 0.45, 0, 0.12); }
  else { K.ball(0, 0.15, 0, 0.35, 0.4, 0.35); K.tube(curve([[0, 0, 0], [0.3, -0.3, 0], [0.1, -0.6, 0], [-0.25, -0.5, 0]], 8), (t) => 0.25 - t * 0.2, 6); }
  K.pop();
}

export function console_(R, w = 2.2, col = L.teal, mode = 1, o = {}) {
  const K = R.K;
  metal(K, L.dark); K.box(0, 0.45, 0, w, 0.9, 0.8, { b: 0.05, ao: 0.3 });
  metal(K, L.mid); K.box(0, 0.5, 0.41, w - 0.3, 0.5, 0.04, { b: 0.02 });
  K.lit(col, 0.7, F.soft); K.box(0, 0.82, 0.42, w - 0.2, 0.05, 0.03, { b: 0 });
  K.push(0, 1.0, 0.1, 0, 0.35);
  metal(K, L.mid); K.box(0, 0, 0, w, 0.12, 0.8, { b: 0.03 });
  for (let i = 0; i < Math.floor(w * 5); i++) { K.lit([col, L.violet, 0xffb040, L.red][i % 4], 0.7, i % 3 ? F.soft : F.pulse, i * 0.37); K.box(-w / 2 + 0.2 + i * 0.19, 0.07, ((i * 7) % 3) * 0.14 - 0.12, 0.1, 0.04, 0.09, { b: 0 }); }
  K.phase = 0; K.pop();
  if (o.screen !== false) {
    const n = o.n || Math.max(1, Math.round(w / 1.2)), sw = w / n;
    metal(K, L.dark); K.box(0, 1.65, -0.28, w, 1.0, 0.2, { b: 0.05 });
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + (i + 0.5) * sw;
      if (o.dead === i) { K.s(0x14161e, 'plain', F.gloss); K.box(x, 1.65, -0.175, sw - 0.16, 0.8, 0.02, { b: 0 }); }
      else R.screen(x, 1.65, -0.17, sw - 0.16, 0.8, ((mode + i - 1) % 5) + 1, col);
    }
    R.glow(0, 1.6, 0.2, col, w * 0.8, 0.25, 0.03);
  }
  R.light(0, 1.2, col, 1.0, 5.5);
}

export function mainframe(R, w = 1.8, h = 2.8, col = L.teal, v = 0) {
  const K = R.K;
  metal(K, L.dark); K.box(0, h / 2, 0, w, h, 0.9, { b: 0.06, ao: 0.3 });
  enamel(K, v % 2 ? 0x6a7088 : 0x7a8494); K.box(0, h / 2, 0.44, w - 0.16, h - 0.2, 0.06, { b: 0.03 });
  K.s(0x1a1c28); K.box(0, h * 0.68, 0.47, w - 0.4, h * 0.36, 0.03, { b: 0 });
  if (v % 3 === 0) for (const s of [-1, 1]) {
    const x = s * w * 0.22, y = h * 0.68, r = Math.min(w * 0.19, h * 0.14);
    K.push(x, y, 0.5, 0, HP); metal(K, L.pale); K.cyl(0, 0, 0, r, r, 0.04, 14, { b: 0 }); K.s(0x4a3a3a); K.cyl(0, 0.04, 0, r * 0.7, r * 0.7, 0.01, 12, { b: 0 }); K.pop();
    metal(K, L.pale); for (let i = 0; i < 3; i++) K.rbox(x, y, 0.56, r * 1.8, r * 0.2, 0.02, 0, 0, i * 1.047 + s, { b: 0 });
  } else if (v % 3 === 1) R.screen(0, h * 0.68, 0.49, w - 0.5, h * 0.36 - 0.1, 1 + (v % 5), col);
  else for (let j = 0; j < 6; j++) { metal(K, L.mid); K.box(0, h * 0.53 + j * h * 0.058, 0.49, w - 0.5, h * 0.045, 0.04, { b: 0 }); for (let i = 0; i < 4; i++) { K.lit(i === 3 ? L.red : col, 0.8, F.pulse, K.R()); K.box(-w / 2 + 0.4 + i * 0.14, h * 0.53 + j * h * 0.058, 0.515, 0.07, 0.04, 0.02, { b: 0 }); } }
  K.phase = 0;
  metal(K, L.dark); for (let i = 0; i < 5; i++) K.box(0, 0.3 + i * 0.1, 0.48, w * 0.6, 0.04, 0.03, { b: 0 });
  f.buttons(K, 0, h * 0.42, 0.49, Math.floor(w * 5), 0.15, [col, L.violet, 0xffb040]);
  K.phase = 0;
  K.lit(col, 0.8); K.box(0, h - 0.18, 0.48, w - 0.4, 0.06, 0.03, { b: 0 });
  R.light(0, 1.2, col, 0.7, 4.5);
}

export function bench(R, w = 3, col = L.teal, v = 0) {
  const K = R.K, d = 1.0;
  enamel(K, 0x7c8a94); K.box(0, 0.48, 0, w - 0.1, 0.9, d - 0.1, { b: 0.03, ao: 0.3 });
  K.s(0x2a2e3a, 'plain', F.gloss); K.box(0, 0.97, 0, w, 0.08, d, { b: 0.02 });
  metal(K, L.steel); for (let x = -w / 2 + 0.5; x < w / 2; x += 1) { K.box(x, 0.75, d / 2 - 0.04, 0.3, 0.04, 0.04, { b: 0 }); K.s(0x5a6670); K.box(x + 0.5, 0.48, d / 2 - 0.045, 0.02, 0.8, 0.01, { b: 0 }); metal(K, L.steel); }
  let i = v;
  for (let x = -w / 2 + 0.45; x < w / 2 - 0.3; x += 0.75, i++) {
    const y = 1.01, c = [col, L.violet, L.pink, L.teal][i % 4];
    switch (i % 6) {
      case 0: K.push(x, y, 0.1, 0, 0, 0, 1.5); sci.testTubes(K, 0, 0, 0); K.pop(); break;
      case 1: f.flask(K, x - 0.12, y, 0, 1.8, c); f.flask(K, x + 0.18, y, 0.15, 1.3, L.teal); break;
      case 2: K.push(x, y, 0, 0.3, 0, 0, 1.5); sci.microscope(K, 0, 0, 0); K.pop(); break;
      case 3: f.monitor(R, x, y, -0.05, 0.55, 0.4, 1 + (i % 5), c, 0xa8b0b8); break;
      case 4: sci.specimen(R, x - 0.12, y, 0, 1.6, c); sci.specimen(R, x + 0.2, y, 0.1, 1.2, L.violet); break;
      default: K.lit(c, 0.6, F.liquid); K.cyl(x, y, 0, 0.14, 0.14, 0.2, 10, { b: 0 }); glassCyl(R, x, y, 0, 0.15, 0.36); f.paperStack(K, x + 0.05, y, 0.3, 1);
    }
  }
  R.light(0, 1, col, 0.8, 5);
}

export function lockers(K, n = 4, c = 0x5a6a80) {
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.62;
    metal(K, mul(c, 0.8)); K.box(x, 1.1, 0, 0.6, 2.2, 0.6, { b: 0.02, ao: 0.3 });
    const open = K.R() < 0.25;
    if (open) { K.s(0x15161e); K.box(x, 1.1, 0.305, 0.5, 2.0, 0.01, { b: 0 }); K.s(0xd8dce0, 'cloth'); K.box(x, 1.3, 0.33, 0.36, 0.9, 0.08, { b: 0.03 }); }
    K.push(x - 0.27, 1.1, 0.32, open ? -1.1 : 0);
    metal(K, c); K.box(0.27, 0, 0, 0.54, 2.06, 0.04, { b: 0.01 });
    K.s(L.dark); for (let j = 0; j < 3; j++) K.box(0.27, 0.7 + j * 0.08, 0.025, 0.3, 0.03, 0.01, { b: 0 });
    metal(K, L.pale); K.box(0.46, 0, 0.04, 0.04, 0.2, 0.04, { b: 0 });
    K.pop();
  }
}
export function files(K, n = 4, c = 0x6a7880) {
  for (let i = 0; i < n; i++) { K.push((i - (n - 1) / 2) * 0.75, 0, 0, 0, 0, 0, 1.2); const h = sci.filing(K, c, 4); if (i % 2) f.paperStack(K, 0, h, 0, 4); K.pop(); }
}
export function rack(R, w = 3, h = 2.8, kind = 0) {
  const K = R.K, d = 0.8;
  metal(K, L.mid); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * (w / 2 - 0.04), h / 2, b * (d / 2 - 0.04), 0.08, h, 0.08, { b: 0 });
  const rows = 4;
  for (let r = 0; r < rows; r++) {
    const y = 0.2 + r * ((h - 0.4) / (rows - 0.4));
    metal(K, L.steel); K.box(0, y, 0, w, 0.05, d, { b: 0 });
    for (let x = -w / 2 + 0.35; x < w / 2 - 0.25; x += R.rnd(0.5, 0.7)) {
      if (K.R() < 0.2) continue;
      if (kind === 0) { // archive boxes and binders
        if (K.R() < 0.5) { K.s(K.vary(0xa89070), 'cloth'); K.box(x, y + 0.22, 0, 0.48, 0.4, 0.6, { b: 0.01 }); K.s(0xe0dcd0); K.box(x, y + 0.24, 0.305, 0.2, 0.1, 0.01, { b: 0 }); }
        else for (let i = 0; i < 4; i++) { K.s(K.pick([0x3a5a80, 0x7a3a40, 0x3a6a60, 0x8a7a50, 0x5a5a68]), 'cloth'); K.box(x - 0.18 + i * 0.12, y + 0.24, 0.05, 0.1, 0.44, 0.4, { b: 0 }); }
      } else if (kind === 1) {
        const c = K.pick([L.teal, L.violet, L.pink, 0x60c080]);
        K.lit(c, 0.45, F.liquid); K.cyl(x, y + 0.03, 0, 0.16, 0.16, 0.36, 8, { b: 0 }); metal(K, L.steel); K.cyl(x, y + 0.39, 0, 0.17, 0.17, 0.07, 8, { b: 0 });
      } else { metal(K, K.pick([0x5a6478, 0x6a5a78, 0x4a6a6a])); K.box(x, y + 0.2, 0, 0.5, 0.36, 0.55, { b: 0.03 }); K.s(L.warn); K.box(x, y + 0.22, 0.28, 0.3, 0.06, 0.01, { b: 0 }); }
    }
  }
  if (kind === 1) R.light(0, 1, L.violet, 0.9, 5);
}
export function crate(K, s = 1.1, w = s, c = 0x4e5870) {
  metal(K, c); K.box(0, s / 2, 0, w, s, s, { b: 0.06, ao: 0.3 });
  metal(K, L.dark); for (const y of [0.1, s - 0.1]) K.box(0, y, 0, w + 0.05, 0.14, s + 0.05, { b: 0.03 });
  K.s(L.warn, 'plain', F.hazard); K.box(0, s / 2, 0, w * 0.6, s * 0.18, s + 0.02, { b: 0 });
  K.lit(L.teal, 0.7, F.soft); K.box(w * 0.3, s * 0.72, 0, 0.12, 0.06, s + 0.02, { b: 0 });
}
export function drum(R, c = 0x5a4a8a, leak) {
  const K = R.K;
  metal(K, c); K.cyl(0, 0, 0, 0.4, 0.4, 1.2, seg(14), { k0: 0.7 });
  metal(K, L.dark); for (const y of [0.35, 0.8]) K.cyl(0, y, 0, 0.42, 0.42, 0.07, seg(14), { top: false });
  K.s(0xa8843a); K.cyl(0, 0.5, 0, 0.405, 0.405, 0.2, seg(14), { top: false });
  if (leak) { K.lit(leak, 0.5, F.liquid); K.cyl(0, 1.2, 0, 0.3, 0.3, 0.01, 10, { b: 0 }); }
}
export function canister(R, col = L.violet) {
  const K = R.K;
  metal(K, L.dark); K.cyl(0, 0, 0, 0.35, 0.35, 0.2, 10); K.cyl(0, 1.2, 0, 0.35, 0.3, 0.2, 10);
  K.lit(col, 0.5, F.liquid); K.cyl(0, 0.2, 0, 0.27, 0.27, 1.0, 10, { b: 0 });
  metal(K, L.steel); for (let i = 0; i < 4; i++) K.box(Math.cos(i * HP) * 0.3, 0.7, Math.sin(i * HP) * 0.3, 0.05, 1, 0.05, { b: 0 });
  R.glow(0, 0.7, 0, col, 1.1, 0.3);
}
export function puddle(R, x, z, r, col = L.violet, k = 0.4) {
  R.K.lit(col, k, F.liquid); R.K.patch(x, 0.025, z, r, r * 0.75, 14, 0.3, 1, 0.45);
  for (let i = 0; i < 3; i++) { const a = R.R() * 6; R.K.patch(x + Math.cos(a) * r * 1.2, 0.025, z + Math.sin(a) * r, r * 0.25, r * 0.2, 8, 0.2, 0.8, 0.4); }
  R.light(x, z, col, 0.7, r * 3 + 2);
}
export function pipe(K, pts, r = 0.15, c = L.steel) {
  metal(K, c); K.tube(pts, r, seg(8));
  metal(K, L.dark);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    for (let t = 0.5; t < l; t += 2) { const p = (q) => a.map((v, j) => v + ((b[j] - v) * q) / l); K.rod(p(t), p(Math.min(l, t + 0.12)), r * 1.3, r * 1.3, seg(8), { bottom: true }); }
    if (i) K.ball(...a, r * 1.25, r * 1.25, r * 1.25, 8, 6);
  }
}
export function cable(K, pts, c = 0x24262e, r = 0.05, glow) {
  if (glow) { K.lit(glow, 0.45, F.flow); K.us = 1; K.uo = 0; } else K.s(c, 'plain', F.gloss);
  K.tube(curve(pts.map((p) => (p.length === 2 ? [p[0], r, p[1]] : p)), pts.length * 5), r, 5);
}
/** Caged lamp on a wall. */
export function wallLamp(R, x, y, col = L.teal, flick = false, k = 1) {
  const K = R.K;
  metal(K, L.dark); K.box(x, y, 0.08, 1.3, 0.3, 0.16, { b: 0.03 });
  K.lit(col, flick ? 1 : 1.1, flick ? F.flicker : F.lamp, R.R()); K.box(x, y, 0.18, 1.1, 0.14, 0.08, { b: 0.02 }); K.phase = 0;
  R.glow(x, y, 0.4, col, 1.5, 0.3 * k, flick ? 0.3 : 0.03);
  R.light(x, 1.3, col, 1.1 * k, 6.5);
}
export function sign(R, label, y, w = 2.4, edge = '#50d8c8') {
  R.K.s(L.dark, 'plain', F.metal); R.K.box(0, y, 0.04, w + 0.1, w / 4 + 0.1, 0.08, { b: 0.02 });
  R.art('sg' + label, PAINT.sign(label, '#e8f4f4', '#232a3a', edge), 0, y, 0.09, w, w / 4, { mode: 1, k: 0.9, px: 256 });
}
export function board(R, key, paint, y, w, h, o = {}) {
  const K = R.K;
  R.at(o.x || 0, y, 0, 0, () => {
    metal(K, o.col || L.dark); K.box(0, 0, 0.05, w + 0.16, h + 0.16, 0.1, { b: 0.03 });
    R.art(key, paint, 0, 0, 0.11, w, h, { mode: o.lit ? 1 : 0, k: o.k ?? (o.lit ? 1.3 : 1), px: o.px || 320 });
  }, 0, o.tilt || 0);
  if (o.light) { R.light(o.x || 0, 1.4, o.light, 1.1, 6); R.glow(o.x || 0, y, 0.5, o.light, w * 0.8, 0.2, 0.03); }
}
export function vent(K, x, y, w = 1.2, h = 0.8) {
  metal(K, L.mid); K.box(x, y, 0.05, w, h, 0.1, { b: 0.02 }); K.s(0x101018); K.box(x, y, 0.1, w - 0.16, h - 0.16, 0.02, { b: 0 });
  metal(K, L.steel); for (let i = 0; i < 5; i++) K.rbox(x, y - h / 2 + 0.18 + i * ((h - 0.36) / 4), 0.13, w - 0.2, 0.06, 0.04, 0.5, 0, 0, { b: 0 });
}
/** Bars of a cell front along x. bend opens a gap torn outward. */
export function bars(K, w, h = 3, o = {}) {
  metal(K, L.dark); K.box(0, 0.1, 0, w, 0.2, 0.2, { b: 0.02 }); K.box(0, h, 0, w, 0.2, 0.24, { b: 0.02 });
  for (const s of [-1, 1]) K.box(s * (w / 2), h / 2, 0, 0.22, h, 0.26, { b: 0.02 });
  const n = Math.round(w / 0.32);
  metal(K, L.steel);
  for (let i = 1; i < n; i++) {
    const x = -w / 2 + (i / n) * w, t = x / (w / 2);
    if (o.bend && Math.abs(t) < 0.75) {
      const k = 1 - Math.abs(t) / 0.75, s = Math.sign(t) || 1;
      K.tube(curve([[x, 0.1, 0], [x + s * k * 0.5, h * 0.3, k * 0.5], [x + s * k * 0.8, h * 0.5, k * 0.8], [x + s * k * 0.5, h * 0.7, k * 0.5], [x, h, 0]], 8), 0.04, 5);
    } else K.box(x, h / 2, 0, 0.07, h, 0.07, { b: 0 });
  }
  if (!o.bend) { metal(K, L.dark); K.box(0, h * 0.5, 0, w, 0.1, 0.12, { b: 0 }); }
  if (o.glow) { K.lit(o.glow, 0.8, o.flick ? F.flicker : F.glow, 0.3); K.box(0, h - 0.16, 0.1, w - 0.4, 0.06, 0.06, { b: 0 }); K.phase = 0; }
}
export function gurney(R, sheet = true) {
  const K = R.K;
  metal(K, L.steel); for (const a of [-1, 1]) for (const b of [-1, 1]) { K.rod([a * 0.9, 0.1, b * 0.35], [a * 0.9, 0.85, b * 0.35], 0.03, 0.03, 5); K.s(L.dark); K.ball(a * 0.9, 0.08, b * 0.35, 0.08); metal(K, L.steel); }
  K.box(0, 0.85, 0, 2.2, 0.08, 0.95, { b: 0.02 });
  K.s(0x6a8a90, 'cloth', F.velvet); K.puff(0, 0.95, 0, 2.1, 0.14, 0.88, 0.3, 12);
  metal(K, L.dark); for (const x of [-0.5, 0.4]) K.box(x, 1.03, 0, 0.12, 0.04, 0.95, { b: 0 });
  if (sheet) { K.s(0xb8c0c4, 'cloth', F.cloth); K.grid(8, 6, (u, v) => { const q = (v - 0.5) * 1.8, o = Math.max(0, Math.abs(q) - 0.48); return [-0.2 + u * 1.3, 1.06 - o + Math.sin(u * 12) * 0.02, Math.sign(q) * Math.min(Math.abs(q), 0.5), 1 - o * 0.6]; }, { two: true }); }
}
export function coil(R, h = 3, col = L.violet) {
  const K = R.K;
  metal(K, L.dark); K.lathe(0, 0, 0, [[0.8, 0], [0.8, 0.3], [0.5, 0.5], [0.3, 0.6]], 12);
  metal(K, 0xb87a50); for (let i = 0; i < 9; i++) K.ring(0, 0.7 + i * ((h - 1.2) / 9), 0, 0.32 - i * 0.012, 0.07, 12, 5);
  K.lit(col, 0.8, F.flow); K.cyl(0, 0.5, 0, 0.2, 0.16, h - 0.8, 8);
  metal(K, L.mid); K.ring(0, h - 0.3, 0, 0.55, 0.16, 18, 8); K.ball(0, h - 0.2, 0, 0.28);
  K.lit(col, 1.2, F.pulse, R.R()); K.ball(0, h + 0.25, 0, 0.2, 0.2, 0.2, 10, 8); K.phase = 0;
  R.glow(0, h + 0.2, 0, col, 2.2, 0.5, 0.25); R.fx(3, 10, 0, h - 0.6, 0, col, 0.1, { a: 1.4, b: 0.9, k: 2 });
  R.light(0, 0, col, 1.6, 8);
}
export function generator(R, col = L.teal) {
  const K = R.K;
  metal(K, L.dark); K.box(0, 0.15, 0, 3, 0.3, 1.5, { b: 0.04 });
  K.push(-1.3, 1.1, 0, 0, 0, -HP); metal(K, L.mid); K.lathe(0, 0, 0, [[0, 0], [0.6, 0], [0.75, 0.2], [0.75, 2.4], [0.6, 2.6], [0, 2.6]], 16);
  K.lit(col, 0.9, F.flow); for (let i = 0; i < 4; i++) K.cyl(0, 0.5 + i * 0.5, 0, 0.77, 0.77, 0.12, 16, { top: false }); K.pop();
  metal(K, L.dark); for (const x of [-0.9, 0.9]) K.box(x, 0.5, 0, 0.3, 0.5, 1.3);
  pipe(K, [[0.8, 1.7, -0.2], [0.8, 2.6, -0.2], [0.8, 2.6, -0.8]], 0.14);
  f.gauge(K, -0.6, 1.1, 0.74, 0.18);
  R.glow(0, 1.1, 0.6, col, 2.2, 0.3); R.light(0, 1.2, col, 1.4, 7);
}
export function officeDesk(R, col = L.teal, mode = 2) {
  const K = R.K;
  metal(K, 0x7a8290); K.box(0, 0.9, 0, 2.2, 0.07, 1.0, { b: 0.02 });
  metal(K, 0x545c6c); K.box(0.75, 0.45, 0, 0.6, 0.9, 0.9, { b: 0.02 }); K.box(-1.05, 0.45, 0, 0.06, 0.9, 0.9, { b: 0 }); K.box(0, 0.6, -0.42, 2.1, 0.5, 0.04, { b: 0 });
  f.monitor(R, -0.3, 0.94, -0.1, 0.7, 0.5, mode, col, 0xa8aca8);
  K.s(0x8a8e98); K.box(-0.3, 0.96, 0.3, 0.6, 0.04, 0.2, { b: 0.01 });
  f.paperStack(K, 0.6, 0.94, 0, 5); f.mug(K, 0.9, 0.94, 0.3, 0xc8c0b0);
  R.light(0, 0.8, col, 0.7, 4.5);
}
export function hanging(K, a, b, drop = 0.8, n = 3) { for (let i = 0; i < n; i++) { K.s(i % 2 ? 0x3a2a40 : 0x22242c, 'plain', F.gloss); K.tube(sag([a[0], a[1] - i * 0.08, a[2]], [b[0], b[1] - i * 0.05, b[2]], drop + i * 0.25, 10), 0.035, 4); } }
