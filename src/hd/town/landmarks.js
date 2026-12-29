import * as THREE from 'three';
import { Kit, FX, chamferRect, archPts, sag, curve } from './kit.js';
import { mesh, clothMat } from './mat.js';
import { PAL, FLOWERS, bush, tuft, flower, leaf, stone, windowUnit, roundWindow, archWindow, gableRoof, gableFill, tiles, lantern } from './parts.js';
import { rotor } from './buildings.js';
import { barrel, crate, bunting, flag, lowWall, hayBale } from './props.js';

const HP = Math.PI / 2;

function piling(K, x, z, y0, y1, r, wy, col = 0x8a6040) {
  K.mat(K.vary(col, 0.08), 'wood');
  const wet = Math.min(y1 - 0.2, Math.max(y0 + 0.1, wy + 0.35));
  K.lathe(x, 0, z, [[r * 1.05, y0, 0.45], [r, wet - 0.15, 0.6], [r, wet + 0.1, 0.95], [r * 0.97, y1 - 0.05, 1.05], [r * 0.85, y1, 1.1]], 10);
  K.mat(0xd8b080, 'endgrain'); K.uo = K.vo = 0.5; K.us = 0.5 / r;
  const c = K.v(x, y1 + 0.005, z, 0, 1, 0, 0, 0), ids = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.2832; ids.push(K.v(x + Math.cos(a) * r * 0.85, y1 + 0.005, z + Math.sin(a) * r * 0.85, 0, 1, 0, Math.cos(a) * r, Math.sin(a) * r)); }
  for (let i = 0; i < 10; i++) K.otri(c, ids[i], ids[(i + 1) % 10]);
}
function ropeWrap(K, x, y, z, r, n = 3) { K.mat(PAL.rope, 'rope'); for (let i = 0; i < n; i++) K.lathe(x, y + i * 0.06, z, [[r, 0, 0.7], [r + 0.035, 0.03], [r, 0.06, 0.7]], 10); }
function ropeCoil(K, x, y, z) { K.mat(PAL.rope, 'rope'); const p = []; for (let i = 0; i <= 48; i++) { const t = i / 48, a = t * 6.283 * 4, r = 0.32 - t * 0.18; p.push([x + Math.cos(a) * r, y + 0.035 + t * 0.05, z + Math.sin(a) * r]); } K.tube(p, 0.035, 5); }
function lifeRing(K, x, y, z, r = 0.32) {
  for (let i = 0; i < 8; i++) { K.mat(i % 2 ? 0xfff6ea : 0xe8452e, 'plain', FX.gloss); K.push(x, y, z, 0, 0, (i * Math.PI) / 4); K.torus(0, 0, 0, r, r * 0.3, 4, 8, Math.PI / 4); K.pop(); }
}

// ---------------- boats ----------------
/** Clinker hull along Z, bow at +Z. */
function hull(K, len, beam, depth, o) {
  const sheer = (t) => depth * 0.55 + depth * (o.sheer ?? 0.35) * (2 * t - 1) ** 2 + (t > 0.5 ? depth * 0.25 * (t - 0.5) * 2 : 0);
  const half = (t) => { const s = t < 0.45 ? (o.transom ?? 0.6) + (1 - (o.transom ?? 0.6)) * Math.sin((t / 0.45) * HP) : Math.cos(((t - 0.45) / 0.55) * HP) ** 0.8; return (beam / 2) * Math.max(0.01, s); };
  const keel = (t) => -depth * 0.45 + (t > 0.7 ? ((t - 0.7) / 0.3) ** 2 * depth * 0.5 : 0) + (t < 0.15 ? (1 - t / 0.15) * depth * 0.15 : 0);
  const P = (t, v, s, inset = 0) => { const a = v * HP, w = half(t) * Math.sin(a) ** 0.7, k = keel(t), y = k + (sheer(t) - k) * (1 - Math.cos(a) ** 1.2); return [s * Math.max(0, w - inset), y + inset * (1 - v), (t - 0.5) * len]; };
  const strakes = 5;
  for (const s of [-1, 1]) {
    for (let i = 0; i < strakes; i++) {
      const col = i === strakes - 1 ? o.top : i === 0 ? o.bottom : i === strakes - 2 && o.band ? o.band : o.hull;
      K.mat(col, 'wood', o.gloss ? FX.gloss : 0);
      K.grid(14, 2, (u, v) => { const vv = (i + v) / strakes, p = P(u, vv, s, -0.02 * (1 - v)); return [...p, 0.75 + v * 0.3]; }, { flip: s > 0, su: len, sv: 0.25 });
    }
    K.mat(o.inner ?? 0xc89a68, 'planks');
    K.grid(14, 5, (u, v) => [...P(u, v, s, 0.05), 0.6 + v * 0.4], { flip: s < 0, su: len, sv: 1 });
    K.mat(o.rail ?? 0x9a6440, 'wood');
    const rail = []; for (let i = 0; i <= 14; i++) rail.push(P(i / 14, 1, s, 0.02));
    K.tube(rail, 0.05 * (o.rs || 1), 6);
  }
  // transom
  const tr = []; for (let i = 5; i >= 0; i--) tr.push(P(0, i / 5, -1)); for (let i = 1; i <= 5; i++) tr.push(P(0, i / 5, 1));
  K.mat(o.hull, 'wood'); K.extrude(tr.map((p) => [p[0], p[1]]), -len / 2 - 0.03, -len / 2 + 0.05, { b: 0.01 });
  K.mat(o.rail ?? 0x9a6440, 'wood'); K.rod(P(0, 1, -1), P(0, 1, 1), 0.05 * (o.rs || 1), 0.05 * (o.rs || 1), 6);
  const stem = []; for (let i = 0; i <= 6; i++) { const t = 0.7 + i * 0.05; stem.push([0, keel(t), (t - 0.5) * len]); } stem.push([0, sheer(1) + 0.1, len / 2 + 0.05]);
  K.tube(stem, 0.05 * (o.rs || 1), 6, { cap: true });
  return { P, half, sheer, keel };
}

