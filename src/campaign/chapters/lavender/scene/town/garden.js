import { along, curve } from '../../../../geo.js';
import { wateringCan } from '../../../../../hd/town/props.js';
import { lerp, M, C, BLOOMS, WHITE, TAU, PI, LOW, lit, prism, faces, eaveRoof, flame, candles, bouquet, shrub, stoneBench, face, TOWN } from './kit.js';
import { tablet } from './square.js';

// The graveyard garden east of the tower.

/** Low wall with an iron railing along a list of points. */
function railing(B, pts) {
  const K = B.K;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(-(z1 - z0), x1 - x0);
    const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, y = Math.min(B.h(x0, z0), B.h(x1, z1));
    K.push(mx, y, mz, a);
    K.mat(K.vary(C.stone2, 0.06), 'masonry'); K.box(0, 0.1, 0, len + 0.1, 1.0, 0.5, { b: 0, ao: 0.3 });
    K.mat(K.vary(C.pale, 0.05), 'stone'); K.box(0, 0.66, 0, len + 0.12, 0.14, 0.66, { b: LOW ? 0 : 0.03 });
    K.mat(C.iron, 'plain', M.gloss);
    K.box(0, 1.55, 0, len, 0.05, 0.05, { b: 0 }); K.box(0, 0.9, 0, len, 0.05, 0.05, { b: 0 });
    const n = Math.round(len / (LOW ? 0.6 : 0.3));
    for (let k = 0; k < n; k++) {
      const x = -len / 2 + ((k + 0.5) / n) * len;
      K.box(x, 1.2, 0, 0.04, 1.0, 0.04, { b: 0, skip: 'yY' });
      if (!LOW) K.lathe(x, 1.7, 0, [[0.05, 0], [0, 0.14]], 4);
    }
    K.pop();
    if (i % 3 === 0 || i === pts.length - 2) for (const [px, pz] of i === pts.length - 2 && i % 3 === 0 ? [pts[i], pts[i + 1]] : [i % 3 === 0 ? pts[i] : pts[i + 1]]) pier(B, px, pz);
    B.A.rect(mx, mz, len / 2, 0.3, a);
    B.ctx.take(mx, mz, 1.3);
  }
}
function pier(B, x, z, h = 1.9) {
  const K = B.K, y = B.h(x, z);
  K.mat(C.stone, 'masonry'); K.box(x, y + h / 2 - 0.3, z, 0.7, h + 0.6, 0.7, { b: 0.04, ao: 0.3 });
  K.mat(C.pale, 'stone'); K.box(x, y + h + 0.08, z, 0.9, 0.16, 0.9, { b: 0.04 });
  K.ball(x, y + h + 0.36, z, 0.22, 0.22, 0.22, 8, 6);
}

