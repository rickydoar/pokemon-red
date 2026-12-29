import * as THREE from 'three';
import { C, FX, HP, TAU, Q, seg, count, gold, glow, mul, chamferRect, curve, sag, finial, lamp, ring, face } from './kit.js';
import { archPts } from '../../../town/kit.js';
import { archWindow, roundWindow, gableRoof, gableFill, windowUnit, chimney, bush, FLOWERS, coneRoof } from '../../../town/parts.js';
import * as P from '../../../town/props.js';
import { fbm, noise, lerp, smooth } from '../../../../core.js';
import { islet, pavilion } from './river.js';
import { rowboat, sailboat, trawler, buoy, jetty } from './boats.js';
import { beacon } from './fx.js';

export const LIGHT = { x: 404, z: -330 };

function lighthouse(B, K, x, y, z, ry) {
  const H = 20, n = seg(24, 14), R = (h) => 3.3 - (h / H) * 1.25 + 0.5 * (1 - smooth(0, 6, h));
  K.push(x, y, z, ry);
  K.mat(0xb4aa9a, 'masonry'); K.lathe(0, -3, 0, [[R(0) + 1.0, 0, 0.7], [R(0) + 0.8, 4.2], [R(1.5) + 0.5, 4.6]], n);
  K.mat(0xd8ccb8, 'stone'); ring(K, 0, 1.7, 0, R(1.7) - 0.2, R(0) + 0.75, 0.4, n);
  const bands = 5, y0 = 1.8, bh = (H - y0) / bands;
  for (let i = 0; i < bands; i++) {
    K.mat(i % 2 ? 0xd8443a : 0xfbf6ec, 'plaster');
    K.lathe(0, 0, 0, [0, 0.33, 0.66, 1].map((t) => { const h = y0 + (i + t) * bh; return [R(h), h, i === bands - 1 && t === 1 ? 0.8 : 1]; }), n);
  }
  const on = (a, h, fn, inset = 0.12) => { K.push(0, h, 0, a); K.push(0, 0, R(h) - inset); fn(); K.pop(); K.pop(); };
  [[0.5, 7.3], [-0.9, 10.9], [0.9, 14.5], [2.6, 9], [3.8, 13]].forEach(([a, h], i) => on(a, h, () => { K.mat(0xfbf6ec, 'stone'); K.extrude(archPts(1.5, 2.2, 0.75), -0.5, 0.2, { b: 0.05 }); K.push(0, 0, 0.2); archWindow(K, 0, 0.2, 0.9, 1.7, { trim: 0x2f6a8a, lit: i % 2 === 0, bars: 1 }); K.pop(); }));
  on(0, 1.9, () => {
    K.mat(0xd8ccb8, 'stone'); K.extrude(archPts(2.8, 3.6, 1.4), -1, 0.5, { b: 0.06 });
    K.mat(0x2f6a8a, 'planks'); K.extrude(archPts(2.0, 3.1, 1.0), 0.4, 0.6, { b: 0.04, swap: true });
    gold(K); K.ball(0.6, 1.4, 0.66, 0.1, 0.1, 0.1, 6, 4);
    lamp(K, 0, 4.0, 0.6, 1.5, { lite: true });
  });
  // gallery
  const gr = R(H) + 1.3;
  K.mat(0xe8e0d0, 'stone'); K.lathe(0, H - 1.2, 0, [[R(H - 1.2) - 0.05, 0, 0.8], [R(H) + 0.5, 0.6], [gr, 1.1], [gr, 1.5], [0, 1.5]], n);
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.rbox(Math.cos(a) * (R(H) + 0.4), H - 0.5, Math.sin(a) * (R(H) + 0.4), 0.9, 0.7, 0.3, 0, -a, 0.5, { b: 0 }); }
  K.mat(C.iron, 'plain', FX.gloss);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; K.box(Math.cos(a) * (gr - 0.15), H + 0.9, Math.sin(a) * (gr - 0.15), 0.1, 1.2, 0.1, { b: 0 }); }
  for (const h of [0.9, 1.5]) ring(K, 0, H + h, 0, gr - 0.22, gr - 0.08, 0.12, n);
  // lantern room
  const lr = 1.75, ly = H + 0.3;
  K.mat(0xd8443a, 'plaster'); K.cyl(0, ly, 0, lr + 0.1, lr + 0.1, 1.1, 12);
  K.mat(0xffc870, 'plain', 11); K.cyl(0, ly + 1.1, 0, lr - 0.15, lr - 0.15, 2.6, 12, { top: false });
  K.mat(C.iron, 'plain', FX.gloss);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; K.box(Math.cos(a) * lr, ly + 2.4, Math.sin(a) * lr, 0.14, 2.7, 0.14, { b: 0 }); }
  ring(K, 0, ly + 1.15, 0, lr - 0.3, lr + 0.15, 0.15, 12); ring(K, 0, ly + 3.7, 0, lr - 0.3, lr + 0.2, 0.2, 12);
  K.mat(0xd8443a, 'clay', FX.gloss);
  K.lathe(0, ly + 3.8, 0, [[lr + 0.6, 0], [lr + 0.6, 0.2], [lr + 0.1, 0.5], [lr * 0.85, 1.3], [lr * 0.5, 2.0], [0.3, 2.4], [0, 2.45]], n);
  finial(K, 0, ly + 6.1, 0, 1.8);
  const hub = K.world(0, ly + 2.4, 0);
  // keeper's house
  K.push(5.6, 0, -1.5, 0.2);
  K.mat(0xb4aa9a, 'masonry'); K.box(0, -1, 0, 5.4, 3, 4.4, { b: 0.05 });
  K.mat(0xfbf6ec, 'plaster'); K.box(0, 2.0, 0, 5, 3.2, 4, { b: 0.05 });
  const RF = gableRoof(K, { hl: 2.5, hd: 2, y: 3.6, rise: 2.0, over: 0.5, gover: 0.4, col: 0xc8483a, alt: 0xd8683e, trim: 0xfbf6ec, barge: 0xfbf6ec, lite: true, tw: 0.7, step: 0.5, rafters: false });
  for (const s of [-1, 1]) { K.push(s * 2.5, 0, 0, s * HP); K.mat(0xfbf6ec, 'plaster'); gableFill(K, RF, 2, 3.6, 2.5); K.pop(); }
  K.push(0, 0, 2); windowUnit(K, 1.0, 2.2, 1.1, 1.3, { flat: true, shutter: 0x2f6a8a, lit: true }); K.pop();
  K.push(0, 0, -2, Math.PI); windowUnit(K, 0, 2.2, 1.1, 1.3, { flat: true, shutter: 0x2f6a8a }); K.pop();
  chimney(K, 1.5, -0.8, 3.5, 6.4, 0.8, 0.8, { row: 0.5 });
  K.pop();
  K.pop();
  const bc = beacon(hub);
  B.object(bc.object, 700, new THREE.Sphere(hub.clone(), 50));
  B.anim((dt, t) => bc.update(t));
}

