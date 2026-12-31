import { FX } from '../../../town/kit.js';
import { lantern, stone } from '../../../town/parts.js';
import * as P from '../../../town/props.js';
import * as Q from './props.js';
import { fountainWater, spray } from './fx.js';
import { TAU, HP, COL, face, arc, simplify } from './util.js';

const toward = (tx, tz) => (x, z) => face(x, z, tx, tz);

function fountain(V) {
  const { F, G, site } = V, f = G.FOUNTAINS[0], y0 = F.height(f.x, f.z), R = f.r;
  site.chunk(f.x, y0, f.z, 0, (C) => {
    const { K } = C, seg = 48, st = 0xd8ccb4, st2 = 0xbfb29c;
    // plinth and basin wall
    K.mat(st2, 'stone'); K.lathe(0, -0.2, 0, [[R + 0.3, 0, 0.7], [R + 0.3, 0.36], [R + 0.24, 0.42], [R - 0.1, 0.42]], seg);
    K.mat(0x9a8e7c, 'masonry'); K.lathe(0, 0.2, 0, [[R - 0.12, 0, 0.75], [R - 0.12, 0.5]], seg);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU; K.push(Math.sin(a) * (R - 0.13), 0, Math.cos(a) * (R - 0.13), a);
      stone(K, 0, 0.44, 0.7, 0.38, 0.08, i % 2 ? st : 0xcbbfa8); K.pop();
    }
    K.mat(0xe4d9c2, 'stone');
    K.lathe(0, 0.66, 0, [[R - 0.15, 0, 0.7], [R + 0.06, 0.04], [R + 0.1, 0.12, 1.05], [R + 0.04, 0.2, 1.1], [R - 0.3, 0.2, 1.05], [R - 0.36, 0.14], [R - 0.36, -0.3, 0.6]], seg);
    // pilasters crowned with gilded finials
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.39, x = Math.cos(a) * (R - 0.12), z = Math.sin(a) * (R - 0.12);
      K.mat(st, 'stone'); K.rbox(x, 0.55, z, 0.56, 0.8, 0.56, 0, -a, 0, { b: 0.06, ao: 0.25 });
      K.mat(0xe8dec8, 'stone'); K.rbox(x, 0.98, z, 0.66, 0.1, 0.66, 0, -a, 0, { b: 0.03 });
      K.mat(0x5fa898, 'plain', FX.gloss); K.lathe(x, 1.03, z, [[0.16, 0], [0.08, 0.1], [0.15, 0.22], [0.12, 0.34], [0, 0.42]], 10);
    }
    // a band of green tile under the rim
    K.mat(0x4f9a80, 'plain', FX.gloss); K.lathe(0, 0.6, 0, [[R - 0.04, 0], [R - 0.02, 0.07]], seg);
    // central pedestal
    K.mat(st, 'stone');
    K.lathe(0, 0.5, 0, [[0.75, 0, 0.7], [0.7, 0.35], [0.5, 0.45], [0.36, 0.7, 0.85], [0.42, 0.95], [0.32, 1.2, 0.8], [0.5, 1.35, 0.75]], 20);
    // lower bowl, fluted
    const bowl = (y, r, d) => {
      K.mat(0xe0d5be, 'stone');
      K.grid(48, 6, (u, v) => { const a = u * TAU, rr = (0.25 + 0.75 * Math.sin(v * HP)) * r * (1 + 0.035 * Math.cos(a * 12) * v); return [Math.cos(a) * rr, y - d + d * (1 - Math.cos(v * HP)) * 0.6 + d * 0.4 * v, Math.sin(a) * rr, 0.65 + v * 0.4]; });
      K.lathe(0, y - 0.04, 0, [[r * 1.0, 0], [r * 1.07, 0.05], [r * 1.04, 0.12, 1.1], [r * 0.94, 0.1], [r * 0.9, -0.1, 0.7]], 40);
    };
    bowl(2.25, 1.45, 0.5);
    K.mat(st, 'stone'); K.lathe(0, 2.2, 0, [[0.36, 0, 0.8], [0.24, 0.2], [0.3, 0.45], [0.2, 0.75, 0.8], [0.3, 0.9, 0.75]], 16);
    bowl(3.4, 0.8, 0.35);
    // gilded leaf finial
    K.mat(COL.gold, 'plain', FX.gloss);
    K.lathe(0, 3.4, 0, [[0.2, 0], [0.12, 0.2], [0.2, 0.4], [0.14, 0.6], [0.06, 0.7], [0.1, 0.8], [0, 0.82]], 12);
    // verdigris leaves cupping the upper bowl
    K.mat(0x5fa898, 'plain', FX.gloss);
    for (let i = 0; i < 8; i++) {
      K.push(0, 2.92, 0, (i / 8) * TAU);
      K.grid(2, 5, (u, v) => { const w = Math.sin(v * Math.PI) * 0.13 + 0.01, r = 0.24 + Math.sin(v * HP) * 0.6; return [(u - 0.5) * 2 * w, v * v * 0.4 + v * 0.05 - (1 - Math.abs(u - 0.5) * 2) * 0.04, r, 0.7 + v * 0.4]; }, { two: true });
      K.pop();
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.78; K.push(0, 1.35, 0, a);
      K.mat(0x5fa898, 'plain', FX.gloss); K.ball(0, 0, 0.42, 0.16, 0.16, 0.1, 8, 6); K.rod([0, 0, 0.45], [0, 0.08, 0.68], 0.06, 0.04, 6);
      K.pop();
    }
    C.circ(0, 0, R + 0.15);
  }, 220);
  V.take(f.x, f.z, R + 2.2);

  V.pave.patch(f.x, f.z, 5.4);
  const jets = [];
  for (let i = 0; i < 6; i++) jets.push({ a: (i / 6) * TAU, r0: 0.04, y0: 4.2, r1: 0.6, y1: 3.42, lift: 1.0, w: 0.05 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; jets.push({ a: HP - a, r0: 0.66, y0: 1.43, r1: 2.1, y1: 0.76, lift: 0.7, w: 0.065 }); }
  const w = fountainWater({
    pools: [{ y: 0.78, r: R - 0.34, hits: [1.64, 2.1] }, { y: 2.31, r: 1.36, hits: [0.95] }, { y: 3.46, r: 0.76, hits: [0.6] }],
    jets, falls: [{ r0: 1.54, y0: 2.35, r1: 1.66, y1: 0.78 }, { r0: 0.86, y0: 3.5, r1: 0.96, y1: 2.31 }],
  });
  w.position.set(f.x, y0, f.z);
  const drops = [{ p: [f.x, y0 + 4.25, f.z], v: [0, 4.0, 0], spread: 1.5, life: 1.0, n: 60, size: 0.03 }];
  for (let i = 0; i < 4; i++) { const a = HP - ((i / 4) * TAU + 0.78); drops.push({ p: [f.x + Math.cos(a) * 2.1, y0 + 0.8, f.z + Math.sin(a) * 2.1], v: [0, 1.6, 0], spread: 1.1, life: 0.36, n: 12, size: 0.03 }); }
  V.fx(w, f.x, f.z, 90); V.fx(spray(drops), f.x, f.z, 60);
}

