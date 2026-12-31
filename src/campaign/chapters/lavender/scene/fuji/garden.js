import { createNature } from '../../../../../hd/nature/index.js';
import { createTerrain } from '../../../../../hd/terrain.js';
import { makeField } from '../../../../../hd/field.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { GROUND } from '../../../../../hd/rooms/cozy/room.js';
import { smooth, fbm, rng } from '../../../../../core.js';
import { bush } from '../../../../../hd/town/parts.js';

// A small moss garden at dusk around the cutaway: stepping stones, stone lanterns, bamboo fence, maples.

function toro(R, K, x, z) {
  K.push(x, GROUND, z);
  K.mat(0x9a96a0, 'stone');
  K.cyl(0, -0.1, 0, 0.4, 0.32, 0.3, 6); K.cyl(0, 0.2, 0, 0.13, 0.11, 0.7, 8); K.cyl(0, 0.9, 0, 0.2, 0.36, 0.15, 6);
  for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.78; K.box(Math.cos(a) * 0.24, 1.25, Math.sin(a) * 0.24, 0.08, 0.4, 0.08, { b: 0 }); }
  K.lathe(0, 1.45, 0, [[0, 0], [0.55, 0.02], [0.5, 0.1], [0.15, 0.32], [0.08, 0.36], [0.1, 0.45], [0, 0.55]], 6);
  K.mat(0xffb060, 'plain', 3); K.box(0, 1.25, 0, 0.26, 0.3, 0.26, { b: 0 });
  K.pop();
  R.glow(x, GROUND + 1.25, z, 0xffa850, 1.4, 0.4, 0.1);
}

export function buildGarden(R) {
  const { O: K, hw, hd } = R, S = 90, rnd = rng(21), items = [];
  const dist = (x, z) => Math.hypot(Math.max(Math.abs(x) - hw - 0.5, 0), Math.max(Math.abs(z) - hd - 0.5, 0));
  const pathX = (z) => Math.sin((z - hd) * 0.25) * 1.2 * smooth(hd + 2, hd + 8, z);
  const F = makeField({ x0: -S / 2, z0: -S / 2, w: S, d: S, step: 1, waterY: -20, biome: { forest: 0.5, autumn: 0.3 }, sample: (x, z, s) => {
    const d = dist(x, z);
    s.h = GROUND + smooth(10, 35, d) * (1 + fbm(x * 0.05 + 3, z * 0.05) * 5) * (z > 0 ? 0.3 : 1);
    const p = z > 0 ? 1 - smooth(0.7, 1.4, Math.abs(x - pathX(z))) : 0;
    s.path = Math.max(p * 0.8, (1 - smooth(0.8, 1.8, d)) * 0.8);
    s.grass = 1 - smooth(0.3, 0.7, s.path);
    s.ao = 0.55 + 0.45 * smooth(0, 3, d);
    if (d <= 0) { s.grass = 0; s.h = GROUND - 0.2; }
  } });
  R.add(createTerrain(F));
    const nat = (kind, x, z, s = 1, o = {}) => items.push({ kind, x, y: F.height(x, z), z, s, r: rnd() * 6.28, ...o });

  for (let i = 0; i < 12; i++) { const z = hd + 2.9 + i * 1.05; K.mat(K.vary(0xa09aa4, 0.1), 'stone'); K.ball(pathX(z) + (i % 2 ? 0.2 : -0.2), GROUND, z, 0.6, 0.1, 0.42, 10, 4, { wob: 0.1 }); }
  toro(R, K, -3.2, hd + 3.2); toro(R, K, hw + 3, 1.5); toro(R, K, -hw - 3, -1);
  const fl = [0xb48cff, 0xfff4f0, 0xe8a0d0];
  for (const s of [-1, 1]) {
    for (let x = 4.4; x < hw + 0.5; x += 1.5) bush(K, s * x, GROUND + 0.3, hd + 2.0, K.rnd(0.45, 0.6), { col: 0x4a7a50, flowers: K.R() < 0.6 ? fl : null, nf: 8, n: 3 });
    for (let z = -hd; z < hd; z += 2.2) if (Math.abs(z - (s > 0 ? 1.5 : -1)) > 1) bush(K, s * (hw + 1.4), GROUND + 0.35, z, K.rnd(0.5, 0.7), { col: 0x4a7a50, n: 3 });
    // bamboo fence
    const fx = s * (hw + 6.5);
    K.mat(0xa89868, 'wood');
    for (let z = -hd - 4; z < hd + 6; z += QUALITY.low ? 0.5 : 0.3) { K.col(K.vary(0xa89868, 0.1)); K.cyl(fx, GROUND - 0.2, z, 0.14, 0.14, 1.9, 5, { b: 0 }); }
    K.mat(0x5a4a40, 'wood'); for (const y of [0.4, 1.3]) K.box(fx - s * 0.1, GROUND + y, 1, 0.06, 0.08, hd * 2 + 10, { b: 0 });
    const n = Math.round(12 * Math.max(0.5, QUALITY.k));
    for (let i = 0; i < n; i++) nat(i % 3 ? 'flowers' : 'fern', s * (hw + 2.2 + rnd() * 3.8), -hd - 2 + rnd() * (hd * 2 + 7), 1 + rnd() * 0.4, { tint: 2 });
    for (let i = 0; i < n; i++) nat(i % 3 ? 'flowers' : 'fern', s * (2 + rnd() * (hw + 3)), hd + 3 + rnd() * 3, 1 + rnd() * 0.4, { tint: 2 });
    nat('rock', s * (hw + 4), 4 * s, 1.3); nat('rock', s * 5.5, hd + 4.2, 1);
    for (let i = 0; i < 5; i++) nat(i % 2 ? 'maple' : 'willow', s * (hw + 10 + rnd() * 5), -hd - 6 + i * 6, 0.9 + rnd() * 0.3);
    for (let i = 0; i < 3; i++) nat('pine', s * (hw + 20 + rnd() * 12), -30 + rnd() * 40, 1.1 + rnd() * 0.4);
  }
  for (let i = 0; i < 8; i++) nat(['maple', 'willow', 'pine'][i % 3], -hw - 6 + (i / 7) * (hw * 2 + 12), -hd - 7 - rnd() * 5, 1 + rnd() * 0.3);
  for (let i = 0; i < 6; i++) nat('pine', -30 + rnd() * 60, -hd - 16 - rnd() * 14, 1.2 + rnd() * 0.4);

  const n = createNature(items, { F });
  n.object.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  R.add(n.object); R.anim((dt, t, cam) => n.update(dt, t, cam));
  // fireflies
  for (const [x, z] of [[-5, hd + 3.5], [5, hd + 3.5], [-hw - 3.5, 0], [hw + 3.5, 0]]) R.many(4, 8, x, GROUND + 0.2, z, 0xe8f080, 0.05, { a: 1.6, b: 2.5, k: 2.2 });
}
