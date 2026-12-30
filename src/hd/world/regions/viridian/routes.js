import { smooth, noise, lerp } from '../../../../core.js';
import { Kit, mix, curve, sag } from '../../../town/kit.js';
import { mesh } from '../../../town/mat.js';
import { PAL, lantern } from '../../../town/parts.js';
import * as P from '../../../town/props.js';
import * as Q from './props.js';
import { HP, QK, face, resample, simplify, hasKind } from './util.js';

const toward = (tx, tz) => (x, z) => face(x, z, tx, tz);

/**
 * A classic route ledge: a steep earthen face set with stones under an overhanging lip of turf.
 * The top runs back `depth` meters (side picks the direction) and melts into the ground.
 */
function ledge(V, C, ctrl, { h = 1.0, depth = 4, side = 1, inside = false, bank = false } = {}) {
  const { K } = C, { fol } = V;
  let pts = resample(curve(ctrl.map(([x, z]) => [x, 0, z]), ctrl.length * 6).map((p) => [p[0], p[2]]), 0.6);
  if (inside) { const r = V.runs(pts, 0.6, 0.6).sort((a, b) => b.length - a.length)[0]; if (!r) { V.skipped.push(['ledge', ...ctrl[0]]); return; } pts = r; }
  const n = pts.length; let total = 0; const acc = [0];
  for (let i = 1; i < n; i++) acc.push((total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])));
  const end = Math.min(2.2, total * 0.3);
  const fr = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const bx = ((b[1] - a[1]) / l) * side, bz = (-(b[0] - a[0]) / l) * side; // backward direction
    const d = acc[i], taper = smooth(0, end, Math.min(d, total - d));
    const wob = (noise(p[0] * 0.5, p[1] * 0.5) - 0.5) * 0.4;
    return { x: p[0] + bx * wob, z: p[1] + bz * wob, bx, bz, d, taper, H: h * (0.92 + 0.16 * noise(p[0] * 0.2, p[1] * 0.2)) * taper };
  });
  const at = (f, o, up, k) => { const x = f.x + f.bx * o, z = f.z + f.bz * o; return [x, V.h(x, z) + up, z, k]; };
  const strip = (rows, colFn, nUp = 0) => {
    let prev = null;
    for (const f of fr) {
      const R = rows(f);
      const ids = R.map((r, j) => {
        const a = R[Math.max(0, j - 1)], b = R[Math.min(R.length - 1, j + 1)];
        const du = (b[0] - a[0]) * f.bx + (b[2] - a[2]) * f.bz, dv = b[1] - a[1];
        K.c = colFn(j, f);
        return K.v(r[0], r[1], r[2], -f.bx * dv, du + nUp, -f.bz * dv, f.d, j * 0.6, r[3]);
      });
      if (prev) for (let j = 0; j < ids.length - 1; j++) K.quad(prev[j], prev[j + 1], ids[j + 1], ids[j]);
      prev = ids;
    }
  };
  K.mat(0xb08a60, 'soil');
  strip((f) => [at(f, -0.3, -0.3, 0.55), at(f, -0.08, f.H * 0.2, 0.8), at(f, 0.0, f.H * 0.55, 1), at(f, 0.04, f.H * 0.85 - 0.05, 0.6)], (j) => mix(0x9c7650, 0xc8a274, j / 3));
  K.mat(0x5f9a3a, 'plain');
  const top = (f, t) => f.H * (bank ? 1 - smooth(0.55, 1, t) : 1 - smooth(0.3, 1, t));
  strip((f) => {
    const D = depth * (0.5 + 0.5 * f.taper), lip = 0.12 + 0.14 * noise(f.x * 1.3, f.z * 1.3), k = f.taper;
    return [at(f, 0.0, f.H * 0.8 - lip * k - 0.05, 0.6), at(f, -0.2 * k, f.H * 0.86 - lip * 0.5 * k, 0.8), at(f, -0.16 * k, f.H + 0.02, 1), at(f, 0.15, f.H + 0.1 * k, 1.08), at(f, 0.7, f.H + 0.06 * k, 1),
      at(f, D * 0.45, top(f, 0.45), 1), at(f, D * 0.75, top(f, 0.75), 1), at(f, D, -0.05, 1), at(f, D + 0.4, -0.35, 1)];
  }, (j, f) => mix(0x3f7c36, 0x7fae42, j < 2 ? 0.05 : j < 4 ? 0.75 : 0.3 + 0.5 * noise(f.x * 0.25 + j * 0.4, f.z * 0.25)), 0.3);
  // courses of rounded stones and clods in the face
  const rows = h > 1 ? 2 : 1;
  for (let r = 0; r < rows; r++) {
    let d = end * 0.6 + r * 0.4;
    while (d < total - end * 0.6) {
      const w = K.rnd(0.7, 1.3), i = Math.min(n - 1, Math.round((d / total) * (n - 1))), f = fr[i];
      d += w * K.rnd(0.9, 1.5);
      if (f.taper < 0.75 || noise(f.x * 0.35 + r * 9, f.z * 0.35) < 0.38) continue;
      const hh = (f.H * 0.72) / rows, p = at(f, -0.04, hh * (r + 0.45), 1);
      K.push(p[0], p[1], p[2], Math.atan2(-f.bx, -f.bz), 0, K.rnd(-0.08, 0.08));
      K.mat(K.vary(K.pick([0xb8ab94, 0xa89e90, 0xc4b49a, 0xb0a48c]), 0.08), 'stone');
      K.ball(0, 0, 0, w * 0.5, hh * 0.52, 0.22, 8, 5, { wob: 0.12, ao: 0.45 });
      K.pop();
    }
  }
  const dens = Math.max(0.5, QK);
  for (let i = 1; i < n - 1; i++) {
    const f = fr[i]; if (f.taper < 0.5) continue;
    for (let k = 0; k < 3 * dens; k++) { const p = at(f, K.rnd(-0.1, 0.5), f.H + 0.04, 1); fol.tuft(p[0] + K.rnd(-0.3, 0.3), p[1], p[2] + K.rnd(-0.3, 0.3), 0.7, K.rnd(0.3, 0.5), { pal: 3, bias: 0.1 }); }
    for (let k = 0; k < 2 * dens; k++) { const t = K.rnd(0.2, 0.95), p = at(f, t * depth, top(f, t), 1); fol.tuft(p[0], p[1], p[2], 0.8, K.rnd(0.3, 0.5), { pal: 1, bias: 0.05 }); }
    if (K.R() < 0.5 * dens) { const p = at(f, -0.2, f.H - 0.05, 1); fol.vine(p[0], p[1], p[2], -f.bx, -f.bz, 0.9, f.H * K.rnd(0.35, 0.7), { out: 0.12, pal: 7 }); }
    if (i % 4 === 0 && K.R() < 0.55) { const p = at(f, 1 + K.R() * 0.6, f.H, 1); V.add('flowers', p[0], p[2], 0.9, { y: p[1] - 0.05, tint: [0, 1, 6][Math.floor(f.d / 5) % 3] }); }
  }
  const keep = fr.filter((f) => f.taper > 0.4);
  if (keep.length > 1) {
    const sub = keep.filter((_, i) => i % 4 === 0 || i === keep.length - 1);
    const hw = inside ? Math.min(1.1, depth * 0.4) : 0.8;
    V.solidLine(sub.map((f) => [f.x + f.bx * (hw - 0.1), f.z + f.bz * (hw - 0.1)]), hw);
    V.mowLine(sub.map((f) => [f.x - f.bx * 0.5, f.z - f.bz * 0.5]), 0.7, 0.35);
    for (let i = 0; i < n; i += 3) { const q = fr[i]; for (let o = 0.6; o < depth; o += 1.8) V.take(q.x + q.bx * o, q.z + q.bz * o, 1.2); }
  }
}

