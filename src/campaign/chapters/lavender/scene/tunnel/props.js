import * as THREE from 'three';
import { curve, sag, mul } from '../../../../../hd/town/kit.js';
import { barrel, crate } from '../../../../../hd/town/props.js';
import { TFX } from './mats.js';
import { WARM } from './kit.js';

// Weathered mining gear and camp kit. Builders work in world space unless noted.

export const WOOD = 0x8a6446, WOOD_D = 0x5e4434, WOOD_G = 0x7a6c5e, IRON = 0x4a4442, RUST = 0x6e5446, ROPE = 0xb09a78;
const wood = (K, c = WOOD) => K.mat(K.vary(c, 0.12), 'wood');
const iron = (K, c = IRON) => K.mat(c, 'plain', TFX.gloss);
const rope = (K) => K.mat(ROPE, 'rope');

/** Oil lantern centred on local (x, y, z). `lit` false leaves the glass dark. */
export function lantern(C, x, y, z, s = 1.3, o = {}) {
  const K = C.K, lit = o.lit ?? true, body = o.body ?? 0x6a4a38;
  K.push(x, y, z, 0, 0, 0, s);
  if (lit) K.mat(0xffb050, 'plain', TFX.glow); else K.mat(0x8a8478, 'plain', TFX.gloss);
  K.lathe(0, -0.12, 0, [[0.06, 0], [0.105, 0.07], [0.105, 0.15], [0.06, 0.24]], 8);
  iron(K, body);
  K.lathe(0, -0.22, 0, [[0, 0], [0.12, 0.01], [0.13, 0.07], [0.08, 0.11], [0, 0.11]], 8);
  K.lathe(0, 0.1, 0, [[0.07, 0], [0.14, 0.02], [0.06, 0.1], [0.04, 0.15], [0, 0.15]], 8);
  for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.78, c = Math.cos(a), q = Math.sin(a); K.tube([[c * 0.1, -0.12, q * 0.1], [c * 0.135, 0, q * 0.135], [c * 0.1, 0.12, q * 0.1]], 0.014, 3); }
  K.torus(0, 0.31, 0, 0.06, 0.013, 8, 3);
  const w = K.world(0, 0, 0); K.pop();
  if (lit) {
    if (o.power !== 0) C.lightAt(w.x, w.y, w.z, WARM, o.power ?? 1.5, o.reach ?? 8);
    C.halo(w.x, w.y, w.z, 1.2 * s, WARM, o.halo ?? 0.38, { flicker: 1 });
  }
  return w;
}

/** Crooked post with a lantern hung from its arm (local +X). */
export function lanternPost(C, x, z, ry, o = {}) {
  const y = C.ground(x, z);
  C.group(x, z, 0, (K) => {
    K.push(x, y, z, ry);
    wood(K, WOOD_D); K.beam([0, -0.3, 0], [0.06, 3, 0.02], 0.24, 0.24, { b: 0.04 });
    wood(K); K.beam([-0.25, 2.8, 0], [1.05, 2.86, 0], 0.16, 0.16); K.beam([0.05, 2.2, 0], [0.6, 2.8, 0], 0.11, 0.11);
    rope(K); for (let i = 0; i < 3; i++) K.cyl(0.05, 2.62 + i * 0.07, 0.02, 0.17, 0.17, 0.06, 8);
    iron(K); K.rod([0.9, 2.8, 0], [0.9, 2.62, 0], 0.018, 0.018, 4);
    lantern(C, 0.9, 2.14, 0, 1.4, { power: o.power ?? 1.8, reach: o.reach ?? 9 });
    if (o.sign) {
      wood(K, 0xa88458); K.extrude([[-0.5, 1.35], [0.55, 1.35], [0.8, 1.55], [0.55, 1.75], [-0.5, 1.75]], 0.13, 0.2, { b: 0.02 });
      K.mat(0x3e2a1e); for (const s of [0.205, 0.125]) for (let i = 0; i < 3; i++) K.box(-0.28 + i * 0.3, 1.55, s, 0.2, 0.06, 0.02, { b: 0 });
    }
    K.pop();
  });
  for (let i = 0; i < 5; i++) C.stone(x + Math.cos(i * 1.3) * 0.28, z + Math.sin(i * 1.3) * 0.28, 0.2);
  if (C.P.walk(x, z) < 0.3) C.A.circ(x, z, 0.3);
  C.claim(x, z, 1);
}

