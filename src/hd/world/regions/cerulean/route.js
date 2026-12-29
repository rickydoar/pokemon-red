import { lerp, smooth, clamp } from '../../../../core.js';
import { FX, chamferRect, curve } from '../../../town/kit.js';
import { bush, lantern, coneRoof, tuft, flower } from '../../../town/parts.js';
import { routeLantern, signpost, bench, railFence } from '../../../town/props.js';
import { C, BLOOM, TAU, HP, QK, face, banner, drop, finial, globe, urn, pennants, lanternString } from './common.js';
import { canal, footbridge } from './canals.js';

const PTS = [[207, -227], [218, -225], [245, -218], [265, -212], [282, -208]];
/** Point on Route 4: s meters from the cave, o meters to the south. */
export function rp(s, o = 0) {
  for (let i = 0; i < PTS.length - 1; i++) {
    const [a, b] = [PTS[i], PTS[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (s <= l || i === PTS.length - 2) { const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; return [a[0] + dx * s - dz * o, a[1] + dz * s + dx * o, Math.atan2(dx, dz)]; }
    s -= l;
  }
}
const xz = (s, o) => rp(s, o).slice(0, 2);

/** Stone lantern of the mountain road. */
function stoneLantern(K) {
  K.mat(0xb8b0a4, 'stone');
  K.lathe(0, -0.3, 0, [[0.4, 0, 0.8], [0.36, 0.5], [0.18, 0.6], [0.15, 1.3], [0.36, 1.42], [0.36, 1.52], [0, 1.52]], 6);
  for (let i = 0; i < 4; i++) { const a = i * HP + 0.78; K.box(Math.cos(a) * 0.22, 1.42, Math.sin(a) * 0.22, 0.08, 0.4, 0.08, { b: 0 }); }
  K.mat(C.glow, 'plain', FX.glow); K.cyl(0, 1.24, 0, 0.15, 0.15, 0.36, 6);
  K.mat(0xa8a298, 'stone'); K.lathe(0, 1.6, 0, [[0, 0], [0.5, 0.02], [0.52, 0.1], [0.25, 0.25], [0.1, 0.4], [0.13, 0.48], [0, 0.62]], 6);
}

/** One raised pool of the cascade. */
function pool(X, Cc, x, z, r, y, ry) {
  const { K } = Cc, Rk = X.rocks;
  K.mat(0x8e867c, 'masonry'); K.lathe(x, y - 4, z, [[r + 0.5, 0, 0.7], [r + 0.45, 4.15], [r, 4.15], [r, 3.7, 0.6]], 20);
  const n = Math.round(r * 4.2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, dx = Math.cos(a), dz = Math.sin(a);
    const rel = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - ry), Math.cos(Math.atan2(dx, dz) - ry)));
    if (rel < 0.45) continue; // outlet
    const g = X.h(x + dx * (r + 0.4), z + dz * (r + 0.4)), hgt = Math.max(0.6, (y - g) / 2 + 0.4);
    Rk.add(x + dx * (r + 0.45), y + 0.3 - hgt * 0.85 + K.rnd(-0.08, 0.12), z + dz * (r + 0.45), 1.0, hgt, 0.7, { ry: Math.atan2(dx, dz), moss: 0.7 });
  }
  X.water.disc(x, y, z, r + 0.05, { seg: 24, rings: 5, speed: 0.6, petals: 0.3, depth: 0.7 });
  if (X.G.edgeDist(x, z) < r + 2) X.area.circ(x, z, r + 0.9);
  X.take(x, z, r + 1.5); Cc.mow(x, z, r + 0.5, r + 0.5);
}

