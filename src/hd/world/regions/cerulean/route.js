import { lerp, smooth } from '../../../../core.js';
import { FX, chamferRect, curve, mix } from '../../../town/kit.js';
import { bush, lantern, coneRoof, stoneWall } from '../../../town/parts.js';
import { signpost } from '../../../town/props.js';
import { C, BLOOM, TAU, HP, drop, finial, lanternString } from './common.js';
import { canal } from './canals.js';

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
const STONES = [0xc2b8a8, 0xb4aca2, 0xccbfaa, 0xaaa6a4];

/** Stone lantern of the mountain road. */
function stoneLantern(K) {
  K.mat(0xb8b0a4, 'stone');
  K.lathe(0, -0.3, 0, [[0.4, 0, 0.8], [0.36, 0.5], [0.18, 0.6], [0.15, 1.3], [0.36, 1.42], [0.36, 1.52], [0, 1.52]], 6);
  for (let i = 0; i < 4; i++) { const a = i * HP + 0.78; K.box(Math.cos(a) * 0.22, 1.42, Math.sin(a) * 0.22, 0.08, 0.4, 0.08, { b: 0 }); }
  K.mat(C.glow, 'plain', FX.glow); K.cyl(0, 1.24, 0, 0.15, 0.15, 0.36, 6);
  K.mat(0xa8a298, 'stone'); K.lathe(0, 1.6, 0, [[0, 0], [0.5, 0.02], [0.52, 0.1], [0.25, 0.25], [0.1, 0.4], [0.13, 0.48], [0, 0.62]], 6);
}

