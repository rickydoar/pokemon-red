import { createNature } from '../../nature/index.js';
import { createTerrain } from '../../terrain.js';
import { createGrass } from '../../grass.js';
import { createWater } from '../../water.js';
import { makeField } from '../../field.js';
import { QUALITY } from '../../shared.js';
import { smooth, fbm, rng } from '../../../core.js';
import { bush, FLOWERS, pot } from '../../town/parts.js';
import { picketFence, mailbox } from '../../town/props.js';
import { GROUND } from './room.js';

// The surroundings of each cutaway are a small patch of the same terrain, grass and trees as outdoors.
const SIZE = 110;

function context(R, F) {
  const items = [];
  const O = R.O;
  const C = { K: O, W: O, F, items, gy: (x, z) => F.height(x, z), circ() {}, rect() {}, block() {}, mow() {} };
  C.at = (x, z, ry, fn, s = 1, dy = 0) => { O.push(x, F.height(x, z) + dy, z, ry, 0, 0, s); fn(O); O.pop(); };
  C.nat = (kind, x, z, s = 1, extra = {}) => items.push({ kind, x, y: F.height(x, z), z, s, r: O.R() * 6.28, ...extra });
  return C;
}
function plantAll(R, C) {
  const n = createNature(C.items, { F: C.F });
  n.object.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  R.add(n.object); R.anim((dt, t, cam) => n.update(dt, t, cam));
}
function ground(R, F) {
  R.add(createTerrain(F));
  const g = createGrass(F, {});
  R.add(g.object); R.anim((dt, t, cam) => g.update(dt, t, cam));
}
const dist = (R, x, z) => Math.hypot(Math.max(Math.abs(x) - R.hw - 0.5, 0), Math.max(Math.abs(z) - R.hd - 0.5, 0));

export function garden(R, o = {}) {
  const { hw, hd, O } = R, rnd = rng(o.seed ?? 5);
  const pathX = (z) => Math.sin((z - hd) * 0.12) * 2.5 * smooth(hd + 3, hd + 14, z);
  const F = makeField({ x0: -SIZE / 2, z0: -SIZE / 2, w: SIZE, d: SIZE, step: 1, waterY: -20, sample: (x, z, s) => {
    const d = dist(R, x, z);
    s.h = GROUND + smooth(8, 40, d) * (1.5 + fbm(x * 0.05 + 3, z * 0.05) * 6) * (z > 0 ? 0.3 : 1);
    const p = z > 0 ? 1 - smooth(1.0, 1.9, Math.abs(x - pathX(z))) : 0;
    const rim = 1 - smooth(0.6, 1.6, d);
    s.path = Math.max(p, rim * 0.7, o.path ? o.path(x, z) : 0);
    s.grass = 1 - smooth(0.3, 0.7, s.path);
    s.ao = 0.55 + 0.45 * smooth(0, 3, d);
    if (d <= 0) { s.grass = 0; s.h = GROUND - 0.2; }
  } });
  ground(R, F);
  const C = context(R, F);
  const fl = o.flowers ?? FLOWERS;
  for (const s of [-1, 1]) {
    C.at(s * 2.3, hd + 1.2, 0, (K) => pot(K, 0, 0, 0, 1.3, fl[s > 0 ? 1 : 0]));
    for (let x = 3.4; x < hw + 0.4; x += 1.3) bush(O, s * x, GROUND + 0.35, hd + 1.05, O.rnd(0.5, 0.65), { flowers: fl[(Math.round(x) + (s > 0 ? 1 : 0)) % fl.length], nf: 9, n: 3, sx: 1.2 });
    for (let z = -hd; z < hd; z += 1.8) bush(O, s * (hw + 1.15), GROUND + 0.4, z + O.rnd(-0.3, 0.3), O.rnd(0.55, 0.75), { flowers: O.R() < 0.6 ? O.pick(fl) : null, nf: 8, n: 3 });
    if (o.fence !== false) picketFence(C, [[s * 2.0, hd + 5], [s * (hw + 7), hd + 5], [s * (hw + 7), -hd - 4]]);
    const nf = Math.round(16 * Math.max(0.5, QUALITY.k));
    for (let i = 0; i < nf; i++) C.nat('flowers', s * (2.6 + rnd() * (hw + 3.5)), hd + 2.2 + rnd() * 2.3, 1.1 + rnd() * 0.5, { tint: (i + (s > 0 ? 2 : 0)) % 5 });
    for (let i = 0; i < nf; i++) { const x = s * (hw + 2.4 + rnd() * 4), z = -hd - 2 + rnd() * (hd * 2 + 6); if (o.keep?.(x, z)) continue; C.nat(i % 3 ? 'flowers' : 'bush', x, z, 1 + rnd() * 0.4, { tint: i % 5 }); }
    for (let i = 0; i < 6; i++) C.nat(i % 3 === 1 ? 'blossom' : 'tree', s * (hw + 11 + rnd() * 8), -hd - 8 + i * 5.5, 0.9 + rnd() * 0.4);
    for (let i = 0; i < 8; i++) C.nat(rnd() < 0.3 ? 'pine' : 'tree', s * (hw + 22 + rnd() * 20), -40 + rnd() * 70, 1.1 + rnd() * 0.5);
  }
  for (let i = 0; i < 9; i++) C.nat(i % 3 === 1 ? 'blossom' : 'tree', -hw - 8 + (i / 8) * (hw * 2 + 16) + rnd() * 2, -hd - 9 - rnd() * 6, 1 + rnd() * 0.4);
  for (let i = 0; i < 14; i++) C.nat(rnd() < 0.4 ? 'pine' : 'tree', -45 + rnd() * 90, -hd - 18 - rnd() * 25, 1.2 + rnd() * 0.5);
  if (o.mailbox) C.at(2.5, hd + 4.3, 0, (K) => mailbox(K, o.mailbox));
  o.extra?.(C);
  plantAll(R, C);
  return C;
}

