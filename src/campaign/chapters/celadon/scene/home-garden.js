import { createNature } from '../../../../hd/nature.js';
import { createTerrain } from '../../../../hd/terrain.js';
import { createGrass } from '../../../../hd/grass.js';
import { makeField } from '../../../../hd/field.js';
import { smooth, fbm, rng } from '../../../../core.js';
import { mul, mix } from '../../../../hd/town/kit.js';
import { bush, FLOWERS, pot, stoneWall, gableRoof, chimney, PAL } from '../../../../hd/town/parts.js';
import { bench, lampPost, flowerBed, lowWall } from '../../../../hd/town/props.js';
import { GROUND, HP, count } from './home-kit.js';

// The grounds around Celadon Mansion, seen past the cutaway walls.

const STONE = [0xc8b8a0, 0xd4c4aa, 0xb8ae9e, 0xcab49a];

/** Distance outside a set of [x0, z0, x1, z1] rectangles. */
const outside = (rects, x, z) => {
  let d = 1e9;
  for (const [x0, z0, x1, z1] of rects) d = Math.min(d, Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(z0 - z, z - z1, 0)));
  return d;
};

/** Stone plinth under each rectangle of the plan. */
export function plinth(O, rects) {
  const fy = GROUND - 0.3;
  for (const [x0, z0, x1, z1] of rects) {
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    O.mat(mul(PAL.stoneWarm, 0.55), 'stone'); O.box(cx, fy / 2 - 0.06, cz, w, -fy, d, { b: 0 });
    const sides = [[cx, z1, 0, w], [cx, z0, Math.PI, w], [x1, cz, HP, d], [x0, cz, -HP, d]];
    for (const [x, z, ry, l] of sides) {
      if (ry === Math.PI) continue;
      O.push(x, 0, z, ry); stoneWall(O, -l / 2, l / 2, fy, -0.1, { row: 0.3, col: PAL.stoneWarm, cols: STONE, d: 0.08 }); O.pop();
    }
    O.mat(mix(PAL.stoneWarm, 0xffffff, 0.15), 'stone'); O.box(cx, -0.11, cz, w + 0.2, 0.1, d + 0.2, { b: 0.03, skip: 'y' });
  }
}

/** A strip of slate roof behind a back wall. */
export function roofStrip(O, x0, x1, z, y, rise = 1.6, depth = 2.4) {
  O.push((x0 + x1) / 2, 0, z - depth / 2 - 0.3);
  gableRoof(O, { hl: (x1 - x0) / 2, hd: depth / 2, y, rise, over: 0.5, gover: 0.4, thick: 0.2, flare: 0.2, sagY: 0.03, col: 0x5a7a9a, alt: 0x6a8aa8, trim: 0xf4ead6, under: 0x8a6a50, barge: 0xf4ead6, arch: 0.03, round: 0.1, tw: 0.6, step: 0.42, rr: 0.16, lite: true, rafters: false });
  O.mat(0xeadcc0, 'plaster'); O.box(0, y / 2 - 0.3, 0, x1 - x0 - 0.2, y + 0.6, depth - 0.1, { b: 0 });
  for (const s of [-1, 1]) O.face([[s * ((x1 - x0) / 2 - 0.1), y, -depth / 2], [s * ((x1 - x0) / 2 - 0.1), y, depth / 2], [s * ((x1 - x0) / 2 - 0.1), y + rise, 0]], [s, 0, 0]);
  O.pop();
}