function cityGate(X) {
  const [x, z, ry] = rp(55.5);
  X.site.chunk(x, X.h(x, z), z, ry, (Cc) => {
    const { K, W } = Cc, px = 4.3;
    for (const s of [-1, 1]) {
      const cx = s * px;
      K.mat(C.stone, 'masonry'); K.box(cx, 0.5, 0, 1.5, 1.8, 1.5, { b: 0.08, ao: 0.2 });
      K.mat(C.marble, 'stone'); K.box(cx, 1.48, 0, 1.7, 0.2, 1.7, { b: 0.05 });
      K.mat(C.marble, 'plaster'); K.box(cx, 3.9, 0, 1.05, 4.8, 1.05, { b: 0.08, ao: 0.12 });
      K.mat(C.blue, 'plain', FX.gloss); for (const y of [2.0, 5.6]) K.box(cx, y, 0, 1.12, 0.3, 1.12, { b: 0.03 });
      K.mat(C.marble2, 'stone'); K.box(cx, 6.4, 0, 1.5, 0.35, 1.5, { b: 0.06 });
      coneRoof(K, cx, 6.65, 0, 1.25, 1.8, { seg: 4, flat: true, a0: Math.PI / 4, col: C.blue, alt: 0x4a9ad8, tw: 0.5, step: 0.4 });
      for (const f of [-1, 1]) {
        K.mat(C.gold, 'plain', FX.gloss); K.rod([cx - 0.5, 5.3, f * 0.62], [cx + 0.5, 5.3, f * 0.62], 0.03, 0.03, 5, { bottom: true });
        W.push(cx, 5.28, f * 0.64); banner(W, 0.8, 2.6, C.blue); W.pop();
      }
      K.mat(C.navy, 'plain', FX.gloss); K.tube(curve([[cx - s * 0.5, 3.6, 0], [cx - s * 0.9, 3.9, 0], [cx - s * 1.2, 3.7, 0]], 6), 0.035, 5);
      lantern(K, cx - s * 1.2, 3.4, 0, 1.4, C.navy);
      bush(K, cx + s * 1.3, 0.4, 0.6, 0.75, { flowers: BLOOM[0], nf: 10, fs: 0.13 });
      bush(K, cx + s * 1.3, 0.4, -0.7, 0.7, { flowers: BLOOM[1], nf: 8, fs: 0.13 });
      Cc.rect(cx + s * 0.4, 0, 1.2, 0.8, 0, 7);
    }
    // arch
    const arc = (r0, rise, y) => Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI; return [-Math.cos(a) * r0, y + Math.sin(a) * rise, 0]; });
    K.mat(C.marble, 'stone'); K.sweep(arc(px, 1.9, 5.9), chamferRect(0.7, 0.6, 0.08));
    K.mat(C.gold, 'plain', FX.gloss); K.sweep(arc(px, 1.9, 6.25), chamferRect(0.5, 0.12, 0.03));
    K.mat(C.navy, 'plain', FX.gloss); K.sweep(arc(px - 0.4, 1.5, 5.75), chamferRect(0.1, 0.1, 0.02));
    // crest
    K.mat(C.gold, 'plain', FX.gloss); K.torus(0, 8.55, 0, 0.85, 0.09, 28, 6);
    K.mat(C.blueDeep, 'plain', FX.gloss); K.extrude(Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * TAU) * 0.82, 8.55 + Math.sin((i / 24) * TAU) * 0.82]), -0.06, 0.06, { b: 0 });
    drop(K, 0, 8.4, 0, 0.36, 0x4aa8f0, FX.glow, 0.6);
    finial(K, 0, 9.4, 0, 1.4);
    // sign
    K.mat(C.navy, 'wood'); K.box(0, 5.75, 0, 4.3, 1.15, 0.2, { b: 0.06 });
    for (const s of [-1, 1]) K.rod([s * 1.6, 6.3, 0], [s * 1.6, 7.4, 0], 0.035, 0.035, 5);
    const o = { bg: '#1f5aa8', fg: '#fff6e0', edge: '#f0c060' };
    C_label(Cc, 'CERULEAN CITY', 'ROUTE 4', o);
    // blossom garland over the arch
    for (let i = 0; i < 16; i++) {
      const a = 0.15 + (i / 15) * (Math.PI - 0.3); if (Math.abs(a - HP) < 0.3) continue;
      const gx = -Math.cos(a) * px, gy = 6.25 + Math.sin(a) * 1.9;
      K.mat(0x4f9a3c, 'leaf', FX.leaf); tuft(K, gx, gy, 0, 0.4, 0.3, 0.5, 8);
      for (const f of [-1, 1]) flower(K, gx + K.rnd(-0.2, 0.2), gy + 0.05, f * 0.5, 0.16, K.pick(BLOOM[0]), [0, 0.3, f]);
    }
  }, 400);
  X.take(x, z, 3);
  for (const s of [-1, 1]) X.take(...xz(55.5, s * 4.6), 2.2);
}
function C_label(Cc, front, back, o) {
  // local +Z points toward the city, so arrivals read the -Z face
  Cc.label(back, 0, 5.75, 0.11, 4.0, 0.95, o);
  Cc.K.push(0, 0, 0, Math.PI); Cc.label(front, 0, 5.75, 0.11, 4.0, 0.95, o); Cc.K.pop();
}

