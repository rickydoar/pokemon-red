import { curve, along } from '../../../../geo.js';
import { stoneLantern, stoneBench } from '../../../../../hd/world/regions/pewter/stone.js';
import { serpentStatue, guardianStatue, wingStatue } from '../../../../../hd/world/regions/pewter/statues.js';
import { longBed, BEDS, bloomMound } from '../../../../../hd/world/regions/viridian/props.js';
import { ROUTE23, SCENERY } from '../../layout/route23.js';
import { L, LOW, mul, gold, stone, masonry, standard, lampPost, brazier, pennants, face, TAU } from './kit.js';
import { pedestal, guardian, raptor, monument, obelisk } from './statues.js';
import { badgeInfo, badgeShape } from './badges.js';

// Banners, lanterns, statues and kerbs along the road.

const ROAD = curve(ROUTE23.road, 2.4);
let LEN = 0; for (let i = 1; i < ROAD.length; i++) LEN += Math.hypot(ROAD[i][0] - ROAD[i - 1][0], ROAD[i][1] - ROAD[i - 1][1]);
const onRoad = (d, off = 0) => along(ROAD, d / LEN, off);
const nearCheck = (z, m) => ROUTE23.checks.some((c) => Math.abs(z - c.at[1]) < m);
const nextCheck = (z) => ROUTE23.checks.find((c) => c.at[1] < z) || ROUTE23.checks.at(-1);
const onTrail = (B, x, z, m) => B.D.trailSet.d(x, z, 8) < m;

export function statue(B, x, z, ry, kind, s = 1, o = {}) {
  const r = { guardian: 1.2, raptor: 1.1, monument: 1.4, obelisk: 1.0, serpent: 2.2, geodude: 1.3, wing: 1.9 }[kind] * s;
  return B.prop(x, z, ry, r, (C, K) => {
    if (kind === 'guardian' || kind === 'raptor') {
      const t = pedestal(K, 1.7 * s, 1.5 * Math.max(1, s * 0.9), o.col);
      K.push(0, t, 0); (kind === 'guardian' ? guardian : raptor)(K, s, o.col); K.pop();
    } else if (kind === 'monument') monument(K, 4 * s);
    else if (kind === 'obelisk') obelisk(K, 6 * s);
    else if (kind === 'serpent') serpentStatue(K, s);
    else if (kind === 'geodude') guardianStatue(K, s);
    else wingStatue(K, s);
  }, { r, sink: true, tall: 7, space: r + 0.8, ...o });
}

