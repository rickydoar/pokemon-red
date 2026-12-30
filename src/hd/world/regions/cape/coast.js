import * as THREE from 'three';
import { C, FX, HP, TAU, count, gold, enamel, lamp, prism, face, capeMesh } from './kit.js';
import { U } from '../../../shared.js';
import { coneRoof } from '../../../town/parts.js';
import * as P from '../../../town/props.js';
import { fbm, noise, lerp, smooth } from '../../../../core.js';
import { sailboat, trawler, buoy } from './boats.js';
import { C as NC } from '../../../arenas/river/mats.js';
import { gold as gild, lacquer, stone, finial } from '../../../arenas/river/parts.js';

const WHITE = 0xfbf6ec, WOODS = [0xc4925e, 0xb07c4c, 0xd2a470];

/** Brass viewing telescope on a post, looking along +Z. */
export function telescope(K) {
  K.mat(C.iron, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0.28, 0], [0.26, 0.08], [0.1, 0.2], [0.08, 1.15], [0.14, 1.2], [0, 1.25]], 10);
  for (const s of [-1, 1]) K.box(s * 0.17, 1.35, 0, 0.05, 0.3, 0.1, { b: 0.01 });
  K.push(0, 1.45, 0, 0, HP - 0.08);
  gold(K); K.lathe(0, -0.45, 0, [[0, 0], [0.06, 0], [0.06, 0.15], [0.1, 0.18], [0.12, 0.6], [0.15, 0.62], [0.16, 1.0], [0.13, 1.0], [0, 0.95]], 12);
  enamel(K, 0x2f6a8a); K.lathe(0, -0.2, 0, [[0.115, 0], [0.13, 0.3]], 12);
  K.pop();
}

/** Pole carrying a windsock or a pennant. Returns the top point. */
function mast(B, K, x, z, h = 5.5, kind = 'sock') {
  const ok = B.prop(K, x, z, 0, 0.25, (k) => {
    k.mat(0xc8bca6, 'stone'); k.cyl(0, -0.3, 0, 0.32, 0.26, 0.6, 8);
    k.mat(WHITE, 'wood'); k.cyl(0, 0.2, 0, 0.09, 0.06, h, 8);
    k.mat(0xd8443a, 'wood'); for (const y of [1, 2.5]) k.cyl(0, y, 0, 0.095, 0.09, 0.5, 8, { top: false });
    gold(k); k.ball(0, h + 0.28, 0, 0.12, 0.12, 0.12, 8, 5);
    const d = U.uWind.value, l = Math.hypot(d.x, d.y);
    if (kind === 'sock') {
      const o = k.world((d.x / l) * 0.3, h - 0.3, (d.y / l) * 0.3).toArray();
      k.rod([0, h - 0.3, 0], [(d.x / l) * 0.3, h - 0.3, (d.y / l) * 0.3], 0.03, 0.03, 4);
      B.banners.sock(o, 2.4, 0.36);
    } else B.banners.pennant(kind, k.world(0, h - 0.25, 0).toArray(), 2.6, 0.8, 0.4);
  }, 0.15);
  return ok ? [x, B.h(x, z) + h - 1.2, z] : null;
}