function splinters(K, x, y, z, w, dir = [0, 1, 0]) {
  for (let i = 0; i < 4; i++) {
    const ox = K.rnd(-0.35, 0.35) * w, oz = K.rnd(-0.35, 0.35) * w, l = K.rnd(0.2, 0.6);
    const a = [x + ox * (1 - Math.abs(dir[0])), y + (dir[1] ? 0 : ox), z + oz];
    K.rod(a, [a[0] + dir[0] * l, a[1] + dir[1] * l, a[2] + dir[2] * l], w * 0.22, 0.01, 4);
  }
}

/**
 * Old timber set spanning `w` along local X. kind: 'full', 'broken' (one post and a stub of cap),
 * 'posts' (two snapped posts).
 */
export function timberSet(C, x, z, ry, w, h = 4.2, o = {}) {
  const K = C.K, hw = w / 2, kind = o.kind || 'full', c = Math.cos(ry), s = Math.sin(ry);
  const at = (lx, lz = 0) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const sides = kind === 'broken' ? [o.side || 1] : [-1, 1];
  for (const sd of sides) {
    const [px, pz] = at(sd * (hw + 0.2)), ph = kind === 'posts' ? h * K.rnd(0.45, 0.8) : h, tilt = K.rnd(-0.12, 0.12);
    C.group(px, pz, 2, () => {
      K.push(x, 0, z, ry);
      wood(K, WOOD_D); K.beam([sd * (hw + 0.3), -0.4, 0], [sd * hw, ph, tilt], 0.4, 0.4, { b: 0.05 });
      rope(K); for (let i = 0; i < 3; i++) K.cyl(sd * (hw + 0.3 * (1 - 1.3 / ph)), 1.2 + i * 0.08, tilt * 0.3, 0.27, 0.27, 0.07, 8);
      if (kind === 'posts') { wood(K, 0xa08060); splinters(K, sd * hw, ph - 0.05, tilt, 0.4); }
      else { iron(K, RUST); K.box(sd * (hw + 0.02), h - 0.4, tilt, 0.48, 0.12, 0.48, { b: 0.02 }); }
      if (o.lamp === sd) {
        wood(K); K.beam([sd * hw, 2.9, 0], [sd * (hw - 0.8), 3, 0], 0.12, 0.12);
        lantern(C, sd * (hw - 0.65), 2.5, 0, 1.2, { power: o.power ?? 1.1, reach: 7, lit: o.lit });
      }
      K.pop();
    });
    if (kind !== 'posts') C.group(x, z, 3, () => {
      K.push(x, 0, z, ry);
      wood(K); K.beam([sd * (hw + 0.08), h - 1.4, tilt], [sd * (hw - 1.2), h - 0.05, tilt], 0.24, 0.24);
      if (kind === 'broken') {
        const L = K.rnd(2.2, 3.2);
        wood(K); K.beam([sd * (hw + 0.8), h + 0.18, tilt], [sd * (hw - L), h - 0.15, tilt], 0.42, 0.42, { b: 0.05 });
        wood(K, 0xa08060); splinters(K, sd * (hw - L), h - 0.15, tilt, 0.4, [-sd, -0.1, 0]);
        rope(K); K.tube([[sd * (hw - L * 0.7), h - 0.3, tilt], [sd * (hw - L * 0.7) + 0.05, h - 1.2, tilt + 0.05], [sd * (hw - L * 0.7) - 0.04, h - 2, tilt]], 0.03, 4);
      }
      K.pop();
    });
    C.rubble(px, pz, 0.7, 4, 0.22);
    C.claim(px, pz, 0.9);
  }
  if (kind === 'full') C.group(x, z, 3, () => {
    K.push(x, 0, z, ry);
    wood(K); K.beam([-hw - 0.9, h + 0.2, 0], [hw + 0.9, h + 0.14, 0.05], 0.46, 0.46, { b: 0.05 });
    for (let i = 0; i < (o.lag ?? 4); i++) { wood(K, WOOD_G); K.rbox(K.rnd(-hw, hw), h + 0.48, K.rnd(-0.2, 0.2), 0.4, 0.1, K.rnd(1.6, 3), 0, K.rnd(-0.15, 0.15), 0, { b: 0.02 }); }
    if (o.hang) { rope(K); const hx = K.rnd(-1.5, 1.5); K.tube([[hx, h, 0], [hx + 0.05, h - 0.8, 0], [hx, h - 1.5, 0.05]], 0.03, 4); }
    K.pop();
  });
}

