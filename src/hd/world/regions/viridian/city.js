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
    // paved apron
    for (let ring = 0; ring < 3; ring++) {
      const r0 = R + 0.25 + ring * 0.62, r1 = r0 + 0.58, n = 28 + ring * 6;
      for (let i = 0; i < n; i++) {
        const a0 = ((i + (ring % 2) * 0.5) / n) * TAU + 0.008, a1 = a0 + TAU / n - 0.016;
        K.mat(K.vary(ring === 2 ? 0xb4a894 : i % 4 === 0 ? 0xa9b8a4 : 0xd6cab2, 0.06), 'stone');
        K.lathe(0, -0.1, 0, [[r1, 0, 0.8], [r1, 0.15], [r1 - 0.04, 0.18], [r0, 0.18]], 2, { a0, arc: a1 - a0 });
      }
    }
    // plinth and basin wall
    K.mat(st2, 'stone'); K.lathe(0, -0.2, 0, [[R + 0.3, 0, 0.7], [R + 0.3, 0.36], [R + 0.24, 0.42], [R - 0.1, 0.42]], seg);
    K.mat(0x9a8e7c, 'masonry'); K.lathe(0, 0.2, 0, [[R - 0.12, 0, 0.75], [R - 0.12, 0.5]], seg);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * TAU; K.push(Math.sin(a) * (R - 0.13), 0, Math.cos(a) * (R - 0.13), a);
      stone(K, 0, 0.44, 0.7, 0.38, 0.08, i % 2 ? st : 0xcbbfa8); K.pop();
    }
    K.mat(0xe4d9c2, 'stone');
    K.lathe(0, 0.66, 0, [[R - 0.15, 0, 0.7], [R + 0.06, 0.04], [R + 0.1, 0.12, 1.05], [R + 0.04, 0.2, 1.1], [R - 0.3, 0.2, 1.05], [R - 0.36, 0.14], [R - 0.36, -0.3, 0.6]], seg);
    // pilasters with urns of flowers
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + 0.3, x = Math.cos(a) * (R - 0.12), z = Math.sin(a) * (R - 0.12);
      K.mat(st, 'stone'); K.rbox(x, 0.5, z, 0.62, 1.0, 0.62, 0, -a, 0, { b: 0.06, ao: 0.25 });
      K.push(x, 1.0, z); const t = Q.urn(K, 0.6, 0xe4d9c2); K.pop();
      Q.bloomMound(K, x, 1.0 + t + 0.08, z, 0.36, 0.26, 0.36, Q.BEDS[i % 2 ? 0 : 5], 9);
    }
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
    K.lathe(0, 3.4, 0, [[0.2, 0], [0.12, 0.2], [0.2, 0.4], [0.14, 0.6], [0.06, 0.7], [0.08, 0.78], [0, 0.82]], 12);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.78; K.push(0, 1.35, 0, a);
      K.mat(0x5fa898, 'plain', FX.gloss); K.ball(0, 0, 0.42, 0.16, 0.16, 0.1, 8, 6); K.rod([0, 0, 0.45], [0, 0.08, 0.68], 0.06, 0.04, 6);
      K.pop();
    }
    C.circ(0, 0, R + 0.15); C.mow(0, 0, R + 1.6, R + 1.6);
  }, 220);
  V.take(f.x, f.z, R + 2.2);

  const jets = [];
  for (let i = 0; i < 8; i++) jets.push({ a: (i / 8) * TAU, r0: 0.05, y0: 4.15, r1: 0.62, y1: 3.42, lift: 1.0, w: 0.045 });
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; jets.push({ a: HP - a, r0: 0.66, y0: 1.43, r1: 2.05, y1: 0.7, lift: 0.75, w: 0.06 }); }
  const w = fountainWater({
    pools: [{ y: 0.72, r: R - 0.34, hits: [1.62, 2.05] }, { y: 2.3, r: 1.36, hits: [0.95] }, { y: 3.45, r: 0.76, hits: [0.6] }],
    jets, falls: [{ r0: 1.52, y0: 2.34, r1: 1.64, y1: 0.72 }, { r0: 0.85, y0: 3.49, r1: 0.95, y1: 2.3 }],
  });
  w.position.set(f.x, y0, f.z);
  const drops = [{ p: [f.x, y0 + 4.2, f.z], v: [0, 4.2, 0], spread: 1.6, life: 1.0, n: 70, size: 0.04 }];
  for (let i = 0; i < 4; i++) { const a = HP - ((i / 4) * TAU + 0.78); drops.push({ p: [f.x + Math.cos(a) * 2.05, y0 + 0.75, f.z + Math.sin(a) * 2.05], v: [0, 1.8, 0], spread: 1.2, life: 0.4, n: 14, size: 0.035 }); }
  V.fx(w, f.x, f.z, 90); V.fx(spray(drops), f.x, f.z, 60);
}