/** Local frame helper for a lookout. */
function frame(B, K, x, z, ry, lift = 0.06) {
  const c = Math.cos(ry), s = Math.sin(ry), W = (a, b) => [x + a * c + b * s, z - a * s + b * c];
  const put = (a, b, rot, fn, col = 0.3) => {
    const [px, pz] = W(a, b);
    if (!B.G.clear(px, pz, col)) { B.skipped.push([px, pz]); return; }
    K.push(px, B.h(px, pz) + lift, pz, ry + rot); fn(K); K.pop();
    if (col > 0.5) B.rect(px, pz, 1, 0.35, ry + rot); else B.circ(px, pz, col);
  };
  return { W, put };
}
function reserve(B, W, x, z, r, view = 26) {
  B.take(x, z, r + 0.8);
  for (let d = 6; d <= view; d += 5) B.take(...W(0, d), 4 + d * 0.25);
}
/** Rail along a polyline of world points, skipping stretches that are not clear. */
export function rail(B, K, pts, style) {
  pts.forEach(([px, pz], i) => {
    const y = B.h(px, pz);
    if (style === 'lacquer') {
      const N = B.works.K;
      lacquer(N); N.box(px, y + 0.45, pz, 0.26, 1.8, 0.26, { b: 0.04, skip: 'y' }); finial(N, px, y + 1.35, pz, 0.18, 8);
    } else {
      K.mat(WHITE, 'wood'); K.box(px, y + 0.3, pz, 0.18, 1.7, 0.18, { b: 0.03, ao: 0.3 });
      K.mat(C.teal, 'wood'); K.ball(px, y + 1.2, pz, 0.13, 0.11, 0.13, 8, 4);
    }
    if (!i) return;
    const [qx, qz] = pts[i - 1], qy = B.h(qx, qz), len = Math.hypot(px - qx, pz - qz);
    const seg = (N, h, w, t, o) => N.beam([qx, qy + h, qz], [px, y + h, pz], w, t, o);
    if (style === 'lacquer') {
      const N = B.works.K;
      stone(N, NC.ivory); seg(N, 0.0, 0.5, 0.5, { b: 0.05 });
      lacquer(N); seg(N, 1.05, 0.26, 0.18, { b: 0.05 }); seg(N, 0.68, 0.1, 0.12, { b: 0.02 });
      gild(N); seg(N, 1.17, 0.16, 0.07, { b: 0.02 });
      lacquer(N, NC.redDark); for (const t of [0.33, 0.67]) N.box(lerp(qx, px, t), lerp(qy, y, t) + 0.46, lerp(qz, pz, t), 0.1, 0.44, 0.1, { b: 0 });
    } else {
      K.mat(WHITE, 'wood'); seg(K, 1.0, 0.16, 0.1, { b: 0.02 });
      for (let k = 1; k < 5; k++) { const t = k / 5; K.box(lerp(qx, px, t), lerp(qy, y, t) + 0.5, lerp(qz, pz, t), 0.06, 1.0, 0.06, { b: 0 }); }
    }
    B.rect((px + qx) / 2, (pz + qz) / 2, len / 2, 0.15, Math.atan2(-(pz - qz), px - qx));
  });
}
const arcPts = (W, r, arc, n) => Array.from({ length: n + 1 }, (_, i) => { const a = -arc + (2 * arc * i) / n; return W(Math.sin(a) * r, Math.cos(a) * r); });

/** Round paved terrace following the ground. */
export function terrace(B, K, x, z, r, rings) {
  const up = () => [0, 1, 0];
  const P2 = (a, rr, dy) => { const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr; return [px, B.h(px, pz) + dy, pz]; };
  K.mat(0x8a7c6c, 'stone'); K.grid(24, 3, (u, v) => P2(u * TAU, 0.01 + v * r, 0.04), { n: up });
  for (const [r0, r1, n, cols] of rings) for (let i = 0; i < n; i++) {
    K.mat(K.vary(cols ? cols[i % cols.length] : K.pick([0xdcc8a8, 0xcdb894, 0xe6d6ba]), 0.05), 'stone');
    const gap = 0.025 / r1, a0 = (i / n) * TAU + gap + r0, a1 = ((i + 1) / n) * TAU - gap + r0;
    K.grid(3, 2, (u, v) => P2(lerp(a0, a1, u), lerp(r0 + 0.025, r1 - 0.025, v), 0.08), { n: up, su: 1.2, sv: 1 });
  }
  K.mat(0xb8a68c, 'stone'); K.grid(32, 1, (u, v) => [...P2(u * TAU, r, 0.08 - v * 0.5), 0.8], { n: (p) => [p[0] - x, 0, p[2] - z] });
  B.mow(x, z, r * 0.8, r * 0.8); B.mow(x, z, r * 0.8, r * 0.8, 0.785);
}

/** Stone terrace above the falls. */
function fallsLookout(B, K, x, z, ry) {
  const r = 3.2, { W, put } = frame(B, K, x, z, ry);
  terrace(B, K, x, z, r, [[0.05, 1.0, 10, [0xd9a0a0, 0xeed8cc]], [1.0, 2.3, 12], [2.3, r, 18, [0x5f8f92, 0x7aa0a0]]]);
  rail(B, K, arcPts(W, r, 1.8, 7), 'lacquer');
  put(1.0, r - 0.8, 0.1, telescope);
  put(-1.9, -0.4, 1.0, (k) => P.bench(k, 0xb8402e), 0.6);
  for (const a of [-2.1, 2.1]) { const [px, pz] = W(Math.sin(a) * (r + 0.7), Math.cos(a) * (r + 0.7)); B.leaves.topiary(px, B.h(px, pz) + 0.4, pz, 0.7, { h: 0.6, flowers: [0xff8fb0, 0xfff4f0], pal: 7 }); }
  reserve(B, W, x, z, r, 40);
  return W;
}