export function buildCity(V) {
  const { site, G, fol } = V, f = G.FOUNTAINS[0];
  const gnd = V.h;

  // ---- walkways ----
  V.spurDisc(f.x, f.z, 5.6);
  V.spurLine([f.x + 4, f.z + 0.5], [-1, 37.5], 1.3);
  const mx = 11.8, mz = -3.6;
  V.spurDisc(mx, mz, 6.4); // market square
  V.pave.patch(mx, mz, 6.2);
  V.spurLine([1, -3.2], [8, -3.6], 1.7);
  V.spurLine([5.5, 9.5], [9.5, 1], 1.4);
  const gx = 14.2, gzz = 37.2;
  V.spurLine([1, 30.5], [gx - 3.2, gzz - 1.8], 1.1); // to the gazebo
  V.spurLine([8, 16], [20, 18], 1.1); // to the camper's corner

  fountain(V);

  const lamp = (C, x, z, ry, fl) => V.put(C, x, z, ry, 0.3, (K) => Q.cityLamp(K, fl), { r: 0.28, space: 0.6 });
  const bench = (C, x, z, ry) => V.put(C, x, z, ry, 0.8, (K) => P.bench(K, 0xc88c54), { box: [1, 0.35], mow: 0.3 });
  const hedge = (pts, o = {}) => {
    const w = o.w ?? 0.45, out = V.runs(pts, w * 0.9);
    if (!out.length) V.skipped.push(['hedge', ...pts[0]]);
    for (const r of out) { fol.hedge(r, o); const s = simplify(r); V.solidLine(s, w); V.mowLine(s, w * 0.8); }
    return out;
  };
  const border = (pts, pal) => { // loose flowers along a line
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.1));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t;
        if (G.pathDist(x, z) < 0.5 || V.nearSpot(x, z, 2) || G.buildingDist(x, z) < 0.6 || V.spurDist(x, z) < 0.4) continue;
        V.add('flowers', x, z, 0.95 + V.D() * 0.3, { tint: pal[(i + k) % pal.length] });
      }
    }
  };
  const topiary = (C, x, z, kind = 0, s = 1) => V.put(C, x, z, 0, 0.5 * s, (K) => {
    const t = Q.urn(K, 1.15 * s), p = K.world(0, 0, 0), y = p.y;
    if (kind === 0) fol.cone(p.x, y + t - 0.1, p.z, 0.55 * s, 1.9 * s);
    else if (kind === 1) fol.ball(p.x, y + t + 0.45 * s, p.z, 0.6 * s);
    else { K.mat(0x8a6448, 'wood'); K.cyl(0, t - 0.1, 0, 0.06, 0.05, 1.6 * s, 6); fol.ball(p.x, y + t + 0.35 * s, p.z, 0.5 * s); fol.ball(p.x, y + t + 1.35 * s, p.z, 0.36 * s); }
  }, { r: 0.5 * s });
  const cypress = (x, z, h = 6) => {
    const inside = G.edgeDist(x, z) < 1, p = inside ? V.find(x, z, 0.7) : [x, z]; if (!p) return;
    fol.cypress(p[0], gnd(...p), p[1], h, h * 0.14); V.take(p[0], p[1], 1.1);
    if (inside) V.area.circ(p[0], p[1], 0.7);
  };
  const bed = (C, x, z, r, i, top = false) => V.put(C, x, z, 0, r, (K) => {
    Q.roundBed(K, r, Q.BEDS[i], { open: top, inner: Q.BEDS[(i + 5) % 6] });
    if (top) { const p = K.world(0, 0, 0); fol.cone(p.x, p.y + 0.3, p.z, r * 0.42, r * 1.7); }
  }, { r, mow: 0 });
  const longBed = (C, x, z, ry, len, i, wid = 1.0) => {
    const c = Math.cos(ry), s = Math.sin(ry);
    for (const k of [-1, -0.5, 0, 0.5, 1]) if (!V.ok(x + c * k * len / 2, z - s * k * len / 2, wid / 2)) { V.skipped.push(['bed', x, z]); return; }
    C.put(x, z, ry, (q) => { Q.longBed(q.K, len, wid, Q.BEDS[i], { alt: Q.BEDS[(i + 1) % 6] }); q.rect(0, 0, len / 2 + 0.1, wid / 2 + 0.1); q.mow(0, 0, len / 2, wid / 2); });
    for (let d = -len / 2; d <= len / 2; d += 0.8) V.take(x + c * d, z - s * d, wid / 2 + 0.2);
  };
  // curved bed hugging an arc: kerb on both sides and massed blooms
  const arcBed = (C, cx, cz, r, a0, a1, i, wid = 1.1) => {
    for (const run of V.runs(arc(cx, cz, r, a0, a1, 0.8), wid / 2, 0.8)) {
      const ang = (p) => { let a = Math.atan2(p[1] - cz, p[0] - cx); while (a < a0 - 0.1) a += TAU; while (a > a1 + 0.1) a -= TAU; return a; };
      const b0 = ang(run[0]), b1 = ang(run.at(-1));
      Q.kerbLine(C.K, arc(cx, cz, r - wid / 2, b0, b1, 1), gnd, 0.3); Q.kerbLine(C.K, arc(cx, cz, r + wid / 2, b0, b1, 1), gnd, 0.3);
      for (const b of [b0, b1]) Q.kerbLine(C.K, [[cx + Math.cos(b) * (r - wid / 2), cz + Math.sin(b) * (r - wid / 2)], [cx + Math.cos(b) * (r + wid / 2), cz + Math.sin(b) * (r + wid / 2)]], gnd, 0.3);
      const n = Math.max(1, Math.round(((b1 - b0) * r) / 0.7));
      for (let k = 0; k < n; k++) { const b = b0 + ((b1 - b0) * (k + 0.5)) / n, x = cx + Math.cos(b) * r, z = cz + Math.sin(b) * r; Q.bloomMound(C.K, x, gnd(x, z) + 0.3, z, 0.5, 0.3, 0.5, Q.BEDS[Math.floor(k / 3) % 2 ? (i + 5) % 6 : i], 7); }
      V.solidLine(run, wid / 2); V.mowLine(run, wid / 2);
    }
  };
  const tree = (kind, x, z, s = 1, o = {}) => {
    const p = V.find(x, z, 1.2, 3); if (!p) return;
    V.add(kind, p[0], p[1], s, { solid: 0.55, space: 2.2, ...o });
  };

  // ================= south entrance and fountain garden =================
  site.chunk(0, 0, 0, 0, (C) => {
    // entrance piers joined by a rose arch
    const gz = 46.5, px = 5.0;
    for (const s of [-1, 1]) {
      const x = s * px;
      if (!G.clear(x, gz, 0.7)) { V.skipped.push(['pier', x, gz]); continue; }
      C.put(x, gz, 0, (c) => {
        const K = c.K;
        K.mat(COL.stoneDark, 'masonry'); K.box(0, 0.1, 0, 1.5, 0.8, 1.5, { b: 0.06, ao: 0.3 });
        K.mat(0xd8ccb4, 'masonry'); K.box(0, 1.9, 0, 1.1, 3.0, 1.1, { b: 0.05, ao: 0.15 });
        for (let i = 0; i < 6; i++) { K.mat(K.vary(0xe2d6be, 0.05), 'stone'); K.box(0, 0.75 + i * 0.48, 0, i % 2 ? 1.2 : 1.14, 0.4, i % 2 ? 1.14 : 1.2, { b: 0.04 }); }
        K.mat(0xe6dcc6, 'stone'); K.box(0, 3.45, 0, 1.4, 0.25, 1.4, { b: 0.05 }); K.box(0, 3.65, 0, 1.15, 0.18, 1.15, { b: 0.04 });
        K.mat(COL.green, 'plain', FX.gloss); for (const q of [-1, 1]) K.box(0, 2.2, q * 0.61, 0.6, 1.2, 0.05, { b: 0.01 });
        K.mat(COL.gold, 'plain', FX.gloss); for (const q of [-1, 1]) { K.push(0, 2.2, q * 0.65); K.extrude([[0, -0.4], [0.18, -0.1], [0.16, 0.15], [0, 0.42], [-0.16, 0.15], [-0.18, -0.1]], -0.02, 0.02, { b: 0 }); K.pop(); }
        lantern(K, 0, 4.25, 0, 2.0, COL.iron);
        c.rect(0, 0, 0.7, 0.7);
      });
      V.take(x, gz, 1.3);
    }
    {
      const y = gnd(0, gz), pts = [];
      for (let i = 0; i <= 16; i++) { const t = i / 16, x = -px + 0.4 + (2 * px - 0.8) * t; pts.push([x, y + 3.0 + Math.pow(Math.sin(t * Math.PI), 0.7) * 3.0, gz]); }
      C.K.mat(COL.iron, 'plain', FX.gloss);
      for (const d of [-0.25, 0.25]) C.K.tube(pts.map((p) => [p[0], p[1], p[2] + d]), 0.06, 6);
      fol.wrap(pts, 0.4, { bloom: [0xff7a9c, 0xfff4e8, 0xffb0c4], nb: 0.22, size: 0.55 });
      for (const s of [-1, 1]) fol.wrap([[s * (px + 0.65), y + 0.2, gz + 0.5], [s * (px + 0.68), y + 1.8, gz + 0.2], [s * (px + 0.5), y + 3.2, gz + 0.4]], 0.25, { bloom: [0xff7a9c, 0xfff4e8], nb: 0.2 });
    }
    hedge([[-6.1, gz], [-9.5, gz + 0.6], [-13.5, gz + 1.8]], { h: 1.1 });
    hedge([[6.1, gz], [9.5, gz + 0.6], [13.5, gz + 1.8]], { h: 1.1 });
    border([[-6.4, gz + 1.3], [-13, gz + 2.9]], [2, 0]); border([[6.4, gz + 1.3], [13, gz + 2.9]], [2, 0]);
    cypress(-15.2, 48.8, 6.5); cypress(15.2, 48.8, 6.5);

    // lamps along the south road
    lamp(C, -4.4, 42.2, HP, Q.BEDS[0]); lamp(C, 4.4, 36.2, -HP, Q.BEDS[1]); lamp(C, -4.4, 28.6, HP, Q.BEDS[3]);

    // fountain backdrop: tall hedge following the edge of town
    const back = arc(0, 15, 33.4, 1.98, 2.8, 1.5);
    fol.hedge(back, { h: 1.8, w: 0.6, bloom: [0xfff4e8, 0xffb0c4] }); V.solidLine(back, 0.6);
    border(arc(0, 15, 32.1, 2.02, 2.75, 2), [7, 2]);
    for (const a of [2.04, 2.22, 2.4, 2.58, 2.76]) cypress(Math.cos(a) * 35.6, 15 + Math.sin(a) * 35.6, 6 + ((a * 7) % 1.5));
    bench(C, -9.2, 41.4, toward(f.x, f.z));
    bench(C, -14.2, 42.8, toward(f.x, f.z));
    arcBed(C, f.x, f.z, 7.0, 5.25, 5.95, 0);
    arcBed(C, f.x, f.z, 7.0, 3.3, 4.3, 2);
    topiary(C, -6.0, 40.6, 0, 0.9);
    lamp(C, -11.6, 43.4, 2.8, Q.BEDS[0]);
    bed(C, -6.6, 31.8, 1.15, 3, true);
    // flower borders along the approach
    border([[-3.6, 39.6], [-3.6, 45]], [1, 6]); border([[3.6, 32.5], [3.6, 38.5]], [2, 0]); border([[-3.6, 26], [-3.6, 35]], [5, 1]);
  }, 170);

  // ================= south-east garden =================
  site.chunk(0, 0, 0, 0, (C) => {
    V.put(C, gx, gzz, toward(1, 30.5), 2.9, (K, c) => {
      Q.gazebo(c);
      for (const i of [0, 3, 4, 7]) { const a = Math.PI / 8 + (i / 8) * TAU, p = K.world(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6); fol.wrap([[p.x, p.y + 0.5, p.z], [p.x, p.y + 2, p.z], [p.x, p.y + 3.1, p.z]], 0.24, { bloom: [0xc8a0ff, 0xfff4e8], nb: 0.2 }); }
      const ring = []; for (let i = 0; i <= 16; i++) { const a = (i / 16) * TAU, p = K.world(Math.cos(a) * 2.75, 3.05, Math.sin(a) * 2.75); ring.push(p.toArray()); }
      fol.wrap(ring, 0.2, { bloom: [0xc8a0ff, 0xfff4e8], nb: 0.25, size: 0.4 });
    }, { r: 0, space: 3.4, reach: 1, onSpur: true });
    hedge(arc(gx, gzz, 5.8, -0.2, 1.7, 1.2), { h: 0.85 });
    border(arc(gx, gzz, 4.7, -0.8, 1.6, 1.5), [4, 7]);
    bed(C, 7.4, 37.8, 1.3, 1, true);
    V.put(C, 10.6, 41.6, 0, 0.6, (K) => Q.birdBath(K), { r: 0.55 });
    topiary(C, 9.6, 31.4, 2, 0.85);
    tree('blossom', 21.5, 36.5, 1.0);
    tree('tree', 26, 31.5, 1.0, { variant: 2 });
    // the napping neighbour's yard
    V.put(C, 25, 25.5, -HP, 2.0, (K, c) => P.vegPatch(c, 4, 3), { r: 0, space: 2.6 });
    for (let i = 0; i < 5; i++) C.put(23.2 + (i % 2) * 0.4, 28.8 + i * 0.5, -1.2, (c) => P.sunflower(c.K, 1.6 + (i % 3) * 0.25));
    V.put(C, 11.6, 30.6, -HP - 0.4, 0.25, (K) => P.mailbox(K, 0xe08a30), { r: 0.2 });
  }, 170);

  // ================= east: camper's corner =================
  site.chunk(0, 0, 0, 0, (C) => {
    V.put(C, 27.5, 16.8, toward(22, 18), 1.7, (K, c) => Q.tent(c, 0xe8a040), { box: [1.3, 1.4] });
    const fire = V.put(C, 26, 20.8, 0, 0.8, (K) => Q.fireRing(K), { r: 0.7, mow: 0 });
    if (fire) {
      V.fire(fire[0], gnd(fire[0], fire[1]) + 0.15, fire[1], 0.6);
      V.put(C, 23.8, 22.2, 0.5, 0.5, (K) => Q.log(K, 1.6, 0.25), { box: [0.8, 0.25] });
    }
    V.put(C, 24.6, 14.4, 0.3, 0.6, (K) => { P.crate(K, 0.7); K.push(0.8, 0, 0.2); P.barrel(K, 0.8); K.pop(); }, { r: 0.8 });
    // deliveries behind the Mart
    V.put(C, 24, 8.5, 0.2, 0.8, (K) => { P.crate(K, 0.9); K.push(0, 0.9, 0, 0.5); P.crate(K, 0.6); K.pop(); K.push(0.2, 0, 1.1, 0.3); P.crate(K, 0.8); K.pop(); }, { r: 1.0 });
    // garden east of the plaza
    lamp(C, 11.4, 14.2, -HP, Q.BEDS[1]);
    bench(C, 14.8, 20.0, Math.PI + 0.15);
    bed(C, 11.6, 20.4, 0.95, 4);
    tree('tree', 30, 11.5, 1.05, { variant: 0 });
  }, 170);

  // ================= north-east: market =================
  site.chunk(0, 0, 0, 0, (C) => {
    const stalls = [[-2.05, 0xd8483a, 'fruit', 'BERRIES'], [-1.3, 0x3f9a68, 'flowers', 'FLOWERS'], [-0.55, 0x3a78c8, 'goods', 'SUPPLIES'], [0.2, 0xe89a30, 'bread', 'BAKERY']];
    for (const [a, col, kind, title] of stalls) V.put(C, mx + Math.cos(a) * 7.3, mz + Math.sin(a) * 7.3, toward(mx, mz), 1.8, (K, c) => Q.stall(c, col, kind, title), { box: [1.75, 1.0], mow: 0, reach: 2.5, onSpur: true });
    V.put(C, mx + 0.6, mz - 0.4, 0.4, 1.2, (K, c) => Q.cafeTable(c, 0x3f9a68), { r: 1.1, onSpur: true });
    V.put(C, mx + 3.4, mz + 3.0, 1.4, 1.2, (K, c) => Q.cafeTable(c, 0xe89a30), { r: 1.1, onSpur: true });
    V.put(C, mx - 5.6, mz - 4.6, 0.8, 0.8, (K) => Q.produceStack(K), { r: 0.9, onSpur: true });
    V.put(C, mx + 1.0, mz - 5.0, 0.2, 0.5, (K) => { P.barrel(K, 0.9); K.push(0.75, 0, 0.2); P.barrel(K, 0.8); K.pop(); }, { r: 0.7, onSpur: true });
    // bunting and festoon lights over the square
    const poles = [[-2.6, 6.6], [2.75, 6.8], [1.25, 6.4], [-0.92, 8.8]].map(([a, r]) => V.put(C, mx + Math.cos(a) * r, mz + Math.sin(a) * r, 0, 0.25, (K) => Q.buntingPole(K, 4.8), { r: 0.15, space: 0.4, onSpur: true, reach: 3 }));
    const top = (p, h = 4.6) => [p[0], gnd(p[0], p[1]) + h, p[1]];
    if (poles.every(Boolean)) {
      for (const [i, j] of [[0, 2], [1, 3], [0, 1], [1, 2]]) { const A = top(poles[i]), B = top(poles[j]); P.bunting(C, A, B, 0.8, Math.round(Math.hypot(A[0] - B[0], A[2] - B[2]) * 1.6)); }
      Q.festoon(C.K, top(poles[2], 4.0), top(poles[3], 4.0), 0.6); Q.festoon(C.K, top(poles[0], 4.0), top(poles[3], 4.0), 0.6);
    }
    V.put(C, -5.6, -3.2, toward(0, 4), 0.9, (K, c) => Q.noticeBoard(c, 'TOWN NEWS'), { box: [1.05, 0.15] });
    lamp(C, 4.4, 1.2, -HP, Q.BEDS[0]);
    hedge(arc(0, 15, 32.3, -1.3, -0.55, 1.5), { h: 1.4, w: 0.5 });
    tree('tree', 25, -1.5, 1.1, { variant: 1 });
    tree('blossom', 7, -14.5, 0.9);
  }, 170);

  // ================= north-west: school and west road =================
  site.chunk(0, 0, 0, 0, (C) => {
    lamp(C, -4.4, -6.5, HP, Q.BEDS[2]);
    lamp(C, -13.5, 8.4, 0, Q.BEDS[0]); lamp(C, -24.5, 7.8, 0, Q.BEDS[3]); lamp(C, -15.5, 18.2, Math.PI, Q.BEDS[1]);
    longBed(C, -19, 7.0, 0.1, 6, 0);
    arcBed(C, -24, 23.5, 3.2, 3.6, 5.6, 3, 1.0);
    bed(C, -9.4, -9.8, 1.5, 2, true);
    hedge([[-13, -8.6], [-18, -8.3], [-23, -7.6]], { h: 1.0 });
    border([[-13, -7.4], [-22, -6.7]], [1, 6]);
    // rose arch and benches in the west garden
    V.put(C, -28, 4.6, 0.2, 1.5, (K) => {
      const path = Q.trellis(K, 1.5, 2.2); fol.wrap(path.map((p) => K.world(...p).toArray()), 0.32, { bloom: [0xff5a7a, 0xffa0b8], nb: 0.22 });
      K.push(0, 0, -0.2); P.bench(K); K.pop();
    }, { box: [1.6, 0.45] });
    V.put(C, -25.8, -1.8, HP, 1.3, (K, c) => P.well(c), { r: 0, space: 2 });
    V.put(C, -22.5, 3.6, 0.3, 1.1, (K) => Q.flowerCart(K), { box: [1.3, 0.7], ox: 0.3, reach: 3 });
    bench(C, -12.6, 19.4, Math.PI + 0.5);
    topiary(C, -10.8, 7.6, 1, 0.9);
    arcBed(C, 0, 15, 11.6, 3.55, 4.05, 1, 1.0);
    arcBed(C, 0, 15, 11.8, 0.62, 0.95, 0, 1.0);
    // schoolyard
    V.put(C, -15.5, -11.6, 0.5, 0.7, (K) => Q.sundial(K), { r: 0.6 });
    if (V.free(-13.8, -11.6, 0.5)) Q.steppingStones(C.K, [-4, -11.5], [-13.8, -11.6], gnd);
    hedge(arc(0, 15, 31.4, -2.8, -2.25, 1.5), { h: 1.4, w: 0.5 });
    tree('blossom', -27.5, -6.5, 1.0);
    tree('tree', -7.5, -14.5, 0.95, { variant: 2 });
    tree('blossom', -27.5, 23.5, 0.95);
    // pillars marking the west exit
    for (const s of [-1, 1]) {
      V.put(C, -32, 11.9 + s * 5, 0, 0.6, (K) => {
        K.mat(0xd8ccb4, 'masonry'); K.box(0, 0.9, 0, 1.0, 2.4, 1.0, { b: 0.05, ao: 0.25 });
        K.mat(0xe6dcc6, 'stone'); K.box(0, 2.2, 0, 1.3, 0.22, 1.3, { b: 0.05 });
        const p = K.world(0, 2.3, 0); fol.ball(p.x, p.y + 0.45, p.z, 0.6);
      }, { box: [0.55, 0.55] });
    }
  }, 170);

  // evergreen ring around the city
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TAU + 0.05, r = 37 + (i % 2) * 2.5, x = Math.cos(a) * r, z = 15 + Math.sin(a) * r;
    if (G.edgeDist(x, z) < 4 || !V.free(x, z, 1.5) || (z > 40 && x > 10)) continue;
    if (i % 3 === 0) cypress(x, z, 6.5 + V.D() * 2);
    else if (i % 3 === 1) V.add('pine', x, z, 0.9 + V.D() * 0.4, { space: 2.2, variant: 1 });
  }
}