/** Sagging rope between two world points, with a frayed end when `cut`. */
export function ropeLine(C, a, b, drop = 0.6, o = {}) {
  C.group((a[0] + b[0]) / 2, (a[2] + b[2]) / 2, Math.max(a[1], b[1]) > 1.8 ? 3 : 0, (K) => {
    rope(K);
    const pts = sag(a, b, drop, 12);
    if (o.cut) {
      const half = pts.slice(0, 6), e = half[5];
      K.tube([...half, [e[0], e[1] - 0.6, e[2]], [e[0] + 0.08, Math.max(0.05, e[1] - 1.4), e[2]]], 0.035, 4);
    } else K.tube(pts, o.r ?? 0.035, 4);
    if (o.rags) for (let i = 2; i < 11; i += 3) {
      const [x, y, z] = pts[i]; K.mat(o.rags, 'cloth'); K.phase = K.R(); K.swayFn = (px, py) => Math.max(0, y - py) * 0.12;
      K.grid(1, 2, (u, v) => [x + (u - 0.5) * 0.22 * (1 - v * 0.5), y - v * 0.5, z + (u - 0.5) * 0.1], { two: true });
      K.swayFn = null; K.phase = 0;
    }
  });
}

/** Guide rope on short stakes along a list of [x, z]. */
export function ropeFence(C, pts) {
  const K = C.K; let prev = null;
  pts.forEach(([x, z], i) => {
    const y = C.ground(x, z), h = K.rnd(0.9, 1.15), tx = x + K.rnd(-0.12, 0.12), tz = z + K.rnd(-0.12, 0.12);
    wood(K, WOOD_D); K.beam([x, y - 0.3, z], [tx, y + h, tz], 0.14, 0.14);
    rope(K); K.cyl(tx, y + h - 0.22, tz, 0.11, 0.11, 0.1, 6);
    const top = [tx, y + h - 0.17, tz];
    if (prev) K.tube(i % 4 === 3 ? sag(prev, [(prev[0] + tx) / 2, y + 0.05, (prev[2] + tz) / 2], 0.3, 6) : sag(prev, top, 0.3, 8), 0.03, 4);
    prev = top;
  });
}

export function coil(K, x, y, z, r = 0.35) {
  rope(K); const pts = [];
  for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * 6.283 * 4, rr = r * (1 - t * 0.35); pts.push([x + Math.cos(a) * rr, y + 0.04 + t * 0.16, z + Math.sin(a) * rr]); }
  pts.push([x + r * 1.6, y + 0.03, z + 0.3]);
  K.tube(pts, 0.04, 4);
}

/** Remains of a mine railway. `wear` 0..1 removes sleepers and breaks the rails. Returns the curve. */
export function rails(C, pts, o = {}) {
  const K = C.K, g = 1.2, wear = o.wear ?? 0.3;
  const cv = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), L = cv.getLength();
  const n = Math.ceil(L / 0.85);
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = cv.getPointAt(t), T = cv.getTangentAt(t), fade = o.fade ? Math.min(1, wear + Math.max(0, t - 0.6) * 2) : wear;
    if (K.R() < fade * 0.6) continue;
    const len = (g + 0.7) * (K.R() < fade ? K.rnd(0.5, 0.8) : 1);
    wood(K, K.R() < 0.6 ? WOOD_D : 0x6e5c4c);
    K.rbox(p.x, C.ground(p.x, p.z) + 0.02, p.z, len, 0.09, 0.28, 0, Math.atan2(T.x, T.z) + K.rnd(-0.12, 0.12) * (0.3 + fade), K.rnd(-0.03, 0.03), { b: 0.02, skip: 'y' });
  }
  const m = Math.ceil(L / 0.7), prof = [[-0.06, 0], [0.06, 0], [0.03, 0.04], [0.04, 0.1], [-0.04, 0.1], [-0.03, 0.04]];
  for (const s of [-1, 1]) {
    let run = [], left = 4 + ((K.R() * 8) | 0), gap = 0;
    const end = () => { if (run.length > 2) { K.mat(K.vary(0x6a5a52, 0.12), 'plain'); K.sweep(run, prof); } run = []; };
    for (let i = 0; i <= m; i++) {
      const t = i / m, p = cv.getPointAt(t), T = cv.getTangentAt(t);
      if (o.fade && t > 0.75 + s * 0.08) break;
      if (gap > 0) { gap--; continue; }
      run.push([p.x - T.z * s * g / 2, C.ground(p.x, p.z) + 0.06, p.z + T.x * s * g / 2]);
      if (--left <= 0) { left = 5 + ((K.R() * 8) | 0); if (K.R() < wear * 1.3) { end(); gap = 1 + ((K.R() * 3) | 0); } }
    }
    end();
  }
  return cv;
}