/** Brass viewing telescope on a post, looking along +Z. */
export function telescope(K) {
  K.mat(C.iron, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0.28, 0], [0.26, 0.08], [0.1, 0.2], [0.08, 1.15], [0.14, 1.2], [0, 1.25]], 10);
  for (const s of [-1, 1]) K.box(s * 0.17, 1.35, 0, 0.05, 0.3, 0.1, { b: 0.01 });
  K.push(0, 1.45, 0, 0, HP - 0.08);
  gold(K); K.lathe(0, -0.45, 0, [[0, 0], [0.06, 0], [0.06, 0.15], [0.1, 0.18], [0.12, 0.6], [0.15, 0.62], [0.16, 1.0], [0.13, 1.0], [0, 0.95]], 12);
  K.mat(0x2f6a8a, 'plain', FX.gloss); K.lathe(0, -0.2, 0, [[0.115, 0], [0.13, 0.3]], 12);
  K.pop();
}

function windsock(B, K, x, z, h = 5.5) {
  return B.prop(K, x, z, 0, 0.25, (k) => {
    k.mat(0xfbf6ec, 'wood'); k.cyl(0, -0.3, 0, 0.09, 0.06, h + 0.3, 8);
    k.mat(0xd8443a, 'wood'); for (const y of [1, 2.5, 4]) k.cyl(0, y, 0, 0.095, 0.09, 0.5, 8, { top: false });
    gold(k); k.ball(0, h + 0.08, 0, 0.12, 0.12, 0.12, 8, 5);
    B.banners.sock(k.world(0, h - 0.4, 0).toArray(), 2.2, 0.38);
  }, 0.15);
}

