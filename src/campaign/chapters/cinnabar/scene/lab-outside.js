import { createNature } from '../../../../hd/nature/index.js';
import { createTerrain } from '../../../../hd/terrain.js';
import { createWater } from '../../../../hd/water.js';
import { makeField } from '../../../../hd/field.js';
import { QUALITY } from '../../../../hd/shared.js';
import { smooth, fbm, rng } from '../../../../core.js';
import { mix, curve } from '../../../../hd/town/kit.js';
import { bush, leaf, FLOWERS, PAL } from '../../../../hd/town/parts.js';
import { crate, barrel } from '../../../../hd/town/props.js';
import { GROUND } from '../../../../hd/rooms/cozy/room.js';

// A strip of volcanic island shore around the lab.

function palmTree(K, x, y, z, h) {
  const a = K.rnd(0, 6.28), lx = Math.cos(a) * h * 0.18, lz = Math.sin(a) * h * 0.18;
  const pts = curve([[x, y - 0.3, z], [x + lx * 0.2, y + h * 0.4, z + lz * 0.2], [x + lx * 0.6, y + h * 0.75, z + lz * 0.6], [x + lx, y + h, z + lz]], 10);
  K.mat(0xb08a64, 'wood'); K.tube(pts, (t) => h * (0.04 - 0.018 * t) * (1 + 0.1 * Math.sin(t * 40)), 7, { k: (t) => 0.7 + 0.3 * t });
  const [tx, ty, tz] = pts[10];
  K.mat(0x7a5a38, 'plain'); for (let i = 0; i < 3; i++) K.ball(tx + Math.cos(i * 2.1) * 0.2, ty - 0.25, tz + Math.sin(i * 2.1) * 0.2, 0.16, 0.18, 0.16, 6, 4);
  K.phase = K.R();
  const n = QUALITY.low ? 7 : 10;
  for (let i = 0; i < n; i++) {
    const up = i % 3 === 0, yaw = (i / n) * 6.283 + K.rnd(-0.2, 0.2);
    leaf(K, tx, ty, tz, yaw, h * K.rnd(0.45, 0.55), h * 0.16, up ? 0.8 : 0.45, 0.95, mix(PAL.leaf, PAL.leafLight, up ? 0.7 : K.rnd(0, 0.4)), 0.12);
  }
}

export function shore(R) {
  const { hw, hd, O } = R, rnd = rng(77), SIZE = 100, WY = GROUND - 1.0;
  const dist = (x, z) => Math.hypot(Math.max(Math.abs(x) - hw - 0.5, 0), Math.max(Math.abs(z) - hd - 0.5, 0));
  const edge = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - hw), Math.max(0, -z - hd) * 1.3) * 1.1 - Math.max(0, z - hd) * 0.5 + (fbm(x * 0.08, z * 0.08) - 0.5) * 5;
  const F = makeField({ x0: -SIZE / 2, z0: -SIZE / 2, w: SIZE, d: SIZE, step: 1, waterY: WY, biome: { rocky: 0.4 }, sample: (x, z, s) => {
    const d = dist(x, z), e = edge(x, z);
    s.h = GROUND - smooth(5, 11, e) * 1.3 - smooth(11, 25, e) * 4;
    s.sand = smooth(3.5, 6, e);
    const p = z > 0 ? 1 - smooth(1.1, 1.9, Math.abs(x - Math.sin((z - hd) * 0.15) * 2 * smooth(hd + 3, hd + 12, z))) : 0;
    s.path = Math.max(p, (1 - smooth(0.5, 1.5, d)) * 0.7);
    s.grass = (1 - smooth(0.3, 0.7, s.path)) * (1 - s.sand);
    s.ao = 0.6 + 0.4 * smooth(0, 3, d);
    if (d <= 0) { s.grass = 0; s.h = GROUND - 0.2; }
  } });
  R.add(createTerrain(F));
  const w = createWater(F, { extent: 1500, reflections: false });
  R.add(w.object); R.anim((dt, t, cam) => w.update(dt, t, cam));

  const items = [], nat = (kind, x, z, s, o = {}) => items.push({ kind, x, y: F.height(x, z), z, s, r: rnd() * 6.28, ...o });
  const q = Math.max(0.5, QUALITY.k);
  for (const s of [-1, 1]) {
    for (let x = 3.2; x < hw + 0.5; x += 1.5) bush(O, s * x, GROUND + 0.3, hd + 1.0, O.rnd(0.45, 0.6), { flowers: FLOWERS[(x | 0) % 2], nf: 8, n: 3, sx: 1.2 });
    for (let z = -hd; z < hd; z += 2.2) bush(O, s * (hw + 1.15), GROUND + 0.35, z + O.rnd(-0.3, 0.3), O.rnd(0.5, 0.7), { flowers: O.R() < 0.5 ? FLOWERS[0] : null, nf: 7, n: 3 });
    for (let i = 0; i < 12 * q; i++) nat(i % 3 ? 'flowers' : 'fern', s * (2.6 + rnd() * (hw + 2)), hd + 2.2 + rnd() * 6, 1.1 + rnd() * 0.5, { tint: i % 2 });
    for (const [ox, z, h] of [[3.6, -6, 6.5], [4.2, 0.5, 5.5], [3.4, 6, 6], [6, -12, 7]]) palmTree(O, s * (hw + ox), F.height(s * (hw + ox), z), z, h * (0.9 + rnd() * 0.2));
    for (let i = 0; i < 6; i++) nat(i % 3 ? 'rock' : 'boulder', s * (hw + 5 + rnd() * 4), -hd + rnd() * 22, 0.7 + rnd() * 0.8);
  }
  for (let i = 0; i < 5; i++) { const x = -8 + i * 4 + rnd(), z = -hd - 4 - rnd() * 2; palmTree(O, x, F.height(x, z), z, 7 + rnd() * 2); }
  O.push(hw + 2.2, GROUND, 3, 0.3); crate(O, 0.9); O.pop();
  O.push(hw + 2.4, GROUND, 4.1, 0); barrel(O); O.pop();
  const N = createNature(items, { F });
  N.object.traverse((m) => { if (m.isMesh) m.castShadow = false; });
  R.add(N.object); R.anim((dt, t, cam) => N.update(dt, t, cam));
}
