import * as THREE from 'three';
import { clamp, lerp, smooth, damp, rand } from '../../../core.js';
import { shader, QUALITY } from '../../../hd/shared.js';
import { waveMesh } from '../../../hd/world/civic/mat.js';
import { sag } from '../../../hd/town/kit.js';
import { Kit, FX, CFX, TAU, HP, rgb, mix, mul, curve, solid, boulder, limb, seg, count } from '../../build/traversal/kit.js';
import { fxOf, PREMULT } from '../../build/traversal/fx.js';
import { FAR, viewer, headless, seedOf, fxMesh } from './common.js';

// Launch points on either side of a gap that only a flying Pokémon can cross.

const STYLES = {
  red: { rock: 0xb8663e, rock2: 0x9a5234, pad: 0xd8a070, wood: 0x7a4a2c, wood2: 0xa06a40, rope: 0xd8bc84, cloth: 0xe8542e, cloth2: 0xfff0d0, trim: 0xf0b040, glow: 0xffc860, moss: 0xa8a048 },
  stone: { rock: 0xd8d2c4, rock2: 0xb8b2a6, pad: 0xe6e0d2, wood: 0x6a4a3a, wood2: 0x8a6a50, rope: 0xc8b088, cloth: 0x3a4cb0, cloth2: 0xf6f0e0, trim: 0xe0b040, glow: 0x9ad0ff, moss: 0x7a9a60 },
  wood: { rock: 0x8e8a80, rock2: 0x7a766e, pad: 0xb88a58, wood: 0x7c5434, wood2: 0xb08050, rope: 0xdcc898, cloth: 0x2a8ac8, cloth2: 0xfaf4e4, trim: 0xe8483a, glow: 0x80e8ff, moss: 0x5a8a48 },
};

const UP = [0, 1, 0];

// ---------- cloth ----------
/** A rippling sheet in the XY plane of W's frame. f(u, v) -> [x, y, z]. */
function sheet(W, nu, nv, f, amp, along, col) {
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    W.c = rgb(col((i + 0.5) / nu, (j + 0.5) / nv, i, j));
    const ids = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => {
      const u = a / nu, v = b / nv, p = f(u, v);
      W.sway = amp(u, v); W.fx = along(u, v);
      return W.v(p[0], p[1], p[2], 0, 0, 1, u * 2, v * 2);
    });
    W.quad(...ids);
  }
  W.sway = 0;
}
function clothAt(W, K, x, y, z, ry) {
  W.M.copy(K.M); W.NM.copy(K.NM); W.push(x, y, z, ry); W.mat(0xffffff, 'cloth'); W.phase = W.R();
}

/** Feather-shaped pennant streaming along +X. */
function featherFlag(W, len, h, S) {
  const prof = (u) => Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.88)) ** 0.7;
  const rows = [0, 0.3, 0.47, 0.53, 0.8, 1];
  sheet(W, seg(14, 8), 5, (u, v) => {
    const w = prof(u) * h, c = -u * u * 0.25, r = rows[Math.round(v * 5)] - 0.5;
    return [u * len, c + r * w * (r > 0 ? 0.8 : 1.2), 0];
  }, (u) => u * 0.2, (u) => u * len, (u, v, i, j) => {
    if (j === 2) return S.trim;
    if (u > 0.8) return S.cloth2;
    if (u > 0.7) return S.trim;
    return j === 0 ? mul(S.cloth, 0.75) : S.cloth;
  });
}

function windsock(W, len, r, S) {
  const n = 5, m = seg(10, 6);
  for (let i = 0; i < n; i++) {
    W.c = rgb(i % 2 ? S.cloth2 : S.cloth);
    const base = W.n;
    for (let a = 0; a <= 2; a++) for (let b = 0; b <= m; b++) {
      const u = (i + a / 2) / n, an = (b / m) * TAU, rr = r * lerp(1, 0.5, u);
      W.sway = u * 0.16; W.fx = u * len;
      W.v(u * len, Math.cos(an) * rr - u * u * 0.3, Math.sin(an) * rr, 0, 0.35, 1, u * 2, b / m);
    }
    for (let a = 0; a < 2; a++) for (let b = 0; b < m; b++) { const q = base + a * (m + 1) + b; W.quad(q, q + 1, q + m + 2, q + m + 1); }
  }
  W.sway = 0;
}