/** Battered ore cart. `tip` rolls it onto its side. */
export function cart(C, x, z, ry, o = {}) {
  const K = C.K, tip = o.tip || 0, y = C.ground(x, z);
  K.push(x, y + (tip ? 0.75 : 0.12), z, ry, 0, tip);
  if (tip) K.push(0, -0.8, 0);
  iron(K, 0x3a3634); K.box(0, 0.4, 0, 1.0, 0.14, 1.9);
  for (const s of [-1, 1]) for (const q of [-1, 1]) {
    if (tip && s > 0 && q > 0) continue;
    K.push(s * 0.6, 0.26, q * 0.6, 0, 0, Math.PI / 2); iron(K, 0x5a504a); K.cyl(0, -0.06, 0, 0.25, 0.25, 0.12, 10, { bottom: true }); K.pop();
  }
  const ring = (w, d, h) => [[-w, h, -d], [w, h, -d], [w, h, d], [-w, h, d]];
  const lo = ring(0.55, 0.85, 0.47), hi = ring(0.78, 1.08, 1.3);
  K.mat(K.vary(0x7c5a40, 0.1), 'planks');
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4, a = lo[i], b = lo[j], c = hi[j], d = hi[i], mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2, l = Math.hypot(mx, mz);
    K.face([a, b, c, d], [mx / l, -0.25, mz / l], [0.7, 0.7, 1, 1]); K.face([a, b, c, d], [-mx / l, 0.25, -mz / l], 0.55);
  }
  K.face(lo, [0, 1, 0], 0.5); K.face(lo, [0, -1, 0], 0.5);
  iron(K, RUST);
  for (let i = 0; i < 4; i++) { K.beam(hi[i], hi[(i + 1) % 4], 0.1, 0.1, { ext: 0.1 }); K.beam(lo[i], hi[i], 0.09, 0.09); }
  for (const s of [-1, 1]) for (const q of [-0.4, 0.4]) K.beam([s * 0.58, 0.47, q], [s * 0.8, 1.3, q * 1.2], 0.05, 0.1);
  if (!tip) {
    K.mat(0x5e544c, 'soil'); K.ball(0, 1.15, 0, 0.7, 0.28, 1, 10, 5);
    for (let i = 0; i < 7; i++) { K.mat(K.vary(i % 3 ? 0x857a70 : 0xa86a48, 0.1), 'stone'); K.ball(K.rnd(-0.45, 0.45), 1.35, K.rnd(-0.7, 0.7), 0.22, 0.17, 0.2, 6, 4, { wob: 0.2 }); }
  }
  if (tip) K.pop();
  K.pop();
  if (C.P.walk(x, z) < 1) C.A.rect(x, z, 0.85, 1.15, ry);
  C.claim(x, z, 1.6);
}

export function pickaxe(K, x, y, z, ry, lean = 0.3) {
  K.push(x, y, z, ry, lean, 0);
  wood(K, 0xa88458); K.cyl(0, 0, 0, 0.035, 0.03, 1.05, 6);
  iron(K, 0x7a7470); K.tube(curve([[-0.4, 0.92, 0], [0, 1.05, 0], [0.4, 0.92, 0]], 6), (t) => 0.015 + 0.04 * Math.sin(t * Math.PI), 5);
  K.pop();
}
function shovel(K, x, y, z, ry, lean = 0.3) {
  K.push(x, y, z, ry, lean, 0);
  wood(K, 0xa88458); K.cyl(0, 0.25, 0, 0.03, 0.03, 1.1, 6);
  iron(K, 0x6e6864); K.extrude([[-0.14, 0.32], [0.14, 0.32], [0.13, 0.1], [0, 0], [-0.13, 0.1]], -0.015, 0.015, { b: 0.005 });
  K.pop();
}
export function bucket(K, x, y, z, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  wood(K); K.lathe(0, 0, 0, [[0.2, 0, 0.7], [0.27, 0.42], [0.24, 0.42], [0.2, 0.1, 0.5], [0, 0.1, 0.5]], 10);
  iron(K, RUST); K.cyl(0, 0.28, 0, 0.255, 0.262, 0.05, 10, { top: false }); K.torus(0, 0.42, 0, 0.25, 0.015, 8, 3, Math.PI);
  K.pop();
}

