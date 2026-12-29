import * as THREE from 'three';
import { C, FX, HP, TAU, seg, gold, glow, curve, sag, lamp, capeMesh } from './kit.js';
import { sailMat, motionDepth } from './mat.js';
import { wake } from './fx.js';
import { barrel, crate, flag } from '../../../town/props.js';

// Boats for the river and the bay. Hulls run along local Z with the bow at +Z.

function hull(K, len, beam, depth, o) {
  const tr = o.transom ?? 0.55, nu = seg(12, 8);
  const sheer = (t) => depth * 0.55 + depth * (o.sheer ?? 0.35) * (2 * t - 1) ** 2 + (t > 0.5 ? depth * (o.prow ?? 0.25) * (t - 0.5) * 2 : 0);
  const half = (t) => (beam / 2) * Math.max(0.01, t < 0.45 ? tr + (1 - tr) * Math.sin((t / 0.45) * HP) : Math.cos(((t - 0.45) / 0.55) * HP) ** 0.8);
  const keel = (t) => -depth * 0.45 + (t > 0.7 ? ((t - 0.7) / 0.3) ** 2 * depth * 0.5 : 0) + (t < 0.15 ? (1 - t / 0.15) * depth * 0.15 : 0);
  const P = (t, v, s, inset = 0) => { const a = v * HP, w = half(t) * Math.sin(a) ** 0.7, k = keel(t); return [s * Math.max(0, w - inset), k + (sheer(t) - k) * (1 - Math.cos(a) ** 1.2) + inset * (1 - v), (t - 0.5) * len]; };
  const rs = o.rs || 1;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      K.mat([o.bottom, o.hull, o.band || o.hull, o.top][i], 'wood', FX.gloss);
      K.grid(nu, 1, (u, v) => [...P(u, (i + v) / 4, s, -0.02 * (1 - v)), 0.78 + v * 0.27], { flip: s > 0, su: len, sv: 0.3 });
    }
    if (!o.deck) { K.mat(o.inner ?? 0xc89a68, 'planks'); K.grid(nu, 3, (u, v) => [...P(u, v, s, 0.05), 0.6 + v * 0.4], { flip: s < 0, su: len, sv: 1 }); }
    if (o.gild) gold(K); else K.mat(o.rail ?? 0x9a6440, 'wood');
    K.tube(Array.from({ length: nu + 1 }, (_, i) => P(i / nu, 1, s, 0.02)), 0.05 * rs, 5);
  }
  const tp = []; for (let i = 4; i >= 0; i--) tp.push(P(0, i / 4, -1)); for (let i = 1; i <= 4; i++) tp.push(P(0, i / 4, 1));
  K.mat(o.hull, 'wood'); K.extrude(tp.map((p) => [p[0], p[1]]), -len / 2 - 0.03, -len / 2 + 0.05, { b: 0.01 });
  if (o.gild) gold(K); else K.mat(o.rail ?? 0x9a6440, 'wood');
  K.rod(P(0, 1, -1), P(0, 1, 1), 0.05 * rs, 0.05 * rs, 5);
  const stem = []; for (let i = 0; i <= 5; i++) { const t = 0.7 + i * 0.06; stem.push([0, keel(t), (t - 0.5) * len]); } stem.push([0, sheer(1) + 0.1, len / 2 + 0.05]);
  K.tube(stem, 0.05 * rs, 5, { cap: true });
  if (o.deck) { K.mat(0xd8a870, 'planks'); K.grid(nu, 2, (u, v) => [(v * 2 - 1) * Math.max(0, half(u) - 0.03), sheer(u) - 0.12 + Math.sin(v * Math.PI) * 0.06, (u - 0.5) * len], { flip: true, su: len, sv: beam }); }
  return { P, half, sheer, keel, len };
}

export function rowboat(K, top = 0x2f8a8a, body = 0xf6efe0) {
  const len = 3.8, H = hull(K, len, 1.5, 0.7, { hull: body, top, bottom: 0xc8503a, inner: 0xd0a070 });
  K.mat(0xb88858, 'planks'); K.box(0, -0.12, -0.2, 0.8, 0.04, 2.4, { b: 0, grain: 2 });
  K.mat(0xc08a58, 'wood');
  for (const t of [0.12, 0.45, 0.72]) K.box(0, H.sheer(t) - 0.2, (t - 0.5) * len, H.half(t) * 1.9, 0.05, t < 0.2 ? 0.5 : 0.3, { b: 0.015 });
  for (const s of [-1, 1]) {
    K.mat(0xe0b888, 'wood'); K.rod([s * 0.3, 0.32, -1.2], [s * 0.15, 0.36, 1.0], 0.025, 0.025, 5);
    K.mat(top, 'wood'); K.rbox(s * 0.31, 0.32, -1.35, 0.16, 0.03, 0.6, 0, -s * 0.07, 0, { b: 0 });
  }
}