/** Hanging banner with a swallow tail and a pale wing mark. */
function banner(W, w, h, S) {
  const f = (u, v) => { const notch = v > 0.8 ? (1 - Math.abs(u - 0.5) * 2) * ((v - 0.8) / 0.2) * 0.22 : 0; return [(u - 0.5) * w, -(v - notch) * h, 0]; };
  const amp = (u, v) => v * v * 0.1, along = (u, v) => v * h;
  sheet(W, 8, 12, f, amp, along, (u, v, i, j) => (i === 0 || i === 7 || j === 0 ? S.trim : S.cloth));
  // wing mark on both faces
  W.c = rgb(S.cloth2);
  const put = (pts, e) => {
    const ids = pts.map(([a, b]) => { const p = f(a, b); W.sway = amp(a, b); W.fx = along(a, b); return W.v(p[0], p[1], e, 0, 0, 1, a, b); });
    for (let i = 1; i < ids.length - 1; i++) W.otri(ids[0], ids[i], ids[i + 1]);
  };
  for (const e of [0.015, -0.015]) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const y0 = 0.36 + k * 0.09, x1 = 0.5 + s * (0.34 - k * 0.07), y1 = 0.2 + k * 0.13;
    put([[0.5 + s * 0.03, y0], [0.5 + s * 0.03, y0 + 0.07], [x1, y1 + 0.06], [x1, y1]], e);
  }
  W.sway = 0;
}

// ---------- ground pad ----------
function pad(K, style, S, gy, lift) {
  const R = 1.55, n = seg(28, 16);
  // a low disc that hugs the ground
  const top = (x, z) => gy(x, z) + lift;
  if (style === 'wood') {
    for (let i = -4; i <= 4; i++) {
      const z = i * 0.36, w = Math.sqrt(Math.max(0, R * R - z * z)) * 2 + 0.2;
      K.mat(K.vary(S.pad, 0.1), 'wood'); K.box(0, top(0, z) - 0.2, z, w, 0.4, 0.33, { b: 0.02, skip: 'y' });
    }
  } else {
    K.mat(S.pad, style === 'stone' ? 'masonry' : 'stone');
    K.grid(n, 4, (u, v) => { const a = u * TAU, r = Math.max(0.001, (1 - v) * R), x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, top(x, z), z, 0.95 + v * 0.08]; }, { n: () => UP, su: 4, sv: 2 });
    K.mat(S.rock2, 'stone');
    K.grid(n, 1, (u, v) => { const a = u * TAU, r = R + (1 - v) * 0.12, x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, top(x, z) - (1 - v) * 0.5, z, 0.7 + v * 0.3]; }, { n: (p) => [p[0], 0.5, p[2]] });
    const m = style === 'stone' ? 12 : 10;
    for (let i = 0; i < m; i++) {
      const a = ((i + 0.5) / m) * TAU, x = Math.cos(a) * (R + 0.05), z = Math.sin(a) * (R + 0.05);
      if (style === 'stone') { K.mat(K.vary(S.rock, 0.05), 'stone'); K.rbox(x, top(x, z) - 0.18, z, 0.78, 0.5, 0.26, 0, -a + HP, 0, { b: 0.04, skip: 'y' }); }
      else boulder(K, x, top(x, z) - 0.12, z, 0.42, 0.24, 0.26, i % 2 ? S.rock : S.rock2, { ry: -a + HP });
    }
  }
  // inlaid wings and a chevron pointing across the gap
  const inlay = style === 'stone' ? S.cloth : style === 'wood' ? S.cloth2 : 0xfff0d8;
  K.mat(inlay, 'plain');
  const flat = (pts, lift = 0.012) => K.face(pts.map(([x, z]) => [x, top(x, z) + lift, z]), UP);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const z0 = 0.35 - k * 0.24, L = 1.15 - k * 0.2, rise = 0.45 - k * 0.22;
    flat([[s * 0.14, z0], [s * (0.14 + L * 0.6), z0 + rise * 0.7 + 0.04], [s * (0.14 + L), z0 + rise], [s * (0.14 + L * 0.7), z0 + rise * 0.6 - 0.16], [s * 0.14, z0 - 0.18]]);
  }
  K.mat(S.trim, 'plain', style === 'stone' ? FX.gloss : 0);
  flat([[0, 0.75], [0.1, 0.3], [0.08, -0.6], [0, -0.85], [-0.08, -0.6], [-0.1, 0.3]], 0.016);
}

