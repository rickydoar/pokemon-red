import { fountainWater, spray } from '../../../../../hd/world/regions/viridian/fx.js';
import { FX, CFX, parts, c, vp, cp, qp, HP, TAU, qn, seg, face, V, BLOOM, BUNTING } from './lib.js';
import { anchor, lamp, bannerMast, bench, planter, roundBed, urn, stall, cafe, bunting, flagPole, board, cargo } from './props.js';
import { townhouse, clockTower } from './houses.js';
import { puffs } from './fx.js';
import { PLAZA, SITE, AT } from '../../layout/vermilion.js';
import { TY, paveD, LAWNS, northRoad } from '../../look/vermilion-plan.js';

const enamel = (K, col) => K.mat(col, 'plain', CFX.enamel);
const metal = (K, col = V.iron) => K.mat(col, 'plain', FX.gloss);
const [PX, PZ, PR] = PLAZA;

/** The anchor fountain at the heart of the plaza. */
function fountain(X) {
  const R = 3.6, n = seg(40, 24);
  X.chunk((C, K) => {
    K.push(PX, TY, PZ);
    K.mat(V.stone, 'stone'); K.lathe(0, -0.2, 0, [[R + 0.5, 0, 0.8], [R + 0.5, 0.32], [R + 0.1, 0.34]], n);
    K.mat(V.brick, 'masonry'); K.us *= 2.2; K.lathe(0, 0.1, 0, [[R, 0, 0.8], [R, 0.6]], n);
    K.mat(V.stoneLight, 'stone'); K.lathe(0, 0.68, 0, [[R - 0.02, 0], [R + 0.16, 0.05], [R + 0.16, 0.2, 1.05], [R + 0.08, 0.26], [R - 0.35, 0.26], [R - 0.4, 0.15], [R - 0.4, -0.3, 0.6]], n);
    for (let i = 0; i < 8; i++) {
      K.push(0, 0, 0, (i / 8) * TAU + Math.PI / 8);
      K.mat(V.stoneLight, 'stone'); K.box(0, 0.55, R, 0.6, 1.1, 0.7, { b: 0.05 });
      metal(K, V.gold); K.ball(0, 1.25, R, 0.2, 0.2, 0.2, 8, 6);
      enamel(K, V.navy); K.box(0, 0.55, R + 0.36, 0.36, 0.36, 0.03, { b: 0 });
      K.pop();
    }
    // pedestal and upper bowl
    K.mat(V.stoneLight, 'stone');
    K.lathe(0, 0.4, 0, [[1.3, 0, 0.8], [1.2, 0.5], [0.8, 0.7], [0.6, 1.3], [0.7, 1.6], [1.7, 2.0], [1.9, 2.25], [1.9, 2.4], [1.7, 2.4], [1.6, 2.2, 0.7]], seg(28, 16));
    enamel(K, V.navy); K.lathe(0, 1.15, 0, [[0.8, 0], [0.72, 0.2]], 20);
    K.mat(V.stoneLight, 'stone'); K.lathe(0, 2.6, 0, [[0.7, 0], [0.6, 0.4], [0.45, 0.6], [0.5, 1.1], [0.75, 1.25], [0.75, 1.45], [0, 1.45]], 16);
    // gilded anchor inside a ship's wheel, turning slowly
    metal(K, V.gold); K.cyl(0, 4.0, 0, 0.2, 0.12, 0.6, 8);
    C.spin(0, 5.9, 0, [0, 1, 0], 0.5, (S) => {
      metal(S, V.gold); S.torus(0, 0, 0, 1.35, 0.09, 32, 6);
      for (let i = 0; i < 8; i++) { S.push(0, 0, 0, 0, 0, (i / 8) * TAU + Math.PI / 8); S.lathe(0, 1.3, 0, [[0.07, 0], [0.12, 0.25], [0.1, 0.45], [0, 0.55]], 6); S.pop(); }
      anchor(S, 0, -1.25, 0, 1.2, 0xf4bc48);
    }, -1);
    cp.gull(K, 2.4, 0.94, 2.5, 0.8, 1.3);
    K.pop();
  }, { name: 'fountain' });
  X.circ(PX, PZ, R + 0.4);
  X.take(PX, PZ, R + 1);
  const jets = [];
  for (let i = 0; i < 8; i++) jets.push({ a: (i / 8) * TAU, r0: R - 0.5, y0: 0.7, r1: 2.2, y1: 0.7, lift: 1.3, w: 0.07 });
  const w = fountainWater({ pools: [{ y: 0.72, r: R - 0.38, hits: [2.2, 2.1] }, { y: 2.72, r: 1.7, hits: [0.8] }], jets, falls: [{ r0: 1.9, y0: 2.75, r1: 2.15, y1: 0.72 }] });
  w.position.set(PX, TY, PZ); X.object(w);
  X.object(spray([{ p: [PX, TY + 0.8, PZ + 2.2], v: [0, 1.6, 0], spread: 1.2, life: 0.6, n: 14, size: 0.05 }, { p: [PX, TY + 0.8, PZ - 2.2], v: [0, 1.6, 0], spread: 1.2, life: 0.6, n: 14, size: 0.05 }, { p: [PX + 2.2, TY + 0.8, PZ], v: [0, 1.6, 0], spread: 1.2, life: 0.6, n: 14, size: 0.05 }, { p: [PX - 2.2, TY + 0.8, PZ], v: [0, 1.6, 0], spread: 1.2, life: 0.6, n: 14, size: 0.05 }]));
}