function cityGate(X, s0) {
  const [x, z, ry] = rp(s0), y0 = X.h(x, z);
  X.site.chunk(x, y0, z, ry, (Cc) => {
    const { K } = Cc, px = 4.4;
    X.cloth.frame(x, y0, z, ry);
    for (const s of [-1, 1]) {
      const cx = s * px;
      K.mat(C.stone, 'masonry'); K.box(cx, 0.5, 0, 1.5, 1.8, 1.5, { b: 0.08, ao: 0.2 });
      K.mat(C.marble, 'stone'); K.box(cx, 1.48, 0, 1.7, 0.2, 1.7, { b: 0.05 });
      K.mat(C.marble, 'plaster'); K.box(cx, 4.1, 0, 1.05, 5.2, 1.05, { b: 0.08, ao: 0.12 });
      K.mat(C.blue, 'plain', FX.gloss); for (const y of [2.0, 6.0]) K.box(cx, y, 0, 1.12, 0.3, 1.12, { b: 0.03 });
      K.mat(C.marble2, 'stone'); K.box(cx, 6.8, 0, 1.5, 0.35, 1.5, { b: 0.06 });
      coneRoof(K, cx, 7.05, 0, 1.25, 1.9, { seg: 4, flat: true, a0: Math.PI / 4, col: C.blue, alt: 0x4a9ad8, tw: 0.5, step: 0.4 });
      for (const f of [-1, 1]) {
        K.mat(C.gold, 'plain', FX.gloss); K.rod([cx - 0.5, 5.6, f * 0.64], [cx + 0.5, 5.6, f * 0.64], 0.03, 0.03, 5, { bottom: true });
        X.cloth.banner(cx, 5.58, f * 0.66, 0.85, 2.4, 0, f < 0 ? Math.PI : 0);
      }
      K.mat(C.navy, 'plain', FX.gloss); K.tube(curve([[cx - s * 0.5, 3.8, 0], [cx - s * 0.9, 4.1, 0], [cx - s * 1.2, 3.9, 0]], 6), 0.035, 5);
      lantern(K, cx - s * 1.2, 3.6, 0, 1.4, C.navy);
      bush(K, cx + s * 1.3, 0.4, 0.6, 0.75, { flowers: BLOOM[0], nf: 10, fs: 0.13 });
      bush(K, cx + s * 1.3, 0.4, -0.7, 0.7, { flowers: BLOOM[1], nf: 8, fs: 0.13 });
      Cc.rect(cx + s * 0.4, 0, 1.2, 0.8, 0, 7);
    }
    X.cloth.frame();
    const AY = 6.3, RISE = 2.0;
    const arc = (r0, rise, y) => Array.from({ length: 21 }, (_, i) => { const a = (i / 20) * Math.PI; return [-Math.cos(a) * r0, y + Math.sin(a) * rise, 0]; });
    K.mat(C.marble, 'stone'); K.sweep(arc(px, RISE, AY), chamferRect(0.7, 0.6, 0.08));
    K.mat(C.gold, 'plain', FX.gloss); K.sweep(arc(px, RISE, AY + 0.35), chamferRect(0.5, 0.12, 0.03));
    K.mat(C.navy, 'plain', FX.gloss); K.sweep(arc(px - 0.4, RISE - 0.4, AY - 0.15), chamferRect(0.1, 0.1, 0.02));
    const cy = AY + RISE + 0.85;
    K.mat(C.gold, 'plain', FX.gloss); K.torus(0, cy, 0, 0.85, 0.09, 28, 6);
    K.mat(C.blueDeep, 'plain', FX.gloss); K.extrude(Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * TAU) * 0.82, cy + Math.sin((i / 24) * TAU) * 0.82]), -0.06, 0.06, { b: 0 });
    drop(K, 0, cy - 0.1, 0, 0.36, 0x3a90e0, FX.glow, 0.6);
    finial(K, 0, cy + 0.85, 0, 1.4);
    const sy = 6.0, o = { bg: '#1f5aa8', fg: '#fff6e0', edge: '#f0c060' };
    K.mat(C.navy, 'wood'); K.box(0, sy, 0, 4.3, 1.15, 0.2, { b: 0.06 });
    for (const s of [-1, 1]) K.rod([s * 1.6, sy + 0.5, 0], [s * 1.6, AY + 1.8, 0], 0.035, 0.035, 5);
    // local +Z points toward the city, so arrivals read the -Z face
    Cc.label('ROUTE 4', 0, sy, 0.11, 4.0, 0.95, o);
    K.push(0, 0, 0, Math.PI); Cc.label('CERULEAN CITY', 0, sy, 0.11, 4.0, 0.95, o); K.pop();
    // blossom garlands climbing the arch
    for (let i = 0; i < 22; i++) {
      const a = 0.1 + (i / 21) * (Math.PI - 0.2); if (Math.abs(a - HP) < 0.35) continue;
      const p = K.world(-Math.cos(a) * px, AY + 0.3 + Math.sin(a) * RISE, 0);
      X.leaves.clump(p.x, p.y, p.z, 0.55, 0.45, 0.6, { bloom: i % 3 ? 0xffa8c8 : 0xfff0f4, n: 7, size: 0.9 });
      if (i % 4 === 1) X.leaves.hang(p.x, p.y - 0.3, p.z, ry, 0.9, 1.2, { col: 0xffb0cc, bloom: true });
    }
  }, 400);
  X.take(x, z, 3);
  for (const s of [-1, 1]) X.take(...xz(s0, s * 4.8), 2.2);
}