// ---------- posts ----------
function post(K, W, style, S, x, y, z, side) {
  K.push(x, y, z, 0);
  const out = side > 0 ? 0 : Math.PI; // cloth streams away from the pad
  if (style === 'red') {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; boulder(K, Math.cos(a) * 0.4, 0.05, Math.sin(a) * 0.4, 0.38, 0.4, 0.34, i % 2 ? S.rock : S.rock2, { moss: 0.2, mossCol: S.moss }); }
    boulder(K, 0, 0.45, 0, 0.4, 0.3, 0.4, S.rock);
    K.mat(S.wood, 'wood'); limb(K, [[0, 0, 0], [0.05, 1.6, 0.03], [-0.04, 3.2, 0], [0, 4.6, 0]], 0.13, 0.07, { n: 8, seg: 7 });
    // perch
    K.mat(S.wood2, 'wood'); limb(K, [[-0.9, 3.25, 0.05], [0, 3.05, 0], [0.9, 3.3, -0.05]], 0.06, 0.05, { n: 6, seg: 6 });
    limb(K, [[0, 2.5, 0], [0.3, 2.8, 0], [0.55, 3.18, 0]], 0.04, 0.035, { n: 4, seg: 5 });
    K.mat(S.rope, 'rope'); for (const h of [1.2, 1.32, 3.0, 3.12, 4.3]) K.cyl(0, h, 0, 0.15 - h * 0.012, 0.15 - h * 0.012, 0.09, 8);
    // feathers tied to the perch
    for (const [fx, c] of [[-0.75, S.cloth], [-0.55, S.trim], [0.7, S.cloth2]]) {
      K.mat(S.rope, 'rope'); K.rod([fx, 3.22, 0], [fx, 2.85, 0], 0.012, 0.012, 3);
      K.mat(c, 'plain'); K.sway = 0.05; K.ball(fx, 2.62, 0, 0.07, 0.26, 0.02, 6, 5, { ao: 0 }); K.sway = 0;
    }
    K.mat(S.trim, 'plain', FX.gloss); K.ball(0, 4.68, 0, 0.12, 0.12, 0.12, 8, 6);
    clothAt(W, K, 0, 4.3, 0, out + side * 0.5); featherFlag(W, 2.0, 0.75, S); W.pop();
    clothAt(W, K, 0, 3.75, 0, out + side * 0.7); featherFlag(W, 1.2, 0.4, { ...S, cloth: S.trim, trim: S.cloth }); W.pop();
  } else if (style === 'stone') {
    K.mat(S.rock2, 'stone'); K.box(0, 0.05, 0, 1.0, 0.7, 1.0, { b: 0.06, ao: 0.3 });
    K.mat(S.rock, 'stone'); K.box(0, 0.48, 0, 0.8, 0.18, 0.8, { b: 0.04 });
    K.lathe(0, 0.55, 0, [[0.3, 0], [0.3, 0.15], [0.22, 0.25], [0.18, 3.3], [0.28, 3.42], [0.3, 3.6], [0, 3.6]], seg(12, 8));
    K.mat(S.trim, 'plain', FX.gloss);
    for (const h of [0.85, 3.75]) K.cyl(0, h, 0, 0.25, 0.25, 0.08, seg(12, 8));
    K.rod([-0.75, 3.6, -0.36], [0.75, 3.6, -0.36], 0.04, 0.04, 6); K.rod([0, 3.6, 0], [0, 3.6, -0.36], 0.04, 0.04, 6);
    for (const s of [-1, 1]) K.ball(s * 0.78, 3.6, -0.36, 0.08, 0.08, 0.08, 6, 4);
    // gilded wings crowning the column
    K.ball(0, 4.32, 0, 0.17, 0.17, 0.17, 10, 8);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      const L = 0.95 - k * 0.22;
      K.push(s * 0.1, 4.3, 0, 0, 0, s * (0.75 - k * 0.38));
      K.extrude([[0, -0.07], [s * L * 0.6, -0.1], [s * L, 0.02], [s * L * 0.5, 0.1], [0, 0.08]], -0.03, 0.03, { b: 0.01 });
      K.pop();
    }
    clothAt(W, K, 0, 3.58, -0.36, 0); banner(W, 1.25, 2.0, S); W.pop();
  } else {
    K.mat(S.wood, 'wood'); K.cyl(0, -1.5, 0, 0.24, 0.22, 2.5, seg(10, 6), { k0: 0.6 });
    K.mat(S.rope, 'rope'); for (let i = 0; i < 3; i++) K.cyl(0, 0.55 + i * 0.09, 0, 0.26, 0.26, 0.08, seg(10, 6));
    K.mat(0xf2ece0, 'wood'); K.cyl(0, 0.9, 0, 0.1, 0.07, 3.6, 8);
    K.mat(S.trim, 'plain'); for (const h of [1.6, 2.6]) K.cyl(0, h, 0, 0.1, 0.098, 0.4, 8);
    K.mat(S.wood2, 'wood'); K.box(0, 3.2, 0, 1.5, 0.1, 0.12, { b: 0.02 });
    // life ring
    K.push(0, 1.35, -0.2);
    for (let i = 0; i < 8; i++) { K.push(0, 0, 0, 0, 0, (i / 8) * TAU); K.mat(i % 2 ? 0xfaf4e4 : S.trim, 'plain', CFX.enamel); K.torus(0, 0, 0, 0.3, 0.08, 4, 6, TAU / 8); K.pop(); }
    K.pop();
    K.mat(0x3a4250, 'plain', FX.gloss); K.ball(0, 4.55, 0, 0.1, 0.1, 0.1, 8, 6);
    const ry = out + side * 0.5;
    K.push(0, 4.2, 0, ry); K.push(0.25, 0, 0, HP); K.torus(0, 0, 0, 0.32, 0.025, 12, 4); K.pop(); K.rod([0, 0, 0], [0.25, 0.3, 0], 0.015, 0.015, 3); K.rod([0, 0, 0], [0.25, -0.3, 0], 0.015, 0.015, 3); K.pop();
    clothAt(W, K, 0, 4.2, 0, ry); W.push(0.25, 0, 0); windsock(W, 1.9, 0.32, { ...S, cloth: 0xff6a2a }); W.pop(); W.pop();
    clothAt(W, K, 0, 3.6, 0, ry + side * 0.2); featherFlag(W, 1.1, 0.4, S); W.pop();
  }
  K.pop();
}