/** Octagonal bandstand. */
function bandstand(C) {
  const { K } = C, r = 2.7, n = 8, a0 = Math.PI / 8;
  K.mat(V.brick, 'masonry'); K.us *= 2.2; K.cyl(0, -0.4, 0, r + 0.3, r + 0.3, 0.9, n, { a0 });
  K.mat(V.deck, 'planks'); K.cyl(0, 0.5, 0, r + 0.35, r + 0.35, 0.08, n, { a0, b: 0 });
  K.mat(V.stoneLight, 'stone'); K.box(0, 0.15, r + 0.6, 1.8, 0.4, 0.6);
  const P = (i) => { const a = a0 + (i / n) * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; };
  for (let i = 0; i < n; i++) {
    const [x, z] = P(i), [x2, z2] = P(i + 1);
    enamel(K, V.white); K.cyl(x, 0.5, z, 0.12, 0.1, 2.9, 8); K.beam([x, 3.3, z], [x2, 3.3, z2], 0.16, 0.26, { ext: 0.1 });
    if ((z + z2) / 2 < r * 0.8) c.railing(K, [x, 0.58, z], [x2, 0.58, z2], 0.8, V.navy, { gap: 0.35 });
  }
  parts.coneRoof(K, 0, 3.5, 0, r + 0.8, 2.6, { seg: n, a0, flat: true, col: V.red, alt: V.redLight, ridge: V.white, flare: 0.5, tw: 0.55, step: 0.45, lite: true });
  parts.lantern(K, 0, 2.8, 0, 1.5, V.navy);
  flagPole(C, 0, 6.4, 0, 1.6, 1.3, 0.7, [V.navy, V.white]);
}

/** Kerb stones tracing the edge of a lawn. */
function kerb(K, [cx, cz, rx, rz]) {
  const per = Math.PI * (rx + rz), n = Math.round(per / 0.9);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, x = cx + Math.cos(a) * rx, z = cz + Math.sin(a) * rz;
    const ox = cx + Math.cos(a) * (rx + 1.2), oz = cz + Math.sin(a) * (rz + 1.2);
    if (paveD(ox, oz) > 0) continue;
    const tx = -Math.sin(a) * rx, tz = Math.cos(a) * rz;
    K.mat(K.vary(V.stoneLight, 0.06), 'stone'); K.rbox(x, TY + 0.04, z, per / n - 0.05, 0.22, 0.3, 0, Math.atan2(-tz, tx), 0, { b: 0.04, skip: 'y' });
  }
}