export function buildCity(V) {
  const { site, G, fol } = V, f = G.FOUNTAINS[0];
  const gnd = V.h;

  // ---- walkways ----
  V.spurDisc(f.x, f.z, 5.3, 1);
  V.spurLine([f.x + 4, f.z + 0.5], [-1, 37.5], 1.3);
  V.spurDisc(11.5, -3.5, 5.2, 0.8); // market square
  V.spurLine([1, -3], [9, -3.5], 1.6);
  V.spurLine([6, 9], [10, 0], 1.3);
  V.spurLine([1, 30.5], [10.5, 36], 1.1); // to the gazebo

  fountain(V);

  const lamp = (C, x, z, ry, fl) => V.put(C, x, z, ry, 0.3, (K) => Q.cityLamp(K, fl), { r: 0.28, space: 0.6 });
  const bench = (C, x, z, ry) => V.put(C, x, z, ry, 0.8, (K) => P.bench(K, 0xc88c54), { box: [1, 0.35], mow: 0.3 });
  const hedge = (pts, o = {}) => {
    const w = o.w ?? 0.45, out = V.runs(pts, w * 0.9);
    if (!out.length) V.skipped.push(['hedge', ...pts[0]]);
    for (const r of out) { fol.hedge(r, o); const s = simplify(r); V.solidLine(s, w); V.mowLine(s, w * 0.8); }
    return out;
  };
  const border = (pts, pal, off = 0) => { // loose flowers along a line
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.1));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t - ((z1 - z0) / len) * off, z = z0 + (z1 - z0) * t + ((x1 - x0) / len) * off;
        if (G.pathDist(x, z) < 0.5 || V.nearSpot(x, z, 2) || G.buildingDist(x, z) < 0.6) continue;
        V.add('flowers', x, z, 0.95 + V.D() * 0.3, { tint: Array.isArray(pal) ? pal[(i + k) % pal.length] : pal });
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
  const tree = (kind, x, z, s = 1, o = {}) => {
    const p = V.find(x, z, 1.2, 3); if (!p) return;
    V.add(kind, p[0], p[1], s, { solid: 0.55, space: 2.2, ...o });
  };

  // ================= south entrance and fountain garden =================
  site.chunk(0, 0, 0, 0, (C) => {
    // entrance piers joined by a rose arch
    const gz = 46.5, px = 4.6;
    for (const s of [-1, 1]) {
      const x = s * px;
      if (!G.clear(x, gz, 0.7)) { V.skipped.push(['pier', x, gz]); continue; }
      C.put(x, gz, 0, (c) => {
        const K = c.K;
        K.mat(COL.stoneDark, 'masonry'); K.box(0, 0.1, 0, 1.5, 0.8, 1.5, { b: 0.06, ao: 0.3 });
        K.mat(0xd8ccb4, 'masonry'); K.box(0, 1.9, 0, 1.1, 3.0, 1.1, { b: 0.05, ao: 0.15 });
        K.mat(0xe6dcc6, 'stone'); K.box(0, 3.45, 0, 1.4, 0.25, 1.4, { b: 0.05 }); K.box(0, 3.65, 0, 1.15, 0.18, 1.15, { b: 0.04 });
        K.mat(COL.green, 'plain', FX.gloss); for (const q of [-1, 1]) K.box(0, 2.2, q * 0.56, 0.6, 1.2, 0.04, { b: 0.01 });
        K.mat(COL.gold, 'plain', FX.gloss); for (const q of [-1, 1]) { K.push(0, 2.2, q * 0.6); K.extrude([[0, -0.4], [0.18, -0.1], [0.16, 0.15], [0, 0.42], [-0.16, 0.15], [-0.18, -0.1]], -0.02, 0.02, { b: 0 }); K.pop(); }
        lantern(K, 0, 4.25, 0, 2.0, COL.iron);
        c.rect(0, 0, 0.7, 0.7);
      });
      V.take(x, gz, 1.3);
    }
    {
      const y = gnd(0, gz), pts = [];
      for (let i = 0; i <= 16; i++) { const t = i / 16, x = -px + 2 * px * t; pts.push([x, y + 3.3 + Math.sin(t * Math.PI) * 2.6 + (i === 0 || i === 16 ? 0 : 0.3), gz]); }
      C.K.mat(COL.iron, 'plain', FX.gloss);
      for (const d of [-0.25, 0.25]) C.K.tube(pts.map((p) => [p[0], p[1], p[2] + d]), 0.06, 6);
      fol.wrap(pts.slice(1, 16), 0.38, { bloom: [0xff7a9c, 0xfff4e8, 0xffb0c4], nb: 0.22, size: 0.6 });
      for (const s of [-1, 1]) fol.wrap([[s * (px + 0.6), y + 0.2, gz + 0.5], [s * (px + 0.62), y + 1.8, gz + 0.2], [s * (px + 0.3), y + 3.6, gz + 0.3]], 0.25, { bloom: [0xff7a9c, 0xfff4e8], nb: 0.2 });
    }
    hedge([[-5.6, gz], [-9, gz + 0.6], [-13, gz + 1.8]], { h: 1.1 });
    hedge([[5.6, gz], [9, gz + 0.6], [13, gz + 1.8]], { h: 1.1 });
    border([[-6, gz + 1.3], [-12.5, gz + 2.9]], [2, 0]); border([[6, gz + 1.3], [12.5, gz + 2.9]], [2, 0]);
    cypress(-14.6, 48.6, 6.5); cypress(14.6, 48.6, 6.5);

    // lamps along the south road
    lamp(C, -3.9, 41.5, HP, Q.BEDS[0]); lamp(C, 3.9, 33.5, -HP, Q.BEDS[1]); lamp(C, -3.9, 29.5, HP, Q.BEDS[3]); lamp(C, 4.2, 44.6, -HP, Q.BEDS[2]);

    // fountain backdrop: tall hedge following the edge of town
    const back = arc(0, 15, 33.2, 1.95, 2.75, 1.5);
    fol.hedge(back, { h: 1.7, w: 0.6, bloom: [0xfff4e8, 0xffb0c4] }); V.solidLine(back, 0.6);
    border(arc(0, 15, 32.0, 2.0, 2.7, 2), [7, 2]);
    for (const a of [2.02, 2.2, 2.38, 2.56, 2.72]) cypress(Math.cos(a) * 35.2, 15 + Math.sin(a) * 35.2, 6 + (a * 7 % 1.5));
    bench(C, -8.6, 40.6, toward(f.x, f.z));
    bench(C, -13.5, 42.4, toward(f.x, f.z));
    topiary(C, -7.6, 33.6, 0); topiary(C, -6.2, 41.2, 0);
    lamp(C, -10.5, 42.6, 2.6, Q.BEDS[0]);
    bed(C, -6.3, 31.6, 1.1, 3);
  }, 170);

  // ================= south-east garden =================
  site.chunk(0, 0, 0, 0, (C) => {
    const gx = 13.2, gzz = 37.6, ga = face(gx, gzz, 1, 30.5);
    V.put(C, gx, gzz, ga, 3.0, (K, c) => {
      Q.gazebo(c);
      for (const i of [0, 3, 4, 7]) { const a = Math.PI / 8 + (i / 8) * TAU, p = K.world(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6); fol.wrap([[p.x, p.y + 0.5, p.z], [p.x, p.y + 2, p.z], [p.x, p.y + 3.1, p.z]], 0.24, { bloom: [0xc8a0ff, 0xfff4e8], nb: 0.2 }); }
    }, { r: 0, space: 3.6, reach: 1 });
    // parterre around the gazebo
    hedge(arc(gx, gzz, 5.6, -1.2, 1.9, 1.2), { h: 0.8 });
    border(arc(gx, gzz, 4.6, -1.1, 1.8, 1.5), [4, 7]);
    bed(C, 6.6, 37.6, 1.25, 1, true);
    bench(C, 9.6, 31.6, toward(gx, gzz));
    topiary(C, 11.2, 40.8, 2, 0.9);
    tree('blossom', 21, 36, 1.0);
    tree('tree', 25, 31, 1.0, { variant: 2 });
    // the napping neighbour's yard
    V.put(C, 24.5, 25.5, -HP, 2.0, (K, c) => P.vegPatch(c, 4, 3), { r: 0, space: 2.6 });
    for (let i = 0; i < 5; i++) C.put(22.8 + (i % 2) * 0.4, 28.6 + i * 0.5, -1.2, (c) => P.sunflower(c.K, 1.6 + (i % 3) * 0.25));
    V.put(C, 11.2, 30.2, -HP - 0.4, 0.25, (K) => P.mailbox(K, 0xe08a30), { r: 0.2 });
    hedge([[12.2, 32.6], [14, 33.2]], { h: 0.8, w: 0.35 });
  }, 170);

  // ================= east: camper's corner =================
  site.chunk(0, 0, 0, 0, (C) => {
    V.put(C, 27, 16.5, toward(22, 18), 1.7, (K, c) => Q.tent(c, 0xe8a040), { box: [1.3, 1.4] });
    const fire = V.put(C, 25.6, 20.6, 0, 0.8, (K) => Q.fireRing(K), { r: 0.7, mow: 0 });
    if (fire) {
      V.fire(fire[0], gnd(...fire.slice(0, 2)) + 0.15, fire[1], 0.6);
      V.put(C, 23.6, 21.8, 0.6, 0.5, (K) => Q.log(K, 1.6, 0.25), { box: [0.8, 0.25] });
    }
    V.put(C, 24, 13.2, 0.3, 0.5, (K) => { P.crate(K, 0.7); K.push(0.8, 0, 0.2); P.barrel(K, 0.8); K.pop(); }, { r: 0.7 });
    // delivery by the Mart
    V.put(C, 23.6, 9, 0.2, 0.6, (K) => { P.crate(K, 0.9); K.push(0, 0.9, 0, 0.5); P.crate(K, 0.6); K.pop(); K.push(0.2, 0, 1.1, 0.3); P.crate(K, 0.8); K.pop(); }, { r: 0.9 });
    V.put(C, 16, 14.6, 0.2, 1.3, (K) => P.cart(K), { box: [1.5, 0.9], ox: 0.3 });
    lamp(C, 11.2, 16.2, -HP, Q.BEDS[1]);
    bench(C, 14.5, 19.6, toward(6, 16));
    tree('tree', 29.5, 11, 1.05, { variant: 0 });
  }, 170);

  // ================= north-east: market =================
  site.chunk(0, 0, 0, 0, (C) => {
    const mx = 10.5, mz = -2.5;
    const stalls = [[7.2, -10.2, 0xd8483a, 'fruit', 'BERRIES'], [13.4, -10.4, 0x3f9a68, 'flowers', 'FLOWERS'], [18.2, -5.6, 0x3a78c8, 'goods', 'SUPPLIES'], [19.2, 0.6, 0xe89a30, 'bread', 'BAKERY']];
    for (const [x, z, col, kind, title] of stalls) V.put(C, x, z, toward(mx, mz), 1.9, (K, c) => Q.stall(c, col, kind, title), { box: [1.75, 1.0], tall: 0, mow: 0, reach: 3 });
    V.put(C, 12.6, -4.6, 0.4, 1.2, (K, c) => Q.cafeTable(c, 0x3f9a68), { r: 1.1 });
    V.put(C, 15.2, 0.2, 1.4, 1.2, (K, c) => Q.cafeTable(c, 0xe89a30), { r: 1.1 });
    // bunting strung over the square
    const poles = [[4.6, -7.6], [4.8, 2.6], [16.5, 2.2]].map(([x, z]) => V.put(C, x, z, 0, 0.25, (K) => Q.buntingPole(K, 4.6), { r: 0.15, space: 0.4 }));
    const top = (p) => [p[0], gnd(p[0], p[1]) + 4.4, p[1]];
    if (poles.every(Boolean)) { P.bunting(C, top(poles[0]), top(poles[2]), 0.9, 22); P.bunting(C, top(poles[1]), top(poles[2]), 0.8, 18); P.bunting(C, top(poles[0]), top(poles[1]), 0.7, 15); }
    V.put(C, 5.2, 5.0, toward(0, 12), 0.9, (K, c) => Q.noticeBoard(c, 'TOWN NEWS'), { box: [1.05, 0.15] });
    lamp(C, 3.9, -12.5, -HP, Q.BEDS[0]);
    hedge(arc(0, 15, 31.2, -1.25, -0.62, 1.5), { h: 1.3, w: 0.5 });
    tree('tree', 24.5, -2, 1.1, { variant: 1 });
  }, 170);

  // ================= north-west: school and west road =================
  site.chunk(0, 0, 0, 0, (C) => {
    lamp(C, -3.9, -8, HP, Q.BEDS[2]);
    lamp(C, -14, 8.9, 0, Q.BEDS[0]); lamp(C, -24, 8.4, 0, Q.BEDS[3]); lamp(C, -17, 17.6, Math.PI, Q.BEDS[1]);
    longBed(C, -19, 7.4, 0.1, 5, 0);
    bed(C, -9.2, -9.6, 1.5, 2, true);
    hedge([[-13, -8.5], [-18, -8.2], [-23, -7.5]], { h: 1.0 });
    border([[-13, -7.3], [-22, -6.6]], [1, 6]);
    // rose arch and benches in the west garden
    V.put(C, -27.5, 5.5, 0.2, 1.5, (K, c) => {
      const path = Q.trellis(K, 1.5, 2.2); fol.wrap(path.map((p) => K.world(...p).toArray()), 0.32, { bloom: [0xff5a7a, 0xffa0b8], nb: 0.22 });
      K.push(0, 0, -0.2); P.bench(K); K.pop();
    }, { box: [1.6, 0.45] });
    V.put(C, -25.5, -1.5, HP, 1.3, (K, c) => P.well(c), { r: 0, space: 2 });
    bench(C, -21.5, 18.4, Math.PI + 0.1);
    topiary(C, -11.2, 18.6, 1); topiary(C, -10.6, 8.2, 1);
    tree('blossom', -27, -6, 1.0);
    tree('tree', -8.5, -14, 0.95, { variant: 2 });
    tree('blossom', -27.5, 23.5, 0.95);
    // schoolyard sundial and picnic
    V.put(C, -15.5, -11.5, 0.5, 0.7, (K) => Q.sundial(K), { r: 0.6 });
    hedge(arc(0, 15, 31.2, -2.75, -2.2, 1.5), { h: 1.3, w: 0.5 });
    // pillars marking the west exit
    for (const s of [-1, 1]) {
      const x = -31.5, z = 11.9 + s * 4.6;
      V.put(C, x, z, 0, 0.6, (K) => {
        K.mat(0xd8ccb4, 'masonry'); K.box(0, 0.9, 0, 1.0, 2.4, 1.0, { b: 0.05, ao: 0.25 });
        K.mat(0xe6dcc6, 'stone'); K.box(0, 2.2, 0, 1.3, 0.22, 1.3, { b: 0.05 });
        const p = K.world(0, 2.3, 0); fol.ball(p.x, p.y + 0.45, p.z, 0.6);
      }, { box: [0.55, 0.55] });
    }
  }, 170);
}
