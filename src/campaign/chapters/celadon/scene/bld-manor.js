import { c, TAU, COL, ASHLAR, BLOOMS, hole, wall, archPts, brass, iron, enamel, stoneM, block, arc, moulding, footing, rustic, courses, pilaster, course, entablature, pediment, win, entry, stoop, balcony, cresting, finial, sconce, trail, ivyPatch, clearOf, garland, wisteria, topiaryPot, trough, mansard, lucarne, stack, plaque } from './bld-kit.js';

// Celadon Mansion: a Second Empire house with a tall mansard, iron balconies and ivy.

const WALL = 0xf1e2c6, TRIM = 0xfff5e2, ROOF = 0x4a8a84, ROOF2 = 0x6aa89c, SASH = 0x3c6458, ROSES = [0xe84a6a, 0xff8aa0, 0xfff0e8];

function crest(K, x, y, z, r) {
  K.push(x, y, z);
  brass(K); c.disc(K, 0, 0, 0, r, 0.08, 24);
  enamel(K, SASH); c.disc(K, 0, 0, 0.08, r * 0.82, 0.04, 24, 0);
  // a teacup in relief, for the landlady
  brass(K, COL.gold);
  K.extrude([...arc(0, r * 0.15, r * 0.38, r * 0.42, 10, Math.PI, TAU)], 0.12, 0.18, { b: 0.01, back: false });
  K.torus(r * 0.42, -r * 0.02, 0.15, r * 0.12, r * 0.035, 10, 4);
  block(K, 0, -r * 0.36, r * 0.9, r * 0.08, 0.06, 0.12);
  for (const s of [-1, 0, 1]) K.tube([[s * r * 0.16, r * 0.25, 0.15], [s * r * 0.16 + r * 0.06, r * 0.38, 0.15], [s * r * 0.16, r * 0.52, 0.15]], r * 0.025, 4);
  for (const s of [-1, 1]) { K.tube(Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [s * (r * 1.05 + t * r * 1.5), -r * 0.6 + Math.sin(t * 5) * r * 0.18, 0.06]; }), (t) => 0.06 - t * 0.03, 5); K.torus(s * r * 2.6, -r * 0.5, 0.06, r * 0.16, 0.035, 10, 4); K.ball(s * r * 1.7, -r * 0.15, 0.06, 0.12, 0.12, 0.06, 8, 5); }
  K.pop();
}