/** Pleasure barge with a striped canopy and lanterns. */
export function barge(K, W, col = 0xd8483a, body = 0x2f62b8) {
  const len = 7, H = hull(K, len, 2.3, 1.0, { hull: body, band: 0xfbf3e2, top: body, bottom: 0x8a3a30, inner: 0xd8b088, gild: true, rs: 1.3, transom: 0.3, sheer: 0.6, prow: 0.6 });
  K.mat(0xc89868, 'planks'); K.box(0, 0.05, 0, 1.7, 0.06, 4.6, { b: 0 });
  for (const z of [-1.6, 0, 1.6]) { K.mat(0xfff0d8, 'wood'); K.box(0, 0.4, z, 1.9, 0.08, 0.5, { b: 0.02 }); K.mat(col, 'cloth'); K.box(0, 0.5, z, 1.5, 0.12, 0.42, { b: 0.05 }); }
  for (const x of [-0.9, 0.9]) for (const z of [-2, 0, 2]) { gold(K); K.rod([x, 0.3, z], [x, 2.35, z], 0.04, 0.04, 5); }
  W.mat(col, 'cloth', FX.cloth); W.phase = W.R(); W.swayFn = (x) => Math.max(0, Math.abs(x) - 0.9) * 0.3;
  W.cells(8, 8, (u, v) => { const x = (u - 0.5) * 2.5; return [x, 2.3 + 0.5 * Math.cos((x / 1.25) * HP), (v - 0.5) * 4.6]; }, (i, j) => (j % 2 ? 0xfff4e0 : col));
  for (const s of [-1, 1]) W.cells(8, 1, (u, v) => [s * 1.25, 2.3 - v * (0.22 + 0.06 * Math.sin(u * 25)), (u - 0.5) * 4.6], (i) => (i % 2 ? 0xfff4e0 : col));
  W.swayFn = null;
  gold(K); K.tube(curve([[0, H.sheer(1) - 0.1, len / 2], [0, H.sheer(1) + 0.7, len / 2 + 0.4], [0, H.sheer(1) + 1.1, len / 2 + 0.2], [0, H.sheer(1) + 1.05, len / 2 - 0.15]], 8), (t) => 0.1 - t * 0.05, 6);
  lamp(K, 0, H.sheer(1) + 0.7, len / 2 - 0.15, 1.1, { lite: true });
  lamp(K, 0, 2.0, 0, 1.0, { lite: true });
}

/** Small fishing boat with a wheelhouse. */
export function trawler(K, body = 0x3a8ac0) {
  const len = 6.5, H = hull(K, len, 2.5, 1.3, { hull: body, band: 0xfbf6ec, top: body, bottom: 0xc8452f, deck: true, rs: 1.4, transom: 0.75, sheer: 0.25 });
  const dy = H.sheer(0.5) - 0.1;
  K.mat(0xfff6e6, 'wood'); K.box(0, dy + 0.8, 0.5, 1.5, 1.7, 1.7, { b: 0.08 });
  K.mat(0xe8503a, 'wood', FX.gloss); K.box(0, dy + 1.72, 0.45, 1.8, 0.16, 2.1, { b: 0.06 });
  K.mat(0x2a4a6a, 'plain', FX.gloss); K.box(0, dy + 1.2, 0.5, 1.54, 0.5, 1.2, { b: 0.02 }); K.box(0, dy + 1.2, 0.5, 1.1, 0.5, 1.74, { b: 0.02 });
  K.mat(0xc89058, 'wood'); K.cyl(0, dy, -0.8, 0.09, 0.06, 4.6, 8); K.rod([0, dy + 1.4, -0.8], [0, dy + 3.0, -2.8], 0.05, 0.04, 6);
  K.mat(0xeee4cc, 'rope'); K.tube([[0, dy + 4.4, -0.8], [0, dy + 0.3, 3.0]], 0.02, 3); K.tube([[0, dy + 4.4, -0.8], [0, dy + 3.0, -2.8], [0, dy + 0.6, -2.8]], 0.02, 3);
  glow(K); K.ball(0, dy + 4.7, -0.8, 0.12, 0.14, 0.12, 6, 4);
  K.mat(0x5a9a8a, 'thatch'); K.ball(0.3, dy + 0.2, -2.2, 0.6, 0.3, 0.6, 8, 4, { wob: 0.2 });
  for (let i = 0; i < 4; i++) { K.mat(i % 2 ? 0xf2b83a : 0xe8603a, 'plain', FX.gloss); K.ball(0.1 + (i % 2) * 0.4, dy + 0.5, -2.4 + (i >> 1) * 0.4, 0.12, 0.12, 0.12, 6, 4); }
  K.push(-0.5, dy + 0.05, -1.5, 0.3); crate(K, 0.55); K.pop();
}