function rowboat() {
  const K = new Kit(21), len = 3.8, H = hull(K, len, 1.5, 0.7, { hull: 0xf6efe0, top: 0x2f8a8a, bottom: 0xc8503a, inner: 0xd0a070 });
  K.mat(0xb88858, 'planks'); K.box(0, -0.12, -0.2, 0.8, 0.04, 2.4, { b: 0, grain: 2 });
  for (const t of [0.12, 0.45, 0.72]) { const z = (t - 0.5) * len, y = H.sheer(t) - 0.2; K.mat(K.vary(0xc08a58, 0.06), 'wood'); K.box(0, y, z, H.half(t) * 1.9, 0.05, t < 0.2 ? 0.5 : 0.3, { b: 0.015 }); }
  for (const s of [-1, 1]) {
    K.mat(0xe0b888, 'wood'); K.rod([s * 0.3, 0.32, -1.2], [s * 0.15, 0.36, 1.0], 0.025, 0.025, 6);
    K.mat(0x2f8a8a, 'wood'); K.rbox(s * 0.31, 0.32, -1.35, 0.16, 0.03, 0.6, 0, -s * 0.07, 0, { b: 0.01 });
  }
  K.push(0.1, -0.1, -0.75, 0, 0, 0, 0.7); K.mat(0x8aa0b0, 'plain', FX.gloss); K.lathe(0, 0, 0, [[0.15, 0], [0.2, 0.3], [0.18, 0.3], [0, 0.25, 0.4]], 10); K.pop();
  return mesh(K);
}

