import { along, curve as pathCurve } from '../../../../geo.js';
import { M, C, HP, TAU, count, lit, curve, stoneBench, stepStone, face, TOWN, paperLamp } from './kit.js';

// The willow grove south-west of town.

/** An old weeping tree hung with wisteria. Trunk in the shared kit, foliage as cards. */
export function elderWillow(B, x, z, s = 1, o = {}) {
  const K = B.K, y = B.h(x, z), R = B.R, bark = 0x6e5a5c, leaf = o.leaf ?? 0x86a890, H = 6.5 * s, W = 5.5 * s;
  const lean = [B.rnd(-0.6, 0.6) * s, B.rnd(-0.6, 0.6) * s];
  K.mat(bark, 'wood');
  const top = [x + lean[0], y + H * 0.62, z + lean[1]];
  K.tube(curve([[x, y - 0.8, z], [x + lean[0] * 0.2, y + H * 0.2, z], [x - lean[1] * 0.5, y + H * 0.4, z + lean[0] * 0.5], top], 8), (t) => s * (1.25 - t * 0.7 + (t < 0.15 ? (0.15 - t) * 4 : 0)), 10, { k: (t) => 0.6 + t * 0.4 });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + R(), d = B.rnd(2.2, 3.4) * s, ex = x + Math.cos(a) * d, ez = z + Math.sin(a) * d;
    K.tube(curve([[x + Math.cos(a) * 0.6 * s, y + 0.9 * s, z + Math.sin(a) * 0.6 * s], [x + Math.cos(a) * d * 0.55, y + 0.25 * s, z + Math.sin(a) * d * 0.55], [ex, B.h(ex, ez) - 0.3, ez]], 5), (t) => s * (0.5 - t * 0.4), 6);
  }
  const nb = 7;
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * TAU + R() * 0.5, ca = Math.cos(a), sa = Math.sin(a), d = W * B.rnd(0.75, 1.05);
    const mid = [top[0] + ca * d * 0.5, y + H * B.rnd(0.95, 1.1), top[2] + sa * d * 0.5], end = [top[0] + ca * d, y + H * B.rnd(0.78, 0.9), top[2] + sa * d];
    K.mat(bark, 'wood'); K.tube(curve([top, mid, end], 6), (t) => s * (0.45 - t * 0.36), 6);
    K.mat(0x4e6e60, 'leaf', M.leaf); K.ball(mid[0], mid[1] + 0.2 * s, mid[2], 2.0 * s, 0.9 * s, 2.0 * s, 8, 5, { ao: 0.4, wob: 0.15 });
    B.flora.mass(mid[0], mid[1] + 0.3 * s, mid[2], 2.8 * s, 1.4 * s, 2.8 * s, leaf, 16, 1.6 * s);
    for (let k = 0, n = count(13, 0.6); k < n; k++) {
      const b = a + B.rnd(-0.55, 0.55), r = d * B.rnd(0.7, 1.15), px = top[0] + Math.cos(b) * r, pz = top[2] + Math.sin(b) * r, py = y + H * B.rnd(0.85, 1.0);
      const len = Math.min(py - B.h(px, pz) - (o.clear ?? 1.2), B.rnd(2.8, 4.6) * s);
      if (len < 0.8) continue;
      if (k % 3 === 0) B.flora.wisteria(px, py, pz, -b + HP, 1.5 * s, Math.min(len, 2.6 * s));
      else B.flora.strand(px, py, pz, -b + HP + B.rnd(-0.5, 0.5), 1.7 * s, len, k % 2 ? leaf : 0xa4bca4);
    }
  }
  B.flora.mass(top[0], y + H * 1.08, top[2], 3 * s, 1.4 * s, 3 * s, leaf, 14, 1.6 * s);
  // a rope of remembrance around the trunk
  if (o.rope) {
    K.mat(0xd8c8a0, 'rope'); K.push(x + lean[0] * 0.2, y + 1.9 * s, z, 0, HP); K.torus(0, 0, 0, 1.12 * s, 0.12 * s, 16, 5); K.pop();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.push(x + lean[0] * 0.2 + Math.cos(a) * 1.2 * s, y + 1.85 * s, z + Math.sin(a) * 1.2 * s, -a + HP); K.mat(0xf4f0ff, 'cloth'); K.grid(1, 3, (u, v) => [(u - 0.5) * 0.18 + (Math.round(v * 3) % 2) * 0.1, -v * 0.6, 0.02], { two: true }); K.pop(); }
  }
  B.ctx.take(x, z, 3 * s);
}

/** Two young trunks bending into an arch over the lane. */
function boughArch(B, x, z, ry) {
  const hw = 4.0;
  B.put(x, z, ry, (K) => {
    for (const s of [-1, 1]) {
      K.mat(0x6e5a5c, 'wood');
      const pts = curve([[s * hw, -0.5, 0], [s * (hw - 0.1), 2.5, 0.1], [s * (hw - 1.2), 4.6, 0], [0, 5.3, -0.1 * s], [-s * 1.2, 5.1, 0.2]], 10);
      K.tube(pts, (t) => 0.38 - t * 0.28, 7);
      const w = pts.slice(4).map((p) => K.world(...p).toArray());
      B.fol.wrap(w, 0.4, { pal: 5, bloom: [0xb48cff, 0xd8c8ff], nb: 0.25, size: 0.6 });
      for (let i = 5; i < 10; i += 1) { const p = K.world(...pts[i]); B.flora.wisteria(p.x, p.y - 0.1, p.z, ry, 1.1, B.rnd(0.8, 1.5)); }
    }
  }, { space: 0 });
  for (const s of [-1, 1]) { const px = x + Math.cos(ry) * s * hw, pz = z - Math.sin(ry) * s * hw; B.A.circ(px, pz, 0.4); B.ctx.take(px, pz, 1); }
}

