import { FX, CFX, mix, mul, curve, sag, parts, tp, c, vp, cp, pp, np, HP, TAU, Q, qn, seg, V, BLOOM, BUNTING } from './lib.js';

// Harbor props, authored at the origin of K and facing +Z unless they take a position.

const { lantern, tuft, flower, glass } = parts;
const enamel = (K, col) => K.mat(col, 'plain', CFX.enamel);
const metal = (K, col = V.iron) => K.mat(col, 'plain', FX.gloss);

// ---------------- nautical ----------------
/** Admiralty anchor in the XY plane, crown at y=0, height about 2*s. */
export function anchor(K, x, y, z, s = 1, col = V.iron, fx = FX.gloss, rz = 0) {
  K.push(x, y, z, 0, 0, rz, s);
  K.mat(col, 'plain', fx);
  K.rod([0, 0.1, 0], [0, 1.75, 0], 0.1, 0.075, 8);
  K.torus(0, 1.92, 0, 0.17, 0.05, 14, 6);
  K.rod([-0.6, 1.5, 0], [0.6, 1.5, 0], 0.06, 0.06, 8, { bottom: true });
  for (const q of [-1, 1]) K.ball(q * 0.62, 1.5, 0, 0.09, 0.09, 0.09, 8, 5);
  const arm = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * (1.12 + (0.76 * i) / 12); arm.push([Math.cos(a) * 0.85, 0.95 + Math.sin(a) * 0.85, 0]); }
  K.tube(arm, (t) => 0.06 + 0.06 * Math.sin(t * Math.PI), 7);
  K.ball(0, 0.1, 0, 0.15, 0.15, 0.13, 8, 6);
  for (const q of [-1, 1]) K.extrude([[q * 0.62, 0.62], [q * 1.02, 0.5], [q * 0.98, 0.98]].map(([a, b]) => [a, b]), -0.05, 0.05, { b: 0.02 });
  K.pop();
}

export function bollard(K, s = 1, col = V.navyDeep) {
  K.push(0, 0, 0, 0, 0, 0, s);
  metal(K, col);
  K.lathe(0, -0.05, 0, [[0.3, 0, 0.7], [0.3, 0.12], [0.2, 0.18], [0.17, 0.5], [0.2, 0.62], [0.3, 0.66], [0.3, 0.74], [0.22, 0.82], [0, 0.85]], seg(12, 8));
  enamel(K, V.red); K.lathe(0, 0.74, 0, [[0.27, 0], [0.22, 0.05], [0, 0.08]], seg(12, 8));
  K.pop();
}

export function coil(K, x = 0, y = 0, z = 0, r = 0.36) {
  K.mat(V.rope, 'rope');
  for (let i = 0; i < 3; i++) c.hring(K, x, y + 0.06 + i * 0.09, z, r - i * 0.03, 0.06, 12, 5);
  K.tube(curve([[x + r, y + 0.2, z], [x + r + 0.3, y + 0.05, z + 0.2], [x + r + 0.6, y + 0.04, z - 0.1]], 5), 0.04, 4);
}

export function lifeRing(K, x, y, z, r = 0.36) {
  for (let i = 0; i < 8; i++) { enamel(K, i % 2 ? V.white : V.red); K.push(x, y, z, 0, 0, (i / 8) * TAU); K.torus(0, 0, 0, r, r * 0.28, 3, 6, TAU / 8); K.pop(); }
}

/** Ship's wheel in the XY plane. */
export function helm(K, x, y, z, r, col = V.wood) {
  K.push(x, y, z);
  K.mat(col, 'wood'); K.torus(0, 0, 0, r, r * 0.1, 24, 6);
  metal(K, V.brass); K.torus(0, 0, r * 0.08, r, r * 0.035, 24, 4); c.disc(K, 0, 0, -r * 0.1, r * 0.24, r * 0.25, 12);
  K.mat(V.woodLight, 'wood');
  for (let i = 0; i < 8; i++) { K.push(0, 0, 0, 0, 0, (i / 8) * TAU); K.lathe(0, 0, 0, [[r * 0.06, 0], [r * 0.07, r * 0.5], [r * 0.05, r], [r * 0.09, r * 1.2], [r * 0.08, r * 1.32], [0, r * 1.4]], 6); K.pop(); }
  K.pop();
}