export function buildRoad(B) {
  const { gate, cave } = SCENERY, { bridge } = ROUTE23;
  const [rx, rz] = ROUTE23.spots.rival;
  B.take(rx, rz, 8.5);

  // ---- avenue from the League gate ----
  for (const s of [-1, 1]) {
    for (const [d, col] of [[7, L.red], [17, L.roof]]) {
      const x = gate.x + s * 10.2, z = gate.z - d;
      B.prop(x, z, 0, 0.7, (C) => standard(C, 6, col, -s, { w: 1.2 }), { r: 0.7, reach: 2 });
    }
    B.prop(gate.x + s * 10.5, gate.z - 12, 0, 0.4, (C, K) => lampPost(B, K, 3.8, true), { r: 0.35 });
    statue(B, gate.x + s * 13.5, gate.z - 23, -s * 0.5, 'guardian', 1.1, { reach: 3 });
    // flower beds and cypresses ringing the court
    for (let i = 0; i < 6; i++) {
      const a = -0.2 + i * 0.26, cx = gate.x + s * Math.cos(a) * 15.5, cz = 118 + Math.sin(a) * 18;
      if (B.edge(cx, cz) < 0.8 || !B.free(cx, cz, 0.8)) continue;
      const h = 6 + (i % 2) * 1.5; B.fol.cypress(cx, B.h(cx, cz) - 0.2, cz, h, h * 0.14); B.take(cx, cz, 1.3);
    }
    B.prop(gate.x + s * 12.6, gate.z - 16.5, Math.PI / 2, 1.2, (C, K) => { longBed(K, 4.5, 1.2, BEDS[s > 0 ? 0 : 3], { alt: BEDS[5] }); C.rect(0, 0, 2.3, 0.7); }, { r: 0, reach: 2, space: 2 });
    B.prop(gate.x + s * 7.5, gate.z - 6.5, Math.PI, 1.0, (C, K) => { longBed(K, 3, 1.1, BEDS[1], { alt: BEDS[0] }); C.rect(0, 0, 1.5, 0.6); }, { r: 0, reach: 1.5, space: 1.6 });
  }
  // the far side of the lake
  for (const s of [-1, 1]) {
    B.prop(bridge.x + s * 6.5, bridge.z0 - 6, 0, 0.4, (C, K) => lampPost(B, K, 3.6, true), { r: 0.35, reach: 3 });
    statue(B, bridge.x + s * 11, bridge.z0 - 9, -s * 0.5, 'raptor', 1.0, { reach: 3 });
  }

  // ---- the climb ----
  let k = 0;
  for (let d = 0; d < LEN; d += 9) {
    const p = onRoad(d);
    if (p.z > bridge.z0 - 14 || p.z < cave.z + 28 || nearCheck(p.z, 16)) continue;
    const up = SCENERY.up(p.z), c = nextCheck(p.z), high = p.z < ROUTE23.checks[1].at[1];
    k++;
    const tops = [];
    for (const s of [-1, 1]) {
      const q = onRoad(d, s * (6.2 + up * 0.8)); // +off lies to the right of travel
      if (onTrail(B, q.x, q.z, 1.5)) continue;
      const id = c.badges[s > 0 ? 1 : 0], col = badgeInfo(id).col;
      if (k % 2) {
        // arm reaches back over the road
        const arm = Math.cos(q.back) * (p.x - q.x) - Math.sin(q.back) * (p.z - q.z) > 0 ? 1 : -1;
        const h = 5 + up * 2;
        const at = B.prop(q.x, q.z, q.back, 0.7, (C) => standard(C, h, high ? (s > 0 ? L.red : L.roof) : mul(col, 0.8), arm, { w: 1.1 + up * 0.3, mark: badgeShape(id), markCol: high ? col : L.gold, stone: high ? L.pale : L.stone }), { r: 0.7, reach: 1.5 });
        if (at) tops.push([at[0], B.h(at[0], at[1]) + h + 0.6, at[1]]);
      } else if (up > 0.55) B.prop(q.x, q.z, 0, 0.6, (C, K) => brazier(B, K, 1.5, 1.1 + up * 0.3, L.pale), { r: 0.6, reach: 1.5 });
      else if (up > 0.25) B.prop(q.x, q.z, q.yaw, 0.4, (C, K) => lampPost(B, K, 3.4, true), { r: 0.35, reach: 1.5 });
      else B.prop(q.x, q.z, 0, 0.45, (C, K) => stoneLantern(K, 1.7), { r: 0.45, reach: 1.5 });
    }
    if (tops.length === 2 && up > 0.4 && k % 4 === 1) B.world(p.x, p.z, (C) => pennants(C, tops[0], tops[1], 0.9, 14, [L.red, L.gold, L.roof, badgeInfo(c.badges[0]).col, badgeInfo(c.badges[1]).col]));
  }

  // ---- monuments beside each stretch ----
  const legs = [
    [['geodude', 1.3], ['guardian', 1.1]],
    [['serpent', 1.1], ['monument', 1.1]],
    [['wing', 1.2], ['guardian', 1.3]],
    [['obelisk', 1.2], ['monument', 1.3]],
  ];
  ROUTE23.checks.forEach((c, i) => {
    const z1 = ROUTE23.checks[i + 1]?.at[1] ?? cave.z;
    legs[i].forEach(([kind, s], j) => {
      const z = c.at[1] + (z1 - c.at[1]) * (j ? 0.62 : 0.4);
      let d = 0; while (d < LEN && onRoad(d).z > z) d += 1;
      const p = onRoad(d);
      for (const side of j ? [1, -1] : [-1, 1]) {
        const q = onRoad(d, side * 9.5);
        if (onTrail(B, q.x, q.z, 3)) continue;
        if (statue(B, q.x, q.z, (x, zz) => face(x, zz, p.x, p.z + 6), kind, s, { reach: 3, out: -2.5 })) break;
      }
    });
    // flanking the court before each checkpoint
    for (const s of [-1, 1]) {
      const x = c.at[0] + s * 9, z = c.at[1] + 10;
      if (onTrail(B, x, z, 1.5)) continue;
      const id = c.badges[s > 0 ? 1 : 0];
      if (i >= 2) statue(B, x + s * 2.5, z - 2, -s * 0.6, 'guardian', 1.15, { reach: 2 });
      else B.prop(x + s, z, 0, 0.7, (C) => standard(C, 5.5, mul(badgeInfo(id).col, 0.8), s, { mark: badgeShape(id), markCol: 0xfff0c8 }), { r: 0.7, reach: 2 });
      if (i < 2) B.prop(x - s * 1.2, z + 2.5, 0, 0.8, (C, K) => bloomMound(K, 0, 0.3, 0, 1.1, 0.6, 1.1, BEDS[s > 0 ? 3 : 5], 22), { r: 0.8, reach: 2 });
    }
  });

  // ---- kerbs and parapets ----
  for (let d = 0; d < LEN; d += 2) {
    const p = onRoad(d);
    if (p.z > bridge.z0 - 3 || p.z < cave.z + 28 || nearCheck(p.z, 16.5)) continue;
    const up = SCENERY.up(p.z), w = SCENERY.paveW(p.z), off = 2.4 + w + 0.25;
    if (w < -2) continue;
    B.world(p.x, p.z, ({ K }) => {
      for (const s of [-1, 1]) {
        const a = onRoad(d, s * off), b = onRoad(d + 2, s * off);
        if (onTrail(B, a.x, a.z, 0.5) || B.inGrass(a.x, a.z, 0.5)) continue;
        stone(K, up > 0.5 ? 0xb8b0b0 : 0xb4a48e);
        K.beam([a.x, B.h(a.x, a.z) - 0.04, a.z], [b.x, B.h(b.x, b.z) - 0.04, b.z], 0.45, 0.24, { b: LOW ? 0 : 0.04, ext: 0.05 });
        if (up > 0.6) { gold(K); K.beam([a.x, B.h(a.x, a.z) + 0.085, a.z], [b.x, B.h(b.x, b.z) + 0.085, b.z], 0.1, 0.02, { b: 0 }); }
      }
    });
  }
  // low parapet walls along the upper canyon
  for (const s of [-1, 1]) for (let d = 0; d < LEN; d += 3) {
    const p = onRoad(d); if (p.z > ROUTE23.checks[1].at[1] || p.z < cave.z + 30 || nearCheck(p.z, 17)) continue;
    const a = onRoad(d, s * 8.3), b = onRoad(d + 3, s * 8.3);
    if ([a, b].some((q) => onTrail(B, q.x, q.z, 1.5) || !B.free(q.x, q.z, 0.5) || B.edge(q.x, q.z) < -1)) continue;
    B.world(a.x, a.z, ({ K }) => {
      const ya = B.h(a.x, a.z), yb = B.h(b.x, b.z);
      masonry(K, 0xb4aca4, 0.9); K.beam([a.x, ya, a.z], [b.x, yb, b.z], 0.6, 1.8, { b: 0, ext: 0.15 });
      stone(K, L.pale); K.beam([a.x, ya + 0.95, a.z], [b.x, yb + 0.95, b.z], 0.8, 0.18, { b: 0.04, ext: 0.15 });
      if (Math.round(d / 3) % 3 === 0) { stone(K, L.stone); K.box(a.x, ya + 0.5, a.z, 1.0, 1.8, 1.0, { b: 0.06 }); gold(K); K.ball(a.x, ya + 1.6, a.z, 0.25, 0.25, 0.25, 8, 6); }
    });
  }

  // ---- the last court before Victory Road ----
  const cz = cave.z + 18;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.31, x = cave.x + Math.cos(a) * 12.3, z = cz + Math.sin(a) * 12.3;
    if (Math.abs(x - cave.x) < 8 || z > cz + 6 || !B.clear(x, z, 0.5)) continue;
    if (i % 2) B.prop(x, z, 0, 0.8, (C, K) => brazier(B, K, 1.6, 1.5, L.pale), { r: 0.9, reach: 1.5 });
    else B.prop(x, z, face(x, z, cave.x, cz), 0.7, (C) => standard(C, 8, i % 4 ? L.red : L.roof, 1, { w: 1.5, stone: L.pale }), { r: 0.7, reach: 1.5 });
  }
  // wayside rests
  for (const [x, z, a] of [[-22, 61, 2.4], [25, 100, 3.6], [9, 22, -1.2]]) B.prop(x, z, a, 1, (C, K) => stoneBench(K), { r: 0.8, reach: 3 });
}