// ---------- broken bridge stubs ----------
function ropeBridge(K, S, hw, z0, len, drop, gy) {
  // deck path: level over the lip, then sagging down into the gap
  const fall = Math.min(1, 0.4 + drop * 0.3);
  const at = (t) => { const a = t * 1.3 * fall; return [z0 + t * len * (0.9 - 0.3 * t * fall), -(t * t * len * 0.8 * fall), Math.atan(1.6 * t * fall / 0.8)]; };
  for (const s of [-1, 1]) {
    const x = s * hw, y = gy(x, z0 - 0.3);
    K.mat(S.wood, 'wood'); K.cyl(x, y - 1.2, z0 - 0.3, 0.2, 0.17, 2.7, seg(10, 6), { k0: 0.6 });
    K.mat(S.wood2, 'wood'); K.cyl(x, y + 1.5, z0 - 0.3, 0.2, 0.1, 0.14, 8);
    K.mat(S.rope, 'rope'); for (let i = 0; i < 3; i++) K.cyl(x, y + 1.05 + i * 0.09, z0 - 0.3, 0.21, 0.21, 0.08, 8);
    // guy rope back to a stake
    const bz = z0 - 1.8, by = gy(x * 1.1, bz);
    K.tube(sag([x, y + 1.2, z0 - 0.3], [x * 1.1, by + 0.2, bz], 0.08, 5), 0.035, 5);
    K.mat(S.wood, 'wood'); K.rod([x * 1.1, by - 0.3, bz], [x * 1.12, by + 0.35, bz - 0.12], 0.08, 0.07, 6);
  }
  const n = Math.max(4, Math.round(len / 0.42));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    if (t > 0.45 && K.R() < 0.3 + t * 0.3) continue;
    const [z, y, a] = at(t), broken = t > 0.5 && K.R() < 0.5, w = hw * 2 * (broken ? K.rnd(0.45, 0.75) : 1);
    const x = broken ? (K.R() < 0.5 ? -1 : 1) * (hw - w / 2) : 0;
    K.mat(K.vary(S.wood2, 0.14), 'wood');
    K.rbox(x, y + 0.02, z, w, 0.08, 0.34, a * 0.95, K.rnd(-0.04, 0.04), K.rnd(-0.03, 0.03) * (1 + t * 3), { b: 0.015 });
  }
  K.mat(S.rope, 'rope');
  for (const s of [-1, 1]) {
    const x = s * (hw - 0.05), end = s > 0 ? 1 : 0.85, P = [], H = [];
    for (let i = 0; i <= 10; i++) { const t = (i / 10) * end, [z, y, a] = at(t); P.push([x, y, z]); H.push([x, y + 1.1 * (1 - t * 0.6), z + t * 0.3]); }
    const [lz, ly] = at(end), tail = Math.min(drop, 2.5);
    K.tube([[x, 0.02, z0 - 0.4], ...P, [x * 0.97, ly - tail * 0.6, lz + 0.05], [x * 0.95, ly - tail, lz]], 0.045, 5, { cap: true });
    H[0] = [s * hw, gy(s * hw, z0 - 0.3) + 1.2, z0 - 0.3];
    const h = H[10];
    K.tube([...H, [x, h[1] - tail * 0.7, h[2] + 0.1], [x * 0.98, h[1] - tail * 1.3, h[2] + 0.05]], 0.04, 5, { cap: true });
    for (let i = 2; i <= 10; i += 2) K.rod(P[i], H[i], 0.022, 0.022, 4);
  }
}