export function sailboat(K, W, stripe = 0xe85a44, body = 0x2c5c9a) {
  const len = 7, beam = 2.5, H = hull(K, len, beam, 1.3, { hull: 0xfbf6ec, top: body, band: 0xfbf6ec, bottom: 0xc8452f, deck: true, rail: 0xa8703f, rs: 1.5, transom: 0.7, sheer: 0.25 });
  const dy = H.sheer(0.5) - 0.1;
  K.mat(0xfff6e6, 'wood'); K.box(0, dy + 0.3, -0.1, 1.5, 0.7, 2.2, { b: 0.1 });
  K.mat(0xb07a48, 'wood'); K.box(0, dy + 0.7, -0.1, 1.7, 0.12, 2.4, { b: 0.05 });
  K.mat(0x2a4a6a, 'plain', FX.gloss); for (const z of [-0.6, 0.3]) K.box(0, dy + 0.38, z, 1.54, 0.22, 0.5, { b: 0 });
  const mz = 0.8, top = 9.2;
  K.mat(0xc89058, 'wood'); K.cyl(0, dy, mz, 0.12, 0.06, top - dy, 8);
  K.rod([0, 2.3, mz], [0.4, 2.3, -2.8], 0.07, 0.06, 6);
  K.rod([0, H.sheer(1) - 0.1, 3.1], [0, H.sheer(1) + 0.15, 4.5], 0.08, 0.05, 6);
  K.mat(0xeee4cc, 'rope');
  K.tube([[0, top - 0.6, mz], [0, H.sheer(1) + 0.15, 4.4]], 0.02, 3); K.tube([[0, top - 0.2, mz], [0, H.sheer(0), -3.45]], 0.02, 3);
  for (const s of [-1, 1]) K.tube([[0, top - 2, mz], [s * 1.15, H.sheer(0.55), 0.3]], 0.02, 3);
  const sail = (A, Bp, Cp, belly, col) => {
    W.mat(0xfff6e4, 'cloth', FX.cloth); W.phase = W.R(); W.sway = 0.05;
    W.cells(5, 10, (u, v) => {
      const vv = v * 0.98, p = A.map((a, i) => { const l = a + (Cp[i] - a) * vv, r = Bp[i] + (Cp[i] - Bp[i]) * vv; return l + (r - l) * u; });
      p[0] += belly * Math.sin(u * Math.PI) * Math.sin(Math.min(1, vv * 1.1 + 0.1) * Math.PI);
      return [...p, 0.92 + 0.1 * Math.sin(u * 3)];
    }, (i, j) => col(j));
    W.sway = 0;
  };
  sail([0, 2.45, mz - 0.15], [0.45, 2.45, -2.7], [0, top - 0.4, mz - 0.12], 0.5, (j) => (j === 3 || j === 4 || j === 7 ? stripe : 0xfff6e4));
  sail([0, H.sheer(1) + 0.55, 4.2], [0.6, 2.1, 1.3], [0, top - 1.2, mz + 0.45], 0.4, (j) => (j < 2 ? body : 0xfff6e4));
  W.push(0, top + 0.1, mz, HP); flag(W, 1.2, 0.36, 0xf6c445, { pennant: true, amp: 0.25 }); W.pop();
}

export function buoy(K, c = 0xe8503a) {
  K.mat(c, 'plain', FX.gloss); K.lathe(0, -0.3, 0, [[0.3, 0], [0.5, 0.3], [0.45, 0.65]], 10);
  K.col(0xfff6ea); K.lathe(0, 0.35, 0, [[0.45, 0], [0.28, 0.35]], 10);
  K.col(c); K.lathe(0, 0.7, 0, [[0.28, 0], [0.08, 0.35], [0.06, 0.9]], 8);
  glow(K); K.ball(0, 1.7, 0, 0.12, 0.14, 0.12, 6, 4);
}

/** Floating paper lantern on a little raft. */
export function floatLamp(K) {
  K.mat(0x4a8a4a, 'leaf'); K.cyl(0, -0.02, 0, 0.42, 0.42, 0.08, 8, { b: 0 });
  glow(K, 0xff9a38); K.lathe(0, 0.07, 0, [[0.16, 0, 0.8], [0.22, 0.25, 1.1], [0.17, 0.45, 0.9]], 8);
  K.mat(0xc8402e); K.lathe(0, 0.5, 0, [[0.2, 0], [0.2, 0.05], [0, 0.14]], 8);
}