function streets(X) {
  X.chunk((C, K) => {
    const P = (x, z, r, f, col, o) => X.put(C, x, z, r, f, col, o);
    const L = (x, z, r = 0, o) => P(x, z, r, (k) => lamp(k, o), 0.25, { r: 0.15, slack: 1.0 });
    const bed = (x, z, r, i, s = 0.8, dir = 0) => { if (P(x, z, 0, (k) => roundBed(k, r, BLOOM[i % 5], true), r, { r: r * 0.8 })) X.palm(x, z, s, dir, { y: TY + 0.45 }); };
    const seat = (x, z, r) => P(x, z, r, bench, [1, 0.35], { r: 0.4 });
    const box2 = (x, z, r, len, i, o) => P(x, z, r, (k) => planter(k, len, 1.1, BLOOM[i % 5], { alt: BLOOM[(i + 1) % 5], ...o }), [len / 2, 0.55], { r: 0.6 });
    for (const l of LAWNS) kerb(K, l.oval);

    // ---- north avenue ----
    for (const z of [-70.5, -62.5]) for (const s of [-1, 1]) {
      const x = -8 + s * 6.3;
      bed(x, z, 1.15, z + s + 100, 0.85, s < 0 ? 0 : Math.PI);
    }
    for (const z of [-40]) for (const s of [-1, 1]) {
      const x = -8 + s * 5.6;
      if (z === -40 && s > 0) continue;
      L(x, z, HP, { flowers: BLOOM[0] });
    }
    for (const s of [-1, 1]) P(-8 + s * 6, -66.5, s < 0 ? 0 : Math.PI, (k, p) => bannerMast(p, 5.5, V.red), 0.3, { r: 0.15, slack: 1.0 });
    box2(-1.6, -55.5, HP, 3, 2);
    // gateway masts where the avenue enters town
    for (const s of [-1, 1]) P(-8 + s * 5.8, -45.5, s < 0 ? 0 : Math.PI, (k, p) => bannerMast(p, 6, V.navy), 0.3, { r: 0.15, slack: 1.0 });

    // ---- plaza rim ----
    const rim = (deg, r) => { const a = (deg * Math.PI) / 180; return [PX + Math.cos(a) * r, PZ + Math.sin(a) * r]; };
    // exits: north 270, east 0, south ~85, south-west ~150, west 190, north-east 320
    const masts = [];
    for (const [i, deg] of [240, 300, 125, 215].entries()) {
      const [x, z] = rim(deg, PR + 1.6);
      if (P(x, z, face(x, z, PX, PZ), (k, p) => bannerMast(p, 6.5, i % 2 ? V.navy : V.red), 0.3, { r: 0.15, slack: 1.2 })) masts[i] = [x, TY + 6.6, z];
    }
    for (const [a, b] of [[0, 3], [2, 3]]) if (masts[a] && masts[b]) bunting(C, masts[a], masts[b], 1.0, BUNTING, 0.6);
    for (const [i, deg] of [228, 135, 168, 205, 310, 40].entries()) {
      const [x, z] = rim(deg, PR - 1.6);
      if (i % 2) seat(x, z, face(x, z, PX, PZ)); else box2(x, z, face(x, z, PX, PZ), 2.6, i);
    }
    for (const deg of [338, 20, 62, 108]) { const [x, z] = rim(deg, PR + 0.4); L(x, z, face(x, z, PX, PZ)); }

    // ---- north-west park ----
    P(-33, -28.5, 1.1, (k, p) => bandstand(p), 3.0, { r: 2.6 });
    box2(-27.5, -26.5, 1.2, 2.6, 0); box2(-37.5, -25.5, 0.3, 2.6, 1);
    seat(-28.5, -31, 1.9);
    X.add('tree', -40.5, -31, 0.9, { solid: 0.5, space: 3 });
    X.add('hibiscus', -36, -32, 1.1); X.add('hibiscus', -30, -24.6, 0.9, { variant: 1 });
    // beside the Center
    bed(-17.5, -42.5, 1.4, 1, 0.75, 2.5);
    P(-17.5, -39.3, 0.6, (k) => urn(k, BLOOM[2]), 0.4);
    P(-30, -36.5, 0.3, (k) => bench(k), [1, 0.35]);

    // ---- west side ----
    box2(-27, -22.3, 0, 3, 3); box2(-27.5, -13.6, 0, 3, 4);
    P(-28, -10.3, 0, (k) => roundBed(k, 1.6, BLOOM[4]), 1.6);
    seat(-25, -10.5, HP); seat(-31, -10.3, -HP);
    X.add('tree', -37, -8.5, 0.85, { solid: 0.5, space: 3 });
    X.hedgeRow(-41, -11.5, -34, -11.5, 0.9, { solid: true });
    L(-33, -3.6, 0); L(-26, 1.6, 0.4);
    P(-37.5, 3.8, Math.PI, (k) => planter(k, 3, 1.1, BLOOM[0]), [1.5, 0.55]);

    // ---- palm garden between the gym road and the harbour way ----
    X.palm(-16, 6.5, 0.95, 0.5, { variant: 2, solid: true });
    X.palm(-19.5, 8.5, 0.75, 2.6, { solid: true });
    P(-13.5, 4.2, 0, (k) => roundBed(k, 1.3, BLOOM[1]), 1.3);
    seat(-11.5, 8.5, 1.2); seat(-17, 2.6, Math.PI + 0.4); seat(-20.5, 4.5, -1.2);
    P(-15.5, 10, 0.3, (k) => vp.picnicTable(k), [1, 0.9]);
    X.add('hibiscus', -18, 5.5, 1.0, { variant: 0 }); X.add('palmlet', -14, 7.5, 1.0);
    P(-30, 2.9, 0, (k) => vp.flowerCart(k), [1.0, 0.6], { r: 0.5 });
    // way down to the pier
    for (const [x, z, s] of [[-9.5, 10, 1], [6.5, 6, -1]]) L(x, z, 0.5 * s);

    // ---- market ----
    const S = (x, z, r, col, kind, t) => P(x, z, r, (k, p) => stall(p, col, kind, t), [1.7, 1.0], { r: 1.1 });
    S(3.5, -33.5, -HP, V.red, 'fruit', 'ORANGES');
    S(17.5, -21.5, 0.05, V.ochre, 'bread', 'BAKERY');
    S(22, -20.5, -0.05, V.navyLight, 'goods', 'SUPPLIES');
    S(6.5, -20.5, -0.5, V.redLight, 'flowers', 'FLOWERS');
    S(7.5, -34, HP * 0.9, 0x3a8a8a, 'shells', 'CURIOS');
    P(3.5, -29.5, 0.4, (k) => vp.produceStack(k), 0.9);
    P(19.8, -24.5, 0.2, (k) => cargo(k, 1), [1.2, 1.0]);
    P(9.5, -19.5, 0.3, (k, p) => cafe(p, V.red), 1.1, { r: 0.9 });
    P(0.5, -28.5, 0, (k, p) => board(p, 'SAILINGS'), [1.1, 0.2], { r: 0.6 });
    // festoon over the market
    const poles = [[8.5, -24.5], [15, -25.5], [24.5, -24], [25, -17.5]];
    const up = poles.filter(([x, z]) => P(x, z, 0, (k) => { enamel(k, V.white); k.cyl(0, -0.2, 0, 0.1, 0.08, 4.8, 8); enamel(k, V.red); k.cyl(0, 0, 0, 0.14, 0.12, 1, 8); metal(k, V.gold); k.ball(0, 4.7, 0, 0.14, 0.14, 0.14, 8, 5); }, 0.15, { r: 0.1, slack: 1.2 }));
    for (let i = 0; i < up.length - 1; i++) bunting(C, [up[i][0], TY + 4.5, up[i][1]], [up[i + 1][0], TY + 4.5, up[i + 1][1]], 0.6);

    // ---- café garden south of the east street ----
    P(12.5, -4.8, 0.3, (k, p) => cafe(p, V.navyLight), 1.1, { r: 0.9 });
    P(17.5, -4.2, 1.2, (k, p) => cafe(p, V.red), 1.1, { r: 0.9 });
    P(22.5, -4.8, 2, (k, p) => cafe(p, V.ochre), 1.1, { r: 0.9 });
    box2(15, -8.3, 0, 3.5, 2); box2(21, -8, 0, 3.5, 0);
    X.palm(6.8, -4, 0.8, 0.3, { solid: true });
    X.add('hibiscus', 8, -2.8, 0.9, { variant: 1 });
    X.palm(26, -21.5, 0.85, 2.8, { solid: true });
    X.palm(26, 4, 0.8, 1.5, { solid: true });
    X.add('palmlet', 25.5, 0.5, 1.1);
    for (const x of [11, 24]) L(x, -8.6 + (x > 25 ? 1 : 0), 0);
    L(36.5, -8.5, 0); L(29.5, -17.5, 0);
    X.add('tree', 40, -1.5, 0.9, { space: 3 });
    X.add('hibiscus', 36, -3.5, 1.1);

    // ---- around the mart ----
    P(1.5, -39, 0.9, (k) => urn(k, BLOOM[1]), 0.4);
    bed(11.5, -43, 1.2, 3, 0.75, 1.5);
    P(16, -43.5, 0, (k) => bench(k), [1, 0.35]);

    // more life on the open lawns
    P(-22.5, 1.5, 0.4, (k) => vp.birdBath(k), 0.6);
    P(8.5, 1.5, -0.4, (k) => planter(k, 3, 1.1, BLOOM[3], { alt: BLOOM[0] }), [1.5, 0.55]);
    P(7.2, 10.5, -1.2, (k) => planter(k, 3, 1.1, BLOOM[4], { alt: BLOOM[1] }), [1.5, 0.55]);
    P(-25.5, 1.8, 0.1, (k) => planter(k, 3, 1.1, BLOOM[2]), [1.5, 0.55]);
    P(20, -18.6, 0, (k) => vp.produceStack(k), 0.8, { r: 0.5 });
    P(-1.5, -44, 0, (k) => roundBed(k, 1.1, BLOOM[2]), 1.1);
    P(33, -5.5, 0, (k) => bench(k), [1, 0.35]);
    for (const [x, z, k] of [[-22, 11, 'hibiscus'], [-12.5, 10.5, 'palmlet'], [-21.5, 6, 'hibiscus'], [-34, -9, 'hibiscus'], [-40, -7.5, 'bush'], [-38, -29, 'hibiscus'], [-29, -25.5, 'palmlet'], [9.5, -4.5, 'palmlet'], [25.5, -3.5, 'hibiscus'], [27.5, -19.5, 'hibiscus'], [-0.5, -31.5, 'hibiscus'], [-18.5, -45, 'palmlet'], [25.5, 7.5, 'hibiscus']]) if (!X.A.blocked(x, z, 0.6)) X.add(k, x, z, 0.9);
    // flowers drifting over the lawns
    for (const [i, { oval: [cx, cz, rx, rz] }] of LAWNS.entries()) for (let k = 0; k < qn(rx * rz * 0.35); k++) {
      const a = X.R() * TAU, d = Math.sqrt(X.R()) * 0.85, x = cx + Math.cos(a) * rx * d, z = cz + Math.sin(a) * rz * d;
      if (!X.A.blocked(x, z, 0.8) && X.A.land(x, z) && paveD(x, z) > 0.8) X.add('flowers', x, z, 0.9 + X.R() * 0.4, { tint: [5, 1, 6, 0][(i + (k % 2)) % 4] });
    }
  }, { name: 'streets' });
}