function stoneBridge(K, S, hw, z0, len, drop, gy) {
  const depth = clamp(drop, 1.5, 6);
  // deck slabs with a ragged end
  const cols = Math.max(3, Math.round((hw * 2) / 1.1)), cw = (hw * 2) / cols;
  for (let i = 0; i < cols; i++) {
    const x = -hw + (i + 0.5) * cw, L = len * K.rnd(0.55, 1.05) * (1 - 0.25 * Math.abs(x) / hw);
    let z = z0 - 0.8;
    while (z < z0 + L) {
      const d = Math.min(K.rnd(0.8, 1.3), z0 + L - z + 0.2), last = z + d >= z0 + L;
      K.mat(K.vary(S.rock, 0.06), 'stone');
      K.rbox(x, -0.2 - (last ? 0.08 : 0), z + d / 2, cw - 0.03, 0.45, d - 0.03, last ? K.rnd(0.05, 0.2) : 0, 0, last ? K.rnd(-0.08, 0.08) : 0, { b: 0.05 });
      z += d;
    }
    // the remains of the arch beneath
    const under = L * 0.8, pts = [[z0 - 1, -0.4], [z0 + under, -0.4], [z0 + under * 0.85, -1.0], [z0 + under * 0.5, -1.3 - depth * 0.15], [z0 + under * 0.2, -depth * 0.6 - 0.6], [z0 - 0.1, -depth - 0.5], [z0 - 1, -depth - 0.5]];
    K.push(x, 0, 0, -HP); K.mat(K.vary(S.rock2, 0.06), 'masonry'); K.extrude(pts, -cw / 2, cw / 2, { b: 0.03 }); K.pop();
  }
  for (const s of [-1, 1]) {
    const x = s * (hw - 0.2), y = Math.max(-0.5, gy(x, z0 - 0.5));
    K.mat(S.rock2, 'stone'); K.box(x, y - 0.2, z0 - 0.5, 0.7, 1.2, 0.7, { b: 0.05, ao: 0.3 });
    K.mat(S.rock, 'stone'); K.box(x, y + 0.8, z0 - 0.5, 0.55, 0.9, 0.55, { b: 0.05 });
    K.box(x, y + 1.32, z0 - 0.5, 0.72, 0.16, 0.72, { b: 0.04 });
    K.mat(S.trim, 'plain', FX.gloss); K.ball(x, y + 1.6, z0 - 0.5, 0.2, 0.2, 0.2, 10, 8);
    // parapet, snapping off sooner on one side
    const L = len * (s > 0 ? 0.6 : 0.35);
    for (let z = z0 - 0.1, i = 0; z < z0 + L; z += 0.7, i++) {
      const last = z + 0.7 >= z0 + L;
      K.mat(K.vary(S.rock, 0.06), 'stone');
      K.rbox(x, last ? 0.25 : 0.4, z + 0.33, 0.36, last ? 0.45 : 0.75, 0.66, last ? 0.15 : 0, last ? 0.2 : 0, 0, { b: 0.04 });
      if (!last) { K.mat(S.rock2, 'stone'); K.box(x, 0.84, z + 0.35, 0.46, 0.14, 0.7, { b: 0.03 }); }
    }
  }
  // fallen blocks caught on the ledge below
  for (let i = 0; i < count(4, 2); i++) {
    K.mat(K.vary(S.rock2, 0.08), 'stone');
    const s = K.rnd(0.4, 0.8);
    K.rbox(K.rnd(-hw, hw), -Math.min(drop, 5) + 0.1, z0 + len + K.rnd(0.5, 2.5), s * 1.3, s, s, K.rnd(0, 1), K.rnd(0, 3), K.rnd(0, 1), { b: 0.05 });
  }
}

