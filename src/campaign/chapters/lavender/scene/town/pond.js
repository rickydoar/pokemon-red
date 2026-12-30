import { rng } from '../../../../../core.js';
import { rowboat } from '../../../../../hd/world/regions/viridian/props.js';
import { crate } from '../../../../../hd/town/props.js';
import { Kit, M, C, TAU, LOW, count, lit, prism, paperLamp, stoneBench, sag, face, TOWN } from './kit.js';
import { solid } from './mat.js';
import { WATER_Y, JETTY, jettyAt, pondAt } from './plan.js';

function jetty(B) {
  const { x, z, yaw, len, hw } = JETTY, y = JETTY.y, K = B.K;
  K.push(x, y, z, yaw);
  const n = Math.round(len / 0.36);
  for (let i = 0; i < n; i++) { K.mat(K.vary(0x9a7c6c, 0.1), 'wood'); K.rbox(K.rnd(-0.04, 0.04), -0.05, (i + 0.5) * (len / n), hw * 2 + K.rnd(-0.06, 0.08), 0.1, len / n - 0.04, 0, K.rnd(-0.02, 0.02), 0, { b: LOW ? 0 : 0.02, skip: 'y' }); }
  K.mat(C.woodDark, 'wood'); for (const s of [-0.65, 0.65]) K.box(s, -0.2, len / 2, 0.14, 0.22, len, { b: 0 });
  const posts = [0.3, len * 0.5, len - 0.2];
  posts.forEach((d, i) => {
    for (const s of [-1, 1]) {
      const end = i === 2, top = end && s > 0 ? 2.3 : 0.75;
      K.mat(C.wood, 'wood'); K.cyl(s * (hw + 0.08), -3, d, 0.13, 0.12, 3 + top, 8, { k0: 0.5 });
      K.mat(0xc8b890, 'rope'); K.cyl(s * (hw + 0.08), 0.55, d, 0.145, 0.145, 0.1, 8, { b: 0 });
      if (i < 2) K.tube(sag([s * (hw + 0.08), 0.62, d], [s * (hw + 0.08), 0.62, posts[i + 1]], 0.22, 6), 0.03, 4);
      if (end && s > 0) {
        K.mat(C.wood, 'wood'); K.box(s * (hw - 0.25), 2.2, d, 0.9, 0.1, 0.1, { b: 0.02 });
        paperLamp(K, s * (hw - 0.55), 1.75, d, 0.8, 0xffb868, 0.2);
        B.glow(s * (hw - 0.55), 1.75, d, 1.8);
      }
    }
  });
  K.push(-0.5, 0, len - 1.0, 0.3); crate(K, 0.5, 0x9a7c60); K.pop();
  // bucket and a rod left resting
  K.mat(0x7a8098, 'plain', M.gloss); K.lathe(0.5, 0, len - 0.7, [[0.14, 0], [0.18, 0.3], [0.16, 0.3], [0.13, 0.05, 0.5]], 8);
  K.mat(0xb8a070, 'wood'); K.rod([0.6, 0.05, len - 1.6], [0.9, 1.6, len + 1.4], 0.025, 0.01, 4);
  K.mat(0xe0e0f0); K.rod([0.9, 1.6, len + 1.4], [0.95, WATER_Y - y, len + 1.8], 0.006, 0.006, 3);
  K.mat(0xd85a5a, 'plain', M.gloss); K.ball(0.95, WATER_Y - y + 0.03, len + 1.8, 0.06, 0.06, 0.06, 6, 4);
  K.mat(0xc8b890, 'rope'); K.tube(sag([-hw - 0.08, 0.6, len - 0.2], [-hw - 1.3, -0.2, len - 1.2], 0.25, 6), 0.025, 4);
  const bp = K.world(-hw - 1.4, WATER_Y - y + 0.05, len - 2.6);
  K.pop();
  const [mx, mz] = jettyAt(len / 2);
  B.A.rect(mx, mz, hw + 0.15, len / 2, yaw);
  for (let d = -1; d <= len + 2; d += 1.5) B.ctx.take(...jettyAt(d), 2.6);
  B.ctx.take(bp.x, bp.z, 2.5);
  const Bk = new Kit(8); rowboat(Bk, 0x6a6488);
  const boat = solid(Bk, undefined, { name: 'lav-boat' }); Bk.release();
  boat.position.copy(bp); B.add(boat);
  B.onUpdate((dt, t) => { boat.position.y = bp.y + Math.sin(t * 0.9) * 0.025; boat.rotation.set(Math.sin(t * 0.8) * 0.015, yaw + 0.15, Math.sin(t * 1.1) * 0.025, 'YXZ'); });
}