export function float(K, x, y, z, col, r = 0.2) {
  metal(K, col); K.ball(x, y, z, r, r * 1.15, r, 9, 6);
  metal(K, V.white); K.cyl(x, y - r * 0.2, z, r * 1.03, r * 1.03, r * 0.4, 9, { top: false });
}

export const fishPts = (s) => [[1, 0], [0.7, 0.3], [0.2, 0.42], [-0.4, 0.25], [-0.65, 0.08], [-1.05, 0.4], [-0.95, 0], [-1.05, -0.4], [-0.65, -0.08], [-0.4, -0.25], [0.2, -0.42], [0.7, -0.3]].map(([x, y]) => [x * s, y * s]);
export function fish(K, x, y, z, s, col = 0x8aa8c0, rz = 0) {
  K.push(x, y, z, 0, 0, rz, s);
  metal(K, col); K.ball(0, 0, 0, 0.3, 0.13, 0.06, 8, 5);
  K.extrude([[-0.24, 0], [-0.45, 0.14], [-0.4, 0], [-0.45, -0.14]], -0.02, 0.02, { b: 0 });
  K.mat(0x202838); for (const q of [-1, 1]) K.ball(0.17, 0.03, q * 0.05, 0.025, 0.025, 0.02, 4, 3);
  K.pop();
}

/** Fishing net hung from (x,y,z), swaying on the cloth mesh. */
export function net(C, x, y, z, w, h, col = 0xc8b088) {
  const { K, F2 } = C;
  c.sync(K, F2, (W) => {
    W.mat(col, 'rope'); W.phase = W.R();
    const P = (u, v) => [x + (u - 0.5) * w, y - v * h - Math.sin(u * Math.PI) * 0.35 * (0.5 + v), z + Math.sin(u * Math.PI) * 0.12 * v];
    const n = Math.max(4, Math.round(w / 0.28)), m = Math.max(3, Math.round(h / 0.28)), t = 0.018;
    for (let i = 0; i <= n; i++) c.clothGrid(W, m, 1, (a, b) => { const p = P(i / n, a); return [p[0] + (b - 0.5) * t * 2, p[1], p[2]]; }, (a) => 0.06 * a, (a) => a * 2);
    for (let j = 0; j <= m; j++) c.clothGrid(W, n, 1, (a, b) => { const p = P(a, j / m); return [p[0], p[1] + (b - 0.5) * t * 2, p[2]]; }, () => 0.06 * (j / m), () => (j / m) * 2);
  });
  const k = Math.max(2, Math.round(w / 0.7));
  for (let i = 0; i <= k; i++) { const u = i / k; float(K, x + (u - 0.5) * w, y - h - Math.sin(u * Math.PI) * 0.52, z + 0.12 * Math.sin(u * Math.PI), i % 2 ? V.gold : V.red, 0.1); }
}

/** Two posts carrying a drying net. */
export function netFrame(C, w = 3.2) {
  const { K } = C;
  K.mat(V.wood, 'wood');
  for (const s of [-1, 1]) K.cyl(s * w / 2, -0.3, 0, 0.1, 0.08, 3.0, 7, { k0: 0.7 });
  K.rod([-w / 2 - 0.3, 2.5, 0], [w / 2 + 0.3, 2.5, 0], 0.07, 0.07, 6, { bottom: true });
  net(C, 0, 2.45, 0.05, w - 0.3, 1.5);
  np.starfish(K, -w * 0.2, 1.5, 0.12, 0.2, 0xf08a4a);
  np.starfish(K, w * 0.22, 1.2, 0.12, 0.15, 0xe85a4a);
}

/** Pile of cargo about 3 x 2 m. */
export function cargo(K, v = 0) {
  const at = (x, y, z, r, f) => { K.push(x, y, z, r); f(); K.pop(); };
  const cols = [0xc08a55, 0xb07a4a, 0xcc9a62];
  at(-0.6, 0, -0.2, 0.08, () => tp.crate(K, 1.15, cols[v % 3]));
  at(0.6, 0, -0.3, -0.12, () => tp.crate(K, 1.0, cols[(v + 1) % 3]));
  at(-0.5, 1.15, -0.2, 0.4, () => tp.crate(K, 0.8, cols[(v + 2) % 3]));
  if (v % 2) { at(0.5, 0, 0.75, 0.3, () => tp.crate(K, 0.7)); at(-0.7, 0, 0.85, 0, () => pp.sacks(K)); }
  else { at(-0.8, 0, 0.85, 0, () => tp.barrel(K, 1)); at(-0.05, 0, 0.95, 0, () => tp.barrel(K, 0.9, 0x8a5a38)); at(0.85, 0, 0.75, 0.5, () => tp.crate(K, 0.65)); }
  // stencilled band
  K.mat(v % 2 ? V.navy : V.red, 'plain'); K.push(-0.6, 0, -0.2, 0.08); K.box(0, 0.6, 0.585, 0.5, 0.16, 0.01, { b: 0 }); K.pop();
  if (v % 3 === 0) { K.mat(V.navyLight, 'cloth'); K.push(0.6, 0, -0.3, -0.12); K.box(0, 0.86, 0, 1.08, 0.36, 1.08, { b: 0.08 }); K.mat(V.rope, 'rope'); K.box(0, 0.86, 0, 0.05, 0.38, 1.1, { b: 0 }); K.pop(); }
  else if (v % 3 === 1) cp.gull(K, -0.5, 1.95, -0.2, 1.2, 1.3);
}