function jettyStub(K, S, hw, z0, len, drop, gy) {
  const n = Math.max(4, Math.round(len / 0.4));
  for (let i = 0; i < n; i++) {
    const t = i / n, z = z0 - 0.4 + i * 0.4;
    if (t > 0.6 && K.R() < 0.4) continue;
    const cut = t > 0.5 ? K.rnd(0.4, 0.9) : 1, w = hw * 2 * cut, x = (K.R() < 0.5 ? -1 : 1) * (hw - w / 2);
    K.mat(K.vary(S.wood2, 0.12), 'wood');
    K.rbox(x, -0.02 - t * t * 0.3, z, w, 0.1, 0.36, t > 0.7 ? K.rnd(0.1, 0.5) : 0, K.rnd(-0.03, 0.03) * (1 + t * 4), t > 0.6 ? K.rnd(-0.2, 0.2) : 0, { b: 0.015 });
  }
  const deep = Math.max(drop, 1) + 1.5;
  K.mat(S.wood, 'wood');
  for (const s of [-1, 1]) {
    const x = s * (hw - 0.25), L = len * (s > 0 ? 1.05 : 0.7);
    K.beam([x, -0.18, z0 - 0.6], [x, -0.45, z0 + L], 0.18, 0.24);
    for (const [f, h] of [[0, 1.1], [0.75, s > 0 ? 0.8 : 0.1]]) {
      const z = z0 + L * f, lean = f ? 0.25 * s : 0;
      K.rod([x, -deep, z], [x + lean, h, z + Math.abs(lean)], 0.17, 0.15, 8, { k0: 0.55 });
      if (!f) { K.mat(S.rope, 'rope'); K.cyl(x, 0.75, z, 0.19, 0.19, 0.18, 8); K.tube(curve([[x, 0.85, z], [x + 0.1, 0.3, z + L * 0.4], [x + 0.25 * s, s > 0 ? 0.6 : -0.6, z0 + L * 0.75 + 0.25]], 8), 0.035, 5); K.mat(S.wood, 'wood'); }
    }
  }
}