export function buildRoute(X) {
  const Rk = X.rocks, Wt = X.water;
  cityGate(X);
  X.chunk((Cc) => {
    const { K } = Cc;
    // ---- flush stone treads across the road suggest a long stair ----
    for (let s = 9; s < 53; s += 2.6) {
      const [x, z, ry] = rp(s);
      K.push(x, X.h(x, z), z, ry);
      let u = -2.3;
      while (u < 2.2) {
        const w = Math.min(2.3 - u, K.rnd(0.8, 1.4));
        K.mat(K.vary(mix2(s), 0.08), 'stone'); K.rbox(u + w / 2, -0.04, K.rnd(-0.03, 0.03), w - 0.05, 0.14, 0.42, 0, K.rnd(-0.03, 0.03), 0, { b: 0.03, skip: 'y' });
        u += w;
      }
      K.pop();
    }

    // ---- stepped retaining terraces on the north flank ----
    const terrace = (s0, s1, o, h, fl) => {
      const n = Math.round((s1 - s0) / 1.6);
      for (let i = 0; i < n; i++) {
        const s = lerp(s0, s1, (i + 0.5) / n), [x, z, ry] = rp(s, o), g = X.h(x, z), hh = h * (1 - 0.35 * (i / n));
        K.push(x, g, z, ry);
        K.mat(K.vary(0xb4aa9c, 0.06), 'masonry'); K.box(0, hh / 2 - 0.6, 0, 0.7, hh + 1.2, (s1 - s0) / n + 0.02, { b: 0, ao: 0.3 });
        K.mat(K.vary(0xcfc4b2, 0.06), 'stone'); K.box(0, hh + 0.07, 0, 0.9, 0.16, (s1 - s0) / n - 0.04, { b: 0.04 });
        if (i % 2 === 0) bush(K, (o < 0 ? 0.9 : -0.9), hh - 0.1, 0, 0.6, { n: 2, flowers: fl, nf: 4, fs: 0.12 });
        K.pop();
        X.take(x, z, 1.2);
      }
      // earth fill behind
      const [mx, mz, ry] = rp((s0 + s1) / 2, o), g = X.h(mx, mz), back = o < 0 ? 1 : -1;
      K.push(mx, g, mz, ry); K.mat(0x6a9a40, 'leaf', FX.leaf);
      K.grid(4, 6, (u, v) => [back * (0.3 + u * 4), lerp(h * (1 - 0.35 * v) - 0.15, -0.6, u * u), (v - 0.5) * (s1 - s0)], { flip: back > 0, su: 4, sv: s1 - s0 });
      K.pop();
      if (X.G.edgeDist(mx, mz) < 3) X.area.rect(mx, mz, 0.4, (s1 - s0) / 2, ry);
    };
    terrace(8, 17, -11.5, 1.8, BLOOM[3]); terrace(17, 25, -12.5, 1.3, BLOOM[1]);
    terrace(10, 16, 11.5, 1.6, BLOOM[3]);

    // ---- the cascade ----
    // A spring bursts from the mountainside and steps down beside the road.
    const steps = [[27, 15.5, 2.6, 4.2], [32.5, 11.8, 2.3, 2.9], [38.5, 10.6, 2.2, 1.9], [44.5, 10.4, 2.1, 1.1]];
    const P = steps.map(([s, o, r, y]) => { const [x, z] = xz(s, o); return { x, z, r, y: Math.max(y, X.h(x, z) + 0.4) }; });
    for (let i = P.length - 2; i >= 0; i--) P[i].y = Math.max(P[i].y, P[i + 1].y + 0.7);
    const tail = xz(50, 10.6);
    // waterfall from a rock outcrop behind the first pool
    const [fx, fz] = xz(25.5, 21.5), top = P[0].y + 7;
    let dx = P[0].x - fx, dz = P[0].z - fz; const dl = Math.hypot(dx, dz); dx /= dl; dz /= dl;
    const lx = P[0].x - dx * (P[0].r + 0.6), lz = P[0].z - dz * (P[0].r + 0.6), nx = -dz, nz = dx, fry = Math.atan2(dx, dz);
    Rk.add(lx - dx * 3.2, top / 2 - 1, lz - dz * 3.2, 4.5, top / 2 + 1.2, 3.2, { ry: fry, moss: 0.6, tilt: 0 });
    for (const sd of [-1, 1]) {
      Rk.add(lx + nx * sd * 3.6 - dx * 1.2, top * 0.45, lz + nz * sd * 3.6 - dz * 1.2, 2.2, top * 0.62, 2.6, { ry: fry, moss: 0.8 });
      Rk.add(lx + nx * sd * 6.5 - dx * 2, top * 0.3, lz + nz * sd * 6.5 - dz * 2, 2.8, top * 0.45, 3, { moss: 0.8 });
      Rk.add(lx + nx * sd * 2.6 - dx * 0.2, P[0].y + 0.6, lz + nz * sd * 2.6 - dz * 0.2, 1.2, 1.3, 1.2, { moss: 0.6 });
      X.add('pine', lx + nx * sd * 4 - dx * 3.5, lz + nz * sd * 4 - dz * 3.5, 0.9, { y: top - 0.6 });
    }
    Rk.add(lx - dx * 7, top * 0.7, lz - dz * 7, 7, top * 0.7, 4, { ry: fry, moss: 0.8 });
    X.take(lx - dx * 3, lz - dz * 3, 8);
    Wt.splash(lx + dx * 1.4, lz + dz * 1.4, 2.2, 1.1);
    Wt.spill(lx - dx * 0.4, top, lz - dz * 0.4, dx, dz, 2.8, top - P[0].y + 0.1, 1.8, { nu: 8, nv: 14 });
    Wt.spill(lx - dx * 0.2, top, lz - dz * 0.2, dx, dz, 2.2, top - P[0].y, 2.1, { nu: 6, nv: 12, kind: 2 });
    Wt.mist(lx + dx * 1.5, P[0].y + 0.1, lz + dz * 1.5, 10, 0.7, { spread: 1.3, rise: 0.4, alpha: 0.75, puff: true });
    Wt.mist(lx + dx * 1.8, P[0].y + 0.8, lz + dz * 1.8, 7, 1.8, { spread: 1.5, rise: 2.5, alpha: 0.2 });
    Wt.drops(lx + dx * 1.5, P[0].y, lz + dz * 1.5, 40, { spread: 1.2, up: 3, out: 1.2, size: 0.035, dir: [dx, dz] });

    P.forEach((p, i) => {
      const q = P[i + 1] || { x: tail[0], z: tail[1], y: 0.45, r: 0.6 };
      let ex = q.x - p.x, ez = q.z - p.z; const l = Math.hypot(ex, ez); ex /= l; ez /= l;
      const sx = p.x + ex * (p.r + 0.3), sz = p.z + ez * (p.r + 0.3), reach = Math.max(0.6, l - p.r - q.r + 0.3);
      Wt.splash(sx + ex * reach, sz + ez * reach, 1.3, 1);
      p.out = { sx, sz, ex, ez, reach, q };
    });
    P.forEach((p) => {
      const { sx, sz, ex, ez, reach, q } = p.out, d = p.y - q.y;
      pool(X, Cc, p.x, p.z, p.r, p.y, Math.atan2(ex, ez));
      Wt.spill(sx - ex * 0.4, p.y + 0.01, sz - ez * 0.4, ex, ez, 1.7, d + 0.05, reach + 0.4, { nu: 6, nv: 8 });
      // chute bed
      K.mat(0x7e7a78, 'stone'); K.beam([sx - ex * 0.3, p.y - 0.35, sz - ez * 0.3], [sx + ex * reach * 0.8, q.y - 0.4, sz + ez * reach * 0.8], 2.0, 0.4, { b: 0 });
      for (const sd of [-1, 1]) Rk.add(sx + ex * reach * 0.4 - ez * sd * 1.5, q.y, sz + ez * reach * 0.4 + ex * sd * 1.5, 0.7, d * 0.6 + 0.5, Math.max(0.8, reach * 0.6), { ry: Math.atan2(ex, ez) });
      Wt.mist(sx + ex * reach, q.y + 0.05, sz + ez * reach, 4, 0.45, { spread: 0.7, rise: 0.25, alpha: 0.7, puff: true });
      Wt.drops(sx + ex * reach, q.y, sz + ez * reach, 12, { spread: 0.7, up: 2, out: 0.8 });
    });
    canal(X, Cc, [tail, xz(54, 11.2), xz(58, 12.5), [266, -196], [268.5, -190]], { w: 1.2, y: 0.45, head: false, bridges: [[0.42, 'red']], speed: 1.0, petals: 0.6 });

    // ---- roadside ----
    for (const [s, o] of [[10, -3.9], [16, 3.9], [22, -3.9], [28.5, 3.9], [36, 3.9], [43, 3.9], [47, -3.9]]) {
      const [x, z] = xz(s, o); X.prop(Cc, x, z, 0, 0.4, 0.35, (K) => stoneLantern(K), { reach: 1.5 });
    }
    X.prop(Cc, ...xz(13, -5.2), 0, 0.3, 0.25, (K, c) => signpost(c, [['CERULEAN', -0.25], ['MT. MOON', 2.9]]));
    X.prop(Cc, ...xz(40.5, 6.3), (x, z) => face(x, z, ...xz(40.5, 12)), 1.0, 0, (K, c, x, z) => { bench(K); X.area.rect(x, z, 1, 0.35, face(x, z, ...xz(40.5, 12))); });
    // lantern strings across the lower road
    for (const s of [50.5]) {
      const ends = [-1, 1].map((sd) => X.prop(Cc, ...xz(s, sd * 4.2), 0, 0.3, 0.2, (K) => { K.mat(C.woodDark, 'wood'); K.cyl(0, -0.3, 0, 0.13, 0.1, 5.6, 8); finial(K, 0, 5.3, 0, 0.8); }));
      if (ends[0] && ends[1]) lanternString(Cc, [ends[0][0], X.h(...ends[0]) + 5, ends[0][1]], [ends[1][0], X.h(...ends[1]) + 5, ends[1][1]], 0.8, 8);
    }
  }, 350);

  // ---- planting: mountain pines give way to blossom ----
  for (const [k, s, o, sc] of [['pine', 12, -9, 1.0], ['pine', 20, -10, 1.1], ['tree', 14, 8.5, 0.95], ['birch', 26, 7.5, 0.9], ['blossom', 34, 6.6, 0.85], ['blossom', 47.5, 6.8, 0.95],
    ['blossom', 48, -8.5, 1.05], ['blossom', 52, -6.5, 0.9], ['willow', 36, 16, 1.1], ['willow', 44, 15.5, 1.0], ['blossom', 60, 7.5, 1.0], ['blossom', 60.5, -7, 0.95], ['pine', 30, -15, 1.1], ['blossom', 40, -14, 1.2]]) X.tree(k, ...xz(s, o), sc);
  for (const [s, o, sc] of [[7, -7, 1.1], [9, 8, 0.9], [24, -8.5, 0.8], [18, -7, 0.6]]) {
    const p = X.find(...xz(s, o), 1.5 * sc + 0.5, 2.5); if (p) X.add('boulder', p[0], p[1], sc, { solid: 1.6 * sc, space: 2.2 * sc });
  }
}
import { mix } from '../../../town/kit.js';
const mix2 = (s) => mix(0xa8a096, 0xdccfbc, smooth(10, 50, s));