/** A grassy cape with beach and open sea on three sides. */
export function coast(R, o = {}) {
  const { hw, hd, O } = R, rnd = rng(21), WY = GROUND - 1.0;
  const shore = (x, z) => {
    const back = Math.max(0, -z - hd), side = Math.max(0, Math.abs(x) - hw);
    return Math.hypot(side, back * 1.3) * 1.25 - Math.max(0, z - hd) * 0.6 + (fbm(x * 0.08, z * 0.08) - 0.5) * 5;
  };
  const F = makeField({ x0: -SIZE / 2, z0: -SIZE / 2, w: SIZE, d: SIZE, step: 1, waterY: WY, sample: (x, z, s) => {
    const d = dist(R, x, z), e = shore(x, z);
    s.h = GROUND - smooth(3, 9, e) * 1.3 - smooth(9, 25, e) * 4;
    s.sand = smooth(2.5, 4.5, e);
    const p = z > 0 ? 1 - smooth(1.0, 1.8, Math.abs(x - Math.sin((z - hd) * 0.15) * 2 * smooth(hd + 3, hd + 12, z))) : 0;
    s.path = Math.max(p, (1 - smooth(0.5, 1.4, d)) * 0.7);
    s.grass = (1 - smooth(0.3, 0.7, s.path)) * (1 - s.sand);
    s.tall = s.grass * smooth(0.55, 0.7, fbm(x * 0.15 + 9, z * 0.15)) * smooth(1.5, 3, d) * 0.8;
    s.ao = 0.6 + 0.4 * smooth(0, 3, d);
    if (d <= 0) { s.grass = 0; s.tall = 0; s.h = GROUND - 0.2; }
  } });
  ground(R, F);
  const w = createWater(F, { extent: 1500, reflections: false });
  R.add(w.object); R.anim((dt, t, cam) => w.update(dt, t, cam));
  const C = context(R, F);
  for (const s of [-1, 1]) {
    for (let x = 3.2; x < hw; x += 1.6) bush(O, s * x, GROUND + 0.3, hd + 1.0, O.rnd(0.45, 0.6), { flowers: FLOWERS[3], nf: 8, n: 3, sx: 1.2 });
    for (let i = 0; i < 14; i++) C.nat('flowers', s * (2.4 + rnd() * (hw + 2)), hd + 2 + rnd() * 5, 1.1 + rnd() * 0.4, { tint: i % 5 });
    for (let i = 0; i < 10; i++) {
      const a = rnd() * 1.6 - 0.3, r = 4.5 + rnd() * 5, x = s * (hw + Math.cos(a) * r), z = -hd * 0.5 - Math.sin(a) * r * 0.8 + (rnd() - 0.5) * 8;
      if (s > 0 && Math.abs(z - 1) < 5) continue;
      C.nat(i % 3 ? 'rock' : 'boulder', x, z, 0.8 + rnd() * 1.2);
    }
    C.nat('tree', s * (hw + 9), hd + 12, 1); C.nat('pine', s * (hw + 14), hd + 20, 1.2); C.nat('tree', s * (hw + 5), hd + 22, 1.1);
  }
  o.extra?.(C, WY);
  plantAll(R, C);
  return C;
}