// ---------- glow on the ground ----------
const GLOW_VS = `attribute float aI; varying vec2 vU; varying float vI; varying vec3 vW;
  void main(){ vU = uv; vI = aI; vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`;
const GLOW_FS = `uniform vec3 uC; uniform vec2 uNear; varying vec2 vU; varying float vI; varying vec3 vW;
  float chev(vec2 p, float z){ float d = abs(p.y - z + abs(p.x)*.8); return smoothstep(.09,.04,d)*smoothstep(.5,.42,abs(p.x)); }
  void main(){
    float near = vI < .5 ? uNear.x : uNear.y;
    float r = length(vU), an = atan(vU.x, vU.y);
    float ring = smoothstep(.05,.015,abs(r-1.45));
    float dash = step(.45, fract(an*16./6.2832 + uTime*.08))*smoothstep(.07,.03,abs(r-1.3));
    float ph = fract(uTime*.45 + vI*.5);
    float pulse = smoothstep(.12,0.,abs(r-mix(.3,1.5,ph)))*(1.-ph);
    float arrows = 0.;
    for (int i = 0; i < 2; i++) { float k = .35+.65*pow(.5+.5*sin(uTime*4.-float(i)*1.6), 2.); arrows += chev(vec2(vU.x*1.3, vU.y), -1.02+float(i)*.24)*k; }
    float halo = smoothstep(1.7, .2, r)*.12;
    float a = (ring*.8 + dash*.6 + pulse*.5 + arrows*1.1 + halo)*(.55+.75*near)*(.85+.15*sin(uTime*2.5));
    a *= exp(-length(vW-cameraPosition)*uFogDensity);
    gl_FragColor = vec4(hdDim(uC)*a*1.1, a*.2);
  }`;