/** Wrought-iron arch over the entrance. */
function entrance(B, x, z, ry) {
  const hw = 3.4;
  B.put(x, z, ry, (K) => {
    for (const s of [-1, 1]) {
      K.mat(C.stone, 'masonry'); K.box(s * hw, 1.2, 0, 0.95, 3.0, 0.95, { b: 0.05, ao: 0.3 });
      K.mat(C.pale, 'stone'); K.box(s * hw, 2.8, 0, 1.2, 0.22, 1.2, { b: 0.05 }); K.box(s * hw, 0.2, 0, 1.15, 0.6, 1.15, { b: 0.05 });
      K.mat(C.iron, 'plain', M.gloss); K.cyl(s * hw, 2.9, 0, 0.15, 0.1, 0.25, 6);
      K.lathe(s * hw, 3.7, 0, [[0.32, 0], [0.05, 0.3], [0, 0.5]], 6);
      K.mat(lit(0xffb868, 2), 'plain', M.emit); K.lathe(0 + s * hw, 3.15, 0, [[0.14, 0], [0.24, 0.55]], 6);
      B.glow(s * hw, 3.4, 0, 1.6); B.pool(s * hw * 0.7, 0, 3.5);
      // gate leaf standing open
      K.push(s * (hw + 0.5), 0, -0.6, s * (PI - 0.25));
      K.mat(C.iron, 'plain', M.gloss);
      for (const y of [0.3, 1.0, 2.0]) K.box(-s * 1.3, y, 0, 2.6, 0.06, 0.06, { b: 0 });
      for (let k = 0; k <= 9; k++) { const h = 2.3 + (k / 9) * 0.6; K.box(-s * (k / 9) * 2.6, h / 2 + 0.15, 0, 0.045, h, 0.045, { b: 0 }); }
      K.pop();
    }
    K.mat(C.iron, 'plain', M.gloss);
    const arc = (r, rise, y) => Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * PI; return [-Math.cos(a) * r, y + Math.sin(a) * rise, 0]; });
    const o = arc(hw, 2.0, 2.6), n = arc(hw - 0.5, 1.5, 2.5);
    K.tube(o, 0.07, 6); K.tube(n, 0.05, 5);
    for (let i = 1; i < 16; i++) K.rod(o[i], n[i], 0.025, 0.025, 4);
    K.torus(0, 5.05, 0, 0.45, 0.05, 20, 5);
    K.mat(C.gold, 'plain', M.gloss); K.box(0, 5.05, 0, 0.9, 0.05, 0.05, { b: 0 }); K.ball(0, 5.05, 0, 0.13, 0.13, 0.08, 8, 6);
    for (let i = 2; i < 15; i += 2) { const p = K.world(...o[i]); if (i !== 8) B.flora.wisteria(p.x, p.y, p.z, ry, 0.9, 0.7 + (i % 4) * 0.12); }
    B.fol.wrap(o.filter((_, i) => i % 2 === 0).map((p) => K.world(...p).toArray()), 0.22, { pal: 5, bloom: [0xb48cff, 0xe0d0ff], nb: 0.3 });
  }, { space: 0 });
  for (const s of [-1, 1]) { const px = x + Math.cos(ry) * s * hw, pz = z - Math.sin(ry) * s * hw; B.A.circ(px, pz, 0.6); B.ctx.take(px, pz, 1.2); }
}

/** Open shrine at the back of the garden. */
function shrine(B, x, z, ry) {
  B.put(x, z, ry, (K) => {
    K.mat(C.stone2, 'stone'); prism(K, 0, -0.8, 0, [[3.0, 0, 0.7], [3.0, 1.1], [2.6, 1.1], [2.6, 1.4], [0, 1.4]], 8);
    for (let i = 0; i < 8; i++) { const a = PI / 8 + (i / 8) * TAU; if (Math.sin(a) > 0.9) continue; K.mat(C.pale, 'stone'); K.cyl(Math.cos(a) * 2.2, 0.6, Math.sin(a) * 2.2, 0.17, 0.14, 3.2, 8); }
    K.mat(C.pale, 'stone'); prism(K, 0, 3.7, 0, [[2.2, 0, 0.7], [2.5, 0.1], [2.5, 0.45], [0, 0.45]], 8);
    eaveRoof(K, 0, 4.1, 0, 3.5, 0, 2.8, { lift: 0.7, th: 0.2, nu: 4, nv: 4 });
    K.mat(C.gold, 'plain', M.gloss); K.lathe(0, 6.6, 0, [[0.25, 0], [0.12, 0.3], [0.2, 0.5], [0, 1.3]], 8);
    K.mat(C.stone3, 'stone'); prism(K, 0, 0.6, 0, [[0.7, 0], [0.6, 0.3], [0.4, 0.4], [0.4, 1.0], [0.65, 1.15], [0, 1.15]], 8);
    flame(K, 0, 1.8, 0, 0.3, 1.0, [0.7, 0.6, 1.7]);
    B.glow(0, 2.3, 0, 3.2, [0.28, 0.2, 0.6]);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; candles(K, Math.cos(a) * 1.3, 0.6, Math.sin(a) * 1.3, 2, 1.2); }
  }, { r: 2.8, space: 4 });
}

