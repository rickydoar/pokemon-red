import { QUALITY } from '../../../shared.js';
import { rng, smooth } from '../../../../core.js';
import { crystals } from './cave.js';

const A = 0xa59e9e, B = 0x9c98a4, C2 = 0xaea296;

export function buildMountain(W) {
  const { G, F, ctx } = W, R = rng(808), rnd = (a, b) => a + (b - a) * R();
  const M = G.MOON, cv = G.CAVES.west;
  const big = W.rocks(81, { big: 1 }), near = W.rocks(82, { big: 0.4 });
  const col = () => [A, B, C2][Math.floor(R() * 3)];
  const perches = [];
  // x on the west slope where the terrain first reaches height h
  const slopeX = (z, h) => { for (let x = 110; x < M.x + 4; x += 1) if (F.height(x, z) > h) return x; return null; };
  const safe = (x, z, r) => G.edgeDist(x, z) > r + 1.5 && x < 186;

  /** Tall buttress rooted below the slope. */
  const tower = (g, x, z, r, top, o = {}) => {
    const base = Math.min(W.low(x, z, r), F.height(x - r, z)) - 2;
    if (top - base < 4) return null;
    const t = g.crag(x, base, z, r, top - base, { col: col(), taper: 0.62, tiers: Math.min(5, Math.max(2, Math.round((top - base) / 12))), lean: [r * 0.5, rnd(-0.3, 0.3) * r], turf: 0.55, sink: 4, aoH: 10, bevel: 0.14, ...o });
    ctx.take(x, z, r * 0.9);
    return t;
  };

  // Crown: a cluster of peaks rising from the plateau.
  const crown = [[178, -222, 13, 150], [180, -196, 11, 136], [176, -250, 12, 140], [181, -172, 10, 126], [172, -274, 11, 118], [170, -208, 8, 128], [170, -236, 8, 132], [176, -150, 9, 100], [168, -296, 10, 88]];
  for (const [x, z, r, top] of crown) {
    const base = W.low(x, z, r) - 12;
    big.crag(x, base, z, r, top - base, { col: col(), taper: 0.22, tiers: 4, lean: [rnd(-3, 3), rnd(-4, 4)], turf: 0.15, tilt: 0.5, cap: 0.8, sides: 7, ledge: 0.14, sink: 6, aoH: 14, rough: 0.28 });
    for (let i = 0; i < 3; i++) { const a = rnd(1.8, 4.5), d = r * 0.9, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, b2 = W.low(px, pz, r * 0.5) - 10; big.crag(px, b2, pz, r * 0.55, (top - base) * rnd(0.55, 0.8), { col: col(), taper: 0.3, tiers: 3, turf: 0.3, tilt: 0.4, cap: 0.6, sink: 5, aoH: 12 }); }
  }

  // Stepped buttresses climbing the west face.
  const rows = [[14, 5, 12, 11], [34, 7, 16, 15], [58, 8, 18, 18], [82, 9, 18, 22]];
  rows.forEach(([h, r, up, gap], ri) => {
    for (let z = -300 + rnd(0, gap); z < -135; z += gap * rnd(0.8, 1.3)) {
      const x = slopeX(z, h); if (x === null) continue;
      const rr = r * rnd(0.8, 1.25), px = x - rr * 0.2;
      if (Math.abs(z - cv.z) < 16 + rr && ri < 2) continue;
      if (!safe(px, z, rr)) continue;
      const t = tower(ri === 0 ? near : big, px, z, rr, h + up * rnd(0.6, 1.4), { taper: rnd(0.55, 0.8), sx: 1.1, sz: rnd(0.8, 1.2) });
      if (t && ri < 2 && R() < 0.6) perches.push(t);
      if (R() < 0.7) { const z2 = z + rr * 1.1 * (R() < 0.5 ? -1 : 1), x2 = px - rr * 0.7; if (safe(x2, z2, rr * 0.6)) tower(ri === 0 ? near : big, x2, z2, rr * 0.6, h + up * rnd(0.1, 0.5), { taper: 0.7 }); }
    }
  });

  // Free-standing needles flanking the approach.
  const needles = [[150, -236, 5, 34], [140, -244, 4, 26], [146, -168, 5, 30], [136, -160, 4, 22], [128, -250, 5, 30], [156, -160, 6, 40], [122, -262, 6, 34]];
  for (const [x, z, r, h] of needles) {
    if (!safe(x, z, r)) continue;
    const g0 = F.height(x, z);
    tower(big, x, z, r, g0 + h, { taper: 0.45, tilt: 0.35, cap: 0.4, lean: [rnd(-2, 2), rnd(-2, 2)], turf: 0.4 });
    const t = tower(near, x - r * 1.1, z + r * 0.6, r * 0.7, g0 + h * 0.4, { taper: 0.8, turf: 0.7 });
    if (t) perches.push(t);
    tower(near, x - r * 0.4, z - r * 1.3, r * 0.6, g0 + h * 0.25, { taper: 0.8, turf: 0.7 });
  }

  // A great natural arch on the northern shoulder.
  {
    const ax = 140, az = -262, g0 = F.height(ax, az);
    if (safe(ax, az, 8)) {
      tower(big, ax, az - 9, 5, g0 + 26, { taper: 0.8, lean: [0, 2] });
      tower(big, ax + 2, az + 9, 5, g0 + 24, { taper: 0.8, lean: [0, -2] });
      for (let i = 0; i <= 8; i++) { const t = i / 8, a = t * Math.PI; big.chunk(ax + 1 + (t - 0.5) * 2, g0 + 20 + Math.sin(a) * 7, az - Math.cos(a) * 9.5, 4, 3.6 + Math.abs(t - 0.5) * 3, 3.4, { col: A, turf: 0.6 }); }
    }
  }

  // Talus along the foot.
  const nT = Math.round(40 * Math.max(0.6, QUALITY.k));
  for (let i = 0; i < nT; i++) {
    const z = rnd(-270, -150), x = slopeX(z, rnd(1.5, 6)); if (x === null || Math.abs(z - cv.z) < 20) continue;
    const r = rnd(1.5, 4); if (!safe(x, z, r)) continue;
    near.chunk(x, F.height(x, z), z, r * 1.2, r, r, { col: col(), turf: 0.5 });
  }

  W.add(big.mesh({ cast: false, receive: false, name: 'pewter-moon' }));
  W.add(near.mesh({ cast: false, name: 'pewter-moon-foot' }), 400);
  for (const [x, y, z] of perches) ctx.add(R() < 0.6 ? 'pine' : R() < 0.5 ? 'maple' : 'autumn', x, z, rnd(0.8, 1.3), { y: y - 0.5 });

  // Veins of moon crystal high on the face.
  W.site.chunk(0, 0, 0, 0, (C) => {
    for (const [z, h, s] of [[-228, 30, 5], [-176, 26, 4.5], [-205, 52, 6], [-250, 55, 6], [-190, 75, 6]]) {
      const x = slopeX(z, h); if (x === null) continue;
      crystals(C.K, x - 1, h - 2, z, s, 6, [0, 0.7]);
      W.glows.push({ x: x - 4, y: h + 2, z, r: s * 2, c: [0.08, 0.16, 0.45], motes: 0 });
    }
  }, 500);

  // Cloud banks around the shoulders.
  for (let i = 0; i < 14; i++) { const z = -300 + i * 12 + rnd(-4, 4), y = 62 + rnd(-10, 25) + smooth(-150, -220, z) * 8; W.mist.push({ x: 150 + rnd(-6, 10), y, z, r: rnd(12, 20), a: 0.4 }); }
}