/** Lighter crate for stacks. */
export function box(K, x, y, z, s, r = 0, col = 0xc08a55) {
  K.push(x, y, z, r);
  K.mat(K.vary(col, 0.08), 'planks'); K.box(0, s / 2, 0, s, s, s, { b: 0.03, ao: 0.25 });
  K.mat(mul(col, 0.75), 'wood');
  for (const q of [-1, 1]) { K.box(0, s / 2 + q * s * 0.42, 0, s + 0.04, s * 0.14, s + 0.04, { b: 0, skip: 'yY' }); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * s * 0.44, s / 2, b * s * 0.44, s * 0.15, s, s * 0.15, { b: 0, skip: 'y' });
  K.pop();
}

/** Travellers' luggage. */
export function luggage(K) {
  const trunk = (x, y, z, w, h, d, col, r) => {
    K.push(x, y, z, r);
    K.mat(col, 'plain', CFX.enamel); K.box(0, h / 2, 0, w, h, d, { b: 0.05, ao: 0.2 });
    K.mat(0xe8c890, 'plain'); for (const s of [-0.28, 0.28]) K.box(s * w, h / 2, 0, 0.07, h + 0.02, d + 0.02, { b: 0 });
    metal(K, V.brass); K.box(0, h * 0.7, d / 2 + 0.01, 0.1, 0.1, 0.03, { b: 0 });
    K.pop();
  };
  trunk(0, 0, 0, 1.2, 0.65, 0.7, 0x8a4a30, 0.1);
  trunk(0.05, 0.65, 0, 0.9, 0.45, 0.55, V.navyLight, -0.2);
  trunk(-0.05, 1.1, 0, 0.6, 0.3, 0.4, V.red, 0.3);
  K.mat(V.cream, 'cloth'); K.cyl(0.95, 0, 0.2, 0.28, 0.28, 0.4, 12); enamel(K, V.red); K.cyl(0.95, 0.32, 0.2, 0.3, 0.3, 0.1, 12);
  trunk(-1.0, 0, 0.15, 0.7, 0.5, 0.28, 0xc89a50, 0.5);
}

// ---------------- street furniture ----------------
/** Navy harbour lamp with twin lanterns. */
export function lamp(K, o = {}) {
  const h = o.h ?? 3.6;
  K.mat(V.stoneLight, 'stone'); K.cyl(0, -0.2, 0, 0.32, 0.28, 0.45, 8);
  metal(K, V.navy);
  K.lathe(0, 0.2, 0, [[0.2, 0], [0.2, 0.15], [0.13, 0.3], [0.11, 0.8], [0.08, 0.95], [0.06, h - 0.3], [0.1, h - 0.2], [0, h + 0.1]], 8);
  metal(K, V.gold); for (const y of [1.15, h - 0.9]) K.lathe(0, y, 0, [[0.08, 0], [0.13, 0.05], [0.08, 0.1]], 8);
  K.ball(0, h + 0.05, 0, 0.1, 0.1, 0.1, 8, 5);
  if (o.single) lantern(K, 0, h + 0.35, 0, 1.6, V.navy);
  else for (const s of [-1, 1]) {
    metal(K, V.navy);
    K.tube(curve([[0, h - 0.8, 0], [s * 0.3, h - 0.45, 0], [s * 0.6, h - 0.3, 0], [s * 0.75, h - 0.45, 0]], 6), 0.035, 5);
    lantern(K, s * 0.75, h - 0.75, 0, 1.35, V.navy);
  }
  if (o.flowers) {
    metal(K, V.navy); K.rod([0, 2.5, 0], [0, 2.5, 0.4], 0.025, 0.025, 4);
    K.mat(0x9a6a40, 'thatch'); K.lathe(0, 1.9, 0.4, [[0, 0], [0.15, 0.06], [0.24, 0.24]], 8);
    vp.bloomMound(K, 0, 2.18, 0.4, 0.28, 0.22, 0.28, o.flowers, 8);
  }
}