/** Compass-rose terrace looking over the bay. */
function compassLookout(B, K, x, z, ry) {
  const r = 3.6, { W, put } = frame(B, K, x, z, ry);
  terrace(B, K, x, z, r, [[0.05, 2.3, 16, [0xe8dcc4, 0xe0d2b8]], [2.3, 2.7, 24, [0x3a8a9a]], [2.7, r, 20]]);
  // inlaid compass rose, north toward -Z
  const pt = (a, d, dy = 0.1) => { const px = x + Math.sin(a) * d, pz = z - Math.cos(a) * d; return [px, B.h(px, pz) + dy, pz]; };
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, L = i % 2 ? 1.4 : 2.2, w = i % 2 ? 0.3 : 0.4, dy = i % 2 ? 0.1 : 0.115;
    for (const s of [-1, 1]) {
      K.mat(i === 0 ? (s > 0 ? 0xd8443a : 0xa8302a) : s > 0 ? 0x2f6a8a : 0x8ab8c8, 'plain');
      K.face([pt(a, 0, dy), pt(a + s * 0.785, w * 1.3, dy), pt(a, L, dy)], [0, 1, 0]);
    }
  }
  gold(K); K.cyl(x, B.h(x, z) + 0.1, z, 0.25, 0.25, 0.04, 12, { b: 0 });
  rail(B, K, arcPts(W, r, 1.7, 8), 'white');
  put(1.2, r - 0.8, 0.15, telescope); put(-1.2, r - 0.8, -0.2, telescope);
  put(-2.7, -0.6, 1.3, (k) => P.bench(k, 0x3f8a9a), 0.6);
  reserve(B, W, x, z, r, 30);
  return W;
}