/** Flush paved terrace at the rim of the walkable ground, railed on its outer side. */
function lookout(B, K, x, z, ry, r = 3.2) {
  const c = Math.cos(ry), s = Math.sin(ry), W = (a, b) => [x + a * c + b * s, z - a * s + b * c];
  const gy = (a, b) => B.h(...W(a, b));
  // flagstones following the ground
  const rings = [[0, 0.9, 1], [0.9, 2.0, 8], [2.0, r, 14]];
  for (const [r0, r1, n] of rings) for (let i = 0; i < n; i++) {
    K.mat(K.vary(K.pick([0xd8c8ac, 0xcabba2, 0xe2d4ba]), 0.06), 'stone');
    const gap = n > 1 ? 0.025 : 0, a0 = (i / n) * TAU + gap + r0, a1 = ((i + 1) / n) * TAU - gap + r0;
    const P2 = (u, v, dy = 0.07) => { const a = lerp(a0, a1, u), rr = lerp(r0 + (r0 ? 0.03 : 0), r1 - 0.03, v), [px, pz] = W(Math.cos(a) * rr, Math.sin(a) * rr); return [px, B.h(px, pz) + dy, pz]; };
    K.grid(n > 1 ? 3 : 12, 2, (u, v) => P2(u, v), { flip: true, su: 1.5, sv: 1 });
    if (r1 === r) K.grid(3, 1, (u, v) => [...P2(u, 1, 0.07 - v * 0.4), 0.75], { flip: true });
  }
  B.mow(x, z, r * 0.85, r * 0.85, ry); B.mow(x, z, r * 0.85, r * 0.85, ry + 0.785);
  // rail around the outer arc
  const n = 8, arc = 1.9, pts = [];
  for (let i = 0; i <= n; i++) { const a = -arc + (2 * arc * i) / n; pts.push(W(Math.sin(a) * (r + 0.1), Math.cos(a) * (r + 0.1))); }
  for (let i = 0; i <= n; i++) {
    const [px, pz] = pts[i], y = B.h(px, pz);
    K.mat(0xfbf6ec, 'wood'); K.box(px, y + 0.4, pz, 0.18, 1.4, 0.18, { b: 0.03, ao: 0.3 });
    K.mat(C.teal, 'wood'); K.ball(px, y + 1.15, pz, 0.13, 0.11, 0.13, 8, 4);
    if (i) {
      const [qx, qz] = pts[i - 1], qy = B.h(qx, qz);
      K.mat(0xc08a58, 'wood'); K.beam([qx, qy + 0.98, qz], [px, y + 0.98, pz], 0.16, 0.1, { b: 0.02 });
      K.mat(0xdcc08a, 'rope'); K.tube(sag([qx, qy + 0.6, qz], [px, y + 0.6, pz], 0.15, 5), 0.035, 4);
      B.rect((px + qx) / 2, (pz + qz) / 2, Math.hypot(px - qx, pz - qz) / 2, 0.12, Math.atan2(-(pz - qz), px - qx));
    }
  }
  const put = (a, b, rot, fn) => { const [px, pz] = W(a, b); K.push(px, gy(a, b) + 0.06, pz, ry + rot); fn(K); K.pop(); return [px, pz]; };
  { const [px, pz] = put(0.9, r - 0.8, 0.1, telescope); B.circ(px, pz, 0.3); }
  { const [px, pz] = put(-1.9, -0.2, 0.9, (k) => P.bench(k, 0x3f8a9a)); B.rect(px, pz, 1, 0.35, ry + 0.9); }
  B.take(x, z, r + 0.6);
  // keep the view open
  for (let d = 6; d <= 26; d += 5) B.take(...W(0, d), 4 + d * 0.25);
  return W;
}

/** Hedge run, trimmed to clear ground. */
export function hedge(B, pts, o = {}) {
  const w = o.w ?? 1.0, m = w * 0.5;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(len / 1.0));
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        const a = run[0], b = run[run.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
        B.leaves.hedge([a, b], B.h, o);
        B.rect((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, l / 2 + 0.2, m * 0.9, ang);
        B.mow((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, l / 2, m, ang, 0.2);
        for (const p of run) B.take(p[0], p[1], m + 0.2);
      } else if (run.length) B.skipped.push(run[0]);
      run = [];
    };
    for (let k = 0; k <= n; k++) { const p = [lerp(x0, x1, k / n), lerp(z0, z1, k / n)]; if (B.ok(...p, m)) run.push(p); else flush(); }
    flush();
  }
}