function sailboat() {
  const g = new THREE.Group(), K = new Kit(22), W = new Kit(23), len = 8, beam = 2.8;
  const H = hull(K, len, beam, 1.5, { hull: 0xfbf6ec, top: 0x2c5c9a, band: 0xfbf6ec, bottom: 0xc8452f, inner: 0xd8b088, rail: 0xa8703f, rs: 1.6, transom: 0.7, sheer: 0.25 });
  // deck
  K.mat(0xd8a870, 'planks');
  K.grid(14, 4, (u, v) => { const t = u, w = H.half(t) - 0.04; return [(v * 2 - 1) * Math.max(0, w), H.sheer(t) - 0.12 + Math.sin(v * Math.PI) * 0.06, (t - 0.5) * len]; }, { flip: true, su: len, sv: beam });
  K.mat(0x7a5034, 'wood'); K.box(0, H.sheer(0.22) - 0.06, -2.2, 1.3, 0.08, 1.6, { b: 0.02 });
  // cabin
  const dy = H.sheer(0.5) - 0.1;
  K.mat(0xfff6e6, 'wood'); K.box(0, dy + 0.35, -0.1, 1.7, 0.8, 2.6, { b: 0.1 });
  K.mat(0xb07a48, 'wood'); K.box(0, dy + 0.8, -0.1, 1.9, 0.14, 2.8, { b: 0.06 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { K.push(s * 0.85, dy + 0.42, -0.9 + i * 0.8, s * HP); roundWindow(K, 0, 0, 0.16, { frame: PAL.brass, trim: PAL.brass, lit: i === 1 }); K.pop(); }
  // mast & boom
  const mz = 0.9, top = 10.5;
  K.mat(0xc89058, 'wood'); K.cyl(0, dy, mz, 0.13, 0.07, top - dy, 10);
  K.rod([0, 2.6, mz], [0, 2.6, -3.2], 0.08, 0.07, 8);
  K.rod([0, H.sheer(1) - 0.1, 3.6], [0, H.sheer(1) + 0.15, 5.2], 0.09, 0.06, 8);
  K.mat(0xeee4cc, 'rope');
  K.tube([[0, top - 0.6, mz], [0, H.sheer(1) + 0.15, 5.1]], 0.02, 4); K.tube([[0, top - 0.2, mz], [0, H.sheer(0), -3.95]], 0.02, 4);
  for (const s of [-1, 1]) K.tube([[0, top - 2, mz], [s * 1.3, H.sheer(0.55), 0.4]], 0.02, 4);
  K.push(0.95, dy + 0.4, -1.0, HP); lifeRing(K, 0, 0, 0, 0.28); K.pop();
  // sails
  const sail = (A, B, Cc, belly, stripes) => {
    W.mat(0xfff6e4, 'cloth', FX.cloth); W.phase = W.R();
    W.swayFn = (x, y, z) => 0.06;
    W.cells(8, 12, (u, v) => {
      const vv = v * 0.98, L = A.map((a, i) => a + (Cc[i] - a) * vv), R = B.map((a, i) => a + (Cc[i] - a) * vv);
      const p = L.map((a, i) => a + (R[i] - a) * u); p[0] += belly * Math.sin(u * Math.PI) * Math.sin(Math.min(1, vv * 1.1 + 0.1) * Math.PI) ;
      return [...p, 0.92 + 0.1 * Math.sin(u * 3)];
    }, (i, j) => stripes(j));
    W.swayFn = null;
  };
  sail([0, 2.75, mz - 0.15], [0.5, 2.75, -3.1], [0, top - 0.5, mz - 0.12], 0.55, (j) => (j === 3 || j === 4 || j === 8 ? 0xe85a44 : 0xfff6e4));
  sail([0, H.sheer(1) + 0.6, 4.8], [0.7, 2.4, 1.5], [0, top - 1.4, mz + 0.5], 0.45, (j) => (j < 2 ? 0x3a78c0 : 0xfff6e4));
  W.push(0, top + 0.1, mz, Math.PI); flag(W, 1.3, 0.4, 0xf6c445, { pennant: true, amp: 0.3 }); W.pop();
  g.add(mesh(K), mesh(W, clothMat()));
  return g;
}

// ---------------- dock ----------------
export function buildDock(chunk, L, F) {
  const D = L.DOCK, len = D.z1 - D.z0, wy = L.WATER_Y - D.y;
  chunk(D.x, D.y, D.z0, 0, (C) => {
    const { K } = C, hw = D.hw;
    const n = Math.round(len / 0.36), pw = len / n;
    for (let i = 0; i < n; i++) {
      K.mat(K.vary(K.pick([0xc4925e, 0xb07c4c, 0xd2a470, 0xbf9468]), 0.08), 'wood');
      const w = hw * 2 + K.rnd(-0.04, 0.1);
      K.rbox(K.rnd(-0.03, 0.03), -0.06, (i + 0.5) * pw, w, 0.12, pw - 0.025, 0, K.rnd(-0.008, 0.008), 0, { b: 0.02, skip: 'y' });
      K.mat(0x4a3a34);
      for (const x of [-hw + 0.15, hw - 0.15]) for (const o of [-0.08, 0.08]) { const z = (i + 0.5) * pw + o; K.face([[x - 0.02, 0.003, z], [x, 0.003, z + 0.02], [x + 0.02, 0.003, z], [x, 0.003, z - 0.02]], [0, 1, 0]); }
    }
    K.mat(0x5a3c2a, 'wood'); K.box(0, -0.14, len / 2, hw * 2 - 0.1, 0.04, len, { b: 0 });
    K.mat(0x8a5c3c, 'wood');
    for (const x of [-hw + 0.15, 0, hw - 0.15]) K.box(x, -0.28, len / 2, 0.18, 0.3, len, { grain: 2 });
    // approach ramp on the sand
    for (let i = 0; i < 3; i++) { const z = -0.25 - i * 0.45, g = C.gy(0, z); K.mat(K.vary(0xb88858, 0.06), 'wood'); K.box(0, Math.max(g, -0.12 - i * 0.12) - 0.1 + 0.06, z, hw * 2, 0.2, 0.46, { b: 0.03 }); }
    // pilings and rope rails
    const bays = 7, step = (len - 0.6) / bays, moor = 4;
    for (let i = 0; i <= bays; i++) {
      const z = 0.3 + i * step;
      K.mat(0x7a5034, 'wood'); K.box(0, -0.5, z, hw * 2 + 0.5, 0.24, 0.24);
      for (const s of [-1, 1]) {
        const x = s * (hw + 0.12), end = i === 2 || i === bays, top = end ? 2.5 : 1.0;
        piling(K, x, z, Math.min(-1, C.gy(x, z) - 0.5), top, end ? 0.2 : 0.16, wy);
        ropeWrap(K, x, 0.78, z, end ? 0.2 : 0.16);
        C.circ(x, z, 0.18);
        if (end) {
          K.mat(PAL.iron, 'plain', FX.gloss); K.tube(curve([[x, 2.3, z], [x - s * 0.2, 2.7, z], [x - s * 0.5, 2.75, z], [x - s * 0.6, 2.6, z]], 8), 0.03, 5);
          lantern(K, x - s * 0.6, 2.33, z, 1.2);
        }
        if (i < bays && !(s > 0 && i === moor)) {
          K.mat(PAL.rope, 'rope'); K.tube(sag([x, 0.88, z], [x, 0.88, z + step], 0.32, 10), 0.035, 6);
          K.tube(sag([x, 0.45, z], [x, 0.45, z + step], 0.18, 8), 0.025, 5);
        }
        if (i > 1 && i < bays && i % 2 === 0) { K.mat(0x7a5034, 'wood'); K.beam([-hw, -0.6, z], [hw, wy - 0.6, z], 0.1, 0.14); }
      }
    }
    for (const s of [-1, 1]) C.rect(s * (hw + 0.15), len / 2 + 1.5, 0.12, len / 2 - 1.5);
    // side landing platform (outside the walkable strip) with cargo
    const pz = 9.5;
    for (let i = 0; i < 9; i++) { K.mat(K.vary(0xb88858, 0.07), 'wood'); K.box(-hw - 1.25, -0.08, pz + i * 0.36, 2.2, 0.12, 0.33, { b: 0.02 }); }
    for (const [x, z] of [[-hw - 2.3, pz], [-hw - 2.3, pz + 2.9]]) piling(K, x, z, C.gy(x, z) - 0.5, 0.5, 0.16, wy);
    K.mat(0x7a5034, 'wood'); K.box(-hw - 1.2, -0.28, pz + 1.45, 2.4, 0.28, 3.0, { b: 0.02 });
    K.push(-hw - 1.6, -0.02, pz + 0.7, 0.2); crate(K, 0.9); K.pop();
    K.push(-hw - 1.55, 0.88, pz + 0.75, -0.3); crate(K, 0.6); K.pop();
    K.push(-hw - 1.7, -0.02, pz + 2.2); barrel(K); K.pop();
    K.push(-hw - 0.9, -0.02, pz + 2.4); barrel(K, 0.85, 0x9a6440); K.pop();
    ropeCoil(K, -hw - 0.75, -0.02, pz + 1.3);
    C.rect(-hw - 1.25, pz + 1.45, 1.1, 1.6);
    K.push(-hw - 0.12 + 0.2, 0.55, 0.3 + step * 5, HP); lifeRing(K, 0, 0, 0, 0.3); K.pop();
    // ladder at the end of the pier
    K.mat(0x8a5c3c, 'wood'); for (const s of [-0.3, 0.3]) K.box(s, -0.6, len + 0.08, 0.08, 1.6, 0.08);
    for (let i = 0; i < 4; i++) K.box(0, -0.2 - i * 0.3, len + 0.1, 0.6, 0.06, 0.06, { b: 0.01 });
    C.block(0, 2, 4);

    // moored rowboat
    const bz = 0.3 + (moor + 0.5) * step, bx = hw + 1.5;
    const rb = rowboat(); const base = K.world(bx, wy + 0.05, bz); rb.position.copy(base); C.add(rb);
    K.mat(PAL.rope, 'rope');
    K.tube(sag([hw + 0.12, 0.85, bz - step / 2], [bx, wy + 0.5, bz - 1.7], 0.25, 8), 0.025, 5);
    K.tube(sag([hw + 0.12, 0.85, bz + step / 2], [bx, wy + 0.65, bz + 1.8], 0.25, 8), 0.025, 5);
    C.anim((dt, t) => { rb.position.y = base.y + Math.sin(t * 1.3) * 0.05; rb.rotation.set(Math.sin(t * 1.1) * 0.025, 0.04 * Math.sin(t * 0.4), Math.sin(t * 1.5 + 1) * 0.045); });

    const sb = sailboat(); const sb0 = K.world(17, wy + 0.1, len + 8); sb.position.copy(sb0); C.add(sb);
    C.anim((dt, t) => { sb.position.y = sb0.y + Math.sin(t * 0.9) * 0.1; sb.rotation.set(Math.sin(t * 0.7) * 0.02, 2.2 + Math.sin(t * 0.15) * 0.06, 0.05 + Math.sin(t * 1.0) * 0.04, 'YXZ'); });
    // buoys
    for (const [x, z, c] of [[-9, len + 4, 0xe8503a], [8, len - 4, 0xf2b83a]]) {
      const B = new Kit(5); B.mat(c, 'plain', FX.gloss); B.lathe(0, -0.3, 0, [[0.3, 0], [0.45, 0.3], [0.4, 0.6]], 12);
      B.col(0xfff6ea); B.lathe(0, 0.3, 0, [[0.4, 0], [0.25, 0.3]], 12); B.col(c); B.lathe(0, 0.6, 0, [[0.25, 0], [0.08, 0.3], [0.05, 0.8], [0, 0.85]], 10);
      const m = mesh(B), p = K.world(x, wy, z); m.position.copy(p); C.add(m);
      C.anim((dt, t) => { m.position.y = p.y + Math.sin(t * 1.4 + x) * 0.08; m.rotation.z = Math.sin(t * 1.2 + x) * 0.12; });
    }
  });
}

// ---------------- bridge ----------------
export function buildBridge(chunk, L, F) {
  const B = L.BRIDGE, ry = Math.atan2(B.dx, B.dz); // local +Z runs along the deck
  chunk(B.x, 0, B.z, ry, (C) => {
    const { K } = C, { hl, hw } = B, c = Math.cos(ry), s = Math.sin(ry);
    const Y = (a) => L.bridgeY(B.x + a * s, B.z + a * c);
    const n = Math.round((hl * 2) / 0.4), pl = (hl * 2) / n;
    for (let i = 0; i < n; i++) {
      const a0 = -hl + i * pl + 0.012, a1 = a0 + pl - 0.024, w = hw + K.rnd(0, 0.06), th = 0.14, bv = 0.02;
      K.mat(K.vary(K.pick([0xc89460, 0xbe8a56, 0xd2a06c]), 0.07), 'wood');
      // top surface follows bridgeY exactly
      const y0 = Y(a0), y1 = Y(a1), sl = (y1 - y0) / (a1 - a0), N = [0, 1, -sl];
      const am = (a0 + a1) / 2, ym = Y(am);
      const top = [[a0 + bv, Y(a0 + bv)], [am, ym], [a1 - bv, Y(a1 - bv)]];
      for (let k = 0; k < 2; k++) { const [p, q] = [top[k], top[k + 1]]; const ids = [[-w, p], [w, p], [w, q], [-w, q]].map(([x, [a, y]]) => K.v(x, y, a, ...N, x, a)); K.quad(...ids); }
      for (const [e, sg, inner] of [[[a0, y0], -1, top[0]], [[a1, y1], 1, top[2]]]) {
        K.face([[-w, inner[1], inner[0]], [w, inner[1], inner[0]], [w, e[1] - bv, e[0]], [-w, e[1] - bv, e[0]]], [0, 0.7, sg * 0.7], 0.9);
        K.face([[-w, e[1] - bv, e[0]], [w, e[1] - bv, e[0]], [w, e[1] - th, e[0]], [-w, e[1] - th, e[0]]], [0, 0, sg], 0.6);
      }
      for (const sx of [-1, 1]) K.face([[sx * w, y0, a0], [sx * w, y1, a1], [sx * w, y1 - th, a1], [sx * w, y0 - th, a0]], [sx, 0, 0], 0.8);
    }
    const path = (x, dy, a0 = -hl, a1 = hl, m = 24, f = Y) => Array.from({ length: m + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / m; return [x, f(a) + dy, a]; });
    K.mat(0x6a4630, 'planks'); K.grid(1, 24, (u, v) => { const a = -hl + 2 * hl * v; return [(u * 2 - 1) * hw, Y(a) - 0.04, a]; }, { su: 4, sv: 15 });
    K.grid(1, 24, (u, v) => { const a = -hl + 2 * hl * v; return [(u * 2 - 1) * hw, Y(a) - 0.16, a, 0.7]; }, { flip: true, su: 4, sv: 15 });
    const wood = 0x9a6440, dark = 0x7c4e34, paint = 0xc8553a;
    // stringers and arch ribs
    const rib = (a) => -1.3 + 1.95 * (1 - (a / 5.6) ** 2);
    for (const x of [-hw + 0.1, -0.8, 0.8, hw - 0.1]) { K.mat(dark, 'wood'); K.sweep(path(x, -0.36), chamferRect(0.24, 0.44, 0.04)); }
    for (const x of [-hw + 0.15, hw - 0.15]) {
      K.mat(wood, 'wood'); K.sweep(path(x, 0, -5.6, 5.6, 20, rib), chamferRect(0.3, 0.4, 0.05));
      for (const a of [-4.4, -3.2, -2, 2, 3.2, 4.4]) { const y0 = rib(a), y1 = Y(a) - 0.5; if (y1 > y0 + 0.1) K.box(x, (y0 + y1) / 2, a, 0.18, y1 - y0 + 0.1, 0.18); }
    }
    // stone abutments
    for (const e of [-1, 1]) {
      K.mat(0xb8aa96, 'masonry'); K.box(0, -1.0, e * (hl - 1.2), hw * 2 + 0.5, 2.3, 2.6, { b: 0.08 });
      // ramp stones beyond the deck end
      for (let i = 0; i < 3; i++) {
        const a = e * (hl + 0.25 + i * 0.5), m = 5 - (i % 2), span = hw * 2 - 0.3 - i * 0.5;
        for (let k = 0; k < m; k++) { const x = -span / 2 + ((k + 0.5) * span) / m, g = C.gy(x, a), top = Math.max(g + 0.04, B.y - 0.07 - i * 0.07); K.mat(K.vary(0xc9b79a, 0.08), 'stone'); K.rbox(x, top - 0.2, a, span / m - 0.04, 0.4, 0.47, 0, K.rnd(-0.04, 0.04), 0, { b: 0.06 }); }
      }
    }
    // railings
    const posts = 10;
    for (const sx of [-1, 1]) {
      const x = sx * (hw - 0.12);
      K.mat(paint, 'wood'); K.sweep(path(x, 1.05, -hl + 0.2, hl - 0.2), chamferRect(0.2, 0.13, 0.04));
      K.mat(wood, 'wood'); K.sweep(path(x, 0.22, -hl + 0.2, hl - 0.2), chamferRect(0.12, 0.12, 0.03));
      K.sweep(path(x, 0.62, -hl + 0.2, hl - 0.2), chamferRect(0.08, 0.1, 0.02));
      for (let i = 0; i <= posts; i++) {
        const a = -hl + 0.2 + ((2 * hl - 0.4) * i) / posts, y = Y(a), end = i === 0 || i === posts;
        if (end) {
          const ex = sx * (hw + 0.15);
          K.mat(0xb8aa96, 'masonry'); K.box(ex, y + 0.2, a, 0.7, 1.8, 0.7, { b: 0.06 });
          K.mat(0xd6c8b0, 'stone'); K.box(ex, y + 1.15, a, 0.85, 0.16, 0.85, { b: 0.04 });
          K.mat(dark, 'wood'); K.box(ex, y + 1.9, a, 0.2, 1.5, 0.2);
          K.box(ex - sx * 0.3, y + 2.55, a, 0.8, 0.12, 0.12);
          lantern(K, ex - sx * 0.6, y + 2.2, a, 1.2);
          K.mat(PAL.brass, 'plain', FX.gloss); K.ball(ex, y + 2.72, a, 0.12, 0.12, 0.12, 8, 6);
          C.circ(ex, a, 0.4);
        } else {
          K.mat(K.vary(wood, 0.06), 'wood'); K.box(x, y + 0.35, a, 0.18, 1.75, 0.18, { b: 0.035 });
          K.mat(PAL.brass, 'plain', FX.gloss); K.lathe(x, y + 1.22, a, [[0.1, 0], [0.12, 0.06], [0.06, 0.14], [0.08, 0.2], [0, 0.3]], 8);
        }
        if (i < posts) {
          const a2 = a + (2 * hl - 0.4) / posts, m = (a + a2) / 2;
          K.mat(0xd8b088, 'wood');
          K.beam([x, Y(a) + 0.25, a], [x, Y(a2) + 1.0, a2], 0.05, 0.08, { b: 0.01 });
          K.beam([x, Y(a) + 1.0, a], [x, Y(a2) + 0.25, a2], 0.05, 0.08, { b: 0.01 });
          K.box(x, Y(m) + 0.62, m, 0.1, 0.16, 0.16, { b: 0.02 });
        }
      }
      C.rect(sx * (hw + 0.05), 0, 0.2, hl - 0.3);
    }
  });
}

// ---------------- gate ----------------
export function buildGate(chunk, L, F) {
  const G = L.GATE;
  chunk(G.x, F.height(G.x, G.z), G.z, 0, (C) => {
    const { K, W } = C, px = 4.0, wood = 0x9a6038, dark = 0x7a4a30;
    for (const s of [-1, 1]) {
      const x = s * px;
      // stone plinth, inner face at 3.3 => 6.6 m clear
      K.mat(0x8a8074, 'stone'); K.cyl(x, -0.4, 0, 0.66, 0.62, 1.8, 12);
      for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) {
        const a = ((i + (r % 2) * 0.5) / 8) * 6.2832, rr = 0.64 - r * 0.015;
        K.push(x + Math.sin(a) * rr, 0, Math.cos(a) * rr, a); stone(K, 0, 0.1 + r * 0.37, 0.52, 0.35, 0.12, K.pick([0xc4b6a0, 0xb4a898, 0xcfbfa4])); K.pop();
      }
      K.mat(0xdccfb8, 'stone'); K.lathe(x, 1.38, 0, [[0.6, 0], [0.82, 0.04], [0.84, 0.2], [0.78, 0.26], [0, 0.26]], 16);
      K.mat(wood, 'wood'); K.box(x, 4.1, 0, 0.62, 5.2, 0.62, { b: 0.08, ao: 0.15 });
      K.mat(dark, 'wood'); for (const y of [1.8, 4.4]) K.box(x, y, 0, 0.72, 0.2, 0.72, { b: 0.04 });
      // curved knee brace
      K.mat(dark, 'wood'); K.sweep(curve([[x, 4.3, 0], [x - s * 0.35, 5.1, 0], [x - s * 0.9, 5.7, 0], [x - s * 1.5, 5.95, 0]], 8), chamferRect(0.3, 0.28, 0.05), { up: [0, 0, 1] });
      // outer buttress
      K.beam([x + s * 1.3, 0.2, 0], [x + s * 0.2, 3.2, 0], 0.3, 0.3, { b: 0.05 });
      K.mat(0xb8aa96, 'stone'); K.box(x + s * 1.3, 0.15, 0, 0.7, 0.7, 0.7, { b: 0.08 });
      C.rect(x + s * 0.45, 0, 1.15, 0.7, 0, 6);
      // lanterns on both faces
      for (const f of [-1, 1]) { K.mat(PAL.iron, 'plain', FX.gloss); K.tube(curve([[x, 3.6, f * 0.3], [x, 3.9, f * 0.6], [x, 3.85, f * 0.9], [x, 3.7, f * 0.95]], 6), 0.035, 5); lantern(K, x, 3.4, f * 0.95, 1.5); }
      // climbing roses
      for (let i = 0; i < 16; i++) {
        const t = i / 16, a = t * 9 + s, r = t < 0.3 ? 0.85 : 0.42, y = 0.3 + t * 4.6;
        const bx = x + Math.cos(a) * r * (Math.cos(a) * s < 0 ? 0.8 : 1.05), bz = Math.sin(a) * r;
        K.mat(K.vary(PAL.leaf, 0.1), 'leaf', FX.leaf); tuft(K, bx, y, bz, 0.3, 0.32, 0.3, 9);
        flower(K, bx + Math.cos(a) * 0.3, y + 0.05, bz + Math.sin(a) * 0.3, 0.13, i % 3 ? 0xff6a7a : 0xfff0e0, [Math.cos(a), 0.3, Math.sin(a)]);
      }
      bush(K, x + s * 1.2, 0.4, 1.0, 0.7, { flowers: FLOWERS[1], nf: 10, fs: 0.12 });
      bush(K, x + s * 1.3, 0.4, -1.0, 0.7, { flowers: FLOWERS[0], nf: 8, fs: 0.12 });
    }
    // upswept lintel
    const lift = (x) => 5.9 + 0.35 * (x / 5.6) ** 4 + 0.25 * (1 - (x / 5.6) ** 2);
    K.mat(wood, 'wood'); K.sweep(Array.from({ length: 21 }, (_, i) => { const x = -5.6 + i * 0.56; return [x, lift(x), 0]; }), chamferRect(0.7, 0.5, 0.08));
    K.mat(dark, 'wood'); K.box(0, 6.72, 0, 9.8, 0.3, 0.8); K.mat(0xf3e2c0, 'plaster'); K.box(0, 6.4, 0, 9.0, 0.5, 0.4, { b: 0.02 }); K.mat(wood, 'wood'); for (let i = -4; i <= 4; i++) K.box(i * 1.1, 6.4, 0, 0.22, 0.6, 0.5);
    // roof
    gableRoof(K, { hl: 4.9, hd: 0.5, y: 6.9, rise: 1.15, over: 0.6, gover: 0.6, thick: 0.2, flare: 0.4, sagY: 0.3, col: 0x3f8a6a, alt: 0x5aa070, trim: 0xc8553a, under: 0xb07a4c, barge: 0xfff0d8, arch: 0.07, tw: 0.5, step: 0.36, ridge: 0x2f6a58 });
    K.mat(dark, 'wood'); K.push(0, 0, 0, HP); K.extrude([[-0.6, 6.8], [0.6, 6.8], [0, 7.8]], -4.9, 4.9, { b: 0 }); K.pop();
    // central pediment
    K.mat(0xf3e2c0, 'plaster'); K.box(0, 6.85, 0, 3.0, 0.3, 1.9, { b: 0 });
    K.push(0, 0, 0, HP);
    const PR = gableRoof(K, { hl: 0.9, hd: 1.5, y: 6.95, rise: 1.75, over: 0.35, gover: 0.45, thick: 0.18, flare: 0.4, sagY: 0, col: 0x3f8a6a, alt: 0x5aa070, trim: 0xc8553a, under: 0xb07a4c, barge: 0xfff0d8, arch: 0.06, tw: 0.45, step: 0.34, ridge: 0x2f6a58, rafters: false });
    K.pop();
    for (const f of [0, Math.PI]) { K.push(0, 0, 0, f); K.push(0, 0, 0.95); K.mat(0xf3e2c0, 'plaster'); gableFill(K, PR, 1.5, 6.95, 0.95); K.mat(wood, 'wood'); K.box(0, 6.95, 0.05, 3.3, 0.24, 0.24); K.pop(); K.pop(); }
    // crest
    for (const f of [-1, 1]) {
    K.push(0, 7.5, f * 1.05, 0, 0, 0, [0.78, 0.78, 0.45]);
    K.mat(0xe8453a, 'plain', FX.gloss); K.lathe(0, 0, 0, Array.from({ length: 7 }, (_, i) => [Math.cos((i / 6) * HP) * 0.5, Math.sin((i / 6) * HP) * 0.5]), 18);
    K.mat(0xfff8ee, 'plain', FX.gloss); K.lathe(0, 0, 0, Array.from({ length: 7 }, (_, i) => [Math.sin((i / 6) * HP) * 0.5, -Math.cos((i / 6) * HP) * 0.5]), 18);
    K.mat(0x2e2c36, 'plain', FX.gloss); K.lathe(0, -0.06, 0, [[0.5, 0], [0.52, 0.06], [0.5, 0.12]], 18);
    for (const f of [-1, 1]) { K.ball(0, 0, f * 0.47, 0.17, 0.17, 0.08, 10, 6); }
    K.mat(0xffffff, 'plain', FX.gloss); for (const f of [-1, 1]) K.ball(0, 0, f * 0.53, 0.1, 0.1, 0.05, 8, 5);
    K.pop(); }
    K.mat(PAL.brass, 'plain', FX.gloss); K.lathe(0, 8.9, 0, [[0.15, 0], [0.2, 0.2], [0.06, 0.4], [0, 0.9]], 10);
    // hanging sign
    const sw = 4.0, sh = 1.0, sy = 5.0;
    K.mat(dark, 'wood'); K.box(0, sy, 0, sw + 0.3, sh + 0.3, 0.2, { b: 0.06 });
    K.mat(PAL.iron, 'plain', FX.gloss); for (const s of [-1, 1]) K.rod([s * 1.4, sy + 0.5, 0], [s * 1.4, 6.0, 0], 0.04, 0.04, 5);
    C.label('ROUTE 1', 0, sy, 0.11, sw, sh, { bg: '#2f6a50', fg: '#fff3d6', edge: '#f0c060' });
    K.push(0, 0, 0, Math.PI); C.label('PALLET TOWN', 0, sy, 0.11, sw, sh, { bg: '#2f5a8a', fg: '#fff3d6', edge: '#f0c060' }); K.pop();
    for (const s of [-1, 1]) {
      bunting(C, [s * 2.15, 5.2, 0.5], [s * 3.75, 5.3, 0.5], 0.4, 4);
      // pennant poles on the roof ends
      K.mat(dark, 'wood'); K.rod([s * 5.3, 8.1, 0], [s * 5.3, 9.8, 0], 0.05, 0.04, 6);
      K.mat(PAL.brass, 'plain', FX.gloss); K.ball(s * 5.3, 9.85, 0, 0.1, 0.1, 0.1, 8, 5);
      W.push(s * 5.3, 9.5, 0, -0.64); flag(W, 1.4, 0.55, s < 0 ? 0xe8503e : 0xf6c445, { pennant: true, amp: 0.35 }); W.pop();
    }
    C.block(0, 0, 7);
    lowWall(C, [[-5.9, 0], [-11, 0.8]], 0.7);
    lowWall(C, [[5.9, 0], [11, -0.6]], 0.7);
  });
}

// ---------------- windmill ----------------
export function buildWindmill(chunk, L, F) {
  const M = L.WINDMILL, ry = Math.atan2(-0.3, 0.95); // sails face the town and the route
  chunk(M.x, F.height(M.x, M.z) - 0.2, M.z, ry, (C) => {
    const { K, W } = C, H = 17, R = (y) => 4.8 - (y / H) * 1.8 + 0.3 * Math.sin((y / H) * Math.PI);
    const seg = 24;
    K.mat(0xc4b49c, 'masonry'); K.lathe(0, 0, 0, [[R(0) + 0.5, -3, 0.7], [R(0) + 0.3, 0.5, 0.85], [R(3) + 0.15, 3.6], [R(3.6) - 0.1, 4.0]], seg);
    K.mat(0xf8ecd4, 'plaster'); K.lathe(0, 0, 0, [3.8, 6, 9, 12, H].map((y) => [R(y), y, y > 13 ? 0.8 : 1]), seg);
    K.mat(0xdccfb8, 'stone'); K.lathe(0, 3.7, 0, [[R(3.7) + 0.1, 0], [R(3.7) + 0.3, 0.1], [R(3.7) + 0.3, 0.35], [R(4) - 0.05, 0.45]], seg);
    const wood = 0x8a5636;
    // timber bands and studs on the upper stage
    K.mat(wood, 'wood');
    for (const y of [11, H - 0.3]) K.lathe(0, y, 0, [[R(y) - 0.05, -0.2], [R(y) + 0.15, -0.15], [R(y) + 0.15, 0.15], [R(y) - 0.05, 0.2]], seg);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.2832 + 0.26; K.beam([Math.cos(a) * R(11), 11, Math.sin(a) * R(11)], [Math.cos(a) * R(H), H, Math.sin(a) * R(H)], 0.3, 0.28, { up: [Math.cos(a), 0, Math.sin(a)] }); const b = a + 0.5236; if (i % 3 !== 1) K.beam([Math.cos(a) * R(11), 11, Math.sin(a) * R(11)], [Math.cos(b) * R(H - 0.3), H - 0.3, Math.sin(b) * R(H - 0.3)], 0.2, 0.22, { up: [Math.cos(a), 0, Math.sin(a)] }); }
    // gallery
    const gy = 6.2, gr = R(gy) + 1.7;
    K.mat(0xb07a4c, 'planks'); K.lathe(0, gy, 0, [[R(gy) - 0.1, -0.3, 0.6], [gr, -0.3, 0.8], [gr, 0], [R(gy) - 0.1, 0]], seg);
    K.mat(wood, 'wood');
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.2832, x = Math.cos(a) * (gr - 0.15), z = Math.sin(a) * (gr - 0.15);
      K.box(x, gy + 0.55, z, 0.14, 1.1, 0.14, { b: 0 });
      if (i % 2 === 0) K.beam([Math.cos(a) * R(4.3), 4.3, Math.sin(a) * R(4.3)], [x, gy - 0.3, z], 0.22, 0.22, { b: 0.03 });
    }
    K.mat(0xfff3dc, 'wood');
    for (const y of [0.55, 1.1]) { const p = []; for (let i = 0; i <= 32; i++) { const a = (i / 32) * 6.2832; p.push([Math.cos(a) * (gr - 0.15), gy + y, Math.sin(a) * (gr - 0.15)]); } K.sweep(p, chamferRect(0.18, y > 1 ? 0.14 : 0.08, 0.03), { cap: false }); }
    // openings
    const on = (a, y, fn, inset = 0.05) => { K.push(0, y, 0, a); K.push(0, 0, R(y) - inset); fn(); K.pop(); K.pop(); };
    for (let i = 0; i < 5; i++) on(0.6 + i * 1.256, 8.3, () => windowUnit(K, 0, 0, 1.1, 1.5, { flat: true, trim: 0xfff3dc, shutter: 0x3f7f9a, lit: i % 2 === 0, flowers: i < 2 || i === 4 ? FLOWERS[i % 4] : null }));
    for (let i = 0; i < 4; i++) on(HP - (0.26 + (1.5 + i * 3) * 0.5236), 13.8, () => roundWindow(K, 0, 0, 0.55, { frame: wood, lit: i === 0, spokes: true }));
    for (let i = 1; i < 4; i++) on(i * HP + 0.3, 1.6, () => archWindow(K, 0, 0, 1.0, 1.5, { trim: 0xe6dac4 }), -0.2);
    on(0, 0.2, () => {
      K.mat(0x6a5040, 'stone'); K.extrude(archPts(2.6, 3.4, 1.3), -0.6, 0.25, { b: 0.05 });
      K.mat(0xdccfb8, 'stone'); K.extrude(archPts(2.8, 3.5, 1.4), -0.6, 0.35, { b: 0.06 });
      K.mat(0x3f7f9a, 'planks'); K.extrude(archPts(2.0, 3.0, 1.0), 0.2, 0.45, { b: 0.04, swap: true });
      K.mat(PAL.brass, 'plain', FX.gloss); K.ball(0.6, 1.3, 0.52, 0.1, 0.1, 0.1, 8, 5);
      K.mat(0xcfc2aa, 'stone'); K.box(0, -0.3, 0.9, 3.2, 0.6, 1.4, { b: 0.06 });
    }, -0.2);
    // cap: an onion-ish dome
    const capR = R(H) + 0.8, capH = 7;
    // bulbous ogee cap
    const CR = (t) => capR * (1 - t) ** 0.9 * (1 + 0.75 * Math.sin(Math.min(1, t * 1.25) * Math.PI)) + 0.05;
    K.mat(0x6a2a20); K.lathe(0, H, 0, Array.from({ length: 13 }, (_, i) => [CR(i / 12), (capH * i) / 12]), seg);
    K.mat(wood, 'wood'); K.lathe(0, H, 0, [[R(H) - 0.2, -0.3, 0.6], [capR, -0.25, 0.8], [capR + 0.05, 0.05]], seg);
    const rows = 13;
    for (let i = 0; i < rows; i++) {
      const t0 = (i / rows) * 0.93, t1 = Math.min(0.97, ((i + 1.4) / rows) * 0.93), circ = 2 * Math.PI * CR(t0);
      tiles(K, (u, t) => { const tt = t0 + (t1 - t0) * t, a = (u / circ) * 6.2832 + i * 0.4; return [Math.cos(a) * CR(tt), H + capH * tt, Math.sin(a) * CR(tt)]; }, 1, () => [0, circ], { rows: 1, col: i % 4 === 2 ? 0xe8a040 : 0xc8503a, alt: 0xe07a40, tw: 0.85, th: 0.12, lite: true, round: 0.6, seed: i });
    }
    K.mat(PAL.brass, 'plain', FX.gloss); K.lathe(0, H + capH * 0.9, 0, [[CR(0.9) + 0.15, 0], [0.25, 0.8], [0.45, 1.1], [0.15, 1.5], [0.05, 2]], 12);
    K.mat(wood, 'wood'); K.box(0, H + 0.6, capR - 0.6, 2.0, 2.0, 2.6, { b: 0.25 });
    K.rod([0, H + 0.6, capR], [0, H + 0.6, capR + 2.4], 0.38, 0.32, 10);
    const hub = K.world(0, H + 0.6, capR + 2.5);
    const rot = rotor(10, 4, { wood: 0x9a6440, sail: 0xfff4e0, stripe: 0xd8503c, w: 0.24, bars: 7 });
    const piv = new THREE.Group(); piv.position.copy(hub); piv.rotation.order = 'YXZ'; piv.rotation.set(-0.08, ry, 0); piv.add(rot); C.add(piv);
    C.anim((dt, t) => { rot.rotation.z = t * 0.45; });
    // tail pole
    K.mat(wood, 'wood'); K.beam([0, H + 0.3, -capR + 0.5], [0, gy + 0.2, -gr + 0.2], 0.35, 0.35);
    // flag on top
    K.rod([0, H + capH, 0], [0, H + capH + 3, 0], 0.07, 0.05, 6);
    W.push(0, H + capH + 2.5, 0, -0.64 - ry); flag(W, 2.6, 1.0, 0x3a78c0, { pennant: true, amp: 0.6 }); W.pop();
    // miller's clutter
    for (let i = 0; i < 4; i++) { K.push(2.6 + (i % 2) * 0.7, i > 2 ? 0.6 : 0.1, 5.0 + (i % 3) * 0.3 - (i > 1 ? 0.6 : 0), i); K.mat(K.vary(0xe8d6b0, 0.06), 'cloth'); K.ball(0, 0.35, 0, 0.4, 0.42, 0.32, 8, 6, { wob: 0.1 }); K.pop(); }
    K.push(-3.4, 0.1, 4.6); barrel(K, 1.2); K.pop(); K.push(-4.3, 0.1, 3.9); barrel(K, 1.1); K.pop();
    K.push(6.5, C.gy(6.5, -1), -1, 0.4); hayBale(K); K.pop(); K.push(6.8, C.gy(6.8, 0.8), 0.8, 1.2); hayBale(K); K.pop();
    for (let i = 0; i < 7; i++) { const a = 0.9 + i * 0.75, x = Math.sin(a) * 5.6, z = Math.cos(a) * 5.6; bush(K, x, C.gy(x, z) + 0.4, z, 1.0, { flowers: FLOWERS[i % 4], nf: 8, fs: 0.16 }); }
    C.circ(0, 0, 5, 20); C.block(0, 0, 10);
  }, 2000);
}