/** Lamp mast carrying a hanging banner. */
export function bannerMast(C, h = 5, col = V.red) {
  const { K } = C;
  K.mat(V.stoneLight, 'stone'); K.cyl(0, -0.2, 0, 0.34, 0.3, 0.6, 8);
  enamel(K, V.white); K.cyl(0, 0.3, 0, 0.1, 0.07, h, 8);
  enamel(K, V.navy); K.cyl(0, 0.35, 0, 0.13, 0.11, 1.0, 8);
  metal(K, V.gold); K.ball(0, h + 0.4, 0, 0.14, 0.14, 0.14, 8, 6);
  c.banner(C, 0.62, h - 0.1, 0, 0.95, 2.2, col, { trim: V.cream, mark: c.polyPts(1, 12), markCol: V.cream, amp: 0.12 });
}

export function bench(K) { tp.bench(K, V.woodLight); }

/** Brick planter along X. */
export function planter(K, len = 3, wid = 1.1, pal = BLOOM[0], o = {}) {
  const h = o.h ?? 0.5;
  K.mat(V.brick, 'masonry'); K.us *= 2.2; K.box(0, h / 2 - 0.15, 0, len, h + 0.3, wid, { b: 0.03, ao: 0.3, skip: 'y' });
  K.mat(V.stoneLight, 'stone');
  for (const s of [-1, 1]) { K.box(0, h + 0.03, s * (wid / 2 - 0.05), len + 0.14, 0.12, 0.26, { b: 0.03 }); K.box(s * (len / 2 - 0.05), h + 0.035, 0, 0.26, 0.12, wid - 0.3, { b: 0.03 }); }
  K.mat(0x6a4a34, 'soil'); K.face([[-len / 2, h + 0.01, -wid / 2], [len / 2, h + 0.01, -wid / 2], [len / 2, h + 0.01, wid / 2], [-len / 2, h + 0.01, wid / 2]], [0, 1, 0]);
  const n = Math.max(1, Math.round(len / 0.8));
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + ((i + 0.5) * len) / n;
    if (o.hedge) { K.mat(K.vary(V.leaf, 0.08), 'leaf', FX.leaf); tuft(K, x, h + 0.25, 0, (len / n) * 0.7, 0.38, wid * 0.45, qn(12)); }
    else vp.bloomMound(K, x, h + 0.14, K.rnd(-0.05, 0.05), (len / n) * 0.7, 0.3, wid * 0.45, i % 2 && o.alt ? o.alt : pal, 9);
  }
}

/** Round brick bed. */
export function roundBed(K, r = 1.4, pal = BLOOM[0], open = false) {
  const n = seg(20, 12);
  K.mat(V.brick, 'masonry'); K.us *= 2.2; K.lathe(0, -0.3, 0, [[r, 0, 0.7], [r, 0.75]], n);
  K.mat(V.stoneLight, 'stone'); K.lathe(0, 0.42, 0, [[r - 0.02, 0], [r + 0.1, 0.03], [r + 0.1, 0.13, 1.05], [r - 0.25, 0.15], [r - 0.27, 0.05, 0.7]], n);
  K.mat(0x6a4a34, 'soil'); K.lathe(0, 0.47, 0, [[r - 0.25, 0], [0, 0.08]], n);
  const m = Math.max(5, Math.round(r * 5));
  for (let i = 0; i < m; i++) { const a = (i / m) * TAU; vp.bloomMound(K, Math.cos(a) * r * 0.62, 0.58, Math.sin(a) * r * 0.62, r * 0.33, 0.26, r * 0.33, pal, 7); }
  if (!open) vp.bloomMound(K, 0, 0.75, 0, r * 0.48, 0.4, r * 0.48, BLOOM[1], 12);
}

export function urn(K, pal = BLOOM[0], s = 1.3) { parts.pot(K, 0, 0, 0, s * 1.2, pal, V.terra); }

