import { FX, mul, sag, curve, chamferRect } from '../../../../../hd/town/kit.js';
import { PAL, bush, tuft, flower } from '../../../../../hd/town/parts.js';
import { clothPanel } from '../../../../../hd/town/props.js';
import { paperLamp, fish } from './props.js';

// Custom gates for the two exits. Local +Z faces into the area.

const HP = Math.PI / 2;

/** Swept roof with upturned eaves, ridge along X. */
function sweptRoof(K, hw, hd, y, h, { col, rib, under, edge, lift = 0.7, th = 0.22 }) {
  const ridge = Math.max(0.2, hw - hd * 0.8);
  const P = (f, s, t) => {
    const ex = hw + (ridge - hw) * t, ez = hd * (1 - t), c = Math.abs(s) ** 3 * (1 - t) ** 2;
    const yy = y + h * (0.25 * t + 0.75 * t * t) + lift * c + lift * 0.2 * (1 - t) ** 4, fl = 1 + 0.05 * c;
    return f === 0 ? [s * ex * fl, yy, ez * fl] : f === 1 ? [-s * ex * fl, yy, -ez * fl] : f === 2 ? [ex * fl, yy, -s * ez * fl] : [-ex * fl, yy, s * ez * fl];
  };
  for (let f = 0; f < 4; f++) {
    const span = f < 2 ? hw : hd, nu = f < 2 ? 14 : 6;
    K.mat(col, 'shingle');
    K.grid(nu, 6, (u, v) => [...P(f, u * 2 - 1, v), 0.85 + 0.25 * v], { su: span * 2, sv: Math.hypot(hd, h), n: (p, n) => (n[1] < 0 ? n.map((q) => -q) : n) });
    K.mat(rib, 'clay');
    const ribs = Math.round(span * 2.6);
    for (let i = 1; i < ribs; i++) { const s = (i / ribs) * 2 - 1; K.tube([0, 0.25, 0.5, 0.75, 0.97].map((t) => { const p = P(f, s, t); return [p[0], p[1] + 0.04, p[2]]; }), (t) => 0.1 - t * 0.06, 4); }
    K.mat(under, 'wood'); K.grid(nu, 2, (u, v) => { const p = P(f, u * 2 - 1, v); return [p[0], p[1] - th, p[2], 0.7]; }, { n: () => [0, -1, 0] });
    K.mat(edge, 'wood'); K.sweep(Array.from({ length: nu + 1 }, (_, i) => { const p = P(f, (i / nu) * 2 - 1, 0); return [p[0], p[1] - th / 2, p[2]]; }), chamferRect(0.16, th * 1.2, 0.04), { cap: false });
  }
  K.mat(edge, 'clay');
  for (const s of [-1, 1]) for (const f of [0, 1]) {
    const pts = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => { const p = P(f, s, t); return [p[0], p[1] + 0.06, p[2]]; });
    K.tube(pts, (t) => 0.17 - t * 0.07, 6);
    const p = pts[0], l = Math.hypot(p[0], p[2]);
    K.tube(curve([p, [p[0] + (p[0] / l) * 0.35, p[1] + 0.2, p[2] + (p[2] / l) * 0.35], [p[0] + (p[0] / l) * 0.5, p[1] + 0.6, p[2] + (p[2] / l) * 0.5]], 5), (t) => 0.17 - t * 0.13, 6);
  }
  K.box(0, y + h + 0.08, 0, ridge * 2 + 0.4, 0.36, 0.42, { b: 0.1 });
  for (const s of [-1, 1]) K.tube(curve([[s * ridge, y + h, 0], [s * (ridge + 0.4), y + h + 0.45, 0], [s * (ridge + 0.2), y + h + 1.0, 0]], 6), (t) => 0.22 - t * 0.15, 6);
  return (s, f) => P(f, s * 0.88, 0.1);
}