/** Raised garden terrace whose top steps down along the road. */
function terrace(X, Cc, s0, s1, o, depth, h0, h1, n, plant) {
  const { K } = Cc, sd = Math.sign(o), len = (s1 - s0) / n;
  for (let i = 0; i < n; i++) {
    const s = s0 + (i + 0.5) * len, h = lerp(h0, h1, n > 1 ? i / (n - 1) : 0), [x, z, ry] = rp(s, o + (sd * depth) / 2), g = X.h(...xz(s, o));
    // local +X points north (toward -o); local +Z runs down the road
    const face = sd; // side of the block facing the road in local X
    K.push(x, g, z, ry);
    K.mat(0x9a9288, 'masonry'); K.box(0, h / 2 - 1, 0, depth, h + 2, len, { b: 0, ao: 0.3 });
    K.push((face * depth) / 2, 0, 0, face * HP); stoneWall(K, -len / 2, len / 2, -0.1, h - 0.05, { row: 0.42, cols: STONES, mortar: false, d: 0.1 }); K.pop();
    K.push(0, 0, len / 2); stoneWall(K, -depth / 2, depth / 2, -0.1, h - 0.05, { row: 0.42, cols: STONES, mortar: false, d: 0.1 }); K.pop();
    K.mat(0x6c9c44, 'leaf', FX.leaf); K.box(0, h + 0.02, 0, depth - 0.2, 0.1, len - 0.1, { b: 0 });
    const m = Math.round(len / 1.1);
    for (let k = 0; k < m; k++) { K.mat(K.vary(0xd2c8b6, 0.06), 'stone'); K.box((face * depth) / 2 - face * 0.2, h + 0.06, -len / 2 + ((k + 0.5) * len) / m, 0.6, 0.16, len / m - 0.04, { b: 0.04 }); }
    K.mat(0xd2c8b6, 'stone'); K.box(0, h + 0.06, len / 2 - 0.2, depth, 0.16, 0.5, { b: 0.04 });
    K.pop();
    X.area.rect(x, z, depth / 2, len / 2, ry);
    for (let d = 0; d <= depth; d += 2) X.take(...xz(s, o + sd * d), len / 2 + 0.6);
    Cc.mow(x, z, depth / 2, len / 2, ry);
    const [vx, vz] = xz(s + K.rnd(-1, 1), o - sd * 0.15);
    X.leaves.hang(vx, g + h + 0.1, vz, ry + face * HP, 1.4, Math.min(h, 1.3), { col: 0x5a9a44 });
    plant(i, s, o + (sd * depth) / 2, g + h);
  }
}