// ---------------- market ----------------
/** Striped canopy over a rectangle, sloping down toward +Z. */
function canopy(K, w, z0, z1, y0, y1, col) {
  const n = Math.max(4, Math.round(w / 0.45));
  K.mat(col, 'cloth');
  K.cells(n, 3, (u, v) => [(u - 0.5) * w, y0 + (y1 - y0) * v - Math.sin(v * Math.PI) * 0.08, z0 + (z1 - z0) * v], (i) => (i % 2 ? V.white : col), { two: true, flip: true });
  for (let i = 0; i < n; i++) {
    K.col(i % 2 ? V.white : col); const x0 = -w / 2 + (i * w) / n, sw = w / n;
    K.grid(3, 1, (u, v) => [x0 + u * sw, y1 - v * (0.18 + 0.12 * Math.sin(u * Math.PI)), z1], { two: true });
  }
}

/** Market stall 3.4 x 2 m. kind: fish | fruit | flowers | bread | goods | shells */
export function stall(C, col, kind, title) {
  const { K } = C, hw = 1.6, hd = 0.85;
  if (kind === 'fruit' || kind === 'flowers' || kind === 'bread' || kind === 'goods') {
    // the shared stall, with its sign repainted in harbour colours
    vp.stall({ ...C, label: (t, x, y, z, w, h) => C.text(t, x, y, z, w, h, { bg: '#243e70', fg: '#fff0d0', edge: '#f0b440' }, 96) }, col, kind, title);
    return;
  }
  K.mat(V.woodDark, 'wood');
  for (const s of [-1, 1]) { K.box(s * hw, 1.2, hd, 0.14, 2.6, 0.14, { ao: 0.3 }); K.box(s * hw, 1.45, -hd, 0.14, 3.1, 0.14, { ao: 0.3 }); K.beam([s * hw, 2.45, hd], [s * hw, 2.95, -hd], 0.1, 0.12); }
  K.box(0, 2.45, hd, hw * 2 + 0.3, 0.12, 0.12); K.box(0, 2.95, -hd, hw * 2 + 0.3, 0.12, 0.12);
  K.mat(V.cream, 'boards'); K.box(0, 0.45, 0.5, hw * 2, 0.9, 0.8, { ao: 0.3, b: 0.02 });
  K.mat(V.woodLight, 'wood'); K.box(0, 0.93, 0.52, hw * 2 + 0.2, 0.08, 0.95, { b: 0.02 });
  K.mat(col, 'wood'); for (let i = -1; i <= 1; i++) K.box(i * 1.02, 0.48, 0.91, 0.8, 0.5, 0.04, { b: 0.015 });
  K.mat(V.wood, 'planks'); K.box(0, 1.1, -hd, hw * 2, 2.2, 0.06, { ao: 0.3, b: 0 });
  canopy(K, hw * 2 + 0.5, -hd - 0.2, hd + 0.55, 3.05, 2.37, col);
  K.mat(V.woodDark, 'wood'); K.box(0, 3.35, -hd + 0.1, 2.5, 0.72, 0.12, { b: 0.03 });
  for (const s of [-0.9, 0.9]) K.box(s, 3.05, -hd + 0.05, 0.1, 0.3, 0.1, { b: 0 });
  C.text(title, 0, 3.35, -hd + 0.17, 2.3, 0.58, { bg: '#243e70', fg: '#fff0d0', edge: '#f0b440' }, 96);
  lantern(K, hw - 0.35, 2.15, hd + 0.05, 0.9, V.navy);
  const y = 0.97;
  if (kind === 'fish') {
    K.push(0, y + 0.1, 0.5, 0, 0.22);
    K.mat(V.woodLight, 'planks'); K.box(0, 0, 0, 3.0, 0.14, 0.85, { b: 0.02 });
    K.mat(0xd8f0f8, 'plain', CFX.enamel); K.box(0, 0.08, 0, 2.85, 0.06, 0.72, { b: 0.02 });
    const fc = [0x7a9ab8, 0xf07a50, 0xa8b8c8, 0xe8c050, 0xd85a50, 0x6a8aa8];
    for (let i = 0; i < 12; i++) { K.push(-1.2 + (i % 6) * 0.48, 0.17, i < 6 ? -0.17 : 0.18, HP + 0.3, -HP); fish(K, 0, 0, 0, 0.62, fc[(i + (i > 5 ? 2 : 0)) % 6]); K.pop(); }
    K.pop();
    for (let i = 0; i < 6; i++) { const x = -1.25 + i * 0.5; K.mat(V.rope, 'rope'); K.rod([x, 2.8, -hd + 0.15], [x, 2.4, -hd + 0.15], 0.01, 0.01, 3); fish(K, x, 2.1 - (i % 2) * 0.12, -hd + 0.15, 0.8, fc[i], -HP); }
    K.push(-hw - 0.5, 0, 0.3); tp.barrel(K, 0.9); K.pop();
    K.push(hw + 0.45, 0, 0.4); cp.bucket(K, V.navyLight); K.pop();
  } else {
    K.mat(V.navyLight, 'cloth'); K.box(0, y + 0.01, 0.5, 3.0, 0.02, 0.75, { b: 0 });
    for (let i = 0; i < 8; i++) {
      const x = -1.25 + (i % 4) * 0.55 + (i > 3 ? 0.25 : 0), z = i < 4 ? 0.32 : 0.68;
      if (i % 2) pp.starfish(K, x, y + 0.05, z, 0.16, i % 4 === 1 ? 0xf08a4a : 0xe85a5a); else np.shell(K, x, y, z, 1.3);
    }
    for (let i = 0; i < 3; i++) float(K, 1.0 + (i % 2) * 0.3, y + 0.18, 0.35 + i * 0.15, [0x40b8b0, 0x5a90d8, 0xf0a040][i], 0.14);
    K.mat(V.woodDark, 'wood'); K.box(0, 1.55, -hd + 0.2, hw * 2, 0.06, 0.4, { b: 0.01 });
    for (let i = 0; i < 3; i++) np.shipModel(K, -1 + i, 1.58, -hd + 0.22, 0.8);
    lifeRing(K, 0, 0.5, 0.98, 0.26);
  }
}