/** Timber gazebo on the river side. */
function gazebo(B, K, x, z, ry) {
  const r = 3.0, { W, put } = frame(B, K, x, z, ry, 0.1);
  const y = B.h(x, z) + 0.1;
  K.push(x, y, z, ry);
  K.mat(C.woodDark, 'wood'); prism(K, 0, 0, 0, [[r, -0.8, 0.7], [r, -0.06]], { n: 8, ch: 0.02 });
  const n = 16;
  for (let i = 0; i < n; i++) {
    const b = -r + ((i + 0.5) / n) * 2 * r, ab = Math.abs(b) + r / n, w = Math.min(r, r * 1.414 - ab);
    if (w > 0.1) { K.mat(K.vary(K.pick(WOODS), 0.07), 'wood'); K.box(0, -0.04, b, w * 2, 0.08, (2 * r) / n - 0.03, { b: 0.015, skip: 'y' }); }
  }
  const post = (i) => { const a = ((i + 0.5) / 8) * TAU, rr = r * 1.0; return [Math.sin(a) * rr, Math.cos(a) * rr]; };
  for (let i = 0; i < 8; i++) {
    const [a, b] = post(i), [a2, b2] = post(i + 1);
    K.mat(WHITE, 'wood'); K.box(a, 1.5, b, 0.26, 3.4, 0.26, { b: 0.04, ao: 0.25 });
    K.mat(C.teal, 'wood'); K.box(a, 0.5, b, 0.34, 1.1, 0.34, { b: 0.04 }); K.mat(WHITE, 'wood');
    K.beam([a, 3.05, b], [a2, 3.05, b2], 0.18, 0.36, { b: 0.03 });
    for (const [p, q] of [[[a, b], [a2, b2]], [[a2, b2], [a, b]]]) K.beam([p[0], 2.5, p[1]], [lerp(p[0], q[0], 0.25), 3.05, lerp(p[1], q[1], 0.25)], 0.08, 0.1, { b: 0 });
    B.circ(...W(a, b), 0.15);
    if (i === 3) continue; // entrance at the back
    K.mat(0xc08a58, 'wood'); K.beam([a, 0.95, b], [a2, 0.95, b2], 0.14, 0.1, { b: 0.02 });
    K.mat(WHITE, 'wood'); K.beam([a, 0.2, b], [a2, 0.2, b2], 0.08, 0.08, { b: 0 });
    for (let k = 1; k < 7; k++) K.box(lerp(a, a2, k / 7), 0.57, lerp(b, b2, k / 7), 0.06, 0.75, 0.06, { b: 0 });
    B.rect(...W((a + a2) / 2, (b + b2) / 2), Math.hypot(a2 - a, b2 - b) / 2, 0.12, ry + Math.atan2(-(b2 - b), a2 - a));
  }
  coneRoof(K, 0, 3.25, 0, r + 0.9, 2.6, { col: 0x2f8a94, alt: 0x48a4a8, seg: 8, flat: true, a0: TAU / 16, flare: 0.5, tw: 0.6, step: 0.45, under: 0xc89868, ridge: WHITE });
  K.mat(C.iron); K.rod([0, 3.4, 0], [0, 2.9, 0], 0.02, 0.02, 4);
  lamp(K, 0, 2.65, 0, 1.2);
  K.pop();
  B.banners.pennant('f1', [x, y + 6.5, z], 1.8, 0.6, 0.35);
  K.mat(WHITE); K.rod([x, y + 6, z], [x, y + 6.85, z], 0.03, 0.03, 4);
  B.mow(x, z, r * 0.85, r * 0.85, ry); B.mow(x, z, r * 0.85, r * 0.85, ry + 0.785);
  put(0.6, 2.0, 0, telescope);
  put(-2.2, 0, HP, (k) => P.bench(k, 0x3f8a9a), 0.6);
  put(2.2, 0, -HP, (k) => P.bench(k, 0x3f8a9a), 0.6);
  // climbing roses on two posts
  for (const i of [2, 4]) { const [px, pz] = W(...post(i)); for (let k = 0; k < 8; k++) B.leaves.clump(px + Math.sin(k * 2) * 0.12, y + 0.3 + k * 0.4, pz + Math.cos(k * 2) * 0.12, 0.36, [0xff7a9c, 0xfff0e0], { n: 4, nb: 2 }); }
  reserve(B, W, x, z, r + 0.5, 20);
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
        const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
        B.leaves.hedge(a, b, B.h, o);
        B.rect(cx, cz, l / 2 + 0.2, m * 0.9, ang);
        B.mow(cx, cz, l / 2, m, ang, 0.2);
        for (const p of run) B.take(p[0], p[1], m + 0.2);
      }
      run = [];
    };
    for (let k = 0; k <= n; k++) { const p = [lerp(x0, x1, k / n), lerp(z0, z1, k / n)]; if (B.ok(...p, m)) run.push(p); else flush(); }
    flush();
  }
}

/** Clipped topiary on the ground. */
export function topiary(B, x, z, r = 0.6, o = {}) {
  if (!B.ok(x, z, r * 0.7)) { B.skipped.push([x, z]); return; }
  const y = B.h(x, z);
  B.leaves.topiary(x, o.cone ? y : y + r * 0.7, z, r, o);
  B.circ(x, z, r * 0.75); B.take(x, z, r);
}

export function steppingStones(B, K, pts) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.0));
    for (let k = 0; k < n; k++) {
      const x = lerp(x0, x1, k / n) + K.rnd(-0.12, 0.12), z = lerp(z0, z1, k / n) + K.rnd(-0.12, 0.12);
      if (B.G.pathDist(x, z) < 0.2) continue;
      K.mat(K.vary(0xd8c8ac, 0.08), 'stone'); K.push(x, B.h(x, z), z, K.R() * 3, 0, 0, [1.15, 1, 0.9]);
      K.lathe(0, -0.1, 0, [[0.42, 0, 0.8], [0.42, 0.13], [0.36, 0.17], [0, 0.17]], 7); K.pop();
      B.mow(x, z, 0.35, 0.35, 0, 0.1); B.take(x, z, 0.5);
    }
  }
}

