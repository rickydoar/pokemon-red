import { CFX, TAU, seg, count, face } from './kit.js';
import { noise, fbm, smooth } from '../../../../core.js';
import { rowboat, floatLamp, buoy, jetty, piling } from './boats.js';
import { pavilion, pagoda, festivalBoat } from './works.js';

/**
 * An islet rising out of the water. r is the shoreline radius.
 * Returns a sampler { y(x,z), at(a, f) } in world space.
 */
export function islet(B, K, cx, cz, r, h, { sx = 1, sz = 1, seed = 1, flat = 0 } = {}) {
  const wy = B.wy;
  const shape = (a) => 1 + 0.16 * Math.sin(a * 2 + seed) + 0.1 * Math.sin(a * 3 + seed * 2.3) + 0.05 * Math.sin(a * 5 + seed * 4.1);
  const prof = (f) => {
    if (f >= 1) return -Math.min(5, (f - 1) * 7);
    const e = 1 - f;
    return h * (0.2 * smooth(0, 0.3, e) + 0.8 * smooth(0.15, 0.85 - flat * 0.3, e));
  };
  const bump = (x, z, f) => (fbm(x * 0.25 + seed, z * 0.25, 2) - 0.5) * 0.6 * smooth(1, 0.7, f) * (1 - flat * smooth(0.7, 0.4, f));
  const y = (x, z) => { const dx = (x - cx) / sx, dz = (z - cz) / sz, f = Math.hypot(dx, dz) / (r * shape(Math.atan2(dz, dx))); return wy + prof(f) + bump(x, z, f); };
  const at = (a, f) => { const k = r * shape(a) * f; return [cx + Math.cos(a) * k * sx, cz + Math.sin(a) * k * sz]; };
  const rings = [0.02, 0.2, 0.35, 0.5, 0.62, 0.72, 0.8, 0.87, 0.94, 1, 1.1, 1.3, 1.7];
  const n = seg(Math.round(20 + r * 2.5), 16), base = K.n;
  K.mat(0xffffff, 'plain', CFX.ground);
  for (let j = 0; j < rings.length; j++) for (let i = 0; i <= n; i++) {
    const f = rings[j], [x, z] = at((i / n) * TAU, f), Y = y(x, z), e = 0.4;
    const rel = Y - wy;
    const grass = smooth(0.2, 0.45, rel) * smooth(0.95, 0.78, f);
    K.rawUV(K.v(x, Y, z, y(x - e, z) - y(x + e, z), 2 * e, y(x, z - e) - y(x, z + e)), grass, smooth(0.3, 0, rel));
  }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i, b = a + n + 1; K.quad(a, a + 1, b + 1, b); }
  B.foam.add(cx, cz, (a) => at(a, 1), 2.2, 40, 0.8);
  B.take(cx, cz, r * Math.max(sx, sz) * 1.1);
  return {
    x: cx, z: cz, r, y, at,
    put(kind, a, f, s, o = {}) { const [x, z] = at(a, f); B.ctx.add(kind, x, z, s, { y: y(x, z) - 0.1, ...o }); },
    /** Clusters of shore stones. */
    shore(nb, s = 1) {
      for (let i = 0; i < nb; i++) {
        const a0 = (i / nb) * TAU + B.D() * 0.8;
        for (let k = 0; k < 3; k++) {
          const [x, z] = at(a0 + (k - 1) * (0.9 / r) * s, 0.9 + B.D() * 0.2), q = s * (k === 1 ? 0.9 : 0.5) * (0.8 + B.D() * 0.4);
          B.rocks.block(x, z, wy - q * 0.8, wy + q * 0.9, q, { tilt: 0.25, moss: 0.4, sx: 1.2 });
        }
      }
    },
  };
}

/** Rocky islet built from chiseled columns. */
export function crag(B, x, z, r, h, o = {}) {
  const top = B.rocks.stack(x, z, r, h, o);
  const sx = o.sx || 1, sz = o.sz || 1;
  B.foam.ellipse(x, z, r * 1.05 * sx, r * 1.05 * sz, 2.4, 0, 1.1);
  B.take(x, z, r * 1.3);
  return { top, put: (kind, dx, dz, s, opt = {}) => B.ctx.add(kind, x + dx, z + dz, s, { y: top - r * 0.25, ...opt }) };
}

