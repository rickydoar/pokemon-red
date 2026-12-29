import { C, CFX, FX, HP, TAU, seg, count, gold, chamferRect, curve, finial, lamp, nugget, ring } from './kit.js';
import { noise, fbm, smooth, lerp } from '../../../../core.js';
import { coneRoof, archWindow, roundWindow } from '../../../town/parts.js';
import { rowboat, barge, floatLamp, buoy, jetty, piling } from './boats.js';

/**
 * An islet rising out of the water. r is the shoreline radius.
 * Returns a sampler { y(x,z), at(a, f) } in world space.
 */
export function islet(B, K, cx, cz, r, h, { sx = 1, sz = 1, rocky = false, seed = 1, flat = 0 } = {}) {
  const wy = B.wy;
  const shape = (a) => 1 + 0.16 * Math.sin(a * 2 + seed) + 0.1 * Math.sin(a * 3 + seed * 2.3) + 0.05 * Math.sin(a * 5 + seed * 4.1);
  const prof = (f) => {
    if (f >= 1) return -Math.min(5, (f - 1) * (rocky ? 14 : 7));
    const e = 1 - f;
    return rocky ? h * smooth(0, 0.35, e) * (0.85 + 0.15 * e) : h * (0.25 * smooth(0, 0.3, e) + 0.75 * smooth(0.1, 0.9, e));
  };
  const bump = (x, z, f) => (fbm(x * 0.25 + seed, z * 0.25, 2) - 0.5) * (rocky ? 1.2 : 0.5) * smooth(1, 0.7, f) * (1 - flat * smooth(0.7, 0.4, f));
  const y = (x, z) => { const dx = (x - cx) / sx, dz = (z - cz) / sz, f = Math.hypot(dx, dz) / (r * shape(Math.atan2(dz, dx))); return wy + prof(f) + bump(x, z, f); };
  const at = (a, f) => { const k = r * shape(a) * f; return [cx + Math.cos(a) * k * sx, cz + Math.sin(a) * k * sz]; };
  const rings = [0.02, 0.2, 0.35, 0.5, 0.62, 0.72, 0.8, 0.87, 0.94, 1, 1.1, 1.3, 1.7];
  const n = seg(Math.round(20 + r * 2.5), 16), base = K.n;
  if (rocky) K.mat(0xa8a090, 'plain', CFX.rock); else K.mat(0xffffff, 'plain', CFX.ground);
  for (let j = 0; j < rings.length; j++) for (let i = 0; i <= n; i++) {
    const f = rings[j], [x, z] = at((i / n) * TAU, f), Y = y(x, z), e = 0.4;
    const nx = y(x - e, z) - y(x + e, z), nz = y(x, z - e) - y(x, z + e), ny = 2 * e, up = ny / Math.hypot(nx, ny, nz);
    const rel = Y - wy;
    const grass = rocky ? smooth(0.75, 0.95, up) * smooth(h * 0.5, h * 0.75, rel) : smooth(0.3, 0.6, rel) * smooth(0.95, 0.7, f);
    const wet = smooth(0.3, 0, rel);
    K.rawUV(K.v(x, Y, z, nx, ny, nz, 0, 0, rocky ? lerp(0.55, 1, smooth(-0.5, 1.5, rel)) : 1), grass, wet);
  }
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < n; i++) { const a = base + j * (n + 1) + i, b = a + n + 1; K.quad(a, a + 1, b + 1, b); }
  B.foam.add(cx, cz, (a) => at(a, 1), rocky ? 2.2 : 1.8, 40);
  B.take(cx, cz, r * Math.max(sx, sz) * 1.1);
  const I = {
    x: cx, z: cz, r, y, at,
    put(kind, a, f, s, o = {}) { const [x, z] = at(a, f); B.ctx.add(kind, x, z, s, { y: y(x, z) - 0.1, ...o }); },
    shore(nb, s = 1, kind = 'rock') { for (let i = 0; i < nb; i++) { const a = (i / nb) * TAU + B.D() * 0.5, [x, z] = at(a, 0.95 + B.D() * 0.15); B.ctx.add(kind, x, z, s * (0.7 + B.D() * 0.7), { y: wy - 0.5 * s }); } },
  };
  return I;
}