/** Café table under a striped parasol. */
export function cafe(C, col = V.red) { vp.cafeTable(C, col); }

/** String of pennants between two points in K's frame. */
export function bunting(C, A, B, drop = 0.8, cols = BUNTING, size = 0.55) {
  const { K, F2 } = C, len = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
  K.mat(0xf0e6d0, 'rope'); K.tube(sag(A, B, drop, 12), 0.02 + size * 0.02, 3);
  const n = Math.max(2, Math.round(len / (size * 1.45) * Math.min(1, 0.5 + Q * 0.5))), ang = Math.atan2(-(B[2] - A[2]), B[0] - A[0]);
  c.sync(K, F2, (W) => {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      W.push(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t, ang);
      W.mat(cols[i % cols.length], 'cloth'); W.phase = W.R();
      c.clothGrid(W, 1, 2, (u, v) => [(u - 0.5) * size * (1 - v * 0.97), -v * size * 1.3, 0], (u, v) => v * size * 0.25, (u, v) => v * 1.5);
      W.pop();
    }
  });
}

/** Maritime signal flags on a line. */
export function signals(C, A, B, drop, size = 0.9) {
  const { K, F2 } = C, len = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
  K.mat(0x4a4a50, 'plain'); K.tube(sag(A, B, drop, 12), 0.04, 3);
  const n = Math.max(2, Math.floor(len / (size * 1.7))), ang = Math.atan2(-(B[2] - A[2]), B[0] - A[0]);
  const pal = [[V.red, V.gold], [V.navyLight, V.white], [V.gold, V.navyLight], [V.white, V.red], [V.red, V.white]];
  c.sync(K, F2, (W) => {
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, [a, b] = pal[i % 5];
      W.push(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - drop * 4 * t * (1 - t), A[2] + (B[2] - A[2]) * t, ang);
      W.mat(a, 'cloth'); W.phase = W.R();
      const pen = i % 3 === 2;
      for (let k = 0; k < 2; k++) {
        W.col(k ? b : a);
        c.clothGrid(W, 1, 2, (u, v) => { const vv = (k + v) / 2; return [(u - 0.5) * size * (pen ? 1 - vv * 0.9 : 1), -vv * size * (pen ? 1.4 : 1), 0]; }, (u, v) => ((k + v) / 2) * size * 0.3, (u, v) => (k + v) * size);
      }
      W.pop();
    }
  });
}