/** Floating paper lanterns. */
function floaters(B, spots) {
  const K = new Kit(21);
  for (const [x, z, s] of spots) {
    K.push(x, WATER_Y, z, K.R() * 3, 0, 0, s);
    K.mat(C.woodDark, 'wood'); K.box(0, 0.03, 0, 0.5, 0.07, 0.5, { b: 0.01 });
    K.mat(lit(K.pick([0xffb060, 0xffc890, 0xd0b0ff]), 1.7), 'plain', M.emit); K.box(0, 0.27, 0, 0.32, 0.4, 0.32, { b: 0, ao: -0.5 });
    K.mat(C.woodDark, 'wood'); for (const a of [-1, 1]) for (const b of [-1, 1]) K.box(a * 0.165, 0.27, b * 0.165, 0.03, 0.42, 0.03, { b: 0 });
    K.box(0, 0.48, 0, 0.38, 0.03, 0.38, { b: 0 });
    K.pop();
    B.glows.push([x, WATER_Y + 0.35, z, 0.9 * s, 0.3, 0.16, 0.07]);
  }
  const m = solid(K, undefined, { cast: false, name: 'lav-floaters' }); K.release(); B.add(m);
  B.onUpdate((dt, t) => { m.position.y = Math.sin(t * 1.1) * 0.02; });
}

/** Squat lantern standing in the shallows. */
function waterLantern(B, x, z) {
  B.put(x, z, 0.4, (K) => {
    K.mat(C.stone2, 'stone');
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; K.beam([Math.cos(a) * 0.6, -1.2, Math.sin(a) * 0.6], [Math.cos(a) * 0.25, 0.8, Math.sin(a) * 0.25], 0.18, 0.18, { b: 0.03 }); }
    prism(K, 0, 0.75, 0, [[0.3, 0], [0.5, 0.12], [0.5, 0.22], [0, 0.22]], 6, 0);
    for (let i = 0; i < 6; i += 1) { const a = (i / 6) * TAU; K.box(Math.cos(a) * 0.3, 1.2, Math.sin(a) * 0.3, 0.08, 0.46, 0.08, { b: 0 }); }
    K.mat(lit(0xffb060, 2), 'plain', M.emit); prism(K, 0, 0.98, 0, [[0.24, 0, 1.2], [0.24, 0.42, 0.7]], 6, 0);
    K.mat(C.stone, 'stone'); K.lathe(0, 1.4, 0, [[0.3, 0.05, 0.6], [0.95, 0, 0.8], [0.98, 0.08], [0.5, 0.28], [0.15, 0.45], [0.16, 0.55], [0, 0.75]], 12);
    B.glow(0, 1.2, 0, 1.8);
  }, { y: WATER_Y, space: 2, mow: false });
}

function lily(K, x, z, r, flower) {
  const y = WATER_Y + 0.04 + K.R() * 0.02, a0 = K.R() * TAU, n = 9;
  K.mat(K.vary(0x5a8a5c, 0.12), 'plain', M.leaf);
  const c = K.v(x, y, z, 0, 1, 0, 0, 0, 0.8); let prev = -1;
  for (let i = 0; i <= n; i++) {
    const a = a0 + 0.25 + (i / n) * (TAU - 0.5), v = K.v(x + Math.cos(a) * r, y + 0.02, z + Math.sin(a) * r, Math.cos(a) * 0.2, 1, Math.sin(a) * 0.2, 0, 0, 1.15);
    if (prev >= 0) K.otri(c, prev, v); prev = v;
  }
  if (!flower) return;
  const col = K.pick([0xfff4ff, 0xf0c0e8, 0xd8c0ff]);
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 7; i++) {
    const a = a0 + ((i + ring * 0.5) / 7) * TAU, ca = Math.cos(a), sa = Math.sin(a), L = ring ? 0.16 : 0.26, h = ring ? 0.3 : 0.16, w = 0.08;
    K.mat(col, 'plain', M.leaf);
    const b = K.v(x, y + 0.03, z, ca * 0.3, 1, sa * 0.3, 0, 0, 0.8), l = K.v(x + ca * L * 0.55 - sa * w, y + h * 0.6, z + sa * L * 0.55 + ca * w, ca * 0.5, 1, sa * 0.5, 0, 0, 1.1);
    const t = K.v(x + ca * L, y + h, z + sa * L, ca * 0.5, 1, sa * 0.5, 0, 0, 1.3), q = K.v(x + ca * L * 0.55 + sa * w, y + h * 0.6, z + sa * L * 0.55 - ca * w, ca * 0.5, 1, sa * 0.5, 0, 0, 1.1);
    K.quad(b, l, t, q);
  }
  K.mat(lit(0xffc860, 1.4), 'plain', M.emit); K.ball(x, y + 0.12, z, 0.06, 0.05, 0.06, 5, 3);
}