/** Round riverside pavilion. */
export function pavilion(K, r = 2.6, roof = C.roof, alt = C.roof2) {
  const n = 8;
  K.mat(C.base, 'masonry'); K.lathe(0, -1.5, 0, [[r + 0.8, 0, 0.7], [r + 0.7, 1.9]], 16);
  K.mat(C.marble, 'stone'); K.lathe(0, 0.4, 0, [[r + 0.7, 0], [r + 0.85, 0.1], [r + 0.85, 0.3], [0, 0.3]], 16);
  for (let i = 0; i < 3; i++) K.box(0, 0.55 - i * 0.25 - 0.3, r + 1.0 + i * 0.4, 1.8, 0.6, 0.5, { b: 0.04 });
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU, x = Math.sin(a) * r, z = Math.cos(a) * r;
    K.mat(C.marble, 'stone'); K.lathe(x, 0.7, z, [[0.26, 0], [0.26, 0.15], [0.17, 0.3], [0.14, 3.0], [0.24, 3.2], [0.26, 3.35]], 8);
    gold(K); ring(K, x, 3.75, z, 0.1, 0.2, 0.1, 8);
    if (i !== n - 1) {
      const b = ((i + 1.5) / n) * TAU, x2 = Math.sin(b) * r, z2 = Math.cos(b) * r;
      K.mat(C.ivory, 'stone'); K.beam([x, 1.6, z], [x2, 1.6, z2], 0.16, 0.12);
      for (let k = 1; k < 5; k++) K.box(lerp(x, x2, k / 5), 1.15, lerp(z, z2, k / 5), 0.1, 0.9, 0.1, { b: 0 });
    }
  }
  K.mat(C.ivory, 'stone'); ring(K, 0, 4.25, 0, r - 0.3, r + 0.35, 0.45, 16);
  K.mat(C.ivory2); K.lathe(0, 4.1, 0, [[0, 0, 0.7], [r, 0, 0.8]], 16);
  coneRoof(K, 0, 4.5, 0, r + 1.0, 3.6, { col: roof, alt, seg: 16, flare: 0.55, tw: 0.7, step: 0.55, lite: true, under: C.ivory2 });
  gold(K); ring(K, 0, 4.5, 0, r + 0.9, r + 1.1, 0.16, 20);
  finial(K, 0, 8.0, 0, 1.1);
  K.rod([0, 4.2, 0], [0, 3.6, 0], 0.03, 0.03, 4); lamp(K, 0, 3.2, 0, 1.6, { half: true });
}

/** Stone river lantern. */
export function stoneLantern(K, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(0xc4b8a4, 'stone');
  K.lathe(0, -0.3, 0, [[0.5, 0, 0.7], [0.5, 0.5], [0.3, 0.65], [0.2, 0.75], [0.18, 1.5], [0.42, 1.65], [0.42, 1.8], [0, 1.8]], 6, { crease: 0.5 });
  K.mat(0xffb45a, 'plain', FX.glow); K.cyl(0, 1.5, 0, 0.24, 0.24, 0.45, 6, { top: false });
  K.mat(0xc4b8a4, 'stone');
  for (let i = 0; i < 6; i += 1) if (i % 1 === 0) K.box(Math.cos((i / 6) * TAU) * 0.28, 1.72, Math.sin((i / 6) * TAU) * 0.28, 0.08, 0.45, 0.08, { b: 0 });
  K.lathe(0, 1.92, 0, [[0, 0], [0.62, 0.02], [0.66, 0.1], [0.3, 0.28], [0.1, 0.45], [0.16, 0.55], [0, 0.75]], 6);
  K.pop();
}

/** Find the z of the shoreline at x, searching from the river center outward. */
export function shoreZ(B, x, dir, z0 = -270) {
  for (let d = 0; d < 45; d += 0.5) if (B.h(x, z0 + dir * d) > B.wy) return z0 + dir * d;
  return z0 + dir * 20;
}