/** Collects moored craft into one bobbing batch. */
export function makeFleet(B) {
  const K = B.kit(), W = B.kit();
  return {
    moor(x, z, ry, fn, { s = 1, amp = 0.05, lift = 0.05, r = 3 } = {}) {
      const y = B.wy + lift;
      K.float(x, y, z, amp, () => W.float(x, y, z, amp, () => {
        K.push(x, y, z, ry, 0, 0, s); W.push(x, y, z, ry, 0, 0, s); fn(K, W); K.pop(); W.pop();
      }));
      B.take(x, z, r);
    },
    /** A boat that sails a slow ellipse. */
    cruise(cx, cz, rx, rz, speed, phase, fn, s = 1) {
      // hull and sails share one double-sided mesh
      const k = B.kit(); fn(k, k);
      const g = new THREE.Group(), hullG = capeMesh(k, { mat: sailMat() });
      hullG.customDepthMaterial = motionDepth(); hullG.rotation.order = 'YXZ';
      const wk = wake(12, 1.3); wk.position.y = -0.04; g.add(hullG, wk); g.scale.setScalar(s);
      const dir = Math.sign(speed), om = speed / ((rx + rz) / 2);
      B.anim((dt, t) => {
        const a = phase + t * om;
        g.position.set(cx + Math.cos(a) * rx, B.wy + 0.1, cz + Math.sin(a) * rz);
        g.rotation.y = Math.atan2(-Math.sin(a) * rx * dir, Math.cos(a) * rz * dir);
        hullG.position.y = Math.sin(t * 0.9 + phase) * 0.08;
        hullG.rotation.set(Math.sin(t * 0.7 + phase) * 0.02, 0, 0.06 * dir + Math.sin(t) * 0.03);
      });
      B.object(g, 450, new THREE.Sphere(new THREE.Vector3(cx, 0, cz), Math.max(rx, rz)));
      for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; B.take(cx + Math.cos(a) * rx, cz + Math.sin(a) * rz, 5); }
    },
    finish() {
      B.add(K, { far: 320 });
      const m = B.add(W, { mat: sailMat(), far: 320 }); if (m) m.customDepthMaterial = motionDepth();
    },
  };
}

// ---------- piers ----------
export function piling(K, x, z, y0, y1, r, wy) {
  K.mat(K.vary(0x8a6040, 0.08), 'wood');
  const wet = Math.min(y1 - 0.2, Math.max(y0 + 0.1, wy + 0.35));
  K.lathe(x, 0, z, [[r * 1.05, y0, 0.45], [r, wet - 0.15, 0.6], [r, wet + 0.1, 0.95], [r * 0.97, y1 - 0.05, 1.05], [r * 0.8, y1, 1.2], [0, y1, 1.25]], 8);
}

/** Decorative jetty running along local +Z from (x,z). */
export function jetty(B, K, x, z, ry, len, y = 0.15) {
  const c = Math.cos(ry), s = Math.sin(ry), wx = (a, b) => x + a * c + b * s, wz = (a, b) => z - a * s + b * c;
  const hw = 1.2, n = Math.round(len / 0.4);
  K.push(x, y, z, ry);
  for (let i = 0; i < n; i++) { K.mat(K.vary(K.pick([0xc4925e, 0xb07c4c, 0xd2a470]), 0.08), 'wood'); K.box(K.rnd(-0.03, 0.03), -0.06, (i + 0.5) * (len / n), hw * 2 + K.rnd(0, 0.1), 0.12, len / n - 0.03, { b: 0.02, skip: 'y' }); }
  K.mat(C.woodDark, 'wood'); for (const a of [-1, 1]) K.box(a, -0.25, len / 2, 0.18, 0.26, len, { grain: 2, b: 0 });
  const bays = Math.round(len / 3);
  for (let i = 0; i <= bays; i++) for (const sd of [-1, 1]) {
    const a = sd * (hw + 0.1), b = (i / bays) * len, end = i === bays, g = B.h(wx(a, b), wz(a, b)) - y;
    piling(K, a, b, Math.min(-1, g - 0.5), end ? 2.3 : 0.9, end ? 0.18 : 0.14, B.wy - y);
    if (end) { K.mat(C.iron); K.tube(curve([[a, 2.1, b], [a - sd * 0.3, 2.5, b], [a - sd * 0.55, 2.4, b]], 5), 0.03, 4); lamp(K, a - sd * 0.55, 2.05, b, 1.1, { lite: true }); }
    if (i < bays && sd < 0) { K.mat(0xdcc08a, 'rope'); K.tube(sag([a, 0.8, b], [a, 0.8, b + len / bays], 0.3, 6), 0.035, 4); }
  }
  K.push(-0.6, 0, len - 1.2); barrel(K, 0.9); K.pop();
  K.push(-0.5, 0, len - 2.2, 0.3); crate(K, 0.7); K.pop();
  K.pop();
  for (let b = 0; b <= len; b += 3) B.take(wx(0, b), wz(0, b), 2.5);
  return (a, b) => [wx(a, b), wz(a, b)];
}