// point beside the Route 25 path
function along(G, d, off) {
  const p = G.ZONE.route25.pts;
  for (let i = 0; i < p.length - 1; i++) {
    const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1], l = Math.hypot(dx, dz);
    if (d <= l || i === p.length - 2) { const t = d / l; return [p[i][0] + dx * t + (dz / l) * off, p[i][1] + dz * t - (dx / l) * off]; }
    d -= l;
  }
}

export function buildCoast(B, fleet) {
  const { ctx, G, D } = B;

  // ---- lighthouse on its own rock ----
  B.chunk((K) => {
    const I = islet(B, K, LIGHT.x, LIGHT.z, 11, 5, { rocky: true, seed: 4, flat: 1, sx: 1.15 });
    lighthouse(B, K, LIGHT.x - 1, I.y(LIGHT.x - 1, LIGHT.z) - 0.6, LIGHT.z, face(LIGHT.x, LIGHT.z, 330, -310));
    I.shore(12, 1.8, 'boulder');
    I.put('pine', 2.2, 0.5, 0.8); I.put('bush', 3.6, 0.55, 1.3); I.put('bush', 4.4, 0.5, 1.1); I.put('bush', 1.2, 0.6, 1.2);
    // sea stacks and far islets
    const a = islet(B, K, 432, -290, 7, 4, { rocky: true, seed: 9, sx: 1.3 });
    a.put('pine', 0, 0.2, 1.1); a.put('tree', 3, 0.3, 0.9); a.shore(7, 1.5, 'boulder');
    const b = islet(B, K, 418, -262, 3.5, 7, { rocky: true, seed: 13 });
    b.put('bush', 0, 0.1, 1.3); b.shore(4, 1.2, 'boulder');
    const c = islet(B, K, 372, -350, 5, 1.6, { sx: 1.4, seed: 6 });
    c.put('tree', 0, 0.2, 0.9); c.put('bush', 3, 0.5, 1); c.shore(6, 1.3);
    const d = islet(B, K, 440, -345, 6, 6, { rocky: true, seed: 17 });
    d.put('pine', 1, 0.2, 1.2); d.put('pine', 4, 0.35, 0.9); d.shore(6, 1.6, 'boulder');
  }, { far: 700 });

  fleet.cruise(425, -312, 9, 7, 1.6, 0.5, (k, w) => sailboat(k, w, 0xe85a44, 0x2c5c9a), 1.1);
  fleet.cruise(395, -268, 12, 6, -1.4, 2.5, (k, w) => sailboat(k, w, 0xf2b83a, 0x2a8a8a));
  fleet.moor(352, -343, 1.9, (k) => trawler(k, 0x3a8ac0), { r: 5, amp: 0.07 });
  fleet.moor(452, -318, -0.6, (k, w) => sailboat(k, w, 0x4aa86a, 0xb8402e), { r: 6, s: 1.3, amp: 0.08 });
  fleet.moor(388, -344, 0.8, (k) => rowboat(k, 0xe8a030));
  for (const [x, z, c] of [[392, -300, 0xe8503a], [384, -282, 0xf2b83a], [362, -338, 0xe8503a]]) fleet.moor(x, z, 0, (k) => buoy(k, c), { amp: 0.1, r: 1 });

  B.chunk((K) => {
    // ---- lookouts ----
    const L1 = lookout(B, K, 282.5, -303, face(282.5, -303, 214, -272));
    windsock(B, K, ...L1(4.6, 0.5));
    const L2 = lookout(B, K, 328, -320.5, face(328, -320.5, 370, -346));
    windsock(B, K, ...L2(4.6, 0.8));
    const L3 = lookout(B, K, 320, -299.5, face(320, -299.5, 336, -262), 2.8);

    // ---- hedges, a nod to the old Route 25 maze ----
    const off = 4.6, fl = [0xfff4e0, 0xffd23a], pk = [0xff8ab0, 0xfff4e0];
    hedge(B, [along(G, 9, -off), along(G, 17, -off)], { flowers: fl });
    hedge(B, [along(G, 21, -off), along(G, 28.5, -off), along(G, 33, -off)], { flowers: fl });
    hedge(B, [along(G, 8, off), along(G, 14, off)], { flowers: pk });
    hedge(B, [along(G, 32, off), along(G, 38, off), along(G, 38, off + 4)], { flowers: pk });
    hedge(B, [along(G, 12, -off - 6), along(G, 16, -off - 6)], { h: 1.1 });
    hedge(B, [[297, -313], [303, -316.5]], { h: 1.1, flowers: fl });

    // ---- path furniture ----
    const lant = (d, o) => { const [x, z] = along(G, d, o), [tx, tz] = along(G, d, 0); B.prop(K, x, z, face(x, z, tx, tz) - HP, 0.25, (k) => P.routeLantern(k), 0.2); };
    lant(19, -3.8); lant(16, 3.8); lant(41, -3.8); lant(30, 3.8);
    B.prop(K, 302.5, -311.5, 0.4, 0.3, (k, c) => { signpost(k); }, 0.2);
    windsock(B, K, ...L3(-4.2, 0.5), 5);
    // picnic on the grass
    picnic(B, K, 310, -298.5, 0.5);
  }, { far: 220 });
}