export function buildGrove(B) {
  const [gx, gz] = TOWN.grove, { ctx } = B, lane = pathCurve(TOWN.roads.lane, 2);
  let L = 0; for (let i = 0; i < lane.length - 1; i++) L += Math.hypot(lane[i + 1][0] - lane[i][0], lane[i + 1][1] - lane[i][1]);
  const e = along(lane, (L - 11) / L);
  boughArch(B, e.x, e.z, e.fwd);
  const ea = Math.atan2(e.z - gz, e.x - gx);
  const at = (a, r) => [gx + Math.cos(a) * r, gz + Math.sin(a) * r];

  // the elder stands off to one side of the lantern
  const [lx, lz] = TOWN.lanterns[1], la = Math.atan2(lz - gz, lx - gx);
  elderWillow(B, ...at(la + 0.75, 11.5), 1.25, { rope: true, clear: 1.6 });
  for (let i = 0; i < 9; i++) {
    const a = ea + 0.75 + ((TAU - 1.5) * i) / 8, [x, z] = at(a, 12.5 + (i % 2) * 2.5);
    if (ctx.free(x, z, 4)) B.tree('willow', x, z, B.rnd(1.2, 1.55));
  }
  // a ring of mossy stones, open toward the lane and the lantern
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU, d1 = Math.abs(Math.atan2(Math.sin(a - ea), Math.cos(a - ea))), d2 = Math.abs(Math.atan2(Math.sin(a - la), Math.cos(a - la)));
    if (d1 < 0.6 || d2 < 0.7) continue;
    const [x, z] = at(a, 7.6);
    if (i % 3 === 0) { B.put(x, z, face(x, z, gx, gz), stoneBench, { box: [1.05, 0.35], space: 1.4 }); continue; }
    const h = B.rnd(0.9, 1.7);
    B.put(x, z, face(x, z, gx, gz), (K) => {
      K.mat(K.vary(C.stone2, 0.08), 'stone'); K.push(0, 0, 0, 0, B.rnd(-0.08, 0.08), B.rnd(-0.08, 0.08));
      K.ball(0, h * 0.4, 0, 0.5, h * 0.75, 0.38, 8, 6, { wob: 0.12, ao: 0.4 });
      K.mat(C.moss, 'leaf', M.leaf); K.ball(0.05, h * 1.02, 0, 0.36, 0.16, 0.3, 7, 4, { wob: 0.2 });
      K.mat(lit(0xa898ff, 1.3), 'plain', M.pulse); K.phase = R01(i); K.torus(0, h * 0.55, 0.37, 0.13, 0.025, 12, 3);
      K.pop();
    }, { r: 0.5, space: 1 });
  }
  // stepping stones from the lane
  for (let d = L - 9; d < L - 1; d += 1.1) { const p = along(lane, d / L, (Math.round(d) % 2 ? 0.3 : -0.3)); stepStone(B.K, p.x, B.h(p.x, p.z), p.z, 0.5, 0x9a94a8); }
  // undergrowth
  const ok = (x, z) => B.road(x, z) > 0.6 && B.clear(x, z, -0.5);
  for (let i = 0, n = 60, keep = count(60, 0.5) / 60; i < n; i++) {
    const [x, z] = at(B.R() * TAU, B.rnd(6, 15));
    if (!ok(x, z)) continue;
    const r = B.R();
    if ((i * 0.618) % 1 > keep) continue;
    if (r < 0.2) B.flora.fern(x, B.h(x, z), z, B.rnd(1.1, 1.6));
    else if (r < 0.4) ctx.add('fern', x, z, B.rnd(0.9, 1.5), { tint: 0xb0c8d8 });
    else if (r < 0.6) ctx.add('glowshroom', x, z, B.rnd(0.8, 1.2));
    else if (r < 0.8) B.flora.lilies(x, B.h(x, z), z, 1);
    else ctx.add('flowers', x, z, 1.1, { tint: r < 0.9 ? 4 : 3 });
  }
  for (let i = 0; i < 14; i++) { const [x, z] = at(B.R() * TAU, B.rnd(0, 8)); B.flora.petals(x, B.h(x, z), z, B.rnd(0.8, 1.4)); }
  // hanging lights along the lane
  for (const t of [0.3, 0.55]) {
    const p = along(lane, t, t < 0.5 ? 3.4 : -3.4);
    if (B.ok(p.x, p.z, 0.3, 0.8)) B.put(p.x, p.z, p.yaw, (K) => {
      K.mat(C.woodDark, 'wood'); K.cyl(0, -0.3, 0, 0.1, 0.08, 3.1, 6); K.box(0, 2.7, 0.4, 0.1, 0.1, 1.0, { b: 0 });
      paperLamp(K, 0, 2.2, 0.8, 0.9, 0xc8b0ff, 0.2); B.glow(0, 2.2, 0.8, 1.6, [0.25, 0.18, 0.5]); B.pool(0, 0.8, 3.5, [0.14, 0.1, 0.3]);
    }, { r: 0.2, space: 0.8 });
  }
  const y = B.h(gx, gz);
  B.wisps.push([gx, y, gz, 9, 9, 0], [gx, y, gz, 6, 4, 1]);
  for (let i = 0; i < 6; i++) { const [x, z] = at(i * 1.05, 8); B.mist.push([x, B.h(x, z), z, 6, 0.26]); }
}
const R01 = (i) => (i * 0.618) % 1;