export function grounds(R, rects, door) {
  const O = R.O, rnd = rng(17), [dx, dz] = door;
  const pathX = (z) => dx + Math.sin((z - dz) * 0.1) * 3 * smooth(dz + 4, dz + 16, z);
  const F = makeField({ x0: -60, z0: -64, w: 112, d: 112, step: 1, waterY: -20, sample: (x, z, s) => {
    const d = outside(rects, x, z);
    s.h = GROUND + smooth(10, 40, d) * (1.5 + fbm(x * 0.05 + 3, z * 0.05) * 6) * (z > 0 ? 0.3 : 1);
    const p = z > dz - 1 ? 1 - smooth(1.3, 2.2, Math.abs(x - pathX(z))) : 0;
    s.path = Math.max(p, (1 - smooth(0.5, 1.5, d)) * 0.7);
    s.grass = (1 - smooth(0.3, 0.7, s.path)) * (1 - smooth(7, 13, d)) * 0.8;
    s.ao = 0.55 + 0.45 * smooth(0, 3, d);
    if (d <= 0) { s.grass = 0; s.h = GROUND - 0.2; }
  } });
  R.add(createTerrain(F));
  const g = createGrass(F, {}); for (const c of [...g.object.children]) if (c.name.startsWith('tall')) c.removeFromParent();
  R.add(g.object); R.anim((dt, t, cam) => g.update(dt, t, cam));
  const items = [];
  const C = { K: O, W: O, F, items, gy: (x, z) => F.height(x, z), circ() {}, rect() {}, block() {}, mow() {} };
  C.at = (x, z, ry, fn, s = 1) => { O.push(x, F.height(x, z), z, ry, 0, 0, s); fn(O); O.pop(); };
  C.nat = (kind, x, z, s = 1, e = {}) => items.push({ kind, x, y: F.height(x, z), z, s, r: rnd() * 6.28, ...e });

  // front steps, lamps and clipped hedges
  O.mat(0xd8c8b0, 'stone');
  O.box(dx, -0.25, dz + 0.4, 3.6, 0.4, 0.8, { b: 0.05 }); O.box(dx, -0.45, dz + 1.0, 4.2, 0.4, 0.8, { b: 0.05 });
  for (const s of [-1, 1]) {
    C.at(dx + s * 2.7, dz + 1.0, 0, (K) => pot(K, 0, 0, 0, 1.5, FLOWERS[s > 0 ? 2 : 0], 0xe8e0d0));
    C.at(dx + s * 2.8, dz + 5, s > 0 ? Math.PI : 0, (K) => lampPost(K, FLOWERS[1]));
    lowWall(C, [[dx + s * 2.6, dz + 8], [dx + s * 26, dz + 8]], 0.7);
    for (let i = 0; i < count(14, 6); i++) C.nat('flowers', dx + s * (3 + rnd() * 20), dz + 2.6 + rnd() * 4.5, 1.1 + rnd() * 0.5, { tint: i % 5 });
  }
  // shrubs along the exposed edges
  for (const [x0, z0, x1, z1] of rects) {
    for (let x = x0 + 0.6; x < x1; x += 1.4) { if (Math.abs(x - dx) < 3.4 && Math.abs(z1 - dz) < 1) continue; if (outside(rects, x, z1 + 1.2) > 0.8) bush(O, x, GROUND + 0.35, z1 + 0.9, O.rnd(0.5, 0.62), { flowers: FLOWERS[Math.floor(O.R() * 4)], nf: 8, n: 3, sx: 1.2 }); }
    for (const [x, s] of [[x0, -1], [x1, 1]]) for (let z = z0 + 0.8; z < z1; z += 1.9) if (outside(rects, x + s * 1.4, z) > 1) bush(O, x + s * 1.0, GROUND + 0.4, z, O.rnd(0.55, 0.7), { flowers: O.R() < 0.6 ? O.pick(FLOWERS) : null, nf: 8, n: 3 });
  }
  for (let i = 0, n = 0; i < 400 && n < count(60, 25); i++) {
    const x = -34 + rnd() * 60, z = -32 + rnd() * 44, d = outside(rects, x, z);
    if (d < 3 || d > 9 || (z > dz && Math.abs(x - dx) < 3)) continue;
    C.nat(n % 4 ? 'flowers' : 'bush', x, z, 1 + rnd() * 0.4, { tint: n % 5 }); n++;
  }
  const trees = [[-27, -10], [-26, 2], [-29, -20], [-18, -14], [-11, -20], [-7, -27], [2, -29], [10, -28], [17, -24], [18, -14], [16, -4], [17, 5], [24, -8], [-34, 8], [-22, -24], [24, 10], [-32, -2]];
  trees.forEach(([x, z], i) => C.nat(i % 3 === 1 ? 'blossom' : 'tree', x + rnd() * 2, z + rnd() * 2, 0.9 + rnd() * 0.35));
  for (let i = 0; i < count(16, 8); i++) { const a = Math.PI * (0.9 + (i / 16) * 1.2); C.nat(rnd() < 0.3 ? 'pine' : 'tree', -4 + Math.cos(a) * 40, -6 + Math.sin(a) * 36, 1.2 + rnd() * 0.4); }
  C.at(-12, -9.5, 0.5, () => flowerBed(C, 1.4, FLOWERS[2]));
  C.at(-7, -13.5, HP, (K) => bench(K));
  C.at(12.5, 1.5, -HP, (K) => bench(K));
  C.at(13, -9, 0, () => flowerBed(C, 1.3, FLOWERS[0]));
  const n = createNature(items, { F });
  n.object.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  R.add(n.object); R.anim((dt, t, cam) => n.update(dt, t, cam));
}

export function stack(O, x, z, y0, y1) { chimney(O, x, z, y0, y1, 1.6, 1.0, { col: 0xb8705a, cols: [0xb8705a, 0xa86450, 0xc4806a], row: 0.3 }); }
