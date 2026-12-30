import { FX, CFX, c, HP, TAU, LOW, COL, ASHLAR, BLOOMS, hole, glass, wall, archPts, brass, iron, enamel, stoneM, quadXY, block, arc, moulding, footing, rustic, pilaster, course, entablature, pediment, win, entry, stoop, ironRail, balcony, bracket, cresting, finial, stoneUrn, sconce, clump, fbox, trail, ivyPatch, clearOf, garland, wisteria, topiaryPot, trough, mansard, lucarne, domeAwning, stack, plaque, clock } from './bld-kit.js';

// Hotel Verdure: a grand Belle Époque hotel with a domed corner turret and a canopied entrance.

const WALL = 0xf6e6d2, PLUM = 0x7a4a8a, ROOF = 0x4c9a8c, ROOF2 = 0x78bca6, SASH = 0x4a3a5a;

function chandelier(K, x, y, z) {
  brass(K); K.rod([x, y + 0.6, z], [x, y, z], 0.02, 0.02, 4); c.hring(K, x, y - 0.1, z, 0.35, 0.03, 12, 4);
  K.mat(0xfff0c0, 'plain', FX.glow);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.ball(x + Math.cos(a) * 0.35, y, z + Math.sin(a) * 0.35 * 0.6, 0.05, 0.08, 0.05, 5, 4); }
  K.ball(x, y - 0.3, z, 0.1, 0.16, 0.1, 6, 4);
}