function signpost(K) {
  K.mat(0x8a5a38, 'wood'); K.box(0, 1.2, 0, 0.2, 3, 0.2, { ao: 0.3, b: 0.04 });
  [[0xfbf6ec, 0], [0x3f8a9a, 2.6]].forEach(([c, a], i) => { K.push(0, 2.3 - i * 0.5, 0, a); K.mat(c, 'wood'); K.extrude([[-0.2, -0.2], [1.2, -0.2], [1.45, 0], [1.2, 0.2], [-0.2, 0.2]], 0.1, 0.17); K.pop(); });
  K.mat(0xd8443a, 'clay'); K.lathe(0, 2.7, 0, [[0.26, 0], [0, 0.35]], 4, { a0: 0.785 });
}

function picnic(B, K, x, z, ry) {
  B.prop(K, x, z, ry, 1.6, (k, c) => {
    k.mat(0xe85a4a, 'gingham'); k.grid(4, 4, (u, v) => { const a = (u - 0.5) * 2.4, b = (v - 0.5) * 2; return [a, c.gy(a, b) + 0.05, b]; }, { flip: true, su: 2.4, sv: 2 });
    k.mat(0xc89a58, 'thatch'); k.box(0.4, 0.22, -0.3, 0.6, 0.36, 0.4, { b: 0.05 }); k.torus(0.4, 0.4, -0.3, 0.22, 0.025, 8, 4, Math.PI);
    k.mat(0xffffff, 'plain', FX.gloss); for (const [a, b] of [[-0.4, 0.2], [0.2, 0.5]]) k.cyl(a, 0.05, b, 0.16, 0.2, 0.03, 10);
    k.mat(0xe8402e, 'plain', FX.gloss); k.ball(-0.4, 0.14, 0.2, 0.07, 0.07, 0.07, 6, 4);
    // parasol
    k.mat(0xfbf6ec, 'wood'); k.rod([0.9, 0, 0.6], [0.7, 2.5, 0.5], 0.035, 0.035, 6);
    for (let i = 0; i < 8; i++) { k.mat(i % 2 ? 0xfbf6ec : 0x3f9ac0, 'cloth'); k.grid(1, 2, (u, v) => { const a = ((i + u) / 8) * TAU, r = 0.02 + v * 1.5; return [0.7 + Math.cos(a) * r, 2.6 - v * v * 0.55, 0.5 + Math.sin(a) * r]; }, { two: true }); }
    c.circ(0.9, 0.6, 0.15); c.mow(0, 0, 1.3, 1.1);
  }, 0);
}