// ---------------- building site ----------------
function barrier(K, len = 2.4) {
  for (const s of [-1, 1]) { K.mat(0x8a8a90); K.box(s * (len / 2 - 0.2), 0.5, 0, 0.08, 1.1, 0.08, { b: 0 }); K.box(s * (len / 2 - 0.2), 0.05, 0, 0.15, 0.1, 0.6, { b: 0 }); }
  const n = Math.round(len / 0.3);
  for (let i = 0; i < n; i++) { enamel(K, i % 2 ? V.white : 0xf06a20); K.box(-len / 2 + ((i + 0.5) * len) / n, 0.9, 0, len / n, 0.3, 0.06, { b: 0 }); }
}
function cone(K, x, z) {
  K.mat(0x303030); K.box(x, 0.03, z, 0.45, 0.06, 0.45, { b: 0 });
  enamel(K, 0xf06a20); K.cyl(x, 0.05, z, 0.18, 0.04, 0.65, 8);
  enamel(K, V.white); K.cyl(x, 0.35, z, 0.125, 0.1, 0.12, 8, { top: false });
}
function mound(K, r, h, col = 0xa87a50) {
  K.mat(col, 'soil'); K.lathe(0, -0.2, 0, [[r, 0, 0.8], [r * 0.7, h * 0.45], [r * 0.35, h * 0.9], [0, h + 0.2, 1.1]], 12, { crease: 0 });
  for (let i = 0; i < 6; i++) { const a = i * 1.1; K.mat(K.vary(col, 0.1), 'soil'); K.ball(Math.cos(a) * r * 0.8, 0.1, Math.sin(a) * r * 0.8, 0.3, 0.2, 0.3, 6, 4, { wob: 0.2 }); }
}
function mixer(C) {
  const { K } = C;
  metal(K, 0x555a66); K.box(0, 0.6, 0, 1.6, 0.12, 0.8); for (const s of [-1, 1]) { K.torus(0.5, 0.3, s * 0.45, 0.28, 0.06, 10, 5); K.rod([-0.6, 0, s * 0.35], [-0.6, 1.3, s * 0.35], 0.05, 0.05, 5); }
  K.rod([0.6, 0.6, 0], [0.6, 1.3, 0], 0.06, 0.06, 5);
  C.spin(0, 1.4, 0, [0.6, 0.8, 0], 2.5, (S) => { S.push(0, 0, 0, 0, 0, -0.64); enamel(S, 0xf08a20); S.lathe(0, -0.5, 0, [[0, 0], [0.45, 0.1], [0.55, 0.5], [0.3, 1.1], [0.25, 1.1], [0.2, 0.7, 0.3], [0, 0.7, 0.3]], 10); enamel(S, V.white); S.box(0.5, 0.1, 0, 0.12, 0.3, 0.3, { b: 0 }); S.pop(); });
}
function barrow(K) {
  enamel(K, 0x3a7a9a); K.push(0, 0.55, 0, 0, 0, 0, [1.3, 1, 1]); K.lathe(0, -0.2, 0, [[0, 0], [0.25, 0], [0.42, 0.35], [0.38, 0.35], [0, 0.1, 0.5]], 8); K.pop();
  K.mat(0xa87a50, 'soil'); K.ball(0, 0.65, 0, 0.45, 0.15, 0.33, 8, 4);
  K.mat(0x303030); K.torus(0.6, 0.2, 0, 0.17, 0.06, 10, 5);
  K.mat(V.wood); for (const s of [-0.25, 0.25]) { K.rod([0.6, 0.2, s * 0.3], [-1.0, 0.7, s], 0.03, 0.03, 4); K.rod([-0.3, 0.45, s], [-0.35, 0, s], 0.03, 0.03, 4); }
}
function site(X) {
  const x0 = SITE.x - SITE.hw, x1 = SITE.x + SITE.hw, z0 = SITE.z - SITE.hd, z1 = SITE.z + SITE.hd, [mx, mz] = AT.machop;
  X.chunk((C, K) => {
    const P = (x, z, r, f, col, o) => X.put(C, x, z, r, f, col, o);
    // hoarding on the north side, barriers elsewhere with wide openings
    for (let x = x0 + 1.2; x < x1 - 1; x += 2.4) {
      K.push(x, TY, z0);
      K.mat(K.vary(V.navyLight, 0.05), 'planks'); K.box(0, 1.1, 0, 2.38, 2.2, 0.1, { grain: 1, ao: 0.3 });
      enamel(K, V.gold); K.box(0, 1.9, 0.06, 2.38, 0.2, 0.03, { b: 0 });
      K.pop();
    }
    X.rect(SITE.x - 0.8, z0, 7.2, 0.15);
    c.sign(C, 'COMING SOON', 15.2, TY + 1.2, z0 + 0.06, 3.6, 0.8, { bg: '#f0b440', fg: '#243e70', frame: V.navy, size: 0.8 });
    for (const x of [17, 19.6, 22.2]) P(x, z1, 0, (k) => barrier(k), [1.2, 0.15], { r: 0.3 });
    for (const z of [-38.5, -36]) P(x0, z, HP, (k) => barrier(k), [1.2, 0.15], { r: 0.3 });
    // half-built frame with scaffolding
    P(24, -37.6, 0, (k, p) => {
      k.mat(0xb8b4ac, 'stone'); k.box(0, 0.1, -0.6, 6.4, 0.4, 2.6, { b: 0.03 });
      k.mat(V.brick, 'masonry'); k.us *= 2.4;
      for (let i = 0; i < 6; i++) { const h = [3.2, 2.6, 2.2, 1.4, 1.0, 0.6][i]; k.box(-2.5 + i, 0.3 + h / 2, -1.5, 1.0, h, 0.4, { b: 0 }); }
      k.box(-2.9, 1.6, -0.6, 0.4, 2.6, 2.0, { b: 0 });
      metal(k, 0xc8502a); for (const x of [-2.8, 0, 2.8]) k.box(x, 2.5, -1.0, 0.25, 4.6, 0.25, { b: 0 }); k.box(0, 4.8, -1.0, 6, 0.3, 0.3, { b: 0 });
      k.push(0, 0, 0.4); qp.scaffold(k, { ...p, rect() {} }, 5, 4.2); k.pop();
      p.rect(0, -0.4, 3.2, 1.5);
    }, 0, { r: 1.5 });
    P(18.8, -37.8, 0, (k, p) => qp.derrick({ glow() {} }, p, 0.8), 0, { r: 1.2 });
    P(26.5, -31, 0.4, (k) => mound(k, 1.8, 1.3), 1.5, { r: 1.2 });
    P(14.8, -38.3, 0, (k) => mound(k, 1.0, 0.5, 0xd8b888), 0.8);
    P(25, -34, -0.6, (k, p) => mixer(p), 0.8);
    P(18.2, -29.6, 0.3, barrow, 0.6);
    P(23.3, -29.4, 0, (k) => { for (let i = 0; i < 5; i++) { k.mat(k.vary(V.woodLight, 0.08), 'wood'); k.box(0, 0.08 + i * 0.14, 0, 3, 0.12, 0.8 - i * 0.08, { b: 0.02 }); } }, [1.5, 0.45]);
    P(17.2, -35.2, 0.2, (k) => { k.mat(V.wood, 'wood'); k.box(0, 0.07, 0, 1.2, 0.14, 1.0, { b: 0 }); for (let i = 0; i < 4; i++) { k.mat(k.vary(V.brick, 0.08), 'masonry'); k.us *= 3; k.box(0, 0.24 + i * 0.2, 0, 1.1 - i * 0.1, 0.19, 0.9, { b: 0.02 }); } }, 0.65);
    P(14.6, -34.4, -HP, (k) => {
      // site office table with blueprints and a hard hat
      k.mat(V.wood, 'wood'); k.box(0, 0.9, 0, 1.8, 0.08, 0.9); for (const a of [-0.8, 0.8]) for (const b of [-0.35, 0.35]) k.box(a, 0.45, b, 0.08, 0.9, 0.08, { b: 0 });
      k.mat(0x3a6ab0); k.box(-0.2, 0.95, 0, 1.0, 0.02, 0.7, { b: 0 }); k.mat(0xffffff); for (let i = 0; i < 4; i++) k.box(-0.2, 0.962, -0.2 + i * 0.13, 0.7 - i * 0.1, 0.005, 0.02, { b: 0 });
      enamel(k, V.volt); k.lathe(0.6, 0.94, 0, [[0.22, 0], [0.16, 0.03], [0.14, 0.14], [0, 0.2]], 10);
    }, [0.9, 0.45], { r: 0.5 });
    // the patch Machop has stamped flat, ringed by clods
    K.mat(0x9a7450, 'soil'); K.lathe(mx, TY - 0.02, mz, [[2.6, 0], [2.4, 0.05], [0, 0.05]], 20);
    K.mat(0x8a6646, 'soil'); for (const r of [0.9, 1.6, 2.2]) K.lathe(mx, TY + 0.035, mz, [[r + 0.06, 0], [r, 0.005]], 20);
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; if (Math.cos(a) < -0.5) continue; K.mat(K.vary(0xa07a54, 0.1), 'soil'); K.ball(mx + Math.cos(a) * 2.9, TY, mz + Math.sin(a) * 2.9, 0.35, 0.22, 0.3, 6, 4, { wob: 0.25 }); }
    K.push(0, TY, 0); for (const [x, z] of [[15, -28.3], [24.5, -28.2], [13.2, -34.6], [27.8, -28.5], [27.8, -36.5]]) cone(K, x, z); K.pop();
    // survey stakes
    for (const [x, z] of [[mx - 3.4, mz - 3], [mx + 3.4, mz - 2.6], [mx + 3.4, mz + 3]]) { K.mat(V.woodLight, 'wood'); K.box(x, TY + 0.4, z, 0.06, 0.9, 0.06, { b: 0 }); K.mat(0xf06a20); K.box(x + 0.15, TY + 0.78, z, 0.3, 0.14, 0.01, { b: 0 }); }
  }, { name: 'site' });
  X.object(puffs([[mx + 1.5, TY + 0.2, mz - 1], [mx - 0.5, TY + 0.2, mz + 1.6]], { rise: 1.6, drift: 2.5, r0: 0.4, r1: 1.4, speed: 0.35, alpha: 0.4, per: 6, col: 0xd8b890 }));
  X.reserve(x0, z0, x1, z1, 4);
}