/** Crates, barrels and tools left behind. */
export function stash(C, x, z, ry, s = 1) {
  const K = C.K; K.push(x, C.ground(x, z), z, ry, 0, 0, s);
  crate(K, 0.95, 0x9a7450);
  K.at(1.0, 0, 0.25, 0.4, () => crate(K, 0.75, 0x8a6a4c));
  K.push(0.1, 0.95, 0, 0.5, 0, 0.06); crate(K, 0.6, 0xa07c56); K.pop();
  K.at(-1.0, 0, 0.2, 0, () => barrel(K, 1.05, 0x86603e));
  K.push(-0.9, 0.36, -0.9, 0.6, Math.PI / 2); K.push(0, -0.45, 0); barrel(K, 1, 0x7a5a3e); K.pop(); K.pop();
  pickaxe(K, 0.3, 0, 0.85, 0.2, -0.35); shovel(K, -0.3, 0, 0.8, -0.3, -0.3);
  coil(K, 1.1, 0.75, 0.25, 0.25);
  K.pop();
  if (C.P.walk(x, z) < 1.2) C.A.circ(x, z, 1.4 * s);
  C.claim(x, z, 1.8 * s);
}

/** Fallen beams and planks. */
export function fallen(C, x, z, ry, n = 4) {
  const K = C.K; K.push(x, C.ground(x, z), z, ry);
  for (let i = 0; i < n; i++) {
    const l = K.rnd(1.8, 3.4), a = K.rnd(-0.8, 0.8), ox = K.rnd(-0.8, 0.8), oz = K.rnd(-0.8, 0.8), dx = Math.cos(a) * l / 2, dz = Math.sin(a) * l / 2;
    wood(K, i % 2 ? WOOD_D : WOOD);
    K.beam([ox - dx, 0.12, oz - dz], [ox + dx, 0.15 + i * 0.16 + K.rnd(0, 0.3), oz + dz], i % 2 ? 0.3 : 0.36, i % 2 ? 0.28 : 0.1);
  }
  K.pop(); C.claim(x, z, 1.6);
}

/** Rickety scaffold against a wall, facing +Z. */
export function scaffold(C, x, z, ry, w = 5, h = 3) {
  const hw = w / 2;
  C.group(x, z, 2, (K) => {
    K.push(x, 0, z, ry);
    for (const s of [-1, 0, 1]) for (const q of [-1, 1]) { wood(K, WOOD_D); K.beam([s * hw, -0.3, q * 0.9], [s * hw + K.rnd(-0.1, 0.1), h + (q > 0 ? 1.1 : 0.6), q * 0.9], 0.22, 0.22); }
    for (const q of [-1, 1]) {
      wood(K); K.box(0, h - 0.15, q * 0.9, w + 0.6, 0.22, 0.2);
      K.beam([-hw, 0.3, q * 0.9], [0, h - 0.3, q * 0.9], 0.13, 0.15); K.beam([hw, 0.3, q * 0.95], [0, h - 0.3, q * 0.95], 0.13, 0.15);
    }
    const n = Math.floor(w / 0.42);
    for (let i = 0; i <= n; i++) { if (i === n - 2 || i === 3) continue; wood(K, i % 3 ? 0x9a7654 : WOOD_G); K.rbox(-hw + i * 0.42, h + 0.02, K.rnd(-0.08, 0.08), 0.38, 0.08, 2.2, 0, K.rnd(-0.04, 0.04), 0, { b: 0.015 }); }
    rope(K); K.tube(sag([-hw, h + 1, 0.9], [0, h + 1, 0.9], 0.25, 8), 0.03, 4); K.tube(sag([0, h + 1, 0.9], [hw, h + 1, 0.9], 0.3, 8), 0.03, 4);
    wood(K, 0xa07c56); for (const s of [-0.3, 0.3]) K.beam([hw * 0.5 + s, 0, 2.0], [hw * 0.5 + s, h + 0.7, 1.05], 0.08, 0.1);
    for (let i = 1; i < 9; i++) { if (i === 5) continue; const t = i / 9; K.box(hw * 0.5, t * (h + 0.7), 2.0 - 0.95 * t, 0.6, 0.06, 0.06, { b: 0 }); }
    K.at(-hw * 0.5, h + 0.06, 0, 0.3, () => crate(K, 0.65, 0x9a7450));
    bucket(K, -hw * 0.5 + 0.9, h + 0.06, 0.2);
    wood(K); K.box(-hw - 0.4, h + 1.05, 0.9, 1.1, 0.13, 0.13);
    lantern(C, -hw - 0.8, h + 0.55, 0.9, 1.2, { power: 1.3, reach: 8 });
    K.pop();
  });
  C.claim(x, z, hw + 0.5);
}