/** Trees, shrubs and meadow flowers. */
export function buildWilds(B) {
  const { ctx, G, F, D, R } = B;
  const slope = (x, z) => Math.hypot(F.height(x + 1.5, z) - F.height(x - 1.5, z), F.height(x, z + 1.5) - F.height(x, z - 1.5)) / 3;
  const feeder = (x, z) => x < 222 && Math.abs(z + 272) < 13;

  // hand-placed trees inside the corridor (deterministic colliders)
  for (const [k, x, z, s] of [['tree', 288, -312, 1.0], ['birch', 306, -296.5, 0.9], ['blossom', 325, -303.5, 0.85], ['tree', 333, -316.5, 0.9]]) {
    if (B.ok(x, z, 1.2)) ctx.add(k, x, z, s, { solid: 0.5, space: 2.5, r: R() * 6.28 }); else B.skipped.push([x, z]);
  }
  // woodland on the hills; the cape itself stays open to the breeze
  for (let i = 0; i < 5200; i++) {
    const x = 184 + D() * 284, z = -408 + D() * 160;
    if (!ctx.owns(x, z)) continue;
    const e = G.edgeDist(x, z); if (e < 3) continue;
    const h = F.height(x, z); if (h < 0.3 || feeder(x, z)) continue;
    const wd = G.waterDist(x, z); if (wd < 5) continue;
    const open = smooth(300, 335, x) * smooth(-372, -362, z);
    if (D() < open * 0.93) continue;
    if (fbm(x * 0.04, z * 0.04) < 0.38 + (e > 60 ? 0.05 : 0)) continue;
    if (slope(x, z) > 0.75 || !ctx.free(x, z, e > 50 ? 3.6 : 2.8)) continue;
    const r = D();
    const kind = h > 16 ? (r < 0.6 ? 'pine' : 'tree') : r < 0.1 ? 'blossom' : r < 0.22 ? 'birch' : r < 0.36 ? 'pine' : r < 0.4 ? 'ginkgo' : 'tree';
    ctx.add(kind, x, z, 0.9 + D() * 0.7, { space: e > 50 ? 3.4 : 2.6 });
  }
  // a few wind-shaped trees on the point
  for (const [k, x, z, s] of [['pine', 374, -318, 0.9], ['tree', 370, -300, 0.85], ['pine', 344, -330, 1.0], ['birch', 300, -322, 1.1]]) if (ctx.free(x, z, 2) && F.height(x, z) > 0) ctx.add(k, x, z, s, { space: 3 });

  // shrubs and rocks along the rim
  for (let i = 0; i < count(2600); i++) {
    const x = 230 + D() * 170, z = -345 + D() * 98;
    if (!ctx.owns(x, z)) continue;
    const e = G.edgeDist(x, z), h = F.height(x, z), wd = G.waterDist(x, z);
    if (h < 0 || e > 30) continue;
    if (wd > 0.5 && wd < 4 && x > 320 && D() < 0.25 && ctx.free(x, z, 0.8)) { ctx.add('rock', x, z, 0.6 + D(), { space: 0.8 }); continue; }
    if (e > 0.5 && e < 9 && F.mask('sand', x, z) < 0.3 && F.mask('rock', x, z) < 0.3 && ctx.free(x, z, 1.3) && noise(x * 0.1, z * 0.1) > 0.45) {
      const r = D(); ctx.add(r < 0.6 ? 'bush' : r < 0.8 ? 'fern' : 'rock', x, z, 0.8 + D() * 0.6, { space: 1.2 });
    }
  }
  // drifts of coastal wildflowers
  const pals = [3, 0, 1, 4, 6, 2];
  for (let i = 0; i < count(3000); i++) {
    const x = 270 + D() * 120, z = -335 + D() * 48;
    if (G.edgeDist(x, z) > 14 || F.mask('grass', x, z) < 0.8 || F.mask('tall', x, z) > 0.02 || G.pathDist(x, z) < 1) continue;
    if (fbm(x * 0.11 + 40, z * 0.11) < 0.53 || !ctx.free(x, z, 0.4)) continue;
    if (Math.hypot(x - 293, z + 302) < 4 || Math.hypot(x - 340, z + 312.8) < 2.5 || Math.hypot(x - 340, z + 318) < 1.5) continue;
    ctx.add('flowers', x, z, 0.9 + D() * 0.6, { tint: pals[Math.floor(noise(x * 0.06, z * 0.06 + 9) * 9) % pals.length] });
  }
  // rocks off the point and along the bay
  for (let i = 0; i < 40; i++) {
    const x = 330 + D() * 130, z = -370 + D() * 110, wd = G.waterDist(x, z);
    if (wd < -4 || wd > 1 || !ctx.free(x, z, 2) || G.edgeDist(x, z) < 6) continue;
    const s = 0.8 + D() * 1.2; ctx.add('boulder', x, z, s, { y: Math.max(F.height(x, z), B.wy - 1) - 0.3, space: 2 });
  }
}
