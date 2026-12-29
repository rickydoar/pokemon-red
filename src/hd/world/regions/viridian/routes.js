import { smooth, noise, lerp } from '../../../../core.js';
import { Kit, mix, curve, sag } from '../../../town/kit.js';
import { mesh } from '../../../town/mat.js';
import { PAL, lantern } from '../../../town/parts.js';
import * as P from '../../../town/props.js';
import * as Q from './props.js';
import { HP, face, resample, simplify, hasKind } from './util.js';

const toward = (tx, tz) => (x, z) => face(x, z, tx, tz);

/**
 * A grassy ledge. The top runs back `depth` meters to one side of the path and melts into the ground.
 */
function ledge(V, C, ctrl, { h = 1.0, depth = 4, side = 1, inside = false } = {}) {
  const { K } = C, { G } = V;
  let pts = resample(curve(ctrl.map(([x, z]) => [x, 0, z]), ctrl.length * 6).map((p) => [p[0], p[2]]), 0.7);
  if (inside) { const r = V.runs(pts, 0.6, 0.7).sort((a, b) => b.length - a.length)[0]; if (!r) { V.skipped.push(['ledge', ...ctrl[0]]); return; } pts = r; }
  const n = pts.length, total = (n - 1) * 0.7;
  const fr = pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const bx = ((b[1] - a[1]) / l) * side, bz = (-(b[0] - a[0]) / l) * side; // backward direction
    const d = i * 0.7, taper = smooth(0, 2.6, Math.min(d, total - d));
    const wob = (noise(p[0] * 0.7, p[1] * 0.7) - 0.5) * 0.35;
    return { x: p[0] + bx * wob, z: p[1] + bz * wob, bx, bz, d, taper, H: h * (0.9 + 0.2 * noise(p[0] * 0.2, p[1] * 0.2)) * taper };
  });
  const at = (f, o, up, k) => { const x = f.x + f.bx * o, z = f.z + f.bz * o; return [x, V.h(x, z) + up, z, k]; };
  const strip = (rows, colFn, nUp = 0) => {
    let prev = null;
    fr.forEach((f, i) => {
      const R = rows(f);
      const ids = R.map((r, j) => {
        const a = R[Math.max(0, j - 1)], b = R[Math.min(R.length - 1, j + 1)];
        const du = (b[0] - a[0]) * f.bx + (b[2] - a[2]) * f.bz, dv = b[1] - a[1];
        K.c = colFn(j, f);
        return K.v(r[0], r[1], r[2], -f.bx * dv, du + nUp, -f.bz * dv, f.d, j * 0.6, r[3]);
      });
      if (prev) for (let j = 0; j < ids.length - 1; j++) K.quad(prev[j], prev[j + 1], ids[j + 1], ids[j]);
      prev = ids;
    });
  };
  K.mat(0xb08a60, 'soil');
  strip((f) => [at(f, -0.35, -0.3, 0.6), at(f, -0.12, f.H * 0.25, 0.8), at(f, 0.0, f.H * 0.6, 1), at(f, 0.05, f.H * 0.85 - 0.05, 0.7)], (j) => mix(0x9a7450, 0xc09a6c, j / 3));
  K.mat(0x5f9a3a, 'leaf');
  const top = (f, o) => f.H * (1 - smooth(depth * 0.35, depth, o)) - 0.25 * smooth(depth * 0.8, depth, o);
  strip((f) => {
    const D = depth * (0.4 + 0.6 * f.taper);
    return [at(f, -0.08, f.H * 0.72 - 0.08, 0.75), at(f, -0.14, f.H * 0.92 - 0.04, 0.95), at(f, 0.1, f.H + 0.06, 1.05), at(f, 0.6, f.H + 0.04, 1), at(f, D * 0.4, top(f, depth * 0.4), 1), at(f, D * 0.7, top(f, depth * 0.7), 1), at(f, D, -0.3, 1)];
  }, (j, f) => mix(0x4c8a38, 0x76a840, j < 2 ? 0.1 : 0.35 + 0.4 * noise(f.x * 0.3, f.z * 0.3 + j)), 0.4);
  // stones set into the face and tufts on the lip
  for (let i = 2; i < n - 2; i++) {
    const f = fr[i]; if (f.taper < 0.7) continue;
    if (K.R() < 0.3) { K.mat(K.vary(0xb4aa98, 0.1), 'stone'); const p = at(f, -0.05, f.H * K.rnd(0.2, 0.5), 1); K.ball(p[0], p[1], p[2], K.rnd(0.25, 0.45), K.rnd(0.18, 0.3), K.rnd(0.25, 0.4), 7, 4, { wob: 0.15 }); }
    if (i % 3 === 0 && K.R() < 0.6) { const p = at(f, 0.9 + K.R() * 0.6, f.H, 1); V.add('flowers', p[0], p[2], 0.9, { y: p[1] - 0.05, tint: [0, 1, 6][Math.floor(f.d / 5) % 3] }); }
    if (i % 2 === 0) { const p = at(f, 0.15, f.H, 1); V.fol.card(p[0], p[1], p[2], -f.bx * 0.5, 1, -f.bz * 0.5, 0.7, { pal: 3, ao: 0.9, bias: 0.05, sw: 0.04 }); }
  }
  const line = simplify(resample(pts.filter((_, i) => fr[i].taper > 0.4), 2));
  if (line.length > 1) {
    const f = fr[n >> 1];
    V.solidLine(line.map(([x, z]) => [x + f.bx * 0.6, z + f.bz * 0.6]), 0.7);
    for (let i = 0; i < n; i += 3) { const q = fr[i]; for (let o = 0.5; o < depth; o += 2) V.take(q.x + q.bx * o, q.z + q.bz * o, 1.3); }
  }
  return { fr, topAt: (i, o) => at(fr[i], o, top(fr[i], o), 1) };
}