/** Winch frame over a shaft, with a bucket on a rope. */
export function winch(C, x, z, ry) {
  const K = C.K, h = 3.6;
  // the shaft mouth
  K.push(x, 0, z, ry);
  K.mat(0x0a0808); K.lathe(0, 0.03, 0, [[1.3, 0], [0, 0]], 16);
  for (let i = 0; i < 4; i++) { K.push(0, 0, 0, (i * Math.PI) / 2); wood(K, WOOD_D); K.box(0, 0.2 + (i % 2) * 0.05, 1.4, 3.4, 0.4, 0.36, { b: 0.04 }); K.pop(); }
  K.pop();
  C.group(x, z, 2, () => {
    K.push(x, 0, z, ry);
    for (const s of [-1, 1]) {
      for (const q of [-1, 1]) { wood(K, WOOD_D); K.beam([s * 1.6, -0.2, q * 1.2], [s * 1.4, h, 0], 0.24, 0.24); }
      wood(K); K.beam([s * 1.52, 1.3, -0.8], [s * 1.52, 1.3, 0.8], 0.15, 0.15);
    }
    wood(K); K.box(0, h, 0, 3.8, 0.32, 0.32, { b: 0.04 });
    iron(K, RUST); K.torus(0, h - 0.5, 0, 0.3, 0.06, 12, 5); K.rod([0, h - 0.1, 0], [0, h - 0.5, 0], 0.04, 0.04, 5);
    rope(K); K.rod([0.3, h - 0.5, 0], [0.3, 2.3, 0], 0.03, 0.03, 4); K.rod([-0.3, h - 0.5, 0], [-0.3, 1.3, 0.75], 0.03, 0.03, 4);
    // drum
    wood(K); K.rod([-1.5, 1.3, 0.75], [1.5, 1.3, 0.75], 0.16, 0.16, 8);
    rope(K); K.rod([-0.7, 1.3, 0.75], [0.1, 1.3, 0.75], 0.22, 0.22, 8, { bottom: true });
    iron(K, RUST); K.beam([1.75, 1.3, 0.75], [1.75, 0.9, 0.95], 0.06, 0.06); K.rod([1.5, 1.3, 0.75], [1.78, 1.3, 0.75], 0.04, 0.04, 5);
    bucket(K, 0.3, 1.3, 0, 1.6);
    lantern(C, 1.0, h - 0.65, 0.25, 1.1, { power: 0.9, reach: 6.5 });
    K.pop();
  });
  C.claim(x, z, 2.6);
}

// ---------------- camp ----------------