/** Small wind pump whose wheel turns in the sea breeze. */
function windPump(B, K, x, z) {
  const d = U.uWind.value, ry = Math.atan2(-d.x, -d.y), H = 6.5;
  const ok = B.prop(K, x, z, ry, 1.0, (k) => {
    k.mat(WHITE, 'wood');
    const L = (i, t) => { const a = (i / 4) * TAU + 0.785, r = lerp(1.1, 0.25, t); return [Math.cos(a) * r, t * H - 0.3, Math.sin(a) * r]; };
    for (let i = 0; i < 4; i++) {
      k.beam(L(i, 0), L(i, 1), 0.12, 0.12, { b: 0.02 });
      for (let j = 0; j < 4; j++) { const t0 = 0.08 + j * 0.22, t1 = t0 + 0.22; k.beam(L(i, t1), L(i + 1, t1), 0.07, 0.07, { b: 0 }); k.beam(L(i, t0), L(i + 1, t1), 0.05, 0.05, { b: 0 }); }
    }
    k.mat(0x9a6a44, 'wood'); k.box(0, H - 0.9, 0, 1.3, 0.1, 1.3, { b: 0.02 });
    enamel(k, 0xd8443a); k.box(0, H, 0, 0.4, 0.4, 0.8, { b: 0.08 });
    k.mat(C.iron); k.rod([0, H, -0.3], [0, H, -1.8], 0.04, 0.04, 4); k.rod([0, 0, 0], [0, H, 0], 0.04, 0.04, 4);
    k.push(0, H, -1.9, HP); enamel(k, 0xd8443a); k.extrude([[-0.6, 0], [0.6, -0.5], [0.6, 0.5]], -0.03, 0.03, { b: 0 }); k.pop();
    // trough
    k.mat(0xa8744a, 'wood'); k.box(1.9, 0.25, 0, 0.8, 0.6, 1.8, { b: 0.04 });
    enamel(k, 0x4aa0d0); k.box(1.9, 0.55, 0, 0.6, 0.03, 1.6, { b: 0 });
  }, 1.0);
  if (!ok) return;
  const c = Math.cos(ry), s = Math.sin(ry);
  B.rect(x + 1.9 * c, z - 1.9 * s, 0.4, 0.9, ry); B.take(x + 1.9 * c, z - 1.9 * s, 1);
  const k = B.kit();
  enamel(k, 0xd8443a); k.ball(0, 0, 0.05, 0.2, 0.2, 0.25, 8, 5);
  k.mat(C.iron); k.torus(0, 0, 0, 1.1, 0.03, 20, 3);
  for (let i = 0; i < 12; i++) { k.push(0, 0, 0, 0, 0, (i / 12) * TAU); k.mat(i % 3 ? WHITE : 0xd8443a, 'plain'); k.rbox(0, 1.05, 0, 0.34, 1.2, 0.03, 0, 0.5, 0, { b: 0 }); k.pop(); }
  const g = new THREE.Group(), m = capeMesh(k);
  g.position.set(x + 0.55 * s, B.h(x, z) + H, z + 0.55 * c); g.rotation.y = ry; g.add(m);
  B.object(g, 200, new THREE.Sphere(g.position.clone(), 2));
  B.anim((dt, t) => { m.rotation.z = t * 2.2 + Math.sin(t * 0.3) * 2; });
}

// point beside the Route 25 path; positive off is north
function along(G, d, off) {
  const p = G.ZONE.route25.pts;
  for (let i = 0; i < p.length - 1; i++) {
    const dx = p[i + 1][0] - p[i][0], dz = p[i + 1][1] - p[i][1], l = Math.hypot(dx, dz);
    if (d <= l || i === p.length - 2) { const t = d / l; return [p[i][0] + dx * t + (dz / l) * off, p[i][1] + dz * t - (dx / l) * off]; }
    d -= l;
  }
}