function glowGeo(ends) {
  const p = [], uv = [], id = [], idx = [], n = 8, R = 1.8;
  ends.forEach((E, e) => {
    const b = p.length / 3;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const u = lerp(-R, R, i / n), v = lerp(-R, R, j / n), [x, z] = E.w(u, v);
      p.push(x, E.y + E.gy(u, v) + E.lift + 0.04, z); uv.push(u, v); id.push(e);
    }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = b + j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aI', new THREE.Float32BufferAttribute(id, 1));
  g.setIndex(idx);
  return g;
}

/** gap = { id, a: [x, z], b: [x, z], style, edge, bridge, width, side } */
export function buildGap(A, gap) {
  const obj = new THREE.Group(); obj.name = 'hm-gap' + (gap.id ? '-' + gap.id : '');
  A.scene.add(obj);
  if (headless()) return { obj };
  const style = STYLES[gap.style] ? gap.style : 'red', S = STYLES[style];
  const edge = gap.edge ?? 2, hw = Math.max(1, gap.width ?? 3), seed = seedOf(gap.id);
  const ground = (x, z) => { const y = A.ground(x, z); return Number.isFinite(y) ? y : 0; };
  const span = Math.hypot(gap.b[0] - gap.a[0], gap.b[1] - gap.a[1]);

  const ends = [[gap.a, gap.b], [gap.b, gap.a]].map(([[x, z], [tx, tz]], i) => {
    const yaw = Math.atan2(tx - x, tz - z), c = Math.cos(yaw), s = Math.sin(yaw), y = ground(x, z);
    const w = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    const raw = (u, v) => ground(...w(u, v)) - y;
    const grass = A.field?.mask ? A.field.mask('grass', x, z) : 0;
    return { x, y, z, yaw, w, raw, gy: (u, v) => clamp(raw(u, v), -0.6, 0.6), i, lift: lerp(0.1, 0.24, smooth(0.1, 0.6, grass)) };
  });

  const K = new Kit(seed), W = new Kit(seed + 1);
  for (const E of ends) {
    K.push(E.x, E.y, E.z, E.yaw);
    pad(K, style, S, E.gy, E.lift);
    // the post stands on whichever side has firmer footing
    const off = gap.bridge ? Math.max(2.3, hw + 0.9) : 2.3, pz = Math.min(0.4, edge - 1);
    const score = (s) => { const [x, z] = E.w(s * off, pz); return Math.abs(E.raw(s * off, pz)) + (A.land && !A.land(x, z) ? 2 : 0) + (A.blocked?.(x, z, 0.4) ? 1 : 0); };
    const side = gap.side ? Math.sign(gap.side) : score(-1) < score(1) - 0.2 ? -1 : 1;
    const py = clamp(E.raw(side * off, pz), -1.5, 1.5);
    if (E.raw(side * off, pz) < -1.5 && style !== 'wood') boulder(K, side * off, py - 1.5, pz, 0.9, 2.2, 0.9, S.rock2);
    post(K, W, style, S, side * off, py, pz, side);
    if (gap.bridge) {
      const len = clamp((span / 2 - edge) * 0.4, 1.5, 5), drop = Math.max(0.5, -E.raw(0, edge + len + 1));
      const z0 = edge - 0.2, lift = E.gy(0, Math.max(0, edge - 0.8));
      const g2 = (u, v) => E.gy(u, v) - lift;
      K.push(0, lift, 0);
      (style === 'stone' ? stoneBridge : style === 'wood' ? jettyStub : ropeBridge)(K, S, hw, z0, len, drop, g2);
      K.pop();
    }
    K.pop();
  }
  const solidMesh = solid(K.geometry(), { cast: !QUALITY.low }); solidMesh.name = 'hm-gap-props'; K.release();
  obj.add(solidMesh);
  const cloth = waveMesh(W); W.release();
  if (cloth) { cloth.name = 'hm-gap-cloth'; cloth.castShadow = !QUALITY.low; obj.add(cloth); }
  const u = { uC: { value: new THREE.Color(S.glow) }, uNear: { value: new THREE.Vector2() } };
  obj.add(fxMesh(glowGeo(ends), shader({ ...PREMULT, uniforms: u, vertexShader: GLOW_VS, fragmentShader: GLOW_FS }), 'hm-gap-glow', 3));

  let emit = 0;
  A.updaters.push((dt, t, cam) => {
    const V = viewer(A, cam); if (!V) return;
    const d0 = Math.hypot(V.x - ends[0].x, V.z - ends[0].z), d1 = Math.hypot(V.x - ends[1].x, V.z - ends[1].z);
    obj.visible = Math.min(d0, d1) < FAR;
    if (!obj.visible) return;
    const N = u.uNear.value;
    N.x = damp(N.x, smooth(9, 2.5, d0), 5, dt); N.y = damp(N.y, smooth(9, 2.5, d1), 5, dt);
    if (Math.min(d0, d1) < 30 && (emit -= dt) <= 0) {
      emit = 0.22 / clamp(QUALITY.k, 0.4, 1.4);
      const fx = fxOf(A); if (!fx) return;
      const E = d0 < d1 ? ends[0] : ends[1], a = rand(TAU), r = rand(0.6, 1.4);
      fx.spawn('mote', E.x + Math.cos(a) * r, E.y + 0.2, E.z + Math.sin(a) * r, { vx: Math.sin(E.yaw) * 0.8, vy: rand(0.8, 1.6), vz: Math.cos(E.yaw) * 0.8, c: S.glow, I: 1.6, s: rand(0.06, 0.12), s1: 0.02, life: rand(1, 1.6), fin: 0.2, fout: 0.5, flut: 0.4 });
    }
  });
  return { obj };
}