function board(K, C, text, back, y, z, w, h, frame, o) {
  K.mat(frame, 'wood'); K.box(0, y, 0, w + 0.3, h + 0.3, z * 2, { b: 0.05 });
  C.label(text, 0, y, z + 0.012, w, h, o, 160);
  K.push(0, 0, 0, Math.PI); C.label(back, 0, y, z + 0.012, w, h, o, 160); K.pop();
}

function stoneLamp(K, x, z, col, glow) {
  const y = 0;
  K.push(x, y, z);
  K.mat(mul(col, 0.85), 'stone'); K.lathe(0, -0.5, 0, [[0.6, 0, 0.7], [0.6, 0.75], [0.42, 0.9], [0.24, 1.0]], 6, { crease: 0.5 });
  K.mat(col, 'stone'); K.lathe(0, 0.5, 0, [[0.22, 0, 0.8], [0.18, 0.6], [0.26, 0.7], [0.2, 0.8], [0.22, 1.1]], 10);
  K.lathe(0, 1.6, 0, [[0.22, 0], [0.55, 0.2], [0.55, 0.32], [0, 0.32]], 6);
  K.mat(glow, 'plain', FX.glow); K.cyl(0, 1.92, 0, 0.28, 0.28, 0.5, 6, { top: false });
  K.mat(mul(col, 0.85), 'stone'); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; K.box(Math.cos(a) * 0.33, 2.17, Math.sin(a) * 0.33, 0.1, 0.5, 0.1, { b: 0 }); }
  K.mat(col, 'stone'); K.lathe(0, 2.4, 0, [[0, 0.05], [0.78, 0], [0.8, 0.1], [0.45, 0.28], [0.16, 0.55], [0.2, 0.7], [0, 0.95]], 6, { crease: 0.5 });
  K.pop();
}