function fence(V, C, pts, kind = 'rail') {
  const runs = V.runs(pts, 0.3);
  if (!runs.length) V.skipped.push(['fence', ...pts[0]]);
  for (const r of runs) {
    const s = simplify(r);
    if (kind === 'wall') P.lowWall(C, s, 0.7); else P.railFence(C, s);
    for (const [x, z] of r) V.take(x, z, 0.7);
  }
}

/** Decorative jetty running from the shore along (dx,dz). */
export function jetty(V, C, x, z, dx, dz, len) {
  const { K } = C, y = V.G.WATER_Y + 0.65, ry = Math.atan2(dx, dz), hw = 1.0;
  K.push(x, y, z, ry);
  const n = Math.round(len / 0.38);
  for (let i = 0; i < n; i++) { K.mat(K.vary(0xbf8c5c, 0.1), 'wood'); K.rbox(K.rnd(-0.04, 0.04), 0, (i + 0.5) * (len / n), hw * 2 + K.rnd(-0.05, 0.1), 0.1, len / n - 0.03, 0, 0, 0, { b: 0.02, skip: 'y' }); }
  K.mat(0x7a5034, 'wood'); for (const s of [-0.7, 0.7]) K.box(s, -0.18, len / 2, 0.16, 0.25, len, { b: 0 });
  for (let d = 0.4; d <= len; d += (len - 0.8) / 3) for (const s of [-1, 1]) {
    const end = d > len - 1; K.mat(0x8a6040, 'wood'); K.cyl(s * (hw + 0.08), -3, d, 0.15, 0.13, 3 + (end ? 2.2 : 0.8), 8, { k0: 0.5 });
    if (end) lantern(K, s * (hw + 0.08), 2.5, d, 1.3);
    else { K.mat(PAL.rope, 'rope'); K.tube(sag([s * (hw + 0.08), 0.7, d], [s * (hw + 0.08), 0.7, d + (len - 0.8) / 3], 0.25, 6), 0.03, 4); }
  }
  K.push(0.5, 0.05, len - 1.2, 0.3); P.crate(K, 0.55); K.pop();
  const bp = K.world(hw + 1.4, -0.6, len - 2.2);
  K.mat(PAL.rope, 'rope'); K.tube(sag([hw + 0.08, 0.7, len - 0.4], [hw + 1.4, -0.1, len - 0.7], 0.2, 6), 0.025, 4);
  K.pop();
  const B = new Kit(8); Q.rowboat(B); const m = mesh(B); m.position.copy(bp); C.add(m);
  C.anim((dt, t) => { m.position.y = bp.y + Math.sin(t * 1.3) * 0.04; m.rotation.set(Math.sin(t * 1.1) * 0.02, ry + Math.sin(t * 0.4) * 0.03, Math.sin(t * 1.5) * 0.04, 'YXZ'); });
  for (let d = -1; d <= len + 1; d += 2) V.take(x + dx * d, z + dz * d, 3);
}

