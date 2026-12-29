import { Kit, curve } from '../../../town/kit.js';
import { lerp } from '../../../../core.js';
import { M, C } from '../../../arenas/river/mats.js';
import { gold, lacquer, stone, spire, paperLantern, hipRoof, stoneLantern } from '../../../arenas/river/parts.js';
import { bridgeMesh } from './bridge-mat.js';
import { CFX, FX } from './kit.js';

// Riverside works in the style of the bridge and the river arena.
const HP = Math.PI / 2;

export function makeWorks(B) {
  const K = new Kit(77);
  const at = (x, y, z, ry, fn, s = 1) => { K.push(x, y, z, ry, 0, 0, s); fn(K); K.pop(); };
  return {
    K, at,
    lantern: (x, y, z, s = 1.1) => at(x, y, z, 0.3, (k) => stoneLantern(k, s)),
    finish() { if (!K.n) return; const m = bridgeMesh(K); m.name = 'cape-works'; B.object(m, 450); },
  };
}

export function pavilion(K) {
  stone(K, C.stone, 'masonry'); K.box(0, -0.8, 0, 8, 2.8, 8, { b: 0.1 });
  stone(K, C.ivory); K.box(0, 0.7, 0, 8.4, 0.3, 8.4, { b: 0.06 });
  for (let i = 0; i < 3; i++) K.box(0, 0.5 - i * 0.3 - 0.5, 4.5 + i * 0.6, 3, 1.2, 0.7, { b: 0.04 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    lacquer(K); K.cyl(sx * 3, 0.8, sz * 3, 0.3, 0.26, 4.2, 10);
    gold(K); K.cyl(sx * 3, 0.85, sz * 3, 0.38, 0.36, 0.3, 10);
  }
  for (let i = 0; i < 4; i++) {
    K.push(0, 0, 0, i * HP);
    lacquer(K, C.redDark); K.box(0, 4.7, 3, 7, 0.45, 0.4, { b: 0.05 });
    if (i) { lacquer(K); K.box(0, 1.8, 3, 6, 0.18, 0.2, { b: 0.04 }); for (let k = -2; k <= 2; k++) K.box(k * 1.1, 1.3, 3, 0.12, 1, 0.12, { b: 0 }); }
    K.pop();
  }
  hipRoof(K, 0, 5.0, 0, 5.2, 5.2, 2.0, { top: 1.8, ridge: 0, lift: 0.9, lanterns: true });
  lacquer(K); K.box(0, 7.4, 0, 3.4, 1.6, 3.4, { b: 0.05 });
  gold(K); for (let i = 0; i < 4; i++) { K.push(0, 7.6, 0, i * HP); K.torus(0, 0, 1.72, 0.5, 0.08, 16, 4); K.pop(); }
  hipRoof(K, 0, 8.1, 0, 3.6, 3.6, 2.6, { ridge: 0, lift: 0.8 });
  spire(K, 0, 10.4, 0, 2.6);
  paperLantern(K, 0, 3.8, 0, 1.8);
}

/** Tiered pagoda for the hills. */
export function pagoda(K, tiers = 5) {
  stone(K, C.stone, 'masonry'); K.us *= 0.6; K.box(0, -4, 0, 13, 10, 13, { b: 0.15 });
  stone(K, C.ivory); K.box(0, 1.1, 0, 13.6, 0.4, 13.6, { b: 0.1 });
  let y = 1.3;
  for (let i = 0; i < tiers; i++) {
    const w = 4.2 - i * 0.5, h = i ? 2.6 : 3.6;
    K.mat(C.cream, 'plaster'); K.box(0, y + h / 2, 0, w * 2, h, w * 2, { b: 0 });
    for (let f = 0; f < 4; f++) {
      K.push(0, y, 0, f * HP);
      lacquer(K);
      for (const o of [-1, -0.36, 0.36, 1]) K.box(o * w, h / 2, w, 0.45, h, 0.45, { b: 0 });
      K.box(0, h - 0.25, w + 0.1, w * 2 + 0.6, 0.5, 0.5, { b: 0 });
      K.mat(0xffc070, 'plain', M.glow); K.box(0, h * 0.5, w + 0.03, w * 0.5, h * 0.5, 0.08, { b: 0 });
      if (i) { gold(K); K.box(0, 0.9, w + 0.9, w * 2 + 1.8, 0.18, 0.18, { b: 0 }); lacquer(K, C.redDark); K.box(0, 0.3, w + 0.5, w * 2 + 1.8, 0.3, 1.2, { b: 0 }); }
      K.pop();
    }
    y += h;
    const last = i === tiers - 1;
    hipRoof(K, 0, y, 0, w + 2.8, w + 2.8, last ? 3.2 : 1.5, { ridge: 0, top: last ? 0 : w - 0.6, lift: 1.0, th: 0.25, simple: true, nu: 8 });
    y += 1.1;
  }
  spire(K, 0, y + 1.6, 0, 7);
}

/** Festival boat with a canopy; bow toward +Z. */
export function festivalBoat(K, i = 0) {
  const v0 = K.n;
  K.push(0, 0, 0, -HP);
  const L = 3.4, W = 1.1;
  const hull = (t, s, k = 1) => { const q = t * 2 - 1, w = W * Math.pow(Math.max(0, 1 - q * q), 0.6) + 0.02; return [q * L, lerp(-0.35, 0.55 + 0.6 * q ** 4, Math.pow(Math.abs(s), 1.6)), s * w * k]; };
  const paint = [C.red, C.roof, 0x2a8a6a][i % 3];
  K.mat(0x9a6040, 'planks'); K.grid(16, 8, (a, b) => hull(a, b * 2 - 1), { two: true, su: 6, sv: 3 });
  K.mat(C.deck, 'planks'); K.grid(12, 1, (a, b) => { const p = hull(0.08 + a * 0.84, (b * 2 - 1) * 0.8); return [p[0], 0.2, p[2]]; }, { n: () => [0, 1, 0], su: 5 });
  for (const s of [-1, 1]) {
    lacquer(K, paint); K.grid(16, 1, (a, b) => hull(a, s * (0.82 + b * 0.18), 1.04), { two: true });
    gold(K); K.tube(Array.from({ length: 17 }, (_, k) => hull(k / 16, s)), 0.08, 5);
  }
  gold(K); K.tube(curve([[L - 0.3, 0.9, 0], [L + 0.3, 1.4, 0], [L + 0.4, 1.9, 0], [L + 0.05, 2.0, 0]], 8), (t) => 0.16 - t * 0.1, 6);
  K.mat(C.wood, 'wood'); for (const x of [-1.8, 1.7]) K.box(x, 0.45, 0, 0.4, 0.08, 1.5, { b: 0.02 });
  lacquer(K, paint); for (const x of [-1.1, 1.1]) for (const z of [-0.7, 0.7]) K.cyl(x, 0.2, z, 0.05, 0.05, 1.75, 6);
  const roof = (a, b) => { const q = b * 2 - 1; return [lerp(-1.5, 1.5, a), 1.9 + 0.45 * (1 - q * q) + 0.12 * Math.abs(a * 2 - 1) ** 3, q * 1.05]; };
  K.mat(i === 1 ? 0xe8d8b0 : 0xd9b070, 'thatch'); K.grid(6, 8, roof, { two: true, su: 3, sv: 2 });
  lacquer(K, paint); for (const b of [0, 1]) K.tube(Array.from({ length: 7 }, (_, k) => roof(k / 6, b)), 0.07, 5);
  for (const x of [-1.3, 0, 1.3]) for (const z of [-1, 1]) paperLantern(K, x, 1.6, z, 0.6, x ? 0xff9a50 : C.glow);
  K.mat(paint, 'cloth'); K.box(0, 0.3, 0, 2.0, 0.14, 1.2, { b: 0.05 });
  K.pop();
  // translate into the finishes of the floating-craft material
  for (let v = v0; v < K.n; v++) { const f = K.S[v * 4 + 2]; if (f === M.gold) K.S[v * 4 + 2] = CFX.gold; else if (f === M.lacquer || f === M.tile) K.S[v * 4 + 2] = FX.gloss; }
}