/** Water basin with ladles for tending the graves. */
function basin(K) {
  K.mat(C.stone2, 'stone'); K.box(0, 0.3, 0, 1.8, 0.9, 0.9, { b: 0.06, ao: 0.3 });
  K.mat(0x6a70b0, 'plain', M.water); K.face([[-0.75, 0.76, -0.32], [0.75, 0.76, -0.32], [0.75, 0.76, 0.32], [-0.75, 0.76, 0.32]], [0, 1, 0]);
  K.mat(C.pale, 'stone'); for (const s of [-1, 1]) { K.box(0, 0.8, s * 0.4, 1.9, 0.12, 0.16, { b: 0.03 }); K.box(s * 0.87, 0.8, 0, 0.16, 0.12, 0.9, { b: 0.03 }); }
  K.mat(0x9a9a68, 'wood'); K.box(0, 0.9, 0, 1.8, 0.04, 0.04, { b: 0 }); K.box(0, 0.9, 0.15, 1.8, 0.04, 0.04, { b: 0 });
  for (const x of [-0.4, 0.1, 0.45]) { K.rod([x, 0.95, -0.3], [x + 0.05, 0.95, 0.5], 0.015, 0.015, 4); K.cyl(x, 0.9, -0.3, 0.06, 0.06, 0.1, 6); }
  K.mat(C.woodLight, 'wood'); for (const [x, z] of [[1.3, 0.2], [1.35, -0.3]]) K.lathe(x, 0, z, [[0.16, 0, 0.8], [0.2, 0.32], [0.17, 0.32], [0.15, 0.1, 0.5]], 8);
}