function fence(V, C, pts, kind = 'rail') {
  const runs = V.runs(pts, 0.3);
  if (!runs.length) V.skipped.push(['fence', ...pts[0]]);
  for (const r of runs) {
    const s = simplify(r);
    if (kind === 'wall') P.lowWall(C, s, 0.7); else if (kind === 'picket') P.picketFence(C, s, 0xfbf3e0); else P.railFence(C, s);
    for (const [x, z] of r) V.take(x, z, 0.7);
  }
}

/** Decorative jetty running from the shore along (dx,dz). */
function jetty(V, C, x, z, dx, dz, len) {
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
  const logAt = (C, x, z, ry, len = 3) => V.put(C, x, z, ry, 1.2, (K) => { Q.log(K, len, 0.38); Q.mushrooms(K, len * 0.3, 0, 0.6, 1.1); }, { box: [len / 2, 0.4] });
  const stumpAt = (C, x, z) => V.put(C, x, z, 0, 0.5, (K) => { Q.stump(K); Q.mushrooms(K, 0.6, 0, 0.3, 1, 0xd89a50); }, { r: 0.5 });
  const road = (x) => (x > -60 ? 12 + (6 * (-30 - x)) / 30 : x > -95 ? 18 - (8 * (-60 - x)) / 35 : 10);
  const along = (x0, x1, off) => { const o = []; const n = Math.max(1, Math.round(Math.abs(x1 - x0) / 4)); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); o.push([x, road(x) + off]); } return o; };

  // ================= Route 22 =================
  site.chunk(0, 0, 0, 0, (C) => {
    post(C, -36, road(-36) - 4, [['LEAGUE', Math.PI + 0.2], ['VIRIDIAN', 0.2]]);
    lant(C, -42, road(-42) + 3.8, -42, road(-42));
    lant(C, -57, road(-57) - 3.8, -57, road(-57));
    lant(C, -73, road(-73) + 3.8, -73, road(-73));
    lant(C, -90.5, road(-90.5) + 4.2, -90, road(-90));
    fence(V, C, along(-35, -45, 8.5));
    fence(V, C, along(-60, -70, -5.5));
    fence(V, C, along(-84, -92, 7.5), 'wall');
    // ledges: long banks on the southern rim, shorter steps inside
    ledge(V, C, along(-38, -58, 12.8), { h: 1.3, depth: 5, side: 1 });
    ledge(V, C, along(-72, -96, 12.6), { h: 1.4, depth: 5, side: 1 });
    ledge(V, C, along(-47, -55, 7.2), { h: 0.8, depth: 2.6, side: 1, inside: true });
    ledge(V, C, along(-36, -44, -12.8), { h: 1.1, depth: 4, side: -1 });
    ledge(V, C, along(-84, -98, -12.8), { h: 1.2, depth: 4, side: -1 });
    // lookout toward the falls
    V.put(C, -75, road(-75) - 7.5, toward(-74, -30), 1.2, (K) => Q.picnicTable(K), { box: [1, 0.9] });
    bench(C, -66, road(-66) - 8, toward(-74, -30));
    V.put(C, -40, road(-40) - 8, 0.4, 1.5, (K) => { P.hayBale(K); K.push(1.4, 0, 0.4, 0.8); P.hayBale(K); K.pop(); }, { r: 1.4 });
    V.put(C, -53, road(-53) + 10, -0.3, 0.4, (K) => Q.milestone(K), { r: 0.35 });
    logAt(C, -86, road(-86) + 10, 0.3);
    jetty(V, C, -52, -3.5, 0.1, -0.995, 8);
  }, 200);

  // ================= Route 2 =================
  site.chunk(0, 0, 0, 0, (C) => {
    const { wx, wz, px } = gate;
    for (const s of [-1, 1]) fence(V, C, [[wx(s * (px + 1.4), -1.2), wz(s * (px + 1.4), -1.2)], [wx(s * 12.5, -1.6), wz(s * 12.5, -1.6)]], 'wall');
    post(C, -4.2, -25, [['FOREST', 1.2], ['VIRIDIAN', -1.9]]);
    lant(C, 3.9, -26, 0, -26); lant(C, -3.9, -42, 0, -42); lant(C, 3.9, -35.5, 0, -35.5);
    fence(V, C, [[-11, -42], [-10.5, -47], [-11.5, -51]]);
    fence(V, C, [[11.5, -24], [12, -30], [11.8, -36]]);
    // ledges on the western rim
    ledge(V, C, [[-13, -44], [-12.6, -36], [-13.2, -28], [-13, -23]], { h: 1.3, depth: 5, side: -1 });
    ledge(V, C, [[-9.5, -27.2], [-7.5, -26.6], [-5.6, -27.4]], { h: 0.7, depth: 2.2, side: -1, inside: true });
    ledge(V, C, [[13.5, -40], [13, -46], [13.6, -53]], { h: 1.1, depth: 4, side: 1 });
    // woodcutter's corner
    V.put(C, -7.5, -45.5, HP + 0.3, 1.1, (K) => P.woodpile(K, 2.2), { box: [1.1, 0.4] });
    stumpAt(C, -6.5, -48.5);
    logAt(C, 8.5, -24.5, 1.2, 3);
    bench(C, 8, -35.8, toward(38, -34));
    V.put(C, 6.5, -52.5, -0.5, 0.4, (K) => Q.milestone(K), { r: 0.35 });
    // lakeside camp outside the corridor
    const cx = 22, cz = -22;
    C.put(cx, cz, 2.4, (c) => Q.tent(c, 0x4a90c8)); V.take(cx, cz, 3);
    C.put(cx + 3.5, cz - 2.5, 0, (c) => Q.fireRing(c.K)); V.fire(cx + 3.5, V.h(cx + 3.5, cz - 2.5) + 0.15, cz - 2.5, 0.6); V.take(cx + 3.5, cz - 2.5, 3);
    C.put(cx + 5.2, cz - 1.2, 0.7, (c) => Q.log(c.K, 1.8, 0.25));
    jetty(V, C, 36, -20.5, 0.1, -0.995, 8);
    for (const [x, z] of [[-12, -46], [12.5, -38], [-5, -52]]) if (hasKind('mushroom')) V.add('mushroom', x, z, 1); else if (G.pathDist(x, z) > 1) C.put(x, z, 0, (c) => Q.mushrooms(c.K, 0, 0, 0, 1.3));
  }, 200);

  // ================= approach from Route 1 =================
  site.chunk(0, 0, 0, 0, (C) => {
    // continue the rail fence that ends at (5, 55) in the Pallet slice
    fence(V, C, [[5.2, 54.2], [6.6, 51.2], [9, 49.6]]);
    lant(C, -4.3, 50.5, 0, 50.5);
  }, 170);
}