export function buildCoast(B, fleet) {
  const { G } = B;
  fleet.cruise(446, -318, 8, 6, 1.6, 0.5, (k, w) => sailboat(k, w, 0xe85a44, 0x2c5c9a), 1.1);
  fleet.cruise(398, -272, 11, 8, -1.5, 2.5, (k, w) => sailboat(k, w, 0xf2b83a, 0x2a8a8a), 1.15);
  fleet.moor(356, -345, 1.9, (k) => trawler(k, 0x3a8ac0), { r: 5, amp: 0.07 });
  fleet.moor(455, -268, -0.6, (k, w) => sailboat(k, w, 0x4aa86a, 0xb8402e), { r: 6, s: 1.4, amp: 0.08 });
  fleet.moor(372, -342, 0.9, (k, w) => sailboat(k, w, 0x3f8ad0, 0x2c5c9a), { r: 5, s: 0.8, amp: 0.07 });
  for (const [x, z, c] of [[388, -312, 0xe8503a], [384, -284, 0xf2b83a], [346, -340, 0xe8503a]]) fleet.moor(x, z, 0, (k) => buoy(k, c), { amp: 0.1, r: 1 });

  B.chunk((K) => {
    // ---- lookouts ----
    const L1 = fallsLookout(B, K, 283, -304, face(283, -304, 214, -272));
    mast(B, K, ...L1(-4.6, -0.5), 5.5, 'f3');
    const L2 = compassLookout(B, K, 329, -320, face(329, -320, 372, -346));
    const m2 = mast(B, K, ...L2(-5, -0.5), 6);
    const m3 = mast(B, K, ...L2(5, -1), 6, 'f2');
    if (m2 && m3) B.banners.bunting(m2, m3, 0.9, 16);
    const L3 = gazebo(B, K, 318, -299.5, face(318, -299.5, 340, -262));
    mast(B, K, ...L3(5, -0.5), 5, 'f1');

    steppingStones(B, K, [[288.5, -306], [285.5, -305]]);
    steppingStones(B, K, [[327.5, -313.5], [328, -316.8]]);
    steppingStones(B, K, [[316, -305.5], L3(0, -3.4)]);

    // ---- hedges, a nod to the old Route 25 maze ----
    const off = 4.8, fl = [0xfff4e0, 0xffd23a], pk = [0xff8ab0, 0xfff4e0], bl = [0x8ab0ff, 0xfff4e0];
    const A = (d, o) => along(G, d, o);
    hedge(B, [A(8, -off), A(19, -off), A(19, -off - 3.5)], { flowers: fl });
    hedge(B, [A(28, -off - 3), A(28, -off), A(29.1, -off), A(34, -off)], { flowers: fl });
    hedge(B, [A(7, off), A(13.5, off), A(13.5, off + 3)], { flowers: pk });
    hedge(B, [A(31.5, off + 4), A(31.5, off), A(34.5, off)], { flowers: bl, h: 1.1 });
    hedge(B, [A(40.5, off), A(44, off)], { flowers: bl, h: 1.1 });
    hedge(B, [[303, -297], [310, -299.5]], { h: 1.0, flowers: pk });
    hedge(B, [[296, -314], [302, -317]], { h: 1.1, flowers: fl });
    for (const [d, o] of [[20.2, -off], [5.8, off]]) topiary(B, ...A(d, o), 0.6, { cone: true, h: 2.0 });

    // ---- path furniture ----
    const lant = (d, o) => { const [x, z] = A(d, o), [tx, tz] = A(d, 0); B.prop(K, x, z, face(x, z, tx, tz) - HP, 0.25, (k) => P.routeLantern(k), 0.2); };
    lant(21.5, -3.9); lant(15.5, 3.9); lant(29.5, 3.9); lant(48.5, -3.9);
    picnic(B, K, 309, -295.5, 0.5);
    const pump = [[341, -325.5], [314, -325], [306, -323], [356, -326]].find(([x, z]) => B.ok(x, z, 1.0));
    if (pump) { windPump(B, K, ...pump); B.take(...pump, 5); }
    B.prop(K, 335.5, -316.5, 0, 0.2, (k) => { k.mat(0x9a6a44, 'wood'); k.cyl(0, -0.2, 0, 0.06, 0.05, 1.3, 5); B.banners.kite('kite2', k.world(0, 1.1, 0).toArray(), 18, 13, 1.9, -4); }, 0.1);
  }, { far: 200, reflect: false });

  const [sx, sz] = [297.5, -310.5];
  if (B.ok(sx, sz, 0.4)) {
    B.ctx.site.chunk(sx, B.h(sx, sz), sz, 0, (c) => P.signpost(c, [["BILL'S HOUSE", 0.3], ['NUGGET BRIDGE', -2.2]]), 200);
    B.circ(sx, sz, 0.2); B.take(sx, sz, 1.2);
  } else B.skipped.push([sx, sz]);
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
    // kite tethered to a stake
    k.mat(0x9a6a44, 'wood'); k.cyl(-1.6, -0.2, -1.2, 0.05, 0.04, 1.0, 5);
    B.banners.kite('kite', k.world(-1.6, 0.8, -1.2).toArray(), 16, 11, 1.8);
  }, 0);
}