export function buildRiver(B, fleet) {
  const { ctx, G, D } = B, F = G.FALLS.nugget, wy = B.wy, N = G.NUGGET;
  const add = (k, x, z, s, o) => ctx.add(k, x, z, s, o);

  // ---- around the falls ----
  const hwF = F.width / 2;
  for (const s of [-1, 1]) {
    // boulders heaped at the foot of the cliff beside the plunge
    for (let i = 0; i < 9; i++) {
      const c = hwF + 2.5 + i * 1.9 + D(), a = 1 + D() * 5 + i * 0.9, x = F.x + a, z = F.z + s * c;
      if (z > -247) continue;
      const sc = 1.3 + D() * 1.3 - i * 0.06;
      add('boulder', x, z, sc, { y: Math.max(Math.min(B.h(x, z), 1.5), wy - 1.2) - 0.4 });
    }
    // shoulders framing the lip
    for (let i = 0; i < 4; i++) { const x = F.x - 3 - i * 3.5, z = F.z + s * (hwF + 4 + D() * 2); add('boulder', x, z, 1.6 + D(), { y: B.h(x, z) - 0.8 }); }
    // rocks in the pool
    for (const [a, c, sc] of [[9, 11, 1.5], [13, 13, 1.0], [7, 9.5, 0.9]]) add('boulder', F.x + a, F.z + s * c, sc, { y: wy - 0.9 });
    // willows and pines crowning the banks
    add('pine', F.x - 6, F.z + s * 17, 1.5, { space: 3 });
    add('pine', F.x - 11, F.z + s * 22, 1.8, { space: 3 });
  }
  // foam where the piers stand
  for (const e of [-1, 1]) for (const s of [-1, 1]) B.foam.ellipse(N.x + s * 5.75, -270 + e * 9, 2.0, 1.6, 1.2);

  B.chunk((K, at) => {
    // upstream: a blossom islet off to the north side so the falls stay in view
    const a = islet(B, K, 262, -279.5, 5.2, 1.5, { sx: 1.35, sz: 0.85, seed: 2 });
    a.put('blossom', 2.6, 0.25, 1.05); a.put('bush', 0.3, 0.45, 1.0); a.put('bush', 4.2, 0.5, 0.8);
    a.put('flowers', 1.2, 0.4, 1.2, { tint: 2 }); a.put('flowers', 5.5, 0.35, 1.1, { tint: 0 });
    a.shore(7, 1.2);
    { const [x, z] = a.at(0.2, 0.55); at(x, z, 0.3, (k) => stoneLantern(k, 1.3), a.y(x, z)); }
    const b = islet(B, K, 247, -261.5, 3.4, 2.4, { rocky: true, seed: 5, sx: 1.2 });
    b.put('pine', 0, 0.1, 0.75); b.put('bush', 2, 0.4, 0.9); b.shore(5, 0.9, 'boulder');
    const c = islet(B, K, 274, -259, 2.4, 0.9, { seed: 8 });
    c.put('reeds', 1, 0.3, 1.4); c.put('reeds', 3, 0.4, 1.2); c.put('reeds', 5, 0.2, 1.3); c.shore(3, 0.9);
    { const [x, z] = c.at(0, 0.1); at(x, z, 0, (k) => stoneLantern(k, 1.1), c.y(x, z)); }

    // downstream: pavilion island
    const d = islet(B, K, 334, -262, 8, 2.0, { sx: 1.25, sz: 0.95, seed: 3, flat: 1 });
    at(334, -262, -2.0, (k) => pavilion(k), d.y(334, -262) - 0.2);
    d.put('blossom', 0.6, 0.62, 0.95); d.put('willow', -0.9, 0.62, 0.9);
    for (let i = 0; i < 7; i++) d.put(i % 2 ? 'bush' : 'flowers', i * 0.9 + 0.2, 0.62, 1.0, i % 2 ? {} : { tint: i % 4 });
    d.shore(10, 1.3);
    const e = islet(B, K, 356, -276, 4.5, 1.4, { sx: 1.4, seed: 11 });
    e.put('willow', 0, 0.15, 1.0); e.put('bush', 3, 0.5, 1.1); e.put('reeds', 1.5, 0.85, 1.3); e.put('reeds', 4.5, 0.85, 1.2); e.shore(5, 1.1);

    // jetties
    const j1 = jetty(B, K, 312, shoreZ(B, 312, -1) - 2.5, 0, 11);
    { const [x, z] = j1(2.6, 8); fleet.moor(x, z, 0.08, (k) => rowboat(k, 0x2f62b8)); }
    // old mooring posts
    for (const [x, z] of [[281, -281], [282.2, -281.6], [303, -258], [322, -280]]) piling(K, x, z, -4, wy + 1.1 + D() * 0.5, 0.2, wy);
  }, { far: 380 });

  fleet.moor(276, -270, 1.2, (k, w) => barge(k, w, 0xd8483a, 0x2f62b8), { r: 5 });
  fleet.moor(311, -266, -1.9, (k, w) => barge(k, w, 0x2f8ad0, 0xb8402e), { r: 5 });
  fleet.moor(252, -270, 2.2, (k) => rowboat(k, 0xe8a030), { r: 3 });
  fleet.moor(266, -264, 0.6, (k) => rowboat(k, 0xd8483a), { r: 3 });
  fleet.moor(320, -256.5, 1.4, (k) => rowboat(k, 0x3a9a6a, 0xf6e6c0), { r: 3 });
  fleet.moor(345, -281, 1.7, (k) => rowboat(k, 0x8a5ac0), { r: 3 });
  for (let i = 0; i < count(14); i++) {
    const x = (i % 2 ? 300 : 284) + (i % 2 ? 1 : -1) * D() * 5, z = -282 + D() * 24;
    if (Math.abs(z + 270) > 7 && Math.abs(z + 270) < 11.5) continue;
    fleet.moor(x, z, D() * 3, floatLamp, { amp: 0.04, lift: 0, r: 0.5 });
  }
  for (const [x, z, c] of [[366, -262, 0xe8503a], [372, -276, 0xf2b83a]]) fleet.moor(x, z, 0, (k) => buoy(k, c), { amp: 0.1, r: 1 });

  // ---- banks ----
  for (let x = 226; x < 380; x += 1.6 / Math.max(0.6, Math.min(1.2, 1))) for (const dir of [-1, 1]) {
    const px = x + D() * 1.5, sz = shoreZ(B, px, dir), clumpN = noise(px * 0.08, dir * 7.3);
    if (Math.abs(px - N.x) < 11) continue;
    const r = D();
    if (clumpN > 0.55 && r < 0.75) { const z = sz - dir * (D() * 1.6); if (ctx.free(px, z, 0.4)) add('reeds', px, z, 0.9 + D() * 0.7, { y: Math.max(B.h(px, z), wy - 0.5) }); }
    else if (r < 0.16) { const z = sz + dir * (D() * 2 - 0.5); if (ctx.free(px, z, 0.6) && ctx.owns(px, z)) add('rock', px, z, 0.6 + D() * 0.9, { space: 0.6 }); }
    if (clumpN < 0.4 && px < 350 && D() < 0.5) { const z = sz - dir * (2 + D() * 3.5); if (ctx.free(px, z, 0.8) && B.h(px, z) < wy - 0.3) add('lily', px, z, 0.9 + D() * 0.8, { y: wy }); }
  }
  // willows leaning over the water
  for (const [x, dir, k, s] of [[236, -1, 'willow', 1.2], [250, -1, 'willow', 1.1], [266, -1, 'blossom', 1.1], [276, -1, 'willow', 1.0], [326, -1, 'willow', 1.0]]) {
    const z = shoreZ(B, x, dir) + dir * 5;
    if (ctx.owns(x, z) && ctx.free(x, z, 2) && B.h(x, z) < 6) add(k, x, z, s, { space: 3 });
  }
}