export function manor(C, b) {
  const { K } = C, E = b.d / 2, hw = b.w / 2 - 0.5, hd = E - 1.5, zc = -0.9; // body shifted back to leave room for the portico
  const F = [0.8, 4.6, 8.2, 11.4], H = F[3];
  K.push(0, 0, zc);
  footing(K, hw, hd, F[0], 1.5, { row: 0.4 });
  const xsF = [-7.3, -4.6, 4.6, 7.3];

  c.allSides(K, hw, hd, (w, i) => {
    const front = i === 0, xs = front ? xsF : i === 2 ? [-7.2, -3.6, 0, 3.6, 7.2] : [-2.4, 2.4], all = [];
    const lite = i !== 0;
    for (let f = 0; f < 3; f++) {
      const y = F[f], fh = F[f + 1] - y, wh = [2.6, 2.6, 2.0][f], wy = y + [0.55, 0.4, 0.6][f];
      const ws = xs.map((x) => hole(x, wy + wh / 2, f === 2 ? 1.3 : 1.4, wh));
      const mid = front ? hole(0, y + fh / 2, 6.0, fh) : null;
      const holes = mid ? [...ws, mid] : ws; all.push(...holes);
      if (f === 0) { if (i === 2) courses(K, -w, w, y, y + fh, holes, ASHLAR[1], 0.5); else rustic(K, -w, w, y, y + fh, holes, ASHLAR[1], 0.55); }
      else { K.mat(WALL, 'plaster'); wall(K, -w, w, y, y + fh, holes, [0.92, 1, f === 2 ? 0.8 : 0.95]); }
      ws.forEach((h, k) => win(K, h, {
        arch: f === 0 ? 0.7 : f === 2 ? 0.25 : 0, wall: ASHLAR[1], frame: SASH, trim: TRIM, rows: 3, lite: i === 2,
        lit: (k + f * 2 + i) % 3 === 0, curtain: (k + f) % 2 ? 0xe8b8b0 : 0xf8ecd8,
        head: f === 1 ? (front ? (k % 3 ? 'seg' : 'ped') : 'cap') : f === 2 ? 'cap' : undefined,
        shutter: f === 1 && !front && i !== 2 ? SASH : f === 2 && i === 2 ? SASH : null, sw: 0.5,
        rail: f === 2 && front ? true : f === 1 && i === 2 ? true : null,
        flowers: f === 0 && front ? ROSES : f === 2 && i % 2 ? BLOOMS.lilac : null, boxCol: SASH,
        apron: f === 1 && i % 2 === 1,
      }));
    }
    if (front) for (const s of [-1, 1]) {
      balcony(K, s * 5.95, F[1] + 0.3, 5.0, 0.95, { flowers: s < 0 ? ROSES : BLOOMS.lilac, boxCol: SASH });
      for (let k = 0; k < 5; k++) trail(K, s * 5.95 - 2 + k + K.rnd(-0.2, 0.2), F[1] + 0.9, 1.0, K.rnd(0.5, 1.3));
    }
    if (i % 2) balcony(K, 0, F[1] + 0.3, 7.0, 0.7, { fancy: false, flowers: BLOOMS.gold, boxCol: SASH });
    // ivy climbs the corners
    const skip = clearOf(all, -0.05, w);
    if (front) { ivyPatch(K, -w + 1.0, 0.3, 11, 1.6, { skip, z: 0.14, flowers: ROSES, nf: 0.08 }); ivyPatch(K, w - 1.0, 0.3, 7.5, 1.3, { skip, z: 0.14 }); ivyPatch(K, -5.95, 0.3, 4.2, 0.7, { skip, z: 0.1 }); ivyPatch(K, 5.95, F[2], 3.2, 0.7, { skip, z: 0.1, flowers: ROSES }); }
    else if (i === 3) { ivyPatch(K, 0, 0.3, 10.5, 1.6, { skip, z: 0.12, flowers: ROSES }); ivyPatch(K, w - 0.8, 0.3, 8, 1.2, { skip, z: 0.12 }); }
    else if (i === 1) ivyPatch(K, -w + 0.8, 0.3, 8, 1.2, { skip, z: 0.12 });
    else { ivyPatch(K, 5.4, 0.3, 9, 1.4, { skip, z: 0.12, flowers: BLOOMS.white }); ivyPatch(K, -1.8, 0.3, 6, 1.0, { skip, z: 0.12 }); }
  });
  c.quoins(K, hw, hd, F[1], H, TRIM, 1.15);
  course(K, hw, hd, F[1] - 0.15, TRIM, 0.22, 0.3);
  course(K, hw, hd, F[2] - 0.1, TRIM, 0.14, 0.2);
  const R0 = entablature(K, hw, hd, H, { s: 0.85, step: 0.8, frieze: 0xd8c8aa });

  // mansard
  const M = mansard(K, hw + 0.1, hd + 0.1, R0, 3.6, 1.2, { col: ROOF, alt: ROOF2, tw: 0.75, step: 0.55, bulge: 0.5, cap: 1.3, ridge: 0x3a6a68, skip: (p) => Math.abs(p[0]) < 2.8 });
  c.allSides(K, hw + 0.1, hd + 0.1, (w, i) => {
    const xs = i === 0 ? xsF : i === 2 ? [-7.2, -3.6, 0, 3.6, 7.2] : [-2.2, 2.2];
    xs.forEach((x, k) => { K.push(x, R0 + 0.55, -0.05); lucarne(K, { w: 1.6, h: 2.4, dep: 1.5, roof: 0x3a6a68, frame: SASH, lit: (i + k) % 3 === 1, flowers: i === 0 && k % 3 === 0 ? ROSES : null, boxCol: SASH }); K.pop(); });
    const a = (i % 2 ? M.td : M.tw) - 0.1, d = (i % 2 ? M.tw : M.td) - 0.1 - (i % 2 ? hw : hd) - 0.1;
    cresting(K, [-a, M.top, d], [a, M.top, d], 0.55);
  });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) finial(K, sx * (M.tw - 0.1), M.top, sz * (M.td - 0.1), 0.9);
  stack(C, -6.2, -1.6, R0 + 2, M.peak + 1.6, { w: 1.6, smoke: true });
  stack(C, 6.2, -1.2, R0 + 2, M.peak + 1.6, { w: 1.6 });
  stack(C, 7.6, 1.6, R0 + 2, M.peak + 1.0, { w: 1.0 });

  // central pavilion
  const pw = 3.1, pz = 0.7;
  K.push(0, 0, hd);
  stoneM(K, WALL);
  for (const s of [-1, 1]) K.box(s * (pw - 0.15), H / 2, pz / 2, 0.3, H + 0.4, pz, { b: 0.03 });
  stoneM(K, COL.base); for (const s of [-1, 1]) K.box(s * (pw - 0.6), 0.2, pz / 2, 1.4, 1.2, pz + 0.12, { b: 0.03 });
  K.push(0, 0, pz);
  const D = hole(0, 1.95, 2.5, 3.7), W1 = hole(0, F[1] + 1.75, 2.0, 2.9), W2 = hole(0, F[2] + 1.6, 1.6, 2.2);
  rustic(K, -pw, pw, 0, F[1], [D], ASHLAR[1], 0.55);
  entry(K, D, { col: 0x2e5a4c, rise: 1.0, d: 0.35, fw: 0.28, key: COL.brass, wall: ASHLAR[1] });
  K.mat(WALL, 'plaster'); wall(K, -pw, pw, F[1], F[2], [W1], [0.92, 1, 0.95]); wall(K, -pw, pw, F[2], H + 0.4, [W2], [0.92, 1, 0.85]);
  win(K, W1, { arch: 1.0, frame: SASH, trim: TRIM, lit: true, curtain: 0xc86070, fan: true, key: COL.brass, cols: 3, sill: false });
  win(K, W2, { arch: 0.8, frame: SASH, trim: TRIM, curtain: 0xf8ecd8, rail: true, key: COL.brass });
  for (const s of [-1, 1]) {
    pilaster(K, s * (pw - 0.35), F[1], H + 0.3, 0.6, TRIM, 0.18, { flute: true, cap: COL.brass });
    // niches with urns
    stoneM(K, 0xcdbb9c); K.face(archPts(0.8, 1.8, 0.4, 8).map(([a, q]) => [s * 1.85 + a, F[1] + 0.9 + q, 0.02]), [0, 0, 1], 0.85);
    stoneM(K, TRIM); moulding(K, arc(s * 1.85, F[1] + 2.3, 0.4, 0.4, 8), 0.1, 0.08); block(K, s * 1.85, F[1] + 0.85, 1.0, 0.12, 0.3);
    c.urn(K, s * 1.85, F[1] + 0.9, 0.2, 0.75, TRIM, ROSES);
    stoneM(K, TRIM); c.disc(K, s * 1.8, F[2] + 1.7, 0, 0.42, 0.08, 16); brass(K); K.torus(s * 1.8, F[2] + 1.7, 0.1, 0.3, 0.04, 16, 4);
  }
  stoneM(K, TRIM); K.box(0, F[2], 0.1, pw * 2 + 0.3, 0.22, 0.24, { skip: 'z' });

  // portico carrying the main balcony
  const pd = 1.45, by = F[1] + 0.3;
  for (const s of [-1, 1]) for (const o of [2.0, 2.75]) {
    stoneM(K, TRIM); K.box(s * o, 0.3, pd - 0.3, 0.62, 0.8, 0.62, { b: 0.04 });
    c.column(K, s * o, 0.7, pd - 0.3, 0.22, by - 0.7 - 0.75, TRIM);
  }
  stoneM(K, TRIM);
  K.box(0, by - 0.5, pd / 2, pw * 2 + 0.2, 0.55, pd + 0.1, { b: 0.04 });
  K.box(0, by - 0.12, pd / 2 + 0.05, pw * 2 + 0.5, 0.24, pd + 0.3, { b: 0.05 });
  plaque(C, 'CELADON MANSION', 0, by - 0.5, pd + 0.05, 3.8, 0.44, { f: 0.04, d: 0.05, px: 96, track: 0.14 });
  c.balustrade(K, [-pw, by, pd], [pw, by, pd], 0.95, TRIM);
  for (const s of [-1, 1]) {
    c.balustrade(K, [s * pw, by, 0.15], [s * pw, by, pd], 0.95, TRIM);
    stoneM(K, TRIM); K.box(s * pw, by + 0.55, pd, 0.5, 1.1, 0.5, { b: 0.04 });
    c.urn(K, s * pw, by + 1.1, pd, 0.9, TRIM, ROSES);
    K.push(s * 2.38, 0, pd); sconce(K, 0, 2.7, 1.1); K.pop();
  }
  for (const s of [-1, 1]) {
    garland(K, [s * 3.0, by + 0.9, pd + 0.22], [s * 1.2, by + 0.95, pd + 0.22], 0.35, ROSES, 7);
    for (let k = 0; k < 4; k++) wisteria(K, s * (2.15 + k * 0.3), by - 0.05, pd + 0.3, K.rnd(0.5, 1.0));
    ivyPatch(K, s * 2.4, 0.2, 3.6, 0.45, { z: pd + 0.02, flowers: [0xb48cff, 0xd8b8ff], nf: 0.2 });
  }

  // pavilion crown: segmental pediment and a tall domed mansard
  K.pop();
  K.push(0, 0, pz - 2.6);
  const P0 = entablature(K, pw, 2.6, H + 0.3, { s: 0.8, frieze: SASH, dots: COL.gold, gap: 0.7 });
  stoneM(K, WALL); K.box(0, (H + P0) / 2 - 0.2, 0, pw * 2, P0 - H + 0.3, 5.2, { b: 0 });
  const M2 = mansard(K, pw + 0.1, 2.7, P0, 4.6, 1.1, { col: ROOF, alt: ROOF2, bulge: 1.1, tw: 0.7, step: 0.55, cap: 0.9, ridge: COL.brass, rr: 0.1 });
  K.push(0, P0 - 0.05, 2.75);
  stoneM(K, TRIM); K.extrude(arc(0, 0, 2.6, 2.3, 16), -1.2, 0.15, { b: 0.05 });
  stoneM(K, 0xdccaa8); K.face(arc(0, 0.2, 2.2, 1.85, 16).map(([a, q]) => [a, q, 0.16]), [0, 0, 1]);
  stoneM(K, TRIM); moulding(K, arc(0, 0, 2.5, 2.2, 16), 0.28, 0.35); K.box(0, 0.1, 0.2, 5.8, 0.25, 0.4);
  crest(K, 0, 1.0, 0.17, 0.62);
  finial(K, 0, 2.4, 0.1, 0.8);
  K.pop();
  for (const i of [1, 3]) c.facade(K, i, pw, 2.6, () => { K.push(0, P0 + 2.2, 0.15); stoneM(K, TRIM); c.disc(K, 0, 0, -1.2, 0.75, 1.2, 16); c.porthole(K, 0, 0, 0.5, { col: COL.brass, bolts: false, cross: SASH, lit: true }); K.pop(); });
  c.allSides(K, M2.tw - 0.1, M2.td - 0.1, (w) => cresting(K, [-w, M2.top, 0], [w, M2.top, 0], 0.6, COL.brass));
  finial(K, 0, M2.peak - 0.1, 0, 1.6);
  K.pop();
  K.pop();
  K.pop();

  const fz = zc + hd, dz = fz + pz;
  stoop(K, dz - 0.3, E, 3.4, { mat: 0x8a2e3a, runner: true, edge: COL.gold, out: 0.45 });
  for (const s of [-1, 1]) {
    topiaryPot(K, s * 3.75, 0, E - 0.45, 1.05, { kind: 'cone', col: SASH });
    trough(K, s * 6.9, 0, fz + 0.75, 4.6, 0.8, { flowers: s < 0 ? ROSES : BLOOMS.lilac, h: 0.55 });
    trough(K, s * 6.9, 0, fz + 1.65, 4.2, 0.6, { flowers: BLOOMS.white, h: 0.3, tall: 0.8 });
  }
  return 16;
}