/** Find the z of the shoreline at x, searching from the river center outward. */
export function shoreZ(B, x, dir, z0 = -270) {
  for (let d = 0; d < 45; d += 0.5) if (B.h(x, z0 + dir * d) > B.wy) return z0 + dir * d;
  return z0 + dir * 20;
}

function fallsScenery(B) {
  const { ctx, G, D, wy, rocks } = B, F = G.FALLS.nugget, hw = F.width / 2;
  const add = (k, x, z, s, o) => ctx.add(k, x, z, s, o);
  const P = (a, c) => [F.x + F.dx * a - F.dz * c, F.z + F.dz * a + F.dx * c];
  // where the cliff face stands at a given offset
  const faceA = (c) => { for (let a = -8; a < 20; a += 0.5) if (B.h(...P(a, c)) < F.top * 0.5) return a; return 0; };
  for (const s of [-1, 1]) {
    // buttresses stepping down beside the plunge: [across, out, radius, height, tree]
    const steps = s < 0
      ? [[hw + 5, 0, 4.5, 15, 'pine'], [hw + 5.5, 4.5, 3.6, 7, 'bush'], [hw + 7, 8.5, 2.8, 2.6], [hw + 11, 1, 5, 11, 'blossom'], [hw + 12.5, 6, 3.6, 4.5, 'bush'], [hw + 17, 2, 4.5, 7], [hw + 16, 9, 2.4, 1.8]]
      : [[hw + 5.2, 0.5, 4.6, 12, 'blossom'], [hw + 6, 5, 3.4, 5.5, 'bush'], [hw + 8, 9, 2.6, 2.2], [hw + 12, 1.5, 5, 14, 'pine'], [hw + 13.5, 6.5, 3.4, 5], [hw + 17.5, 4, 3.5, 6, 'bush']];
    for (const [c, a, r, h, tree] of steps) {
      const cc = s * c, [x, z] = P(Math.max(0, faceA(cc)) + a + 2, cc);
      if (z > -249) continue;
      const top = rocks.block(x, z, wy - 3, wy + h * 1.1, r * 1.1, { kind: h > 9 ? 'tall' : h > 4 ? 'round' : 'slab', moss: 0.45, tilt: 0.08 });
      if (h > 4) rocks.block(x + r * 0.7, z + s * r * 0.5, wy - 2, wy + h * 0.45, r * 0.6, { moss: 0.42, tilt: 0.15 });
      if (tree) add(tree, x - r * 0.1, z, tree === 'bush' ? 1.8 : tree === 'pine' ? 1.0 : 0.85, { y: top - r * 0.3 });
      if (h < 4) B.foam.ellipse(x, z, r, r, 2, 0, 1.1);
    }
    // shoulders framing the lip
    for (let i = 0; i < 2; i++) {
      const [x, z] = P(-1.5 - i * 3, s * (hw + 4 + i * 3)), g = Math.min(B.h(x, z), F.top + 6);
      rocks.block(x, z, g - 3, g + 1.8 + D() * 2.5, 2.6 + D(), { moss: 0.45, tilt: 0.15, ground: g });
    }
    // rocks breaking the pool
    for (const [a, c, r, h] of s < 0 ? [[14, 12, 2.4, 2.4], [16.5, 14, 1.4, 1.1], [11, 10.5, 1.3, 1.2]] : [[13, 12.5, 2.0, 1.8], [18, 11, 1.5, 1.3], [19.5, 12.5, 0.9, 0.7]]) {
      const [x, z] = P(a, s * c);
      rocks.block(x, z, wy - 2, wy + h, r, { moss: 0.42, tilt: 0.2 });
      B.foam.ellipse(x, z, r, r, 1.8, 0, 1.1);
    }
    // trees crowning the cliff
    for (const [k, a, c, sc] of [['pine', -5, 17, 1.5], ['blossom', -4, 23, 1.3], ['pine', -6, 28, 1.6]]) { const [x, z] = P(a, s * c); if (B.h(x, z) < F.top + 14) add(k, x, z, sc, { space: 3 }); }
  }
}