// ---------------- back streets ----------------
function outskirts(X) {
  // [x, z, ry, w, d, floors]
  const front = [
    // flanking the north road
    [-23, -72, HP, 9, 8, 2], [-23.5, -61.5, HP, 8, 8, 3], [7, -72, -HP, 9, 8, 3], [7.5, -61.5, -HP, 8, 8, 2],
    // north edge
    [-38, -52, 0.5, 10, 8, 3], [-47, -42, 1.1, 9, 8, 2], [20, -54, 0, 10, 8, 3], [31, -54.5, 0, 9, 8, 2], [42, -53, -0.3, 10, 8, 3],
    // west edge
    [-51, -31, HP, 9, 7, 2], [-51, -20, HP, 10, 7, 3], [-50, -11, HP, 8, 6, 2], [-50, 11.5, HP, 8, 6, 2],
    // east edge
    [50, -36, -HP, 12, 8, 2], [48, 4, -HP, 10, 8, 2],
  ];
  const back = [[-38, -70, 0.8, 10, 9, 3], [-50, -58, 0.6, 10, 9, 4], [-62, -46, 0.9, 10, 9, 3], [-76, -42, 0.3, 11, 9, 3], [-90, -44, 0.2, 10, 9, 2], [22, -70, -0.4, 10, 9, 4], [36, -70, -0.2, 11, 9, 3], [52, -64, -0.4, 10, 9, 3], [-36, -86, 0.4, 10, 9, 3], [20, -86, -0.3, 10, 9, 3], [-100, -20, 1.4, 10, 9, 2], [-98, -4, 1.6, 9, 8, 3]];
  X.chunk((C) => {
    front.forEach(([x, z, r, w, d, f], i) => {
      X.at(C, x, z, r, (k, p) => townhouse(p, w, d, f, i * 3 + 1, { sides: [0, 1, 3] }), Math.min(X.h(x, z), TY + 1));
      X.take(x, z, Math.max(w, d) * 0.65);
      X.rect(x, z, w / 2, d / 2, r, 8);
    });
  }, { name: 'outskirts', far: 400 });
  X.chunk((C) => {
    back.forEach(([x, z, r, w, d, f], i) => { if (c.Q < 0.6 && i % 2) return; X.at(C, x, z, r, (k, p) => townhouse(p, w, d, f, i * 5 + 2, { far: true }), X.h(x, z)); X.take(x, z, 7); });
    X.at(C, -62, -62, 0.7, (k, p) => clockTower(p)); X.take(-62, -62, 8);
  }, { name: 'skyline', far: 500, reflect: false });
}