export function buildPond(B) {
  const [px, pz] = TOWN.pond, { ctx, R } = B;
  jetty(B);
  waterLantern(B, ...pondAt(-2.3, 0.78));
  floaters(B, [[-0.6, 0.5], [0.3, 0.45], [2.7, 0.45], [-1.6, 0.4], [0.8, 0.55]].map(([a, k]) => [...pondAt(a, k), B.rnd(0.9, 1.2)]));

  // lilies in drifts
  const L = rng(64), j = (a) => (L() * 2 - 1) * a;
  for (const [a, k, n] of [[-1.2, 0.68, 9], [-2.0, 0.55, 7], [0.1, 0.72, 8], [2.4, 0.7, 9], [-0.5, 0.3, 5], [1.0, 0.75, 5], [1.95, 0.5, 5]]) {
    const [cx, cz] = pondAt(a, k);
    for (let i = 0, m = count(n, 0.6); i < m; i++) {
      const x = cx + j(2.4), z = cz + j(1.7);
      if (B.wet(x, z) < -0.7 && ctx.free(x, z, 0.2)) lily(B.K, x, z, 0.5 + j(0.15), i % 3 === 0);
    }
  }
  // reeds and bank stones, leaving the fisher's view and the jetty open
  const [fx, fz] = TOWN.spots.fisher, fa = Math.atan2((fz - pz) / TOWN.pond[3], (fx - px) / TOWN.pond[2]);
  const open = (a) => Math.abs(Math.atan2(Math.sin(a - fa), Math.cos(a - fa))) < 0.3 || Math.abs(Math.atan2(Math.sin(a - JETTY.a), Math.cos(a - JETTY.a))) < 0.22;
  for (let i = 0, n = count(70, 0.6); i < n; i++) {
    const a = (i / n) * TAU + j(0.04);
    if (open(a)) continue;
    const clump = Math.sin(a * 3 + 1) + Math.sin(a * 7) * 0.5;
    const [x, z] = pondAt(a, 0.97 + j(0.07));
    if (clump > -0.2) ctx.add('reeds', x, z, 1.3 + j(0.3), { y: Math.max(B.h(x, z), WATER_Y - 0.3) });
    else if (L() < 0.45) { const [rx, rz] = pondAt(a, 1.03); ctx.add('rock', rx, rz, 0.75 + j(0.25), { tint: 0xd0c8e0 }); }
  }
  // a few larger stones on the north bank
  for (const a of [-1.9, -1.75, -0.9, -0.4, 2.9]) { const [x, z] = pondAt(a, 1.08); ctx.add('rock', x, z, B.rnd(1.3, 1.8), { tint: 0xc8c0dc, solid: 0.8, space: 1.5 }); }
  // willows leaning over the far bank
  for (const [a, k, s] of [[-2.5, 1.45, 1.25], [-1.6, 1.5, 1.4], [-0.75, 1.5, 1.2], [3.05, 1.42, 1.1]]) {
    const [x, z] = pondAt(a, k);
    if (B.ok(x, z, 0.8, 1.5)) B.tree('willow', x, z, s, true);
  }
  // benches looking over the water
  for (const a of [-1.2, -2.05]) { const [x, z] = pondAt(a, 1.42); B.try(x, z, face(x, z, px, pz), 1.1, stoneBench, { r: 0, box: [1.05, 0.35], space: 1.4 }); }
  B.flora.patch(B.h, ...pondAt(-1.3, 1.3), 4, 10, 'lilies', 0.9, (x, z) => B.wet(x, z) > 0.8);
  B.flora.patch(B.h, ...pondAt(-0.2, 1.25), 3, 8, 'lavender', 1, (x, z) => B.wet(x, z) > 0.8 && B.clear(x, z, -1));
  B.wisps.push([px, WATER_Y, pz, 10, 7, 2], [px, WATER_Y, pz, 7, 4, 1]);
  for (let i = 0; i < 3; i++) { const [x, z] = pondAt(i * 2.1 - 1.5, 0.6); B.mist.push([x, WATER_Y - 0.3, z, 6, 0.16]); }
}