/** Canvas ridge tent. Opening faces +Z. */
export function tent(C, x, z, ry, col = 0xc8a060, trim = 0x5a7a4a) {
  const K = C.K; K.push(x, 0, z, ry);
  const H = 1.9, W = 1.4, L = 3;
  const S = (s, u, v) => { const k = Math.sin(u * Math.PI) * Math.sin(v * Math.PI); return [s * W * (1 - u) * (1 - 0.1 * k), H * u - 0.16 * k - 0.1 * Math.sin(v * Math.PI) * u, (v - 0.5) * L]; };
  for (const s of [-1, 1]) {
    K.mat(col, 'cloth'); K.grid(5, 6, (u, v) => [...S(s, 0.28 + u * 0.72, v), 0.85 + u * 0.2], { two: true, su: 2, sv: 3 });
    K.mat(trim, 'cloth'); K.grid(1, 6, (u, v) => [...S(s, u * 0.28, v), 0.8], { two: true, su: 0.6, sv: 3 });
  }
  K.mat(mul(col, 0.75), 'cloth'); K.face([[-W, 0, -L / 2], [W, 0, -L / 2], [0, H, -L / 2]], [0, 0, -1]);
  K.col(mul(col, 0.35)); K.face([[-W, 0, -L / 2 + 0.01], [W, 0, -L / 2 + 0.01], [0, H, -L / 2 + 0.01]], [0, 0, 1]);
  K.mat(mul(col, 0.8), 'cloth'); K.rbox(0.62, 1.05, -0.5, 0.02, 0.5, 0.5, 0, 0, 0.63, { b: 0 }); // patch
  for (const s of [-1, 1]) {
    K.mat(mul(col, 0.92), 'cloth'); K.grid(3, 3, (u, v) => [s * W * (1 - v) * (1 - u * 0.45), H * v, L / 2 + u * 0.25 * (1 - v)], { two: true });
    rope(K); K.tube([[0, H, s * L / 2], [0, 0, s * (L / 2 + 1)]], 0.018, 3);
    wood(K); K.cyl(0, -0.1, s * (L / 2 + 1), 0.04, 0.04, 0.3, 5); K.rod([0, 0, (s * L) / 2], [0, H + 0.15, (s * L) / 2], 0.045);
  }
  K.mat(0x4a7a8a, 'cloth'); K.box(0.3, 0.1, 0.1, 0.8, 0.18, 1.9, { b: 0.08 }); K.mat(0xe8e0cc, 'cloth'); K.box(0.3, 0.22, -0.65, 0.55, 0.12, 0.32, { b: 0.05 });
  K.pop();
  if (C.P.walk(x, z) < 1.5) C.A.rect(x, z, 1.4, 1.5, ry);
  C.claim(x, z, 2.2);
}

export function pack(K, x, z, ry, col = 0x6a8a48) {
  K.push(x, 0, z, ry);
  K.mat(col, 'cloth'); K.box(0, 0.42, 0, 0.62, 0.84, 0.42, { b: 0.14, ao: 0.3 }); K.mat(mul(col, 0.8), 'cloth'); K.box(0, 0.3, 0.22, 0.42, 0.36, 0.14, { b: 0.06 });
  K.mat(0xb8503c, 'cloth'); K.rod([-0.42, 0.98, 0], [0.42, 0.98, 0], 0.17, 0.17, 10, { bottom: true });
  K.mat(0x5a3e2a); for (const s of [-0.18, 0.18]) K.box(s, 0.5, 0.215, 0.05, 0.7, 0.02, { b: 0 });
  K.pop();
}

/** Small camp stove fire in a ring of stones. */
export function campfire(C, x, z) {
  const K = C.K;
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; C.stone(x + Math.cos(a) * 0.55, z + Math.sin(a) * 0.55, 0.17, 0x7a7068); }
  K.push(x, 0, z, 0.4);
  wood(K, 0x4a3226); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; K.rod([Math.cos(a) * 0.42, 0.05, Math.sin(a) * 0.42], [0, 0.38, 0], 0.07, 0.05, 5); }
  K.mat(0xff6020, 'plain', TFX.ember); K.ball(0, 0.08, 0, 0.33, 0.09, 0.33, 8, 4);
  K.phase = 0.3; K.swayFn = (px, py) => Math.max(0, py - 0.15) * 0.12;
  for (let i = 0; i < 5; i++) { const a = i * 1.26, d = i ? 0.13 : 0, h = i ? 0.38 : 0.6; K.mat(i ? 0xff8030 : 0xffc050, 'plain', TFX.glow); K.lathe(Math.cos(a) * d, 0.1, Math.sin(a) * d, [[0.05, 0], [0.13, h * 0.3], [0.07, h * 0.65], [0, h]], 6); }
  K.swayFn = null; K.phase = 0;
  iron(K); for (let i = 0; i < 3; i++) { const a = i * 2.09; K.rod([Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7], [0, 1.45, 0], 0.025, 0.025, 4); }
  K.rod([0, 1.45, 0], [0, 1.1, 0], 0.012, 0.012, 3); K.lathe(0, 0.82, 0, [[0, 0], [0.15, 0.02], [0.19, 0.14], [0.16, 0.27], [0.14, 0.27]], 10);
  wood(K, WOOD_D); K.rod([1.25, 0.2, -0.7], [1.4, 0.2, 0.7], 0.22, 0.2, 8, { bottom: true });
  K.pop();
  C.lightAt(x, 1, z, 0xff8a40, 1.8, 8); C.halo(x, 0.5, z, 2, 0xff8a40, 0.4, { flicker: 1 });
  for (let i = 0; i < 14; i++) C.mote(x + C.r(-0.2, 0.2), C.r(0.8, 2.2), z + C.r(-0.2, 0.2), 0xff9040, { rise: 1.2, drift: 0.3, k: 4, s: 0.03 });
  if (C.P.walk(x, z) < 0.8) C.A.circ(x, z, 0.75);
  C.claim(x, z, 1.6);
}