export function buildRoute(X) {
  const Rk = X.rocks, Wt = X.water, GATE = 56;
  cityGate(X, GATE);

  X.chunk((Cc) => {
    const { K } = Cc;
    // ---- flights of shallow steps, each framed by stepped cheek walls ----
    for (const s0 of [13, 27, 40]) {
      const colr = mix(0xb4a690, 0xd6c4a8, smooth(10, 45, s0));
      for (let i = 0; i < 4; i++) {
        const [x, z, ry] = rp(s0 + i * 1.2);
        K.push(x, X.h(x, z), z, ry);
        let u = -2.3 + K.rnd(0, 0.3);
        const end = 2.3 - K.rnd(0, 0.3);
        while (u < end - 0.1) {
          let w = K.rnd(0.8, 1.4); if (end - u - w < 0.5) w = end - u;
          K.mat(K.vary(colr, 0.08), 'stone');
          K.push(u + w / 2, -0.12, K.rnd(-0.05, 0.05), K.rnd(-0.04, 0.04), -HP);
          const hw2 = w / 2 - 0.04, hd2 = 0.36 + K.rnd(0, 0.08), j = () => K.rnd(-0.05, 0.05);
          K.extrude([[-hw2 + 0.12, -hd2], [hw2 - 0.12, -hd2 + j()], [hw2, -hd2 + 0.12], [hw2 + j() * 0.5, hd2 - 0.12], [hw2 - 0.12, hd2], [-hw2 + 0.12, hd2 + j()], [-hw2, hd2 - 0.12], [-hw2, -hd2 + 0.12]], 0, 0.17, { b: 0.04, back: false });
          K.pop();
          u += w;
        }
        K.pop();
      }
      for (const sd of [-1, 1]) {
        if (X.G.tallAt(...xz(s0 + 2, sd * 3.6)) > 0 || !X.clear(...xz(s0 + 2, sd * 3.8), 0.3)) continue;
        for (let i = 0; i < 3; i++) {
          const [x, z, ry] = rp(s0 + 0.4 + i * 1.5, sd * 3.6), h = 0.75 - i * 0.22;
          K.push(x, X.h(x, z), z, ry);
          K.mat(K.vary(colr, 0.05), 'masonry'); K.box(0, h / 2 - 0.2, 0, 0.5, h + 0.4, 1.5, { b: 0.03, ao: 0.25 });
          K.mat(mix(colr, 0xffffff, 0.2), 'stone'); K.box(0, h + 0.05, 0, 0.62, 0.12, 1.52, { b: 0.03 });
          if (i === 0) { K.push(0, h + 0.1, -0.3, 0, 0, 0, 0.8); stoneLantern(K); K.pop(); }
          K.pop();
          X.take(x, z, 0.8);
        }
        const [x, z, ry] = rp(s0 + 1.9, sd * 3.6); X.area.rect(x, z, 0.3, 2.25, ry);
      }
    }

    // ---- terraces stepping down the north flank ----
    terrace(X, Cc, 9, 25, -10.5, 5, 2.6, 0.8, 4, (i, s, o, y) => {
      const [x, z] = xz(s, o);
      X.add(i < 2 ? 'pine' : 'blossom', x, z, i < 2 ? 0.75 - i * 0.05 : 0.7, { y });
      for (const d of [-1.2, 1.2]) X.add('flowers', ...xz(s + d, o + 1.6), 1.1, { y: y + 0.05, tint: i % 2 ? 2 : 1 });
      X.add('bush', ...xz(s - 1, o - 1.2), 0.9, { y });
    });
    terrace(X, Cc, 9, 17, 11, 4, 2.2, 1.4, 2, (i, s, o, y) => {
      X.add(i ? 'birch' : 'pine', ...xz(s, o), 0.7, { y });
      X.add('fern', ...xz(s + 1, o - 1.2), 1.3, { y });
    });
  }, 300);

  // ---- the cascade ----
  X.chunk((Cc) => {
    const { K } = Cc, col = 0xa69e96;
    // A mountain stream tumbles down the southern slope in three leaps.
    const [px, pz] = xz(29, 12.6), [ux0, uz0] = xz(25, 30);
    let dx = px - ux0, dz = pz - uz0; const dl = Math.hypot(dx, dz); dx /= dl; dz /= dl;
    const nx = -dz, nz = dx, fry = Math.atan2(dx, dz);
    const F = (a, b) => [px + nx * a + dx * b, pz + nz * a + dz * b]; // b grows downstream
    const ground = (a, b) => X.h(...F(a, b));
    const back = (y) => { let b = 0; while (b > -40 && ground(0, b) < y) b -= 0.25; return b; };
    const PR = 3.3, PY = 2.3;
    const tiers = [[PY, 8], [8, 15]];
    let land = -PR + 1.2;
    tiers.forEach(([lo, hi], i) => {
      const lip = Math.min(back(hi) + 1.6, land - 1.8), w = 4.4 - i * 0.8, reach = Math.min(2.8, land - lip), foot = lip + reach;
      const [lx, lz] = F(0, lip), [fx, fz] = F(0, foot);
      // ledge carrying the lip and a rock face behind the sheet
      const depth = 6;
      K.push(...at(F(0, lip - depth / 2), 0), fry); K.mat(0x7d7880, 'stone'); K.box(0, (lo + hi) / 2 - 1.5, 0, w + 2, hi - lo + 3, depth, { b: 0.1, ao: 0.3 }); K.pop();
      for (let k = 0; k < 3; k++) Rk.add(...at(F((k - 1) * w * 0.4, lip - 0.9), lerp(lo, hi, 0.25 + 0.25 * (k % 2))), 1.3, (hi - lo) * 0.3, 1.0, { ry: fry, col: 0x8a8490, moss: 0, dark: 0.8 });
      for (const sd of [-1, 1]) {
        const r = 1.6 + Rk.R() * 0.6;
        Rk.add(...at(F(sd * (w / 2 + r * 0.8), lip - 0.8), (lo + hi) / 2 + 0.3), r, (hi - lo) / 2 + 1.4, 2.2, { col, column: true, moss: 0.8, tilt: 0.15 });
        Rk.add(...at(F(sd * (w / 2 + 3.6), lip - 1.5), (lo + hi) / 2 - 0.5), 2.4, (hi - lo) / 2 + 1, 2.6, { col, moss: 0.9, tilt: 0.2 });
        Rk.add(...at(F(sd * (w / 2 + 0.6), foot), lo + 0.1), 0.9, 0.8, 0.9, { col });
        const [bx, bz] = F(sd * (w / 2 + 3.6), lip - 1.5); X.add(i === 1 && sd > 0 ? 'pine' : 'bush', bx, bz, i === 1 && sd > 0 ? 0.75 : 1.5, { y: hi - 0.3 });
        const [cx2, cz2] = F(sd * (w / 2 + 1.4), lip + 1.3); X.leaves.hang(cx2, hi + 0.8, cz2, fry, 1.8, 2.6, { col: 0x5a9a44 }); X.leaves.clump(cx2, hi + 0.9, cz2, 1.2, 0.6, 1.2, { n: 8, size: 1.3 });
      }
      Wt.spill(lx, hi, lz, dx, dz, w, hi - lo + 0.1, reach, { nu: 10, nv: 12, scale: 1.3 });
      Wt.spill(lx, hi, lz, dx, dz, w * 0.8, hi - lo, reach + 0.35, { nu: 6, nv: 10, kind: 2, scale: 1.3 });
      Wt.mist(fx, lo + 0.1, fz, i ? 6 : 12, i ? 0.7 : 0.9, { spread: w * 0.5, rise: 0.4, alpha: 0.75, puff: true });
      Wt.mist(fx, lo + 0.8, fz, i ? 3 : 6, 2, { spread: 1.8, rise: 2.5, alpha: 0.18, drift: [dx, dz] });
      Wt.drops(fx, lo, fz, i ? 20 : 50, { spread: w * 0.45, up: 3, out: 1.2, size: 0.04, dir: [dx, dz] });
      if (i === 0) {
        Wt.splash(fx, fz, 2.6, 1.15);
        if (foot < -PR + 0.8) { // short run into the pool
          Wt.ribbon([foot - 0.3, -PR + 1].map((b, k) => { const [x, z] = F(0, b); return { x, z, y: lo + 0.01, nx, nz, w: w / 2, s: k * 2, foam: 0.6 }; }), { speed: 1.6, petals: 0, caps: false });
          K.push(...at(F(0, (foot - PR) / 2), 0), fry); K.mat(0x8e867c, 'stone'); K.box(0, lo / 2 - 0.6, 0, w + 1, lo + 1.1, Math.abs(foot + PR) + 1.5, { b: 0 }); K.pop();
        }
      }
      const nextLip = i < tiers.length - 1 ? Math.min(back(tiers[i + 1][1]) + 1.6, lip - 1.2 - 1.8) : lip - 5;
      Wt.ribbon([nextLip, (nextLip + lip) / 2, lip].map((b, k) => { const [x, z] = F(0, b); return { x, z, y: hi + 0.04, nx, nz, w: w / 2 - 0.1, s: k * 2, foam: 0.35 }; }), { speed: 1.6, petals: 0, caps: false });
      land = lip - 1.2;
      X.take(...F(0, lip), 7);
    });
    // the spring issues from a cleft
    const topLip = land + 1.2;
    Rk.add(...at(F(0, topLip - 7), 16.5), 5, 3.2, 2.8, { ry: fry, col, moss: 0.9 });
    for (const sd of [-1, 1]) Rk.add(...at(F(sd * 4, topLip - 5), 15.5), 2.5, 2.6, 2.5, { col, moss: 0.9 });
    X.area.rect(...F(0, -PR - 2), 6, 2.5, fry, 8);

    // water stair stepping down beside the road
    const A0 = xz(32.5, 9.6), A1 = xz(54.5, 10.6), run = Math.hypot(A1[0] - A0[0], A1[1] - A0[1]), ux = (A1[0] - A0[0]) / run, uz = (A1[1] - A0[1]) / run, ury = Math.atan2(ux, uz);
    const NB = 5, hl = run / NB / 2, hw = 1.5, END = 0.3;
    const B = Array.from({ length: NB }, (_, i) => { const d = (i * 2 + 1) * hl; return { x: A0[0] + ux * d, z: A0[1] + uz * d, y: lerp(1.9, 0.7, i / (NB - 1)) }; });
    let ex = A0[0] - px, ez = A0[1] - pz; const el = Math.hypot(ex, ez); ex /= el; ez /= el;
    Wt.splash(A0[0] + ux * 0.8, A0[1] + uz * 0.8, 1.4, 1);
    for (let i = 1; i < NB; i++) Wt.splash(B[i].x - ux * (hl - 0.6), B[i].z - uz * (hl - 0.6), 1.3, 1);

    // plunge pool
    K.mat(0x8e867c, 'masonry'); K.lathe(px, PY - 4, pz, [[PR + 0.5, 0, 0.7], [PR + 0.45, 4.12], [PR, 4.12], [PR, 3.7, 0.6]], 24);
    const outA = Math.atan2(ez, ex), inA = Math.atan2(-dz, -dx), ang = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * TAU; if (ang(a, outA) < 0.45 || ang(a, inA) < 0.5) continue;
      const cx = Math.cos(a), cz = Math.sin(a), hh = PY / 2 + 0.55 + K.rnd(0, 0.25);
      Rk.add(px + cx * (PR + 0.55), PY + 0.35 - hh * 0.8, pz + cz * (PR + 0.55), 1.05, hh, 0.8, { ry: Math.atan2(cx, cz), col, moss: 0.8, tilt: 0.25, floor: 0 });
      if (i % 4 === 1) Rk.add(px + cx * (PR + 1.5), 0.6, pz + cz * (PR + 1.5), 0.9, 0.7, 0.8, { col });
      if (i % 5 === 2) X.add('fern', px + cx * (PR + 1.9), pz + cz * (PR + 1.9), 1.4);
    }
    Wt.disc(px, PY, pz, PR + 0.05, { seg: 28, rings: 6, speed: 0.6, petals: 0, depth: 0.8 });
    X.area.circ(px, pz, PR + 1.2); X.take(px, pz, PR + 2.5); Cc.mow(px, pz, PR + 1, PR + 1);
    const sx = px + ex * (PR - 0.3), sz = pz + ez * (PR - 0.3), reach = Math.max(0.8, el - PR + 1.0);
    Wt.spill(sx, PY + 0.02, sz, ex, ez, 1.8, PY - B[0].y + 0.05, reach, { nu: 6, nv: 6 });
    K.mat(0x8e867c, 'masonry'); K.beam([sx - ex * 0.3, PY - 1.2, sz - ez * 0.3], [sx + ex * reach, B[0].y - 1.2, sz + ez * reach], 2.4, 2.0, { b: 0 });
    for (const sd of [-1, 1]) Rk.add(sx + ex * reach * 0.4 - ez * sd * 1.6, PY - 0.8, sz + ez * reach * 0.4 + ex * sd * 1.6, 0.7, 1.3, reach * 0.6 + 0.4, { ry: Math.atan2(ex, ez), col });

    B.forEach((b, i) => {
      const ny = i < NB - 1 ? B[i + 1].y : END, stoneC = mix(0xb8b0a4, C.stone, i / NB);
      K.push(b.x, 0, b.z, ury);
      for (const sd of [-1, 1]) {
        K.mat(stoneC, 'masonry'); K.box(sd * (hw + 0.22), b.y / 2 - 0.5, 0, 0.44, b.y + 1.3, hl * 2, { b: 0, ao: 0.3 });
        K.push(sd * (hw + 0.44), 0, 0, sd * HP); stoneWall(K, -hl, hl, 0.1, b.y + 0.1, { row: 0.4, cols: STONES, mortar: false, d: 0.08 }); K.pop();
        K.mat(0xd8cebe, 'stone'); K.box(sd * (hw + 0.22), b.y + 0.2, 0, 0.6, 0.14, hl * 2 - 0.02, { b: 0.04 });
        K.mat(stoneC, 'masonry'); K.box(sd * (hw + 0.25), b.y / 2 - 0.2, hl - 0.3, 0.75, b.y + 1.4, 0.75, { b: 0.05 });
        K.mat(0xd8cebe, 'stone'); K.box(sd * (hw + 0.25), b.y + 0.55, hl - 0.3, 0.9, 0.12, 0.9, { b: 0.04 });
        if (sd > 0 && i % 2 === 1) { K.push(hw + 0.25, b.y + 0.62, hl - 0.3, 0, 0, 0, 0.65); stoneLantern(K); K.pop(); }
        else bush(K, sd * (hw + 0.25), b.y + 0.8, hl - 0.3, 0.4, { n: 2, flowers: BLOOM[i % 4], nf: 6 });
        K.mat(stoneC, 'masonry'); K.box(sd * (hw - 0.2), (b.y + ny) / 2 - 0.4, hl - 0.15, 0.5, b.y - ny + 1.1, 0.4, { b: 0.03 });
      }
      K.mat(0x8a8480, 'masonry'); K.box(0, (b.y + ny) / 2 - 0.6, hl - 0.15, hw * 2, b.y - ny + 1.15, 0.4, { b: 0 });
      if (i === 0) K.box(0, b.y / 2 - 0.5, -hl, hw * 2 + 0.8, b.y + 0.9, 0.5, { b: 0 });
      K.pop();
      const S = Array.from({ length: 7 }, (_, k) => { const d = -hl + (k / 6) * (hl * 2 - 0.1); return { x: b.x + ux * d, z: b.z + uz * d, y: b.y, nx: -uz, nz: ux, w: hw, s: i * 5 + k * 0.8 }; });
      Wt.ribbon(S, { speed: 1.3, petals: i > 1 ? 0.4 : 0, depth: 0.65, caps: false });
      const fx = b.x + ux * (hl - 0.1), fz = b.z + uz * (hl - 0.1);
      Wt.spill(fx, b.y + 0.01, fz, ux, uz, hw * 2 - 0.8, b.y - ny + 0.05, 0.45, { nu: 6, nv: 5 });
      Wt.mist(fx + ux * 0.5, ny + 0.05, fz + uz * 0.5, 4, 0.35, { spread: 0.8, rise: 0.15, alpha: 0.6, puff: true });
      Wt.drops(fx + ux * 0.5, ny, fz + uz * 0.5, 10, { spread: 0.8, up: 1.6, out: 0.6 });
      X.area.rect(b.x, b.z, hw + 0.5, hl, ury); X.take(b.x, b.z, 3); Cc.mow(b.x, b.z, hw + 0.8, hl, ury);
      if (i < 3) X.leaves.hang(b.x + uz * (hw + 0.56), b.y + 0.28, b.z - ux * (hw + 0.56), ury + HP, 1.5, Math.min(1.3, b.y), { col: 0x5a9a44 });
      // planted bank stepping down behind the stair
      const bh = b.y + 0.5, bd = 3.4;
      K.push(b.x, 0, b.z, ury);
      K.mat(stoneC, 'masonry'); K.box(-hw - 0.4 - bd / 2, bh / 2 - 1, 0, bd, bh + 2, hl * 2, { b: 0, ao: 0.3 });
      K.mat(0x6c9c44, 'leaf', FX.leaf); K.box(-hw - 0.4 - bd / 2, bh + 0.03, 0, bd - 0.1, 0.1, hl * 2 - 0.1, { b: 0 });
      K.mat(0xd8cebe, 'stone'); K.box(-hw - 0.4 - bd / 2, bh + 0.06, hl - 0.2, bd, 0.14, 0.45, { b: 0.04 });
      K.push(-hw - 0.4 - bd / 2, 0, hl); stoneWall(K, -bd / 2, bd / 2, Math.max(0, ny + 0.4), bh, { row: 0.4, cols: STONES, mortar: false, d: 0.08 }); K.pop();
      K.pop();
      const L = (a, d) => [b.x - uz * a + ux * d, b.z + ux * a + uz * d];
      X.add(i % 2 ? 'bush' : 'flowers', ...L(hw + 1.6, -0.6), 1.1, { y: bh + 0.05, ...(i % 2 ? {} : { tint: 7 }) });
      X.add('flowers', ...L(hw + 1.5, 1.2), 1.1, { y: bh + 0.05, tint: i % 2 ? 3 : 2 });
      X.add(i === 1 || i === 3 ? 'blossom' : 'bush', ...L(hw + 2.9, 0), i === 1 || i === 3 ? 0.75 : 1.2, { y: bh });
      const [cx3, cz3] = L(hw + 0.4 + bd / 2, 0);
      X.area.rect(cx3, cz3, bd / 2, hl, ury); X.take(cx3, cz3, 3); Cc.mow(cx3, cz3, bd / 2, hl, ury);
    });
    const end = [A1[0] + ux * 1.1, A1[1] + uz * 1.1];
    Wt.splash(A1[0] + ux * 0.5, A1[1] + uz * 0.5, 1.4, 1);
    canal(X, Cc, [end, xz(60, 12), [267.5, -196.5], [270.5, -190.5], [275, -185]], { w: 1.2, y: END, head: false, bridges: [[0.5, 'red']], speed: 1.0, petals: 0.6, koi: 3 });
  }, 400);

  X.chunk((Cc) => {
    for (const [s, o] of [[21, -3.9], [34, 3.9], [49, 3.9], [48, -3.9]]) X.prop(Cc, ...xz(s, o), 0, 0.4, 0.35, (K) => stoneLantern(K), { reach: 1.2 });
    X.prop(Cc, ...xz(9, -5.5), 0, 0.3, 0.25, (K, c) => signpost(c, [['CERULEAN', -0.25], ['MT. MOON', 2.9]]));
    X.seat(Cc, ...xz(37, 5.6), ...xz(37, 11));
    const ends = [-1, 1].map((sd) => X.prop(Cc, ...xz(51.5, sd * 4.3), 0, 0.3, 0.2, (K) => { K.mat(C.woodDark, 'wood'); K.cyl(0, -0.3, 0, 0.13, 0.1, 5.6, 8); finial(K, 0, 5.3, 0, 0.8); }));
    if (ends[0] && ends[1]) lanternString(Cc.K, [ends[0][0], X.h(...ends[0]) + 5, ends[0][1]], [ends[1][0], X.h(...ends[1]) + 5, ends[1][1]], 0.8, 8);
  }, 200);

  // keep the view of the falls open
  for (let s = 16; s <= 34; s += 3) X.noTrees.push([...xz(s, 14), 9]);
  for (let s = 34; s <= 54; s += 4) X.noTrees.push([...xz(s, 7), 4]);
  for (const [k, s, o, sc] of [['blossom', 43, 19, 1.1], ['blossom', 47.5, -9, 1.05], ['blossom', 52, -8, 0.9], ['willow', 37, 19, 1.1], ['willow', 50, 18, 1.0],
    ['blossom', 61, 7.5, 1.0], ['blossom', 61, -7.5, 0.95], ['pine', 30, -17, 1.1], ['blossom', 38, -16, 1.2], ['birch', 27, -15, 1]]) X.tree(k, ...xz(s, o), sc);
  for (const [s, o, sc] of [[24, -8, 0.7], [20, -7.5, 0.55]]) {
    const p = X.find(...xz(s, o), 1.5 * sc + 0.5, 2); if (p) { X.add('boulder', p[0], p[1], sc, { solid: 1.6 * sc }); X.take(p[0], p[1], 2.2 * sc); }
  }
}
const at = ([x, z], y) => [x, y, z];