/** North gate to Lavender Town: dusky timber, violet tiles and paper lanterns. */
function lavenderGate(K, C) {
  const w = 4.3, wood = 0x5e4a5e, dark = 0x3e3244, stone = 0xa8a2b4, roof = { col: 0x6a5a9a, rib: 0x8474b4, under: 0x4a3a50, edge: 0x4a4068 };
  for (const s of [-1, 1]) {
    const x = s * w;
    K.mat(stone, 'masonry'); K.box(x, 0.2, 0, 1.5, 1.8, 1.5, { b: 0.08, ao: 0.3 });
    K.mat(0xc4bed0, 'stone'); K.box(x, 1.18, 0, 1.7, 0.2, 1.7, { b: 0.05 });
    K.mat(wood, 'wood'); K.cyl(x, 1.2, 0, 0.42, 0.36, 5.2, 12, { k0: 0.8 });
    K.mat(dark, 'wood'); for (const y of [1.3, 4.6, 5.9]) K.cyl(x, y, 0, 0.47, 0.46, 0.22, 12);
    for (const f of [-1, 1]) {
      K.mat(wood, 'wood'); K.cyl(x, -0.5, f * 1.5, 0.2, 0.17, 4.2, 8, { k0: 0.7 });
      K.mat(stone, 'stone'); K.cyl(x, -0.5, f * 1.5, 0.38, 0.32, 1.0, 8);
      K.mat(dark, 'wood'); K.beam([x, 2.6, f * 1.6], [x, 3.4, 0], 0.2, 0.22, { ext: 0.3 }); K.box(x, 1.8, f * 0.8, 0.18, 0.2, 1.9);
    }
    // bracket arms
    K.mat(dark, 'wood'); K.box(x, 6.3, 0, 1.6, 0.3, 0.5); K.box(x, 6.55, 0, 0.5, 0.3, 2.2); K.box(x, 6.75, 0, 2.4, 0.25, 0.4);
    C.circ(x, 0, 0.8, 7);
    // wing walls
    K.mat(stone, 'masonry'); K.box(s * (w + 3.6), 0.3, 0, 5.6, 1.8, 0.8, { b: 0.06, ao: 0.3 });
    K.mat(0xd8d0dc, 'plaster'); K.box(s * (w + 3.6), 1.9, 0, 5.4, 1.5, 0.5, { b: 0.03 });
    K.mat(wood, 'wood'); for (let i = 0; i <= 3; i++) K.box(s * (w + 1 + i * 1.75), 1.9, 0, 0.25, 1.6, 0.62, { b: 0.02 });
    K.push(s * (w + 3.6), 0, 0); sweptRoof(K, 3.2, 0.8, 2.7, 0.6, { ...roof, lift: 0.15, th: 0.14 }); K.pop();
    stoneLamp(K, s * (w + 1.6), 3.2, stone, 0xc8a0ff);
    bush(K, s * (w + 3.4), 0.5, 1.2, 0.9, { flowers: [0xb48cff, 0xd0b8ff, 0xffffff], nf: 12, fs: 0.13 });
    bush(K, s * (w + 5.2), 0.4, 1.1, 0.7, { flowers: [0xb48cff, 0xffffff], nf: 8, fs: 0.12 });
  }
  K.mat(wood, 'wood'); K.box(0, 5.0, 0, w * 2 + 2.2, 0.42, 0.4, { b: 0.05 });
  K.mat(dark, 'wood'); K.box(0, 6.2, 0, w * 2 + 1, 0.5, 0.55, { b: 0.05 });
  for (const x of [-2.8, 2.8]) K.box(x, 5.6, 0, 0.3, 1.0, 0.3);
  K.mat(0x3e3244, 'wood'); K.box(0, 7.0, 0, w * 2 + 1.6, 0.3, 2.4, { b: 0.03 });
  const corner = sweptRoof(K, w + 2.2, 2.3, 7.0, 2.2, { ...roof, lift: 0.8 });
  board(K, C, 'LAVENDER TOWN', 'SILENCE BRIDGE', 5.75, 0.3, 4.6, 1.0, dark, { bg: '#3a2e50', fg: '#f0e4ff', edge: '#b8a0e8', size: 0.6 });
  // sacred rope and streamers
  K.mat(0xd8c088, 'rope'); K.tube(sag([-w, 4.75, 0.3], [w, 4.75, 0.3], 0.5, 12), (t) => 0.07 + Math.sin(t * Math.PI) * 0.1, 7);
  for (let i = -3; i <= 3; i++) { const t = 0.5 + i * 0.12, x = (t - 0.5) * w * 2; C.W.push(x, 4.65 - 0.5 * 4 * t * (1 - t), 0.42); clothPanel(C.W, 0.22, 0.7, 0xfbf8ff, { nu: 1, nv: 4, amp: 0.12 }); C.W.pop(); }
  for (const s of [-1, 1]) for (const f of [0, 1]) { const p = corner(s, f); K.mat(dark); K.rod([p[0], p[1] - 0.2, p[2]], [p[0], p[1] - 0.9, p[2]], 0.03, 0.03, 4); paperLamp(K, p[0], p[1] - 1.35, p[2], 1.5, 0xd0b0ff, dark); }
  for (const s of [-1, 1]) { K.mat(dark); K.rod([s * 3.3, 4.8, 0], [s * 3.3, 4.4, 0], 0.03, 0.03, 4); paperLamp(K, s * 3.3, 3.95, 0, 1.4, 0xffc080, dark); }
  // crescent moon on the ridge
  K.mat(PAL.brass, 'plain', FX.gloss); K.rod([0, 9.3, 0], [0, 10, 0], 0.08, 0.06, 6);
  const moon = []; for (let i = 0; i <= 14; i++) { const a = 0.9 + (i / 14) * 4.48; moon.push([Math.cos(a) * 0.6, Math.sin(a) * 0.6]); }
  for (let i = 13; i > 0; i--) { const a = 1.2 + (i / 14) * 3.88; moon.push([0.25 + Math.cos(a) * 0.5, Math.sin(a) * 0.52]); }
  K.push(0, 10.5, 0, 0, 0, 0.5); K.extrude(moon, -0.06, 0.06, { b: 0.02 }); K.pop();
  // a nod to the bay: a carved fish on each pillar
  for (const s of [-1, 1]) fish(K, s * w, 3.9, 0.45, 1.0, 0xc8b8e8, HP);
}