/** Trees, shrubs and meadow flowers. */
export function buildWilds(B) {
  const { ctx, G, F, D, R } = B;
  const slope = (x, z) => Math.hypot(F.height(x + 1.5, z) - F.height(x - 1.5, z), F.height(x, z + 1.5) - F.height(x, z - 1.5)) / 3;
  const feeder = (x, z) => x < 222 && Math.abs(z + 272) < 13;

  // hand-placed trees inside the corridor (deterministic colliders)
  for (const [k, x, z, s] of [['blossom', 285.5, -312, 1.0], ['birch', 304, -293.5, 0.9], ['blossom', 325.5, -302.5, 0.85]]) {
    if (B.ok(x, z, 0.8)) ctx.add(k, x, z, s, { solid: 0.5, space: 2.5, r: R() * 6.28 }); else B.skipped.push([x, z]);
  }
  // woodland on the hills; the cape itself stays open to the breeze
  for (let i = 0; i < 5200; i++) {
    const x = 184 + D() * 284, z = -408 + D() * 160;
    if (!ctx.owns(x, z)) continue;
    const e = G.edgeDist(x, z); if (e < 3) continue;
    const h = F.height(x, z); if (h < 0.3 || h > 48 || feeder(x, z)) continue;
    const wd = G.waterDist(x, z); if (wd < 5) continue;
    const open = smooth(300, 335, x) * smooth(-372, -362, z);
    if (D() < open * 0.93) continue;
    if (fbm(x * 0.04, z * 0.04) < 0.38 + (e > 60 ? 0.05 : 0)) continue;
    if (slope(x, z) > 0.75 || !ctx.free(x, z, e > 50 ? 4.5 : 3.2)) continue;
    const r = D();
    const kind = z > -325 && x < 290 && h < 22 && r < 0.55 ? 'blossom' : h > 16 ? (r < 0.6 ? 'pine' : 'tree') : r < 0.12 ? 'blossom' : r < 0.24 ? 'birch' : r < 0.38 ? 'pine' : 'tree';
    ctx.add(kind, x, z, 0.9 + D() * 0.7, { space: e > 50 ? 3.4 : 2.6 });
  }
  // a few wind-shaped trees on the point
  for (const [k, x, z, s] of [['pine', 376, -322, 0.9], ['tree', 372, -296, 0.85], ['pine', 344, -328, 1.0], ['birch', 306, -324, 1.1]]) if (ctx.free(x, z, 2) && F.height(x, z) > 0) ctx.add(k, x, z, s, { space: 3 });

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
  const pals = [3, 0, 1, 4, 6, 2, 7];
  for (let i = 0, made = 0; i < 600 && made < 28; i++) {
    const cx = 276 + D() * 100, cz = -330 + D() * 40;
    if (G.edgeDist(cx, cz) > 10 || F.mask('grass', cx, cz) < 0.8 || G.pathDist(cx, cz) < 1.5 || !ctx.free(cx, cz, 0.5)) continue;
    made++;
    const tint = pals[made % pals.length], rad = 1.5 + D() * 2.5, n = count(5 + rad * 3);
    for (let k = 0; k < n; k++) {
      const a = D() * TAU, d = Math.sqrt(D()) * rad, x = cx + Math.cos(a) * d * 1.3, z = cz + Math.sin(a) * d;
      if (F.mask('grass', x, z) < 0.8 || F.mask('tall', x, z) > 0.02 || G.pathDist(x, z) < 0.8 || !ctx.free(x, z, 0.3)) continue;
      if (Math.hypot(x - 293, z + 302) < 4 || Math.hypot(x - 340, z + 312.8) < 2.5 || Math.hypot(x - 340, z + 318) < 1.5) continue;
      ctx.add('flowers', x, z, 0.8 + D() * 0.5, { tint: D() < 0.8 ? tint : 0 });
    }
  }
  // rocks off the point and along the bay
  for (let i = 0; i < 40; i++) {
    const x = 330 + D() * 130, z = -370 + D() * 110, wd = G.waterDist(x, z);
    if (wd < -4 || wd > 1 || !ctx.free(x, z, 2) || G.edgeDist(x, z) < 6) continue;
    const s = 0.8 + D() * 1.2; ctx.add('boulder', x, z, s, { y: Math.max(F.height(x, z), B.wy - 1) - 0.3, space: 2 });
  }
}