export function buildTown(X) {
  fountain(X); site(X); streets(X); outskirts(X);
  // the shared scatter stays out of the built-up streets and off the road north
  X.reserve(-60, -80, 52, 20, 8);
  for (let z = -80; z > -160; z -= 5) X.take(northRoad(z), z, 5);
  // greenery between the houses
  for (const [x, z, k] of [[-17.5, -66, 'cypress'], [1.5, -66, 'cypress'], [-17.5, -78, 'cypress'], [1.5, -78, 'cypress'], [-31, -60, 'tree'], [-44, -50, 'tree'], [14, -60, 'tree'], [26, -62, 'tree'], [36, -62, 'palm'], [-58, -26, 'cypress'], [-58, -40, 'tree'], [46, -45, 'tree'], [44, 8, 'palm'], [-56, 15, 'palm'], [-64, 14, 'palm'], [54, 12, 'palm']]) X.add(k, x, z, 0.9 + ((x * 7) & 3) * 0.08, k === 'cypress' ? { variant: 0 } : {});
  for (const [x, z] of [[-16.5, -70], [0.5, -70], [-16.5, -62], [0.5, -62], [-16.8, -52], [-33, -46], [24, -48], [16, -48], [-45.5, -26], [-45.5, -14], [44, -2]]) X.add('hibiscus', x, z, 1.1);
}