/** Rack of spare lanterns for travellers, with more waiting on a crate. Faces +Z. */
export function lanternRack(C, x, z, ry) {
  const bodies = [0x8a3a2e, 0x3e6a5a, 0x6a4a38, 0x3e5a7a, 0x9a7a3a];
  C.group(x, z, 2, (K) => {
    K.push(x, 0, z, ry);
    for (const s of [-1, 1]) { wood(K, WOOD_D); K.beam([s * 1.3, -0.2, 0], [s * 1.25, 2.5, 0], 0.16, 0.16); K.beam([s * 1.3, 0, 0.5], [s * 1.28, 0.9, 0], 0.1, 0.1); K.beam([s * 1.3, 0, -0.5], [s * 1.28, 0.9, 0], 0.1, 0.1); }
    wood(K); K.box(0, 2.4, 0, 3.1, 0.14, 0.14); K.box(0, 1.0, 0, 2.6, 0.08, 0.5);
    for (let i = 0; i < 4; i++) {
      const lx = -0.9 + i * 0.6; iron(K); K.rod([lx, 2.35, 0], [lx, 2.2, 0], 0.015, 0.015, 4);
      lantern(C, lx, 1.78 - (i % 2) * 0.08, 0, 1.15, { lit: i === 1 || i === 3, body: bodies[i], power: i === 1 ? 1.6 : 0, reach: 8, halo: 0.3 });
    }
    for (let i = 0; i < 3; i++) lantern(C, -0.7 + i * 0.7, 1.3, 0.02, 1.15, { lit: i === 1, body: bodies[(i + 2) % 5], power: 0, halo: 0.25 });
    // sign board
    wood(K, 0xb08a5c); K.box(0, 2.75, 0, 1.5, 0.45, 0.06);
    K.mat(0x4a2e1c); K.box(0, 2.73, 0.035, 0.16, 0.2, 0.02, { b: 0 }); K.box(0, 2.87, 0.035, 0.24, 0.05, 0.02, { b: 0 });
    for (const s of [-1, 1]) K.box(s * 0.42, 2.75, 0.035, 0.3, 0.05, 0.02, { b: 0 });
    K.pop();
  });
  const K = C.K; K.push(x, 0, z, ry);
  K.at(1.95, 0, 0.3, 0.3, () => crate(K, 0.7, 0xa07c56));
  lantern(C, 1.85, 0.95, 0.25, 1.1, { lit: false, body: bodies[0] }); lantern(C, 2.1, 0.95, 0.45, 1.0, { lit: true, body: bodies[4], power: 0, halo: 0.2 });
  // oil cans
  for (const [cx, cz] of [[-1.8, 0.3], [-1.75, -0.15]]) { iron(K, 0xa8442e); K.box(cx, 0.22, cz, 0.3, 0.44, 0.2, { b: 0.03 }); iron(K, 0xc8a040); K.cyl(cx + 0.07, 0.44, cz, 0.04, 0.04, 0.06, 6); }
  K.pop();
  if (C.P.walk(x, z) < 1) C.A.rect(x, z, 1.5, 0.5, ry);
  C.claim(x, z, 2.2);
}

/** Cairn of stacked stones marking the way. */
export function cairn(C, x, z, s = 1) {
  let y = C.ground(x, z);
  for (let i = 0; i < 4; i++) { const r = (0.42 - i * 0.08) * s; C.stone(x + C.r(-0.04, 0.04), z + C.r(-0.04, 0.04), r, 0x9a8e80, { y: y + r * 0.2, sy: 0.6, lift: 0.3 }); y += r * 0.85; }
  C.claim(x, z, 0.7);
}