export function buildGarden(B) {
  const [gx, gz] = TOWN.graveyard, R = 13.6, path = curve(TOWN.roads.east, 2);
  // where the path crosses the rim
  let gate = null, L = 0;
  for (let i = 0; i < path.length - 1; i++) L += Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]);
  for (let d = 0; d < L; d += 0.25) { const p = along(path, d / L); if (Math.hypot(p.x - gx, p.z - gz) < R) { gate = p; break; } }
  const ga = Math.atan2(gate.z - gz, gate.x - gx), gap = 4.0 / R;
  entrance(B, gate.x, gate.z, gate.fwd);
  const pts = [], n = 30;
  for (let i = 0; i <= n; i++) { const a = ga + gap + ((TAU - 2 * gap) * i) / n; pts.push([gx + Math.cos(a) * R, gz + Math.sin(a) * R]); }
  railing(B, pts);

  // the stone the mourner faces
  const [mx, mz, myaw] = TOWN.spots.mourner, tx = mx + Math.sin(myaw) * 3.3, tz = mz + Math.cos(myaw) * 3.3;
  B.put(tx, tz, myaw + PI, (K) => { tablet(K, 0, 1.35); bouquet(K, 0.75, 0, 0.5, 1.5, WHITE); bouquet(K, -0.75, 0, 0.5, 1.5, BLOOMS); }, { r: 0.7, space: 1.8 });
  B.glows.push([tx, B.h(tx, tz) + 0.9, tz, 1.2, 0.3, 0.16, 0.06]);

  // graves in loose arcs facing the path
  let v = 1;
  const rows = [[4.6, 8], [7.4, 13], [10.2, 18]];
  for (const [r, cnt] of rows) for (let i = 0; i < cnt; i++) {
    const a = (i / cnt) * TAU + r, x = gx + Math.cos(a) * r, z = gz + Math.sin(a) * r;
    if (!B.ok(x, z, 0.5, 1.0) || !B.ctx.free(x, z, 0.9)) continue;
    // face the nearest point of the path
    let best = path[0], bd = 1e9; for (const p of path) { const d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; best = p; } }
    const ry = face(x, z, best[0], best[1]) + B.rnd(-0.12, 0.12), k = v++;
    B.put(x, z, ry, (K) => {
      tablet(K, k, B.rnd(1.1, 1.4));
      // tended plot in front
      K.mat(C.stone2, 'stone'); for (const s of [-1, 1]) K.box(s * 0.5, 0.02, 0.95, 0.1, 0.16, 1.1, { b: 0 }); K.box(0, 0.02, 1.5, 1.1, 0.16, 0.1, { b: 0 });
      K.mat(0x5c4a50, 'soil'); K.box(0, 0.0, 0.95, 0.92, 0.1, 1.05, { b: 0 });
      const p = K.world(0, 0.04, 0.95);
      if (k % 3 === 0) B.flora.lilies(p.x, p.y, p.z, 0.7); else if (k % 3 === 1) B.flora.lavender(p.x, p.y, p.z, 0.65); else shrub(K, 0, 0.15, 0.95, 0.32, { flowers: k % 2 ? WHITE : BLOOMS, nf: 6 });
      if (k % 4 === 0) B.glow(0.3, 0.7, 0.3, 0.8, [0.35, 0.18, 0.06]);
    }, { r: 0.6, space: 1.3 });
  }
  // tending corner and a bench
  const spot = (a, r) => [gx + Math.cos(a) * r, gz + Math.sin(a) * r];
  const place = (a, r, rad, fn, o) => { for (let k = 0; k < 12; k++) { const [x, z] = spot(a + k * 0.12, r); if (B.try(x, z, face(x, z, gx, gz), rad, fn, o)) return [x, z]; } return null; };
  const bs = place(ga - 0.75, 10.5, 1.0, basin, { r: 0, box: [0.95, 0.5], space: 1.6 });
  if (bs) B.put(bs[0] + 0.4, bs[1] + 1.2, 0.8, (K) => wateringCan(K, 0x7a8aa8), { space: 0.3 });
  place(ga + 2.2, 11.8, 1.1, stoneBench, { r: 0, box: [1.05, 0.35], space: 1.5 });

  // cypresses and a shrine outside the wall, a willow within reach of the rim
  const sa = ga + PI * 0.78, [sx, sz] = spot(sa, R + 5);
  shrine(B, sx, sz, face(sx, sz, gx, gz));
  for (let i = 0; i < 14; i++) {
    const a = ga + 0.6 + ((TAU - 1.2) * i) / 13, [x, z] = spot(a, R + 2.2 + (i % 2) * 1.2);
    if (!B.ctx.free(x, z, 1) || B.edge(x, z) < 1) continue;
    if (i % 5 === 2) B.tree('willow', x + Math.cos(a) * 3, z + Math.sin(a) * 3, 1.15);
    else { B.fol.cypress(x, B.h(x, z) - 0.2, z, B.rnd(5.5, 8), B.rnd(0.8, 1.05)); B.ctx.take(x, z, 1.5); }
  }
  // clipped hedge backing the wall
  for (let i = 0; i < n; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    for (let k = 0; k < 3; k++) {
      const t = (k + 0.5) / 3, a = Math.atan2(lerp(z0, z1, t) - gz, lerp(x0, x1, t) - gx), [x, z] = spot(a, R + 1.1), y = B.h(x, z);
      B.K.mat(B.K.vary(0x3e6450, 0.08), 'leaf', M.leaf); B.K.ball(x, y + 0.6, z, 0.85, 0.95, 0.85, 7, 5, { ao: 0.5, wob: 0.12 });
      B.flora.mass(x, y + 0.7, z, 0.95, 1.0, 0.95, 0x5e8a6c, 5, 0.6);
    }
  }
  // flowers along the inside of the wall
  for (let i = 0; i < 70; i++) {
    const a = ga + gap + 0.05 + ((TAU - 2 * gap - 0.1) * i) / 70, [x, z] = spot(a, R - 0.9 - (i % 2) * 0.4);
    if (B.clear(x, z, -1) && B.road(x, z) > 0.5 && (i % 2 || !LOW)) (i % 5 ? B.flora.lavender(x, B.h(x, z), z, 0.9) : B.flora.lilies(x, B.h(x, z), z, 0.9));
  }
  const y = B.h(gx, gz);
  B.wisps.push([gx, y, gz, 10, 8, 1]);
  for (let i = 0; i < 4; i++) { const [x, z] = spot(i * 1.57, 8); B.mist.push([x, B.h(x, z), z, 6, 0.2]); }
}