export function hotel(C, b) {
  const { K } = C, E = b.d / 2, hw = b.w / 2 - 0.6, hd = E - 1.0, zc = -0.5;
  const F0 = 4.6, FH = 3.2, NF = 3, H = F0 + FH * NF;
  K.push(0, 0, zc);
  footing(K, hw, hd, 0.5, 1.8);
  c.allSides(K, hw, hd, (w, i) => {
    const front = i === 0, lite = i === 2, xs = i === 1 ? [0.6, 2.9] : i === 3 ? [-2.2, 2.2] : front ? [-5.4, -2.9, 0, 2.9] : [-5.2, -2.6, 0, 2.6, 5.2], all = [];
    const D = hole(0, 1.9, 2.8, 3.6);
    const lo = (front ? [-5.7, -3.5, 3.5] : xs).map((x) => hole(x, 2.45, front ? 1.6 : 1.3, 2.7));
    const holes = front ? [D, ...lo] : lo; all.push(...holes);
    rustic(K, -w, w, 0, F0, holes, ASHLAR[1], lite ? 0.9 : 0.58);
    if (front) entry(K, D, { col: SASH, bar: COL.brass, rise: 1.0, d: 0.35, fw: 0.25, key: false, pull: true, wall: ASHLAR[1] });
    lo.forEach((h, k) => {
      if (front) {
        c.shopWindow(K, h, { frame: SASH, bg: 0xffd8a0, side: 0xc8a0a8, d: 0.6, t: 0.12 }, (q, z) => {
          chandelier(K, q.x, q.y1 - 0.7, z + 0.3);
          K.mat(PLUM, 'cloth'); for (const s of [-1, 1]) K.grid(3, 4, (u, v) => [q.x + s * (q.w / 2 - u * (0.45 - 0.25 * Math.sin(v * 2.8))), q.y1 - v * q.h, -0.15 + Math.sin(u * 9) * 0.03, 1 - v * 0.2]);
          K.mat(0xc85a6a, 'cloth'); K.box(q.x, q.y0 + 0.3, z + 0.25, 0.8, 0.5, 0.35, { b: 0.08 }); K.box(q.x, q.y0 + 0.65, z + 0.12, 0.8, 0.5, 0.14, { b: 0.06 });
        });
        domeAwning(C, h.x, h.y1 + 0.15, 1.0, PLUM, 0xfff0dc, { dep: 0.85 });
      } else win(K, h, { arch: 0.7, frame: SASH, wall: ASHLAR[1], lit: (k + i) % 2 === 0, lite, curtain: 0xd8b0d0 });
    });
    for (let f = 0; f < NF; f++) {
      const y = F0 + f * FH, ws = xs.map((x) => hole(x, y + 1.65, 1.25, 2.3)); all.push(...ws);
      K.mat(WALL, 'plaster'); wall(K, -w, w, y, y + FH, ws, [0.93, 1, f === NF - 1 ? 0.82 : 0.95]);
      ws.forEach((h, k) => {
        win(K, h, { arch: f === NF - 1 ? 0.62 : 0, wall: WALL, wallTex: 'plaster', frame: 0xfff8ee, rows: 3, lite, lit: (k * 3 + f + i) % 4 === 0, curtain: (k + f) % 2 ? 0xd8b0d8 : 0xf8e8d0, head: f === 1 ? (front ? 'ped' : 'cap') : f === 0 && !front ? 'cap' : undefined, key: front ? COL.brass : undefined, rail: f > 0 && !lite ? true : null, flowers: front && f === 1 && k % 2 ? BLOOMS.lilac : null, boxCol: PLUM });
        if (front && f === 2) c.awning(C, h.x, 1.55, h.y1 + 0.2, 0.6, 0.55, PLUM, 0xfff0dc, { arm: COL.brass });
      });
    }
    if (front) {
      balcony(K, -4.5, F0 + 0.45, 4.4, 0.85, { flowers: BLOOMS.rose, boxCol: PLUM }); balcony(K, 3.3, F0 + 0.45, 2.2, 0.85, { flowers: BLOOMS.rose, boxCol: PLUM });
      balcony(K, 0, F0 + FH + 0.45, 2.4, 0.7, { flowers: BLOOMS.white, boxCol: PLUM });
      for (const x of [-1.3, 1.3]) pilaster(K, x, F0 + 0.3, H, 0.45, COL.ivory, 0.15, { cap: COL.brass });
    } else if (i === 3) balcony(K, 0, F0 + 0.45, 6.6, 0.6, { fancy: false });
    const skip = clearOf(all, 0.2);
    if (i === 3) ivyPatch(K, 0, 0.3, 11, 1.5, { skip, z: 0.12, flowers: BLOOMS.lilac });
    if (i === 2) ivyPatch(K, -3.9, 0.3, 9, 1.2, { skip, z: 0.12 });
    if (i === 1) ivyPatch(K, -0.9, 0.3, 9, 0.8, { skip, z: 0.12, flowers: BLOOMS.rose });
  });
  c.quoins(K, hw, hd, F0 + 0.2, H, COL.ivory, 1.1);
  course(K, hw, hd, F0 - 0.1, COL.ivory, 0.25, 0.3);
  for (let f = 1; f < NF; f++) course(K, hw, hd, F0 + f * FH, COL.ivory, 0.12, 0.18);
  const R0 = entablature(K, hw, hd, H, { s: 0.9, frieze: PLUM, dots: COL.gold, step: 0.8 });
  const M = mansard(K, hw + 0.1, hd + 0.1, R0, 3.0, 1.1, { col: ROOF, alt: ROOF2, bulge: 0.5, tw: 0.8, step: 0.58, cap: 1.0, capRun: 1.6, ridge: 0x3a7068 });
  c.allSides(K, hw + 0.1, hd + 0.1, (w, i) => {
    const xs = i === 0 ? [-5.4, -3.1, 3.1] : i === 2 ? [-4.5, 0, 4.5] : i === 1 ? [1.8] : [-1.8, 1.8];
    xs.forEach((x, k) => { K.push(x, R0 + 0.45, -0.05); lucarne(K, { w: 1.5, h: 2.2, dep: 1.4, roof: 0x3a7068, frame: SASH, lit: (i + k) % 2 === 0, finial: i === 0 }); K.pop(); });
  });
  // widow's walk with the rooftop name
  const rw = M.R.tw, rd = M.R.td, ry = M.peak + 0.1;
  ironRail(K, [-rw, ry, rd], [rw, ry, rd], 0.8, { fancy: false }); ironRail(K, [rw, ry, -rd], [-rw, ry, -rd], 0.8, { fancy: false });
  for (const s of [-1, 1]) ironRail(K, [s * rw, ry, -rd], [s * rw, ry, rd], 0.8, { fancy: false });
  iron(K); for (const x of [-3, 0, 3]) K.box(x - 1, ry + 1.0, 0, 0.12, 2.0, 0.12, { b: 0 });
  enamel(K, PLUM); K.box(-1, ry + 2.0, 0, 7.6, 1.6, 0.2, { b: 0.04 });
  for (const s of [0, Math.PI]) { K.push(-1, ry + 2.0, 0, s); plaque(C, 'HOTEL', 0, 0, 0.1, 7.2, 1.35, { bg: '#5a3270', fg: '#ffe08a', size: 0.95, track: 0.25, px: 96 }); K.pop(); }
  stack(C, -5.6, -1.8, R0 + 1.5, ry + 1.4, { smoke: true });

  // front gable over the central bay
  K.push(0, R0 - 0.05, hd + 0.1);
  stoneM(K, WALL); K.extrude([[-1.9, 0], [1.9, 0], [1.9, 1.6], ...arc(0, 1.6, 1.9, 1.5, 12).slice(1, -1), [-1.9, 1.6]], -1.6, 0.1, { b: 0.04 });
  stoneM(K, COL.ivory); moulding(K, [[1.85, 0], ...arc(0, 1.6, 1.85, 1.45, 12), [-1.85, 0]], 0.22, 0.25, 0.05);
  enamel(K, PLUM); c.disc(K, 0, 1.55, 0.1, 1.15, 0.05, 24, 0);
  clock(K, 0, 1.55, 0.15, 0.95);
  finial(K, 0, 3.2, 0, 0.8);
  K.pop();

  // corner turret
  const tx = hw - 1.25, tz = hd - 1.0, tr = 1.75, T1 = H + 2.6;
  stoneM(K, ASHLAR[1]); K.cyl(tx, -0.3, tz, tr + 0.1, tr + 0.05, F0 + 0.3, 20, { top: false, k0: 0.85 });
  K.mat(WALL, 'plaster'); K.cyl(tx, F0, tz, tr, tr, T1 - F0, 20, { top: false });
  stoneM(K, COL.ivory);
  for (let f = 0; f <= NF; f++) K.lathe(tx, F0 + f * FH - 0.1, tz, [[tr, 0], [tr + 0.18, 0.08], [tr + 0.18, 0.25], [tr, 0.3]], 20);
  K.lathe(tx, T1 - 0.3, tz, [[tr, 0], [tr + 0.4, 0.3], [tr + 0.45, 0.6], [tr, 0.7]], 20);
  for (let k = -1; k <= 3; k++) {
    K.push(tx, 0, tz, (k / 8) * TAU); K.push(0, 0, tr - 0.04);
    for (let f = -1; f <= NF; f++) {
      const y = f < 0 ? 1.2 : F0 + f * FH + 0.6;
      if (f === NF && k > 2) continue;
      win(K, hole(0, y + 1.0, 0.8, f === NF ? 1.6 : 2.0), { flat: true, arch: 0.4, rows: 2, lite: true, lit: (k + f) % 3 === 0, key: false, t: 0.1, fd: 0.14 });
    }
    K.pop(); K.pop();
  }
  // wraparound balcony on the turret
  stoneM(K, COL.ivory); K.lathe(tx, F0 + 0.1, tz, [[tr, -0.3], [tr + 0.55, 0.1], [tr + 0.55, 0.3], [tr, 0.3]], 12, { a0: -0.5, arc: 2.6 });
  const bp = (k) => { const a = -0.5 + (k / 6) * 2.6; return [tx + Math.cos(a) * (tr + 0.48), F0 + 0.4, tz + Math.sin(a) * (tr + 0.48)]; };
  for (let k = 0; k < 6; k++) ironRail(K, bp(k), bp(k + 1), 0.9, { fancy: false, knob: k % 2 === 0 });
  const P = c.dome(K, tx, T1 + 0.4, tz, tr + 0.2, 3.6, { col: ROOF, ribs: 10, rib: COL.brass, rw: 0.06, seg: c.seg(24, 14), point: 0.45, onion: 0.18, base: false });
  brass(K); { const [q, yy] = P(0.35); c.hring(K, tx, T1 + 0.4 + yy, tz, q + 0.03, 0.06, 24, 4); }
  finial(K, tx, T1 + 3.8, tz, 1.0);
  c.flagPole(C, tx, T1 + 4.6, tz, 2.2, 2.0, 1.1, [PLUM, 0xfff0dc, COL.gold], { pole: COL.brass });

  // entrance canopy
  K.push(0, 0, hd);
  const cw = 2.0, cd = 2.1, cy = 3.7;
  const vaultP = (u, v) => { const a = u * Math.PI; return [Math.cos(a) * cw, cy + Math.sin(a) * 0.9, v * cd]; };
  for (let i = 0; i < 8; i++) { K.mat(i % 2 ? 0xfff0dc : PLUM, 'cloth'); K.grid(2, 1, (u, v) => vaultP((i + u) / 8, v), { two: true }); }
  brass(K); for (const z of [0.05, cd / 2, cd]) K.tube(Array.from({ length: 13 }, (_, k) => vaultP(k / 12, z / cd)), 0.06, 5);
  enamel(K, PLUM); K.extrude(arc(0, cy, cw, 0.9, 12), cd - 0.05, cd + 0.02, { b: 0 });
  for (const s of [-1, 1]) {
    K.mat(PLUM, 'cloth'); K.box(s * cw, cy - 0.15, cd / 2, 0.04, 0.3, cd, { b: 0 });
    brass(K); K.box(s * cw, cy - 0.3, cd / 2, 0.06, 0.05, cd, { b: 0 });
    K.lathe(s * (cw - 0.1), 0, 1.35, [[0.16, 0], [0.14, 0.3], [0.06, 0.45], [0.05, cy - 0.3], [0.1, cy]], 8);
    K.tube([[s * (cw - 0.1), cy - 0.9, 1.35], [s * (cw - 0.1), cy - 0.3, 1.8], [s * (cw - 0.1), cy - 0.05, cd - 0.1]], 0.03, 4);
    K.tube([[s * (cw - 0.1), cy - 0.05, 0], [s * (cw - 0.1), cy - 0.05, cd]], 0.04, 4);
  }
  K.mat(0xffd890, 'plain', FX.glow); K.ball(0, cy + 0.1, 1.2, 0.2, 0.24, 0.2, 10, 7);
  // five stars on the canopy face
  for (let i = 0; i < 5; i++) { const a = Math.PI * (0.2 + i * 0.15); K.push(Math.cos(a) * 1.3, cy + 0.05 + Math.sin(a) * 0.5, cd + 0.03); K.mat(COL.gold, 'plain', CFX.lamp); K.extrude(Array.from({ length: 10 }, (_, k) => { const q = HP + (k / 10) * TAU, r = k % 2 ? 0.06 : 0.14; return [Math.cos(q) * r, Math.sin(q) * r]; }), 0, 0.03, { b: 0, back: false }); K.pop(); }
  // name above
  balcony(K, 0, F0 + 0.45, 3.0, 0.5, { stone: false, fancy: true });
  enamel(K, 0x5a3270); K.box(0, F0 + 1.05, 0.62, 4.4, 0.85, 0.12, { b: 0.03 });
  plaque(C, 'HOTEL VERDURE', 0, F0 + 1.05, 0.68, 4.2, 0.72, { bg: '#5a3270', fg: '#ffe08a', size: 0.85, f: 0.06, d: 0.06 });
  for (const s of [-1, 1]) c.banner(C, s * 1.3, F0 + FH * 2 + 2.9, 0.45, 0.7, 2.6, PLUM, { trim: COL.gold, mark: c.polyPts(1, 4, HP), point: true, tail: 0.3 });
  K.pop();
  K.pop();

  const fz = zc + hd;
  stoop(K, fz - 0.3, E, 3.4, { mat: 0xa82a48, runner: true, edge: COL.gold, mw: 2.0, out: 0.6 });
  trough(K, -5.2, 0, fz + 0.6, 3.6, 0.6, { flowers: BLOOMS.lilac, h: 0.45 });
  trough(K, 3.8, 0, fz + 0.6, 1.4, 0.6, { flowers: BLOOMS.rose, h: 0.45 });
  for (const s of [-1, 1]) topiaryPot(K, s * 2.55, 0, fz + 0.6, 0.8, { kind: 'cone', col: PLUM, round: true });
  // luggage trolley
  K.push(-5.0, 0, E - 0.25, 0.15);
  brass(K); K.box(0, 0.25, 0, 1.2, 0.06, 0.6, { b: 0 });
  for (const s of [-1, 1]) K.rod([s * 0.55, 0.25, 0], [s * 0.55, 1.5, 0], 0.025, 0.025, 5);
  K.tube(arc(0, 1.5, 0.55, 0.4, 8).map(([x, y]) => [x, y, 0]), 0.025, 5);
  K.mat(0x8a4a30, 'plain', CFX.enamel); K.box(-0.1, 0.5, 0, 0.8, 0.45, 0.45, { b: 0.04 });
  K.mat(0x3a7a8a, 'plain', CFX.enamel); K.box(0, 0.9, 0, 0.6, 0.35, 0.38, { b: 0.04 });
  K.mat(0x303038); for (const s of [-1, 1]) for (const q of [-1, 1]) K.ball(s * 0.5, 0.1, q * 0.25, 0.1, 0.1, 0.04, 6, 4);
  K.pop();
  return 18;
}