/** West gate to Fuchsia City: a pink-walled gatehouse hung with blossom. */
function fuchsiaGate(K, C) {
  const w = 4.8, pink = 0xf2b8c8, deep = 0xb8406e, cream = 0xfff2e6, stone = 0xc8b4a8, roof = { col: 0xc8507a, rib: 0xe07098, under: 0x7a3a50, edge: 0x8a3458 };
  const blooms = [0xff4a9a, 0xff8ac0, 0xfff0f6];
  for (const s of [-1, 1]) {
    const x = s * (w + 1.2);
    K.mat(stone, 'masonry'); K.box(x, 0.3, 0, 3.4, 2.0, 3.4, { b: 0.08, ao: 0.3 });
    K.mat(pink, 'plaster'); K.box(x, 3.4, 0, 3.0, 4.4, 3.0, { b: 0.05, ao: 0.15 });
    K.mat(deep, 'wood');
    for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(x + a * 1.5, 3.4, b * 1.5, 0.34, 4.5, 0.34, { b: 0.04 });
    for (const y of [1.45, 3.6, 5.5]) K.box(x, y, 0, 3.2, 0.28, 3.2, { b: 0.04 });
    // round lattice window
    for (const f of [0, Math.PI]) {
      K.push(x, 4.55, 0, f);
      K.mat(0xffc890, 'plain', FX.lit); K.face(Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * 6.283) * 0.6, Math.sin((i / 16) * 6.283) * 0.6, 1.52]), [0, 0, 1]);
      K.mat(deep, 'wood'); K.torus(0, 0, 1.55, 0.62, 0.09, 18, 5);
      for (const o of [-0.25, 0, 0.25]) { K.box(o, 0, 1.56, 0.05, 1.1, 0.04, { b: 0 }); K.box(0, o, 1.56, 1.1, 0.05, 0.04, { b: 0 }); }
      // banner
      K.mat(PAL.brass, 'plain', FX.gloss); K.rod([-0.7, 3.4, 1.75], [0.7, 3.4, 1.75], 0.04, 0.04, 5, { bottom: true });
      C.W.push(x, 3.38, f ? -1.75 : 1.75, f); clothPanel(C.W, 1.2, 1.9, 0xd8407e, { nu: 3, nv: 6, amp: 0.15, shape: (v) => (v > 0.8 ? 1 - (v - 0.8) * 4 : 1) }); C.W.pop();
      K.pop();
    }
    K.push(x, 0, 0); sweptRoof(K, 2.6, 2.6, 5.6, 1.8, { ...roof, lift: 0.6 });
    K.mat(PAL.brass, 'plain', FX.gloss); K.lathe(0, 7.3, 0, [[0.3, 0], [0.15, 0.3], [0.25, 0.55], [0.08, 0.8], [0, 1.5]], 8); K.pop();
    C.rect(x, 0, 1.7, 1.7, 0, 7);
    // city wall running off to either side
    const wx = s * (w + 7.4);
    K.mat(stone, 'masonry'); K.box(wx, 0.2, 0, 9, 2.2, 1.2, { b: 0.06, ao: 0.3 });
    K.mat(pink, 'plaster'); K.box(wx, 2.3, 0, 9, 2.1, 0.8, { b: 0.03 });
    K.mat(deep, 'wood'); for (let i = 0; i <= 3; i++) K.box(wx - 4.4 + i * 2.93, 2.3, 0, 0.3, 2.2, 0.95, { b: 0.02 });
    K.push(wx, 0, 0); sweptRoof(K, 4.8, 1.0, 3.4, 0.7, { ...roof, lift: 0.2, th: 0.16 }); K.pop();
    for (let i = 0; i < 4; i++) bush(K, wx - 3.3 + i * 2.2, 0.5, 1.3, 0.85, { flowers: blooms, nf: 10, fs: 0.14 });
    // climbing blossom on the inner corner
    for (let i = 0; i < 14; i++) {
      const t = i / 14, bx = s * (w - 0.35) + Math.sin(t * 8) * 0.15, by = 0.6 + t * 4.6;
      K.mat(K.vary(PAL.leaf, 0.1), 'leaf', FX.leaf); tuft(K, bx, by, 1.6, 0.32, 0.34, 0.3, 8);
      flower(K, bx - s * 0.1, by + 0.05, 1.95, 0.16, blooms[i % 3], [0, 0.3, 1]);
    }
  }
  // lintel and upper storey
  K.mat(deep, 'wood'); K.box(0, 5.0, 0, w * 2, 0.6, 1.4, { b: 0.06 });
  for (const s of [-1, 1]) K.sweep(curve([[s * (w - 0.3), 3.6, 0], [s * (w - 0.6), 4.4, 0], [s * (w - 1.6), 4.75, 0]], 6), chamferRect(0.5, 0.3, 0.05));
  K.mat(cream, 'plaster'); K.box(0, 6.3, 0, w * 2 - 0.6, 2.0, 1.6, { b: 0.04 });
  K.mat(deep, 'wood'); for (const x of [-4.4, -3, 3, 4.4]) K.box(x, 6.3, 0, 0.3, 2.1, 1.75, { b: 0.03 });
  K.box(0, 7.4, 0, w * 2 + 0.4, 0.35, 2.2, { b: 0.05 });
  board(K, C, 'FUCHSIA CITY', 'ROUTE 15', 6.3, 0.9, 5.2, 1.2, deep, { bg: '#8a2a58', fg: '#fff0f6', edge: '#f0c060', size: 0.62, icon: 'ball' });
  const corner = sweptRoof(K, w + 1.6, 2.6, 7.6, 2.6, { ...roof, lift: 0.9 });
  K.mat(PAL.brass, 'plain', FX.gloss); K.lathe(0, 10.3, 0, [[0.35, 0], [0.18, 0.4], [0.35, 0.7], [0.1, 1.1], [0, 1.9]], 10);
  for (const s of [-1, 1]) for (const f of [0, 1]) { const p = corner(s, f); K.mat(0x4a2a3a); K.rod([p[0], p[1] - 0.2, p[2]], [p[0], p[1] - 0.8, p[2]], 0.03, 0.03, 4); paperLamp(K, p[0], p[1] - 1.2, p[2], 1.4, 0xff90c0, 0x5a2a40); }
  // garland under the lintel
  for (let i = 0; i <= 16; i++) {
    const t = i / 16, x = (t * 2 - 1) * (w - 0.6), y = 4.75 - Math.sin(t * Math.PI * 3) ** 2 * 0.45;
    K.mat(K.vary(PAL.leaf, 0.1), 'leaf', FX.leaf); tuft(K, x, y, 0.8, 0.3, 0.24, 0.25, 6);
    flower(K, x + 0.1, y - 0.05, 1.08, 0.17, blooms[i % 3], [0, 0.2, 1]);
  }
  for (const x of [-1.5, 1.5]) { K.mat(0x4a2a3a); K.rod([x, 4.7, 0], [x, 4.4, 0], 0.03, 0.03, 4); paperLamp(K, x, 4.0, 0, 1.3, 0xffb0c8, 0x5a2a40); }
}

export function gate(K, C, p) {
  if (p.link === 'route12') lavenderGate(K, C); else fuchsiaGate(K, C);
}