export function buildRiver(B, fleet) {
  const { ctx, G, D } = B, wy = B.wy, N = G.NUGGET;
  const add = (k, x, z, s, o) => ctx.add(k, x, z, s, o);
  fallsScenery(B);

  B.chunk((K) => {
    const lantern = (I, a, f, s) => { const [x, z] = I.at(a, f); B.works.lantern(x, I.y(x, z) - 0.05, z, s * 0.85); };
    // upstream: islets to either side so the falls stay in view
    const a = islet(B, K, 263, -281, 5.4, 1.7, { sx: 1.4, sz: 0.85, seed: 2 });
    a.put('blossom', 2.8, 0.3, 1.1); a.put('bush', 0.4, 0.5, 1.0); a.put('bush', 4.2, 0.5, 0.9); a.put('bush', 3.6, 0.6, 0.8);
    a.put('flowers', 1.2, 0.45, 1.3, { tint: 2 }); a.put('flowers', 5.6, 0.4, 1.2, { tint: 0 }); a.put('flowers', 2, 0.55, 1.2, { tint: 7 });
    a.put('reeds', 1.6, 0.95, 1.3); a.put('reeds', 1.9, 1.0, 1.1);
    a.shore(4, 1.1); lantern(a, 0.9, 0.6, 1.3);
    const b = crag(B, 246, -260.5, 3.8, 3.6, { n: 6, sx: 1.2 });
    b.put('pine', 0, 0, 0.7); b.put('bush', 1, 0.6, 1.1); b.put('bush', -1, -0.5, 1.0);
    crag(B, 240, -283.5, 2.4, 2.4, { n: 5 }).put('bush', 0, 0, 1.3);
    const c = islet(B, K, 270, -258.5, 3.0, 1.1, { seed: 8, sx: 1.3 });
    for (let i = 0; i < 5; i++) c.put('reeds', i * 1.3, 0.7 + (i % 2) * 0.25, 1.2 + (i % 3) * 0.2);
    c.put('bush', 3, 0.3, 0.9); c.shore(2, 0.8); lantern(c, 0, 0.15, 1.2);

    // downstream: pavilion island
    const d = islet(B, K, 340, -262, 8.5, 2.1, { sx: 1.3, sz: 0.95, seed: 3, flat: 1 });
    const pr = face(339, -262, 300, -270);
    B.works.at(339, d.y(339, -262) - 0.3, -262, pr, pavilion, 0.85);
    d.put('blossom', 0.7, 0.6, 1.05); d.put('blossom', -0.7, 0.62, 0.9); d.put('blossom', 0.0, 0.75, 0.7);
    for (let i = 0; i < 12; i++) { const an = i * 0.52 + 0.2; if (Math.abs(Math.atan2(Math.sin(an + 2.9), Math.cos(an + 2.9))) < 0.35) continue; d.put(i % 2 ? 'bush' : 'flowers', an, 0.62, 1.0 + (i % 3) * 0.15, i % 2 ? {} : { tint: [2, 3, 1, 0][(i / 2) % 4] }); }
    d.shore(6, 1.2);
    lantern(d, -2.9 + 0.4, 0.72, 1.1); lantern(d, -2.9 - 0.4, 0.72, 1.1);
    { // landing stage facing the bridge
      const [x, z] = d.at(-2.9, 0.8), j = jetty(B, K, x, z, pr, 6, 0.0);
      const [bx, bz] = j(2.7, 4.5); fleet.moor(bx, bz, pr + 0.1, (k) => rowboat(k, 0xd8483a));
    }
    const e = islet(B, K, 362, -278, 4.8, 1.5, { sx: 1.4, seed: 11 });
    e.put('willow', 0, 0.15, 1.05); e.put('bush', 3, 0.5, 1.1); e.put('bush', 1.2, 0.5, 0.9); e.put('flowers', 4.5, 0.5, 1.3, { tint: 1 });
    for (let i = 0; i < 4; i++) e.put('reeds', 2 + i * 0.3, 0.95, 1.3);
    e.shore(3, 1.1);
    crag(B, 368, -254, 3, 3.5, { n: 6 }).put('pine', 0, 0, 0.8);

    // jetty on the cape shore
    const j1 = jetty(B, K, 309, shoreZ(B, 309, -1) - 2.5, 0, 11);
    { const [x, z] = j1(2.6, 8); fleet.moor(x, z, 0.08, (k) => rowboat(k, 0x2f62b8)); }
    for (const [x, z] of [[281, -282], [282.2, -282.6], [303, -257], [304, -256.2]]) piling(K, x, z, -4, wy + 1.1 + D() * 0.5, 0.2, wy);
  }, { far: 380 });

  fleet.moor(250, -276.5, 1.35, (k) => festivalBoat(k, 0), { r: 5 });
  fleet.moor(330, -279, -1.2, (k) => festivalBoat(k, 2), { r: 5 });
  fleet.cruise(311, -267, 5, 6, 1.0, 1, (k) => festivalBoat(k, 1));
  fleet.moor(254, -264, 2.2, (k) => rowboat(k, 0xe8a030));
  fleet.moor(278, -262, 0.6, (k) => rowboat(k, 0xd8483a));
  fleet.moor(322, -257, 1.4, (k) => rowboat(k, 0x3a9a6a, 0xf6e6c0));
  fleet.moor(348, -281, 1.7, (k) => rowboat(k, 0x8a5ac0));
  // drifting lanterns
  for (let i = 0; i < count(16); i++) {
    const side = i % 2 ? 1 : -1, x = N.x + side * (9 + D() * 7), z = -283 + D() * 26;
    if (ctx.free(x, z, 0.5)) fleet.moor(x, z, D() * 3, floatLamp, { amp: 0.04, lift: 0, r: 0.5 });
  }
  for (const [x, z, c] of [[372, -266, 0xe8503a], [376, -280, 0xf2b83a]]) fleet.moor(x, z, 0, (k) => buoy(k, c), { amp: 0.1, r: 1 });

  // a pagoda on the hill above the river, as in the arena
  { const x = 262, z = -322; B.works.at(x, B.h(x, z) - 0.5, z, face(x, z, 292, -270), (k) => pagoda(k, 5), 0.8); B.take(x, z, 10); }

  // ---- banks ----
  for (let x = 228; x < 380; x += 1.5) for (const dir of [-1, 1]) {
    const px = x + D() * 1.5, sz = shoreZ(B, px, dir), cl = noise(px * 0.08, dir * 7.3);
    if (Math.abs(px - N.x) < 11) continue;
    const r = D();
    if (cl > 0.52 && r < 0.8) { const z = sz - dir * (D() * 1.8); if (ctx.free(px, z, 0.4)) add('reeds', px, z, 0.9 + D() * 0.8, { y: Math.max(B.h(px, z), wy - 0.5) }); }
    else if (r < 0.16) { const z = sz + dir * (D() * 2 - 0.5); if (ctx.free(px, z, 0.6) && ctx.owns(px, z)) add('rock', px, z, 0.6 + D() * 0.9, { space: 0.6 }); }
    if (cl < 0.45 && px < 350 && D() < 0.6) { const z = sz - dir * (2 + D() * 4); if (ctx.free(px, z, 0.8) && B.h(px, z) < wy - 0.3) add('lily', px, z, 1 + D() * 0.9, { y: wy }); }
  }
  for (const [x, k, s] of [[238, 'blossom', 1.4], [248, 'blossom', 1.3], [258, 'willow', 1.2], [268, 'blossom', 1.3], [277, 'blossom', 1.1], [326, 'blossom', 1.1]]) {
    const z = shoreZ(B, x, -1) - 5;
    if (ctx.owns(x, z) && ctx.free(x, z, 2) && B.h(x, z) < 6) add(k, x, z, s, { space: 3 });
  }
}
