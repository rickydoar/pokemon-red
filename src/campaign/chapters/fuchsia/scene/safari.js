import { rng, fbm, noise, smooth } from '../../../../core.js';
import { QUALITY } from '../../../../hd/shared.js';
import { flame } from '../../../../hd/world/civic/common.js';
import { curve, along, face } from '../../../geo.js';
import { F as FLAGS, flag, has } from '../common.js';
import { HOLES, TOWERS, TROUGHS, JEEP, ARCH, PUMP, RIDGE, GROVE, ELDER, ISLE, MESAS, WATER, eastK, westK, northK, groveK, secretK, shoreD, holeD, holeY } from './safari/look.js';
import { paintGround } from './safari/ground.js';
import { mesaFor } from './safari/kinds.js';
import { createYard } from './safari/site.js';
import { resthouse, secrethouse, PORCH } from './safari/buildings.js';
import * as Pr from './safari/props.js';
import { createLife } from './safari/fx.js';

// Scenery of the Safari Zone: the savanna theme's plants, arranged range by range, with the reserve's own landmarks.

const TAU = Math.PI * 2;
const QK = Math.max(0.45, Math.min(1.25, QUALITY.k));

function build(ctx) {
  const { A, D, F, free, take } = ctx, R = rng(4711), H = F.height;
  const edge = (x, z) => D.walk.d(x, z, 70);
  const E2 = ctx.edge;
  const shore = (x, z) => shoreD(x, z, E2(x, z));
  const yard = createYard(A, F);
  const glow = [], shafts = [];
  const rnd = (a, b) => a + (b - a) * R();
  const tallD = (x, z) => { let d = 99; for (const g of D.patches) d = Math.min(d, Math.hypot(x - g.x, z - g.z) - g.r); return d; };
  const plant = ctx.add;
  const solid = (kind, x, z, s, r, o = {}) => { const { space, ...rest } = o; plant(kind, x, z, s, rest); A.circ(x, z, r); take(x, z, space ?? Math.max(1.5, r + 1)); };
  const prop = (x, z, ry, fn, o = {}) => {
    yard.put(x, z, ry, fn, o.y);
    if (o.r) A.circ(x, z, o.r, o.tall || 0);
    if (o.box) A.rect(x, z, o.box[0], o.box[1], ry, o.tall || 0);
    take(x, z, o.space ?? 3);
  };
  const local = (x, z, ry, lx, lz) => [x + lx * Math.cos(ry) + lz * Math.sin(ry), z - lx * Math.sin(ry) + lz * Math.cos(ry)];

  // keep the surroundings of landmarks open
  for (const b of D.buildings) { take(b.x, b.z, 8); take(...local(b.x, b.z, b.ry, 0, 8), 6); }
  take(0, 100, 12); take(-12, 108, 9); take(12, 108, 9); take(0, 88, 10);

  // ================= entrance =================
  const gate = Object.values(D.portals)[0];
  yard.put(gate.x, gate.z + 3.5, gate.yaw, (S) => Pr.lodgeGate(S), H(gate.x, gate.z));
  for (const s of [-1, 1]) yard.world(s * 30, 108, ({ K }) => Pr.palisade(K, [[s * 17, 108], [s * 30, 109], [s * 44, 107], [s * 60, 110]], H));
  prop(ARCH[0], ARCH[1], 0, (S) => Pr.welcomeArch(S, 5.8), { y: H(ARCH[0], ARCH[1]) });
  for (const s of [-1, 1]) { A.circ(s * 5.8, ARCH[1], 1.0, 8); take(s * 5.8, ARCH[1], 3); }
  prop(13, 84.5, -1.75, Pr.kiosk, { space: 4.5 });
  prop(JEEP[0], JEEP[1], JEEP[2], Pr.jeep, { box: [1.15, 2.4], space: 4.5 });
  for (const s of [-1, 1]) for (const z of [97.5, 102]) {
    prop(s * 5.8, z, 0, ({ K }) => { Pr.torch(K); flame(K, 0, 2.3, 0, 0.14, 0.5); }, { space: 1 });
    glow.push([s * 5.8, H(s * 5.8, z) + 2.5, z, 1.1, [0.5, 0.28, 0.1]]);
  }
  prop(-2.6, 61.5, 0.3, (S) => Pr.trailPost(S, '← MARSH'), { r: 0.3, space: 1.5 });
  prop(8.5, 61.5, -0.3, (S) => Pr.trailPost(S, 'RED ROCK →', 0xc0582e), { r: 0.3, space: 1.5 });

  // ================= safari furniture =================
  TOWERS.forEach(([x, z, ry], i) => prop(x, z, ry, (S) => Pr.tower(S, 4 + (i % 2) * 0.8), { space: 6 }));
  TROUGHS.forEach(([x, z, ry], i) => {
    prop(x, z, ry, (S) => { Pr.trough(S, i === 1 || i === 4); S.mow(0, 0, 2.6, 1.2); }, { box: [2.9, 0.8], space: 4 });
  });
  prop(PUMP[0], PUMP[1], face(PUMP[0], PUMP[1], HOLES[1][0], HOLES[1][1]), Pr.windpump, { space: 4 });
  prop(-9, -86, 0.5, (S) => { Pr.tent(S); S.mow(0, 0.5, 2.4, 2.6); }, { box: [1.7, 1.8], space: 4.5 });
  prop(-46, -14, 1.4, Pr.birdHide, { space: 4.5 });
  for (const [x, z, tx, tz, t, c] of [[40, 54.6, 40, 62, 'EAST AREA', 0xc0582e], [77.6, -22, 86, -22, 'NORTH AREA', 0xe0a030], [-30, -67.6, -30, -76, 'WEST AREA', 0x3a8a84]]) prop(x, z, face(x, z, tx, tz), (S) => Pr.trailPost(S, t, c), { space: 1.5 });

  // fences follow the edge of the walkable ground
  const trace = (cx, cz, a0, a1, off = 0.7, step = 2.6) => {
    const pts = [];
    const at = (a) => { let r = 4; while (r < 70 && edge(cx + Math.cos(a) * r, cz + Math.sin(a) * r) < off) r += 0.5; return r < 70 ? [cx + Math.cos(a) * r, cz + Math.sin(a) * r] : null; };
    const n = 200; let last = null;
    for (let i = 0; i <= n; i++) {
      const p = at(a0 + ((a1 - a0) * i) / n); if (!p) continue;
      if (!last) { pts.push(p); last = p; continue; }
      const d = Math.hypot(p[0] - last[0], p[1] - last[1]);
      if (d > 6) break;
      if (d >= step) { pts.push(p); last = p; }
    }
    return pts;
  };
  const beside = (line, t0, t1, off) => { const c = curve(line, 5.5), pts = []; let len = 0; for (let i = 1; i < c.length; i++) len += Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]); const n = Math.round(((t1 - t0) * len) / 2.6); for (let i = 0; i <= n; i++) { const p = along(c, t0 + ((t1 - t0) * i) / n, off); pts.push([p.x, p.z]); } return pts; };
  const runFence = (pts) => {
    let run = [];
    const flush = () => { if (run.length > 2) { const r = run; yard.world(r[0][0], r[0][1], ({ K }) => Pr.fence(K, r, H)); for (const [x, z] of r) take(x, z, 1.3); } run = []; };
    for (const p of pts) { const e = edge(p[0], p[1]); if (e > 0.2 && e < 2.5 && shore(p[0], p[1]) > 1.5) run.push(p); else flush(); }
    flush();
  };
  const L = D.plan.LINKS;
  runFence(beside(L.ce, 0.3, 0.85, 6.2)); runFence(beside(L.ce, 0.35, 0.8, -6.2));
  runFence(beside(L.wc, 0.15, 0.6, 6.2)); runFence(beside(L.en, 0.3, 0.6, -6.2)); runFence(beside(L.nw, 0.55, 0.9, 6.2));
  runFence(trace(0, 52, 0.15, 0.75)); runFence(trace(-20, 66, 1.7, 3.3)); runFence(trace(22, 40, -1.2, 0.2));
  runFence(trace(90, 30, 0.6, 1.8)); runFence(trace(36, -80, -1.2, 0.1)); runFence(trace(6, -50, 0.1, 0.9));
  runFence(trace(0, 86, 3.3, 4.0));

  // ================= outcrops =================
  const [oC, oE, oN, oW] = D.plan.outcrops;
  const ring = (o, n, r0, r1, fn) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(-0.3, 0.3), r = rnd(r0, r1); fn(o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r, i, a); } };
  // center: a lone baobab on a granite kopje
  plant('baobab', oC[0] - 0.4, oC[1], 1.3, { variant: 0, r: 0.6 });
  plant('kopje', oC[0] + 1.6, oC[1] + 0.8, 0.6, { variant: 0 });
  ring(oC, 7, 2.6, 3.2, (x, z, i) => (i % 2 ? plant('redrock', x, z, rnd(0.9, 1.4)) : plant('scrub', x, z, rnd(1, 1.3), { variant: i === 2 ? 2 : 0 })));
  ring(oC, 14, 3.2, 3.9, (x, z) => plant('drygrass', x, z, rnd(1, 1.4)));
  // east: red hoodoos
  plant('safariHoodoo', oE[0], oE[1], 1.15, { variant: 0, r: 1 });
  plant('safariHoodoo', oE[0] + 1.8, oE[1] + 1.5, 0.6, { variant: 2 });
  plant('safariHoodoo', oE[0] - 1.9, oE[1] - 0.8, 0.65, { variant: 1 });
  ring(oE, 8, 3, 3.6, (x, z, i) => (i % 2 ? plant('aloe', x, z, 1.3, { variant: 0 }) : plant('safariRock', x, z, rnd(0.8, 1.2))));
  // north: twin acacias in a sea of plumes
  plant('acacia', oN[0] - 0.8, oN[1], 1.5, { variant: 1 });
  plant('acacia', oN[0] + 1.8, oN[1] + 1.2, 0.9, { variant: 2 });
  plant('mound', oN[0] + 0.5, oN[1] - 2.2, 1.0, { variant: 0 });
  ring(oN, 12, 2.2, 3.4, (x, z, i) => plant('safariGrass', x, z, rnd(0.7, 1.0), { variant: i % 2 }));
  // west: mossy stones, palms and papyrus
  plant('palm', oW[0] - 0.6, oW[1] - 0.4, 1.2, { variant: 0, r: 0.5 });
  plant('palm', oW[0] + 0.8, oW[1] + 0.6, 1.0, { variant: 2, r: 3.4 });
  plant('boulder', oW[0], oW[1], 0.9);
  ring(oW, 6, 2, 2.8, (x, z, i) => (i % 2 ? plant('rock', x, z, rnd(1, 1.5)) : plant('monstera', x, z, 1.6, { variant: i % 3 })));
  ring(oW, 10, 2.6, 3.3, (x, z, i) => (i % 3 ? plant('fern', x, z, 1.3) : plant('safariPapyrus', x, z, 0.8)));
  for (const [x, z, r] of D.plan.outcrops) take(x, z, r + 1);

  // a few landmark trees inside the ranges
  solid('acacia', -9, 63, 1.34, 0.5, { variant: 0, space: 4 });
  solid('acacia', 32, 40, 1.29, 0.5, { variant: 0 });
  solid('acacia', -12, 35, 1.23, 0.5, { variant: 2 });
  solid('acacia', -30, 71, 1.23, 0.5, { variant: 1 });
  solid('acacia', 30, -62, 1.34, 0.5, { variant: 0 });
  solid('acacia', -6, -77, 1.4, 0.5, { variant: 1 });
  solid('baobab', 14, -84, 1.05, 1.7, { variant: 1, space: 4 });
  solid('mound', 10, 71, 1.0, 1.0, { variant: 0 });
  solid('mound', -27, 47, 0.9, 0.9, { variant: 1 });

  // ================= Sunbaked Ridge =================
  const [tx, tz] = D.at.teeth;
  yard.put(tx, tz, 0, ({ K, mow }) => { Pr.sunRing(K, 2.0); mow(0, 0, 2.6, 2.6); });
  prop(tx + 3.6, tz + 3.4, -2.3, (S) => { Pr.picnic(S); S.mow(0, 0, 1.6, 1.4); }, { space: 3 });
  A.circ(...local(tx + 3.6, tz + 3.4, -2.3, -0.7, -0.5), 0.45);
  A.circ(...local(tx + 3.6, tz + 3.4, -2.3, -1.5, -1.3), 0.2);
  plant('safariArch', RIDGE[0], RIDGE[1] - 11.5, 1.15, { r: 0, y: H(RIDGE[0], RIDGE[1]) - 0.3 });
  take(RIDGE[0], RIDGE[1] - 11, 10);
  prop(117, -22, 0.25, ({ K }) => Pr.fossil(K), { space: 8, y: H(117, -22) - 0.2 });
  for (const [x, z, s, v] of [[94.5, -30, 0.9, 1], [114, -34, 0.8, 0], [96.5, -22, 0.6, 2], [112.5, -13, 0.7, 1]]) { plant('safariHoodoo', x, z, s, { variant: v }); take(x, z, 3.5); }
  for (const [x, z] of [[100.5, -33], [99.8, -26.5], [108.5, -31.5]]) prop(x, z, 0, ({ K }) => Pr.cairn(K), { r: 0.5, space: 1 });
  prop(108.6, -14, -1.9, (S) => Pr.trailPost(S, 'SUNBAKED RIDGE', 0xc0582e), { space: 1.5 });
  const ty = H(tx, tz), teeth = [];
  for (let i = 0; i < 10; i++) { const a = i * 2.4, r = 0.3 + (i % 4) * 0.35; teeth.push([tx + Math.cos(a) * r, ty + 0.3 + (i % 5) * 0.35, tz + Math.sin(a) * r, 0.45, [1.6, 1.1, 0.35], 1]); }
  teeth.push([tx, ty + 0.6, tz, 2.4, [0.35, 0.22, 0.05], 0]);
  for (let i = 0; i < 8; i++) teeth.push([tx + rnd(-0.8, 0.8), ty, tz + rnd(-0.8, 0.8), 0.18, [1.2, 0.8, 0.25], 2]);

  // ================= Elder Grove =================
  plant('safariElder', ELDER[0], ELDER[1], 1.15, { r: face(ELDER[0], ELDER[1], GROVE[0] - 2, GROVE[1] + 3) });
  take(ELDER[0], ELDER[1], 13);
  const hollow = D.trails.find((t) => t.kind === 'hidden').pts;
  const hp = along(hollow, 0.13);
  plant('safariRoots', hp.x, hp.z, 1, { r: hp.fwd });
  take(hp.x, hp.z, 4);
  // brush crowding the mouth of the path
  for (let t = 0.04; t < 0.55; t += 0.035) for (const s of [-1, 1]) {
    const p = along(hollow, t, s * rnd(2.7, 3.6));
    if (D.main.d(p.x, p.z) < 0.6) continue;
    plant('bush', p.x, p.z, rnd(1.5, 2));
    const q = along(hollow, t, s * 2.2); plant(R() < 0.8 ? 'fern' : 'glowshroom', q.x, q.z, 1.3);
  }
  // a loose screen of fronds and plumes across the mouth, which parts as the player walks through
  for (let i = 0; i < 9; i++) {
    const p = along(hollow, 0.07 + (i % 3) * 0.025, -2 + (i / 8) * 4);
    if (i === 4) continue;
    if (i % 2) plant('fern', p.x, p.z, 1.7); else plant('safariGrass', p.x, p.z, 0.75, { variant: 0 });
  }
  for (let i = -6; i <= 6; i++) {
    if (Math.abs(i) < 2) continue;
    const x = i * 2.2 - 1, z = -93.5 - Math.abs(i) * 0.1;
    if (edge(x, z) > 0.8 && free(x, z, 0.5)) plant(Math.abs(i) > 3 ? 'safariGrass' : 'bush', x, z, Math.abs(i) > 3 ? 1.3 : 1.6);
  }
  for (const [x, z, k, s] of [[-10, -98, 'canopy', 1], [6, -99, 'tree', 1.3], [-15, -107, 'ancient', 0.9], [-9, -124, 'canopy', 1.2], [21, -109, 'ancient', 0.9], [25, -118, 'canopy', 1.2], [-2, -134, 'canopy', 1.3], [28, -132, 'ancient', 1.1], [-15, -117, 'canopy', 1.2], [13, -102, 'tree', 1.4], [8, -142, 'canopy', 1.4], [20, -141, 'tree', 1.6], [-12, -134, 'tree', 1.6], [-20, -126, 'canopy', 1.2], [32, -122, 'tree', 1.5]]) { plant(k, x, z, s); take(x, z, 4); }
  const ey = H(ELDER[0], ELDER[1]);
  for (let i = 0; i < 70; i++) {
    const a = R() * TAU, r = rnd(8.6, 16), x = GROVE[0] + Math.cos(a) * r, z = GROVE[1] + Math.sin(a) * r;
    if (edge(x, z) < 0.4) continue;
    const k = R();
    if (k < 0.35) plant('fern', x, z, rnd(1.1, 1.8)); else if (k < 0.55) plant('glowshroom', x, z, rnd(1.4, 2.4)); else if (k < 0.7) plant('flowers', x, z, 1.2, { tint: [0, 1, 4][i % 3] });
    else if (k < 0.82) plant('monstera', x, z, rnd(1.3, 1.8)); else if (k < 0.88 && edge(x, z) > 2) plant('log', x, z, 1.2); else if (edge(x, z) > 1.5) plant('bush', x, z, rnd(1.2, 1.8));
  }
  for (let i = 0; i < 40; i++) { const a = R() * TAU, r = rnd(1, 12); glow.push([GROVE[0] + Math.cos(a) * r, H(GROVE[0], GROVE[1]) + rnd(0, 2), GROVE[1] + Math.sin(a) * r, rnd(0.15, 0.3), i % 3 ? [1.1, 0.8, 0.3] : [0.4, 1.0, 0.7], 2]); }
  for (let i = 0; i < 6; i++) { const a = i * 1.05; glow.push([ELDER[0] + Math.cos(a) * 9, ey + 10, ELDER[1] + Math.sin(a) * 9, 4, [0.12, 0.09, 0.03]]); }
  { const [hx, hz] = local(ELDER[0], ELDER[1], face(ELDER[0], ELDER[1], GROVE[0] - 2, GROVE[1] + 3), 0, 5.2); glow.push([hx, ey + 3, hz, 6, [0.14, 0.09, 0.03]]); }
  for (const [x, z, r] of [[3, -114, 1.6], [8, -118, 1.3], [1, -119, 1.1], [9, -112, 1.2], [-3, -108, 1.0], [5, -121, 1.5]]) shafts.push([x, H(x, z), z, r]);

  // ================= Secret House surroundings =================
  const sh = D.buildings.find((b) => b.style === 'secrethouse');
  if (sh) {
    const W = (lx, lz) => local(sh.x, sh.z, sh.ry, lx, lz);
    for (const [lx, lz, k, s] of [[-11, -6, 'ancient', 0.85], [13, -8, 'canopy', 1.1], [0, -14, 'ancient', 1], [12.5, 2, 'tree', 1.2], [-9.5, 4, 'tree', 1.2], [8, -15, 'canopy', 1], [-8, -14, 'tree', 1.5]]) { const [x, z] = W(lx, lz); plant(k, x, z, s); take(x, z, 3.5); }
    // thickets screen the approach
    for (const [lx, lz] of [[7, 9.5], [-7, 9.5], [7.5, 13], [-7, 13], [6.3, 6.5], [-6.3, 7], [6, 16.5], [-6, 16]]) { const [x, z] = W(lx, lz); if (edge(x, z) > -3 && ctx.road(x, z) > 2.5) { plant('bush', x, z, 1.5); if (edge(x, z) < 1) A.circ(x, z, 1.0); plant('monstera', x + 1, z + 0.8, 1.7, { variant: 0 }); } }
    for (let i = 0; i < 24; i++) { const [x, z] = W(rnd(-8, 8), rnd(3, 14)); glow.push([x, H(x, z) + rnd(0.3, 2), z, 0.2, i % 2 ? [1.1, 0.8, 0.35] : [0.4, 1, 0.85], 2]); }
    for (const [lx, lz] of [[0, 11], [3, 13], [-3, 12]]) { const [x, z] = W(lx, lz); shafts.push([x, H(x, z), z, 1.3]); }
    // walk on the porch boards
    const g0 = A.ground, c = Math.cos(sh.ry), s = Math.sin(sh.ry), y0 = Math.min(H(sh.x, sh.z), H(sh.door.x, sh.door.z)) + PORCH.y;
    A.ground = (x, z) => {
      const h = g0(x, z), dx = x - sh.x, dz = z - sh.z;
      if (Math.abs(dx) > 12 || Math.abs(dz) > 12) return h;
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      const d = Math.max(Math.abs(lx) - PORCH.hw, lz - PORCH.z1, PORCH.z0 - 0.5 - lz);
      return d > 0.4 ? h : h + (Math.max(h, y0) - h) * smooth(0.4, -0.1, d);
    };
  }

  // ================= lake, island and watering holes =================
  // Mirror Isle
  solid('palm', ISLE[0] - 2.8, ISLE[1] - 2.6, 1.05, 0.4, { variant: 0, r: 2.4 });
  solid('palm', ISLE[0] + 3.0, ISLE[1] - 2.2, 0.9, 0.4, { variant: 1, r: 0.6 });
  solid('safariacacia', ISLE[0] + 0.3, ISLE[1] - 3.6, 0.8, 0.4, { variant: 0 });
  prop(ISLE[0] - 3.6, ISLE[1] + 1.2, 0.4, (S) => { S.K.push(0, 0, 0, 0, 0, 0, 0.8); Pr.isleShrine(S); S.K.pop(); }, { r: 0.9 });
  glow.push([ISLE[0] - 3.6, H(ISLE[0] - 3.6, ISLE[1] + 1.2) + 1.85, ISLE[1] + 1.2, 1.6, [0.15, 0.4, 0.5]]);
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU, x = ISLE[0] + Math.cos(a) * rnd(5.6, 6.6), z = ISLE[1] + Math.sin(a) * rnd(4.9, 5.8);
    if (i % 5 === 0) { if (z < ISLE[1]) plant('redrock', x, z, rnd(0.8, 1.2)); } else if (i % 3 === 0) plant('reeds', x, z, rnd(0.9, 1.3)); else if (i % 3 === 1) plant('dunegrass', x, z, 1.2, { variant: 1 });
  }
  for (let i = 0; i < 8; i++) { const a = 3.3 + i * 0.35; plant('flowers', ISLE[0] + Math.cos(a) * 4, ISLE[1] + Math.sin(a) * 3.4, 0.9, { tint: i % 2 ? 0 : 3 }); }
  take(ISLE[0], ISLE[1], 9);

  // find the shoreline along a ray from the lake's middle
  const shoreAt = (a, off = 0) => { let r = 14; const cx = 0, cz = -6; while (r < 70 && shore(cx + Math.cos(a) * r, cz + Math.sin(a) * r) < off) r += 0.4; return [cx + Math.cos(a) * r, cz + Math.sin(a) * r]; };
  for (const [a, col] of [[2.45, 0x3a8a84], [-0.75, 0xc0582e]]) {
    const [x, z] = shoreAt(a, 1.5), ry = face(x, z, 0, -6);
    prop(x, z, ry, (S) => Pr.jetty(S, 7, 0.75), { y: WATER, space: 5 });
    const [bx, bz] = local(x, z, ry, 3.4, 7.5);
    yard.put(bx, bz, ry + 0.2, ({ K }) => Pr.rowboat(K, col), WATER - 0.15);
    take(...local(x, z, ry, 0, 6), 5);
  }
  { const [x, z] = shoreAt(1.2, -9); yard.put(x, z, 1.1, ({ K }) => Pr.rowboat(K, 0xd8a040), WATER - 0.15); }
  for (let i = 0; i < 260; i++) {
    const a = (i / 260) * TAU + rnd(-0.01, 0.01), clump = fbm(Math.cos(a) * 3 + 5, Math.sin(a) * 3, 2);
    const [x, z] = shoreAt(a, rnd(-1.2, 1.5)), e = edge(x, z);
    if (!free(x, z, 0.8)) continue;
    const open = e < 1; // keep landing beaches mostly clear
    if (clump > 0.55 && (!open || Math.abs(x) > 9)) {
      if (R() < 0.7 * QK + 0.2) { if (R() < 0.3) plant('safariPapyrus', x, z, rnd(0.8, 1.2)); else plant('reeds', x, z, rnd(0.9, 1.5)); }
      if (R() < 0.3) { const [lx, lz] = shoreAt(a + 0.02, -rnd(2.5, 5)); plant('lily', lx, lz, rnd(1, 1.6), { y: WATER }); }
    } else if (clump < 0.42 && R() < 0.35 && !open) plant(x > 30 ? 'safariRock' : 'redrock', x, z, rnd(0.8, 2));
    else if (!open && R() < 0.12) { const [px, pz] = shoreAt(a, rnd(3, 6)); if (free(px, pz, 3) && edge(px, pz) > 2) { if (R() < 0.6) plant('palm', px, pz, rnd(0.9, 1.2), { r: -a + Math.PI }); else plant('safariacacia', px, pz, rnd(1, 1.3)); take(px, pz, 3); } }
    else if (R() < 0.25 * QK) { const [px, pz] = shoreAt(a, rnd(2.5, 5)); plant('dunegrass', px, pz, rnd(1.1, 1.6)); }
  }
  // marsh pond
  const [mx, mz, mrx, mrz] = D.plan.marsh;
  for (let i = 0; i < 60; i++) {
    const a = R() * TAU, k = rnd(0.85, 1.25), x = mx + Math.cos(a) * mrx * k, z = mz + Math.sin(a) * mrz * k;
    if (tallD(x, z) < 0.5 || !free(x, z, 0.5) || (Math.cos(a) > 0.3 && Math.sin(a * 5) < 0.3)) continue;
    const r = R();
    if (r < 0.4) plant('safariPapyrus', x, z, rnd(0.8, 1.2)); else if (r < 0.85) plant('reeds', x, z, rnd(1, 1.6)); else plant('tuft', x, z, 1.8);
  }
  for (let i = 0; i < 16; i++) { const a = R() * TAU, k = Math.sqrt(R()) * 0.7; plant('lily', mx + Math.cos(a) * mrx * k, mz + Math.sin(a) * mrz * k, rnd(1, 1.7), { y: WATER }); }
  plant('log', mx - 3, mz + 2, 1.4, { y: WATER - 0.1 });
  for (const [x, z] of [[-103, 14], [-100, 22], [-101, 6]]) { plant('willow', x, z, 1.3); take(x, z, 3); }

  HOLES.forEach((h, hi) => {
    const red = eastK(h[0], h[1]) > 0.5, wetW = westK(h[0], h[1]) > 0.5;
    take(h[0], h[1], Math.max(h[2], h[3]) + 2.5);
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * TAU + rnd(-0.1, 0.1), k = rnd(1.0, 1.35), x = h[0] + Math.cos(a) * h[2] * k, z = h[1] + Math.sin(a) * h[3] * k;
      if (Math.sin(a * 2 + hi) < -0.3) continue;
      if (i % 7 === 0) plant(wetW ? 'rock' : red ? 'safariRock' : 'redrock', x, z, rnd(0.7, 1.2));
      else if (i % 5 === 1 && !red) plant('safariPapyrus', x, z, rnd(0.7, 1));
      else if (red) plant(i % 2 ? 'aloe' : 'drygrass', x, z, 1.1, { variant: 0 });
      else plant('reeds', x, z, rnd(0.8, 1.3));
    }
    if (!red) for (let i = 0; i < 3; i++) plant('lily', h[0] + rnd(-2, 2), h[1] + rnd(-1.5, 1.5), 1.1, { y: holeY(h) - 0.08 });
    // a shade tree on the far side
    let best = null, be = -1;
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, x = h[0] + Math.cos(a) * (h[2] + 5), z = h[1] + Math.sin(a) * (h[3] + 5), e = edge(x, z); if (e > be && free(x, z, 1) && Math.hypot(x - PUMP[0], z - PUMP[1]) > 6) { be = e; best = [x, z]; } }
    if (best) { if (wetW) plant('willow', best[0], best[1], 1.3); else plant(red ? 'acacia' : hi % 2 ? 'palm' : 'acacia', best[0], best[1], red ? 1.2 : 1.4, red ? { variant: 2 } : {}); take(best[0], best[1], 3); }
  });

  // ================= mesas =================
  MESAS.forEach(([x, z, r, h], i) => {
    const s = r / 10, M = mesaFor(i, h / s), y = H(x, z);
    plant('safariMesa', x, z, s, { variant: M.variant, y });
    take(x, z, r * 1.3);
    if (r > 8) plant('acacia', x + rnd(-2, 2), z + rnd(-2, 2), 1.1, { variant: 2, y: y + (M.h - 0.5) * s - 0.3 });
  });

  // ================= scatter =================
  const [x0, z0, x1, z1] = ctx.box;
  const each = (n, fn) => { for (let i = 0; i < n; i++) fn(rnd(x0 + 4, x1 - 4), rnd(z0 + 4, z1 - 4)); };
  const ok = (x, z, r, minE = 2) => { const e = E2(x, z); return e > minE && shore(x, z) > 3 && holeD(x, z) > 3 && free(x, z, r); };

  // hero baobabs framing the views
  for (const [x, z, s, v] of [[-22, 96, 1.4, 0], [24, 92, 1.3, 1], [-48, 78, 1.5, 0], [48, 30, 1.2, 1], [-30, -100, 1.4, 1], [40, -104, 1.5, 0], [62, 70, 1.3, 1], [-44, -40, 1.2, 0], [36, -40, 1.3, 1]]) if (ok(x, z, 4, 5)) { plant('baobab', x, z, s, { variant: v }); take(x, z, 7); }
  const pick = (l) => l[Math.floor(R() * l.length)];
  const aloe = (x, z, s) => plant('aloe', x, z, s, { variant: pick([0, 0, 1, 2]) });

  // trees and crags
  each(2600, (x, z) => {
    const e = E2(x, z); if (e < 4) return;
    const E = eastK(x, z), W = westK(x, z), N = northK(x, z), n = fbm(x * 0.035 + 3, z * 0.035, 2), r = R();
    if (Math.hypot(x - GROVE[0], z - GROVE[1] + 8) < 32 && z < -104 || secretK(x, z) > 0.2) { if (ok(x, z, 4.5, 5)) { plant(r < 0.5 ? 'canopy' : 'tree', x, z, rnd(1, 1.4)); take(x, z, 4.5); } return; }
    if (W > 0.5) {
      if (!ok(x, z, 3.2, 3.5)) return;
      if (r < 0.18) plant('willow', x, z, rnd(1, 1.4)); else if (r < 0.5) plant('palm', x, z, rnd(0.9, 1.3)); else if (r < 0.72) plant('safariacacia', x, z, rnd(1.1, 1.4)); else if (r < 0.88) plant('tree', x, z, rnd(1, 1.4)); else plant('canopy', x, z, rnd(0.9, 1.1));
      take(x, z, 3.4); return;
    }
    const steep = ctx.slope(x, z);
    if (E > 0.5) {
      if (r < 0.1 && steep < 0.7 && ok(x, z, 5, 5)) { if (R() < 0.6) plant('acacia', x, z, rnd(0.9, 1.3), { variant: 2 }); else plant('gnarled', x, z, rnd(0.9, 1.3), { variant: 2 }); take(x, z, 6); }
      else if (r < 0.3 && ok(x, z, 4, 4)) {
        const k = R();
        if (steep > 0.7) { const gx = H(x + 1, z) - H(x - 1, z), gz = H(x, z + 1) - H(x, z - 1), l = Math.hypot(gx, gz) || 1; plant('safaricliff', x, z, rnd(0.8, 1.3), { r: Math.atan2(gx, gz), y: H(x - (gx / l) * 2, z - (gz / l) * 2) - 0.5 }); }
        else if (k < 0.45) plant('safariHoodoo', x, z, rnd(0.7, 1.5));
        else if (k < 0.65) plant('safariSpire', x, z, rnd(0.6, 1.1));
        else plant('safariboulder', x, z, rnd(0.8, 1.5));
        take(x, z, 4.5);
      }
      return;
    }
    const dens = (N > 0.5 ? 0.13 : 0.2) * (n > 0.5 ? 1.8 : 0.5);
    if (r > dens || steep > 0.8 || !ok(x, z, 5, 4.5)) return;
    const k = R();
    if (k < 0.07 && e > 8) { plant('baobab', x, z, rnd(1, 1.4)); take(x, z, 8); }
    else if (k < 0.12) { plant('gnarled', x, z, rnd(0.9, 1.3), { variant: 2 }); take(x, z, 4); }
    else if (k < 0.18 && e > 6) { plant('kopje', x, z, rnd(0.8, 1.5)); take(x, z, 5); }
    else {
      plant('acacia', x, z, rnd(0.95, 1.55)); take(x, z, 5.5);
      // a smaller companion now and then
      const a = R() * TAU, cx = x + Math.cos(a) * 9, cz = z + Math.sin(a) * 9;
      if (R() < 0.35 && ok(cx, cz, 3, 4.5) && ctx.slope(cx, cz) < 0.8) { plant('acacia', cx, cz, rnd(0.75, 1)); take(cx, cz, 4); }
    }
  });
  // termite mounds
  each(500, (x, z) => { if (westK(x, z) > 0.3 || groveK(x, z) > 0.1 || E2(x, z) > 35 || !ok(x, z, 3, 2.5)) return; if (R() < 0.3) { plant('mound', x, z, rnd(0.8, 1.5)); take(x, z, 6); } });

  // undergrowth along the edges
  each(Math.round(10000 * QK), (x, z) => {
    const e = E2(x, z); if (e < 0.6 || e > 40) return;
    if (e > 12 && R() < 0.6) return;
    if (shore(x, z) < 2 || holeD(x, z) < 2.5 || !free(x, z, 0.7)) return;
    const E = eastK(x, z), W = westK(x, z), N = northK(x, z), G = groveK(x, z), r = R(), n = fbm(x * 0.08, z * 0.08, 2);
    if (G > 0.6 || W > 0.5) {
      if (r < 0.3) { if (e > 1.2) { plant('bush', x, z, rnd(1.1, 1.9)); take(x, z, 1.2); } }
      else if (r < 0.45) { if (e > 1.2) { if (G > 0.6 || R() < 0.5) plant('palmlet', x, z, rnd(1.1, 1.6), { variant: 0 }); else plant('hibiscus', x, z, rnd(1.1, 1.6)); take(x, z, 1.2); } }
      else if (r < 0.7) plant('fern', x, z, rnd(1, 1.6));
      else if (r < 0.82) plant('monstera', x, z, rnd(1.1, 1.7));
      else if (r < 0.92) plant('tuft', x, z, rnd(1.4, 2));
      else if (r < 0.96) plant('rock', x, z, rnd(0.8, 1.7));
      else if (e > 2) plant(R() < 0.5 ? 'log' : 'stump', x, z, 1.1);
      return;
    }
    if (E > 0.5) {
      if (r < 0.22) plant('safariRock', x, z, rnd(0.6, 1.8));
      else if (r < 0.36) aloe(x, z, rnd(0.9, 1.5));
      else if (r < 0.48) { plant('scrub', x, z, rnd(0.9, 1.4), { variant: 1 }); take(x, z, 1); }
      else if (r < 0.7) plant(pick(['drygrass', 'rustgrass']), x, z, rnd(0.9, 1.4));
      else if (r < 0.76) plant('redpebbles', x, z, 1.5);
      return;
    }
    if (N > 0.5) {
      if (r < 0.8) plant('safariGrass', x, z, rnd(0.8, 1.35) * (0.8 + smooth(0, 8, e) * 0.4), { variant: n > 0.52 ? 1 : 0 });
      else if (r < 0.9) { plant('scrub', x, z, rnd(1.1, 1.5), { variant: R() < 0.3 ? 2 : 0 }); take(x, z, 1); }
      return;
    }
    if (r < 0.16 && n > 0.42) { plant('scrub', x, z, rnd(1, 1.6), { variant: pick([0, 0, 0, 1, 2]) }); take(x, z, 1.1); }
    else if (r < 0.22) plant('redrock', x, z, rnd(0.6, 1.6));
    else if (r < 0.26) aloe(x, z, rnd(0.9, 1.3));
    else if (r < 0.36 && e > 3) plant('safariGrass', x, z, rnd(0.55, 0.8), { variant: 0 });
    else if (r < 0.8) plant('drygrass', x, z, rnd(1, 1.7));
  });
  // tufts along the verges
  for (const road of D.roads) {
    const c = curve(road.path, road.w);
    let len = 0; for (let i = 1; i < c.length; i++) len += Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]);
    for (let t = 0; t < 1; t += 1.6 / QK / len) {
      const p = along(c, t, (R() < 0.5 ? -1 : 1) * (road.w + rnd(0.5, 1.8))), { x, z } = p;
      if (noise(x * 0.08 + 7, z * 0.08) < 0.5 || F.mask('grass', x, z) < 0.7 || tallD(x, z) < 2.5 || !free(x, z, 0.4)) continue;
      if (westK(x, z) > 0.5) plant(R() < 0.3 ? 'fern' : 'tuft', x, z, rnd(0.8, 1.2));
      else if (eastK(x, z) > 0.5) plant(R() < 0.4 ? 'redpebbles' : 'drygrass', x, z, rnd(0.8, 1.1));
      else plant('drygrass', x, z, rnd(0.8, 1.2));
    }
  }
  // sparse low cover on walkable ground, well away from encounter grass
  each(Math.round(4000 * QK), (x, z) => {
    if (E2(x, z) > -1 || F.mask('grass', x, z) < 0.8 || tallD(x, z) < 3.5 || ctx.road(x, z) < 2 || !free(x, z, 1)) return;
    const n = fbm(x * 0.1 + 40, z * 0.1, 2); if (n < 0.5) return;
    const E = eastK(x, z), W = westK(x, z), r = R();
    if (groveK(x, z) > 0.4) { if (r < 0.5) plant('flowers', x, z, 0.9, { tint: 0 }); return; }
    if (W > 0.5) { if (r < 0.4) plant('flowers', x, z, rnd(0.8, 1.1), { tint: [1, 3, 4, 0][Math.floor(noise(x * 0.05, z * 0.05) * 4) % 4] }); else if (r < 0.6) plant('fern', x, z, 0.8); else plant('tuft', x, z, 1.1); }
    else if (E > 0.5) { if (r < 0.3) plant('redpebbles', x, z, 1.2); else if (r < 0.5) plant('drygrass', x, z, 0.9); }
    else if (northK(x, z) > 0.6 && r < 0.35 && tallD(x, z) > 4.5 && ctx.road(x, z) > 3.5) plant('safariGrass', x, z, rnd(0.6, 0.85), { variant: r < 0.2 ? 0 : 1 });
    else if (r < 0.65) plant('drygrass', x, z, rnd(0.8, 1.2));
    else if (r < 0.75) plant('flowers', x, z, 0.9, { tint: R() < 0.5 ? 5 : 1 });
  });

  // ================= assemble =================
  const built = yard.finish();
  ctx.part(built);
  const flocks = [
    { x: 10, y: 34, z: 40, r: 30, n: 4, speed: 7, size: 1.7, col: 0x4a3a34, tip: 0x2a2220, flap: 0.1, spread: 6 },
    { x: 95, y: 42, z: -10, r: 26, n: 4, speed: 6, size: 1.8, col: 0x3e302c, tip: 0x221c1c, flap: 0.1, spread: 6, dir: -1 },
    { x: 0, y: 11, z: -6, r: 22, n: 9, speed: 8, size: 1.0, col: 0xf8f4ec, tip: 0xd8d8d8, flap: 0.7, spread: 0.5 },
    { x: 0, y: 8, z: -6, r: 14, n: 7, speed: 7, size: 1.0, col: 0xff9aa8, tip: 0x3a2a30, flap: 0.8, spread: 0.45, dir: -1 },
    { x: -70, y: 14, z: 0, r: 20, n: 8, speed: 8, size: 0.9, col: 0xf4f0e4, tip: 0x404048, flap: 0.7, spread: 0.5 },
    { x: 10, y: 18, z: -70, r: 28, n: 12, speed: 10, size: 0.6, col: 0x6a4a3a, tip: 0x3a2a24, flap: 0.9, spread: 0.3, dy: 3 },
    { x: 0, y: 13, z: 70, r: 18, n: 8, speed: 9, size: 0.6, col: 0x3a6ab0, tip: 0xe8a040, flap: 0.9, spread: 0.35, dir: -1 },
  ];
  ctx.part(createLife(A, F, ctx.T.env, { flocks, glow, shafts, teeth: { list: teeth, on: () => !(flag(FLAGS.teeth) || has('goldteeth') || flag('strength')) } }));
  ctx.safariProps = built.object;
}

export default {
  buildings: { resthouse, secrethouse },
  gate() {},
  build,
  after(ctx) {
    paintGround(ctx.A.world.root, ctx.F, ctx.edge);
    ctx.A.world.cull.add(ctx.safariProps, { lod: true, far: 260 });
  },
};