/** Flag flying downwind from a point in K's frame. */
export function flag(C, x, y, z, w, h, cols, o = {}) {
  const p = C.K.world(x, y, z), W = C.F2;
  W.M.identity(); W.NM.identity(); W.push(p.x, p.y, p.z, o.turn ?? -0.3);
  W.mat(cols[0], 'cloth'); W.phase = W.R();
  const amp = o.amp ?? w * 0.12;
  cols.forEach((col, k) => {
    W.col(col);
    c.clothGrid(W, 10, 2, (u, v) => { const t = (k + v) / cols.length, s = o.pennant ? 1 - u * 0.92 : 1; return [u * w, -h / 2 + (0.5 - t) * h * s - u * u * h * 0.12, 0, 1 - t * 0.1]; }, (u) => amp * u, (u) => u * w * (w > 3 ? 0.6 : 1));
  });
  W.pop();
}
export function flagPole(C, x, y, z, h, w, fh, cols, o = {}) {
  const { K } = C, r = o.r ?? 0.08;
  enamel(K, o.pole ?? V.white); K.cyl(x, y - 0.3, z, r, r * 0.7, h + 0.3, 8);
  metal(K, V.gold); K.ball(x, y + h + r, z, r * 1.8, r * 1.8, r * 1.8, 8, 6);
  flag(C, x, y + h - 0.1, z, w, fh, cols, o);
}

/** Windsock streaming downwind. */
export function windsock(C, x, y, z, len = 2.4) {
  const p = C.K.world(x, y, z), W = C.F2;
  W.M.identity(); W.NM.identity(); W.push(p.x, p.y, p.z, -0.6);
  W.mat(V.red, 'cloth'); W.phase = W.R();
  const n = 10, m = 8, base = W.n, R0 = len * 0.14;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const u = i / n, a = (j / m) * TAU, r = R0 * (1 - u * 0.55);
    W.sway = u * len * 0.1; W.fx = u * len; W.col((i >> 1) % 2 ? V.white : V.red);
    W.v(u * len, Math.cos(a) * r - u * u * 0.3, Math.sin(a) * r, 0, Math.cos(a) * 0.5, Math.sin(a) >= 0 ? 1 : 0.9, u, j / m, 0.85 + 0.15 * Math.cos(a));
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = base + i * (m + 1) + j; W.quad(q, q + 1, q + m + 2, q + m + 1); }
  W.sway = 0; W.pop();
}

// ---------------- walls and hedges ----------------
/** Clipped hedge along a world polyline. */
export function hedge(C, pts, h = 1.2, w = 1.0, o = {}) {
  const { K } = C, col = o.col ?? 0x3f8a40;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0);
    const n = Math.max(1, Math.round(len / 3)), sl = len / n;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, y = C.gy(x, z);
      K.push(x, y, z, a);
      K.mat(mul(K.vary(col, 0.05), 0.85), 'leaf', FX.leaf); K.us *= 0.6;
      K.box(0, h / 2 - 0.25, 0, sl + 0.25, h + 0.3, w * 0.85, { b: Math.min(0.35, w * 0.3), ao: 0.4, skip: 'y' });
      const m = Math.max(1, Math.round(sl / (o.step ?? 1.1)));
      for (let j = 0; j < m; j++) {
        const u = -sl / 2 + ((j + 0.5) * sl) / m;
        K.mat(K.vary(mix(col, V.leafLight, 0.25), 0.08), 'leaf', FX.leaf);
        tuft(K, u, h - 0.05, K.rnd(-0.1, 0.1), (sl / m) * 0.7, 0.28 + h * 0.06, w * 0.55, qn(8));
        const rows = Math.max(1, Math.round(h / 1.1));
        for (const s of [-1, 1]) for (let r = 0; r < rows; r++) { K.mat(K.vary(mix(col, V.leafLight, (r / rows) * 0.3), 0.1), 'leaf', FX.leaf); K.us *= 0.7; tuft(K, u + K.rnd(-0.25, 0.25), ((r + 0.5) / rows) * h, s * w * 0.36, (sl / m) * 0.68, (h / rows) * 0.68, 0.4, qn(10)); }
        if (o.flowers) for (let f = 0; f < 3; f++) flower(K, u + K.rnd(-0.4, 0.4), h + 0.22, K.rnd(-0.3, 0.3) * w, 0.12, K.pick(o.flowers));
      }
      K.pop();
    }
    if (o.solid !== false) C.rect((x0 + x1) / 2, (z0 + z1) / 2, len / 2, w / 2, a, o.tall || 0);
    C.mow((x0 + x1) / 2, (z0 + z1) / 2, len / 2, w / 2, a);
  }
}