export function buildRoutes(V, gate) {
  const { site, G } = V;
  const lant = (C, x, z, tx, tz) => V.put(C, x, z, (a, b) => face(a, b, tx, tz) - HP, 0.3, (K) => P.routeLantern(K), { r: 0.25, space: 0.6 });
  const post = (C, x, z, arms) => V.put(C, x, z, 0, 0.3, (K, c) => P.signpost(c, arms), { r: 0.25, space: 0.6 });
  const bench = (C, x, z, ry) => V.put(C, x, z, ry, 0.8, (K) => P.bench(K), { box: [1, 0.35], mow: 0.3 });
  const shrooms = (C, x, z, s = 1.2, col) => {
    if (hasKind('mushroom')) V.add('mushroom', x, z, s * 1.3, { glow: false });
    else C.put(x, z, 0, (c) => Q.mushrooms(c.K, 0, 0, 0, s, col));
  };
  const logAt = (C, x, z, ry, len = 3) => {
    const p = V.put(C, x, z, ry, 1.2, (K) => { if (hasKind('log')) { const w = K.world(0, 0, 0); V.add('log', w.x, w.z, len / 4, { r: ry }); } else Q.log(K, len, 0.38); }, { box: [len / 2, 0.4] });
    if (p) shrooms(C, p[0] + Math.sin(ry) * 0.9, p[1] + Math.cos(ry) * 0.9);
  };
  const stumpAt = (C, x, z) => {
    const p = V.put(C, x, z, 0, 0.5, (K) => { if (hasKind('stump')) { const w = K.world(0, 0, 0); V.add('stump', w.x, w.z, 1); } else Q.stump(K); }, { r: 0.5 });
    if (p) shrooms(C, p[0] + 0.8, p[1] + 0.4, 1, 0xd89a50);
  };
  const road = (x) => (x > -60 ? 12 + (6 * (-30 - x)) / 30 : x > -95 ? 18 - (8 * (-60 - x)) / 35 : 10);
  const along = (x0, x1, off) => { const o = []; const n = Math.max(1, Math.round(Math.abs(x1 - x0) / 4)); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); o.push([x, road(x) + off]); } return o; };
  const at22 = (x, off) => [x, road(x) + off];

  // ================= Route 22 =================
  site.chunk(0, 0, 0, 0, (C) => {
    post(C, ...at22(-39.5, -4.4), [['LEAGUE', Math.PI + 0.2], ['VIRIDIAN', 0.2]]);
    lant(C, ...at22(-43, 4.2), -43, road(-43));
    lant(C, ...at22(-57.5, -4.2), -57.5, road(-57.5));
    lant(C, ...at22(-74, 4.2), -74, road(-74));
    // ledges: long banks on the rim, shorter steps inside the corridor
    ledge(V, C, along(-37, -60, 13), { h: 1.5, depth: 6, side: 1 });
    ledge(V, C, [at22(-41, 16), at22(-49, 17), at22(-57, 16.5)], { h: 2.6, depth: 6, side: 1 });
    ledge(V, C, along(-70, -92, 13), { h: 1.5, depth: 6, side: 1 });
    ledge(V, C, [at22(-45, 9.5), at22(-48, 7.2), at22(-55.5, 7.0)], { h: 1.1, depth: 3.2, side: 1, inside: true, bank: true });
    ledge(V, C, along(-39.5, -46, -13), { h: 1.3, depth: 5, side: -1 });
    ledge(V, C, [at22(-82, 7.2), at22(-86, 7.8), at22(-90.5, 7.4)], { h: 1.1, depth: 3.2, side: 1, inside: true, bank: true });
    fence(V, C, along(-35, -43.5, 7.5));
    fence(V, C, along(-60.5, -68, -10.5));
    // lookout toward the falls
    V.spurLine(at22(-71, -1), at22(-71.5, -7), 1.0);
    V.put(C, ...at22(-74.5, -8), toward(-74, -30), 1.2, (K) => Q.picnicTable(K), { box: [1, 0.9] });
    bench(C, ...at22(-69, -9.2), toward(-74, -30));
    V.put(C, ...at22(-41, -8.5), 0.4, 1.5, (K) => { P.hayBale(K); K.push(1.4, 0, 0.4, 0.8); P.hayBale(K); K.pop(); }, { r: 1.4 });
    V.put(C, ...at22(-40, 10.2), 0.2, 1.3, (K) => P.cart(K), { box: [1.5, 0.9], ox: 0.3 });
    V.put(C, ...at22(-39, 4.8), 1.2, 0.4, (K) => Q.milestone(K), { r: 0.35 });
    logAt(C, ...at22(-72.5, 9.5), 0.3);
    stumpAt(C, ...at22(-57, 9.5));
    jetty(V, C, -52, -3.5, 0.1, -0.995, 8);
  }, 200);

  // ================= Route 2 =================
  site.chunk(0, 0, 0, 0, (C) => {
    const { wx, wz, px } = gate;
    for (const s of [-1, 1]) P.lowWall(C, [[wx(s * (px + 1.5), -1.4), wz(s * (px + 1.5), -1.4)], [wx(s * 12.5, -1.8), wz(s * 12.5, -1.8)]], 0.7);
    for (const s of [-1, 1]) for (let d = 6; d <= 12.5; d += 1.5) V.take(wx(s * d, -1.6), wz(s * d, -1.6), 0.8);
    post(C, 4.8, -23.6, [['FOREST', 1.2], ['VIRIDIAN', -1.9]]);
    lant(C, -4.3, -24, 0, -24); lant(C, -4.3, -44.5, 0, -44.5);
    fence(V, C, [[-11.2, -41.5], [-10.8, -46], [-11.6, -50]]);
    fence(V, C, [[11.6, -24], [12.2, -28.5]]);
    fence(V, C, [[12.2, -39], [12.4, -44]]);
    ledge(V, C, [[-13.2, -45], [-12.8, -36], [-13.4, -29], [-13.2, -24]], { h: 1.5, depth: 4, side: -1 });
    ledge(V, C, [[-11, -25.2], [-8.8, -25.0], [-6.6, -25.6]], { h: 0.9, depth: 2.0, side: 1, inside: true, bank: true });
    ledge(V, C, [[14.5, -53.6], [17.5, -53.4], [20.5, -53.8]], { h: 1.1, depth: 3.5, side: 1 });
    // woodcutter's corner
    V.put(C, -8, -45.5, HP + 0.3, 1.1, (K) => P.woodpile(K, 2.2), { box: [1.1, 0.4] });
    stumpAt(C, -8.5, -42.5);
    logAt(C, 9.5, -25.6, 1.4, 3);
    // path down toward the lake
    V.spurLine([1.5, -35.5], [12, -34.5], 1.1);
    V.spurLine([12, -34.5], [21, -34], 1.0);
    bench(C, 10, -37.4, toward(38, -36));
    for (let x = 6; x < 20; x += 1.3) for (const s of [-1, 1]) {
      const z = lerp(-35.5, -34, (x - 1.5) / 19.5) + s * (2.0 + V.D() * 0.8);
      if (!V.nearSpot(x, z, 2) && !V.nearGrass(x, z, 0.5) && V.free(x, z, 0.4)) V.add('flowers', x, z, 0.9 + V.D() * 0.4, { tint: s < 0 ? 3 : 1 });
    }
    // lakeside camp outside the corridor
    const cx = 17.5, cz = -22.5;
    C.put(cx, cz, face(cx, cz, 14, -32), (c) => Q.tent(c, 0x4a90c8)); V.take(cx, cz, 3);
    C.put(cx + 3.6, cz - 2.2, 0, (c) => Q.fireRing(c.K)); V.fire(cx + 3.6, V.h(cx + 3.6, cz - 2.2) + 0.15, cz - 2.2, 0.6); V.take(cx + 3.6, cz - 2.2, 3);
    C.put(cx + 5.2, cz - 0.8, 0.7, (c) => Q.log(c.K, 1.8, 0.25));
    C.put(cx - 1.8, cz - 1.5, 0.4, (c) => { P.crate(c.K, 0.7); });
    jetty(V, C, 20.5, -34, 1, 0, 8);
    for (const [x, z] of [[-12, -47], [12.8, -42], [-10, -40.5], [11.5, -52.5]]) if (G.pathDist(x, z) > 1) shrooms(C, x, z, 1.3);
  }, 200);

  // ================= approach from Route 1 =================
  site.chunk(0, 0, 0, 0, (C) => {
    // continue the rail fence that ends at (5, 55) in the Pallet slice
    P.railFence(C, [[5.05, 54.9], [6.8, 51.6], [9.5, 50.2]]);
    for (const [x, z] of [[5.5, 54], [6.8, 51.6], [8.2, 50.9], [9.5, 50.2]]) V.take(x, z, 0.9);
    lant(C, -4.6, 51, 0, 51);
  }, 170);
}