/** Weathered post-and-rail fence along a world polyline. */
export function fence(C, pts, o = {}) {
  const { K } = C, col = o.col ?? 0xb89878;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0), n = Math.max(1, Math.round(len / 2.6));
    let prev;
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n, y = C.gy(x, z);
      K.mat(K.vary(mul(col, 0.85), 0.08), 'wood'); K.rbox(x, y + 0.4, z, 0.18, 1.5, 0.18, K.rnd(-0.05, 0.05), a, K.rnd(-0.05, 0.05), { ao: 0.3, b: 0.03 });
      if (prev) for (const h of [0.5, 0.95]) { K.mat(K.vary(col, 0.08), 'wood'); K.beam([prev[0], prev[1] + h, prev[2]], [x, y + h + K.rnd(-0.04, 0.04), z], 0.08, 0.15, { ext: 0.15, b: 0.015 }); }
      prev = [x, y, z];
    }
    if (o.solid !== false) C.rect((x0 + x1) / 2, (z0 + z1) / 2, len / 2, 0.12, a);
  }
}

/** Rope slung between posts. */
export function ropeLine(C, pts, h = 0.85, o = {}) {
  const { K } = C;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2.8));
    let prev;
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n, z = z0 + ((z1 - z0) * k) / n, y = o.y ?? C.gy(x, z);
      if (k || !i) { K.mat(o.col ?? V.wood, 'wood'); K.cyl(x, y - 0.4, z, 0.11, 0.1, h + 0.55, 7, { k0: 0.7 }); }
      if (prev) { K.mat(V.rope, 'rope'); K.tube(sag([prev[0], prev[1] + h, prev[2]], [x, y + h, z], 0.25, 6), 0.035, 4); }
      prev = [x, y, z];
    }
    if (o.solid) C.rect((x0 + x1) / 2, (z0 + z1) / 2, len / 2, 0.1, Math.atan2(-(z1 - z0), x1 - x0));
  }
}

/** Notice board on two posts. */
export function board(C, title, o = {}) {
  const { K } = C, w = o.w ?? 2;
  K.mat(V.woodDark, 'wood'); for (const s of [-1, 1]) K.box(s * w / 2, 1.2, 0, 0.16, 2.9, 0.16, { ao: 0.3 });
  K.mat(0xc89a68, 'planks'); K.box(0, 1.45, 0, w, 1.2, 0.08);
  K.mat(V.navy, 'wood'); K.box(0, 2.3, 0, w, 0.46, 0.1);
  C.text(title, 0, 2.3, 0.06, w - 0.15, 0.38, { bg: '#243e70', fg: '#fff0d0' }, 80);
  if (o.art) C.text(o.id, 0, 1.45, 0.05, w - 0.2, 1.05, { id: o.id, art: o.art, bg: '#fff6e0' }, 256);
  else for (let i = 0; i < 7; i++) { K.mat(K.pick([0xfff8e8, 0xffe8a0, 0xffd0c0, 0xd8e4f4])); K.rbox(-w * 0.33 + (i % 4) * w * 0.22, 1.7 - Math.floor(i / 4) * 0.5 + K.rnd(-0.04, 0.04), 0.05, 0.32, 0.38, 0.01, 0, 0, K.rnd(-0.12, 0.12), { b: 0 }); }
  K.mat(V.red, 'clay'); for (const s of [-1, 1]) K.rbox(0, 2.72, s * 0.25, w + 0.6, 0.08, 0.62, s * 0.5, 0, 0);
}

/** Cheap flat window for background buildings. */
export function flatWin(K, x, y, w, h, trim = V.white, shutter = null, lit = false) {
  glass(K, [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]], 0.03, lit);
  K.mat(trim, 'plain');
  K.box(x, y + h / 2 + 0.08, 0.06, w + 0.3, 0.16, 0.14, { b: 0, skip: 'z' });
  K.box(x, y - h / 2 - 0.07, 0.1, w + 0.36, 0.14, 0.22, { b: 0, skip: 'z' });
  for (const s of [-1, 1]) K.box(x + s * (w / 2 + 0.05), y, 0.05, 0.1, h, 0.1, { b: 0, skip: 'z' });
  K.box(x, y, 0.05, 0.06, h, 0.04, { b: 0, skip: 'z' }); K.box(x, y + h * 0.1, 0.05, w, 0.06, 0.04, { b: 0, skip: 'z' });
  if (shutter) { K.mat(shutter, 'boards'); for (const s of [-1, 1]) K.box(x + s * (w / 2 + 0.32), y, 0.05, 0.42, h, 0.06, { b: 0, skip: 'z' }); }
}
