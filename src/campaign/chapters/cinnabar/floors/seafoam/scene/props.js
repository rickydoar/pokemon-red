import * as THREE from 'three';
import { lerp } from '../../../../../../core.js';
import { FX, rgb, sag } from '../../../../../../hd/town/kit.js';
import { barrel, crate } from '../../../../../../hd/town/props.js';
import { Mesh3 } from '../../../../../../hd/cave/geo.js';
import { CFX } from '../../../../../../hd/cave/mats.js';
import { cluster } from '../../../../../../hd/cave/forms.js';
import * as P from '../../../../../../hd/cave/props.js';
import { ICE, GEM, V, seg, dress, body, icicle, pillar, drift, lump, slab, arch } from '../../../scene/foam-forms.js';
import { count } from '../../../scene/foam-fx.js';
import { WATER_Y } from './shape.js';

// Set pieces of the upper floors.

const { WOOD, WOOD_D, IRON } = P;
const wood = (K, c = WOOD) => K.mat(K.vary(c, 0.1), 'wood');
const iron = (K, c = IRON) => K.mat(c, 'plain', FX.gloss);
const rope = (K) => K.mat(0xd8b888, 'rope');
const snowCap = (K, x, y, z, rx, rz, h = 0.1) => { K.mat(0xe8f0ff); K.ball(x, y, z, rx, h, rz, 8, 4); };
export const STONE = 0x8c8aa4, STONE_D = 0x6c6e8c;

/** Runs a Mt. Moon prop and dresses the stones it drops as frosted rock. */
export function camp(C, fn, ...a) { const v0 = C.small.n; const r = fn(C, ...a); dress(C.small, v0, { snow: 0.4, flow: -1 }); C.claim(a[0], a[1], 2.5); return r; }

/** Lantern post whose arm reaches toward (tx, tz). */
export function post(C, x, z, tx, tz) {
  P.lampPost(C, x, z, Math.atan2(-(tz - z), tx - x));
  drift(C.ice, x, 0, z, 0.8, 0.3, 0.7); C.claim(x, z, 1.5);
}

/** Shaft lining and broken rim around a pit. */
export function pit(C, x, z, r, { col = 0x50c8ff, gate = 0, rim = true } = {}) {
  const M = C.ice, n = Math.round(r * 10);
  if (rim) for (let k = 0; k < n; k++) {
    const a = (k / n) * 6.283, d = r + 0.25;
    slab(M, C.R, x + Math.cos(a) * d, -0.3, z + Math.sin(a) * d, 0.45, 0.5 + C.R() * 0.4, 0.35, { rot: -a + Math.PI / 2, taper: 0.7, lean: [0, 0.2], glow: 0.4, snow: 0.6 });
  }
  for (let k = 0; k < 12; k++) { const a = (k / 12) * 6.283; icicle(M, x + Math.cos(a) * (r - 0.15), -0.35, z + Math.sin(a) * (r - 0.15), 0.4 + C.R() * 0.7, 0.08, { glow: 0.6 }); }
  const v0 = M.n, i0 = M.ni, m = 20, c = rgb(ICE.deep);
  for (let j = 0; j <= 4; j++) for (let k = 0; k < m; k++) { const a = (k / m) * 6.283, d = r - 0.1 - j * 0.05 + Math.sin(k * 2.3 + j) * 0.08; M.v(x + Math.cos(a) * d, -0.05 - j * 0.8, z + Math.sin(a) * d, 0, 1, 0, c, 1 - j * 0.18, 0, 0, 0.5, 1); }
  for (let j = 0; j < 4; j++) for (let k = 0; k < m; k++) { const a = v0 + j * m + k, b = v0 + j * m + ((k + 1) % m); M.tri(a, a + m, b); M.tri(b, a + m, b + m); }
  M.smooth(v0, i0);
  C.lightAt(x, 1.2, z, col, 1.4, 9);
  C.glow(x, -0.6, z, r * 1.8, col, 0.4, gate);
  for (let k = 0; k < count(26); k++) C.flake(x + C.r(-0.7, 0.7) * r, -1.2, z + C.r(-0.7, 0.7) * r, -C.r(1.5, 3.5), 0xc0ecff, { s: C.r(0.04, 0.08), k: 1.8, speed: 2.5, gate });
  C.claim(x, z, r + 1.5);
}

/** A frosted boulder like the ones Strength moves. */
export function rock(C, x, y, z, s = 1.6, M = C.solid) {
  lump(M, C.R, x, y + s * 0.6, z, s, s * 0.82, s * 0.95, STONE, { stone: true, snow: 0.95, glow: 0.5, sides: seg(20, 12), rings: seg(12, 8), planes: 10 });
  lump(M, C.R, x + s * 0.7, y + s * 0.25, z + s * 0.4, s * 0.42, s * 0.35, s * 0.4, STONE_D, { stone: true, snow: 0.8 });
  lump(M, C.R, x - s * 0.7, y + s * 0.22, z - s * 0.3, s * 0.4, s * 0.32, s * 0.4, STONE_D, { stone: true, snow: 0.8 });
  C.claim(x, z, s + 0.8);
}

/**
 * The survey hoist: a timber gantry with a cage. `down` hangs it over a pit; otherwise its cables rise to the roof.
 * (x, z) is the centre of the cage and `ry` faces the landing.
 */
export function hoist(C, x, z, ry, down) {
  const K = C.K, H = 5.2, top = down ? H : Math.max(H + 2, C.S.ceil(x, z) + 0.5);
  K.push(x, 0, z, ry);
  for (const s of [-1, 1]) for (const q of [-1, 1]) {
    wood(K, WOOD_D); K.beam([s * 2.1, -0.3, q * 1.7], [s * 1.6, H, q * 1.2], 0.3, 0.3);
    K.mat(0xf0a040); K.box(s * 2.0, 1.0, q * 1.6, 0.36, 0.3, 0.36);
  }
  wood(K);
  for (const s of [-1, 1]) {
    K.beam([s * 2.0, 1.6, -1.6], [s * 1.7, H - 0.6, 1.25], 0.16, 0.16);
    K.beam([s * 1.6, H, -1.6], [s * 1.6, H, 1.6], 0.3, 0.3);
  }
  for (const q of [-1, 1]) K.box(0, H + 0.1, q * 1.2, 4.2, 0.34, 0.34);
  K.box(0, H + 0.3, 0, 4, 0.3, 0.3);
  snowCap(K, 0, H + 0.48, 0, 1.8, 0.25);
  iron(K); K.torus(0, H - 0.3, 0, 0.45, 0.08, 16, 5); K.rod([0, H + 0.2, 0], [0, H - 0.3, 0], 0.05, 0.05, 5);
  // cage
  const y0 = down ? 0.05 : 0.25;
  K.mat(0xc08a58, 'planks'); K.box(0, y0, 0, 2.2, 0.18, 2.0);
  for (const s of [-1, 1]) for (const q of [-1, 1]) { wood(K, WOOD_D); K.box(s * 1.02, y0 + 1.2, q * 0.92, 0.12, 2.4, 0.12); rope(K); K.rod([s * 1.02, y0 + 2.4, q * 0.92], [0, y0 + 3.3, 0], 0.03, 0.03, 4); }
  wood(K); for (const q of [-1, 1]) K.box(0, y0 + 2.4, q * 0.92, 2.2, 0.14, 0.14);
  for (const s of [-1, 1]) { K.box(s * 1.02, y0 + 2.4, 0, 0.14, 0.14, 2); K.box(s * 1.02, y0 + 1.05, 0, 0.1, 0.1, 1.9); K.mat(0xe8643c, 'boards'); K.box(s * 1.02, y0 + 0.5, 0, 0.06, 0.7, 1.8); wood(K); }
  K.mat(0xe8643c, 'boards'); K.box(0, y0 + 0.5, -0.92, 2, 0.7, 0.06);
  rope(K); K.rod([0, y0 + 3.3, 0], [0, top - 0.3, 0], 0.05, 0.05, 5);
  if (!down) { rope(K); for (const s of [-0.5, 0.5]) K.rod([s, H, 0], [s, top, 0], 0.04, 0.04, 4); }
  // winch and brake beside the landing
  K.at(2.9, 0, 1.3, -0.5, () => {
    wood(K, WOOD_D); for (const s of [-0.5, 0.5]) K.box(s, 0.5, 0, 0.14, 1.1, 0.5);
    iron(K, 0x7a8094); K.rod([-0.5, 0.9, 0], [0.5, 0.9, 0], 0.26, 0.26, 10, { bottom: true });
    rope(K); K.rod([-0.35, 0.9, 0], [0.35, 0.9, 0], 0.3, 0.3, 10);
    iron(K); K.rod([0.6, 0.3, 0.2], [0.75, 1.5, 0.5], 0.04, 0.04, 5);
    K.mat(0xd83a30, 'plain', FX.gloss); K.ball(0.75, 1.55, 0.5, 0.1);
  });
  rope(K); K.rod([0.4, H - 0.4, 0], [2.9, 1.1, 1.3], 0.03, 0.03, 4);
  // boarding planks
  for (let i = 0; i < 4; i++) { wood(K, 0xc08a58); K.box(0, 0.04, 1.3 + i * 0.42, 1.8, 0.08, 0.38, { b: 0.01 }); }
  P.lamp(C, -1.2, H - 0.8, 1.3, 1.3, { power: 2.2, reach: 10 });
  const sig = K.world(1.2, H - 0.5, 1.4), winch = K.world(2.9, 0, 1.3);
  iron(K); K.cyl(1.2, H - 0.3, 1.4, 0.2, 0.12, 0.2, 8); K.rod([1.2, H - 0.1, 1.4], [1.2, H, 1.3], 0.03, 0.03, 4);
  K.pop();
  C.A.circ(winch.x, winch.z, 0.7);
  C.glow(sig.x, sig.y, sig.z, 1.6, 0x50ff90, 0.9, 1);
  C.glow(sig.x, sig.y, sig.z, 1.2, 0xff5040, 0.7, 2);
  if (down) pit(C, x, z, 1.9, { gate: 1, rim: false, col: 0x60c0ff });
  else {
    for (let i = 0; i < count(20); i++) C.flake(x + C.r(-1.2, 1.2), 0, z + C.r(-1.2, 1.2), 8, 0xffd8a0, { s: 0.04, k: 1.6, speed: 1, gate: 1 });
    C.lightAt(x, 7, z, 0xffc890, 1.2, 10);
  }
  C.claim(x, z, 5); C.block(x, z, 1.6);
}

/** Rowboat, bow toward local +Z. */
export function rowboat(C, x, y, z, ry, tilt = 0.15) {
  const K = C.K, L = 2.3;
  K.push(x, y, z, ry, 0.04, tilt);
  const hull = (u, v, k = 1) => { const t = u * 2 - 1, w = 0.95 * Math.pow(Math.max(0, 1 - t * t * (t > 0 ? 1 : 0.7)), 0.6) * k, a = v * Math.PI; return [Math.cos(a) * w, 0.75 - Math.sin(a) * 0.75 + t * t * 0.25, t * L, 0.7 + 0.3 * (1 - Math.sin(a))]; };
  K.mat(0xc8483c, 'planks'); K.grid(12, 8, (u, v) => hull(u, v), { two: true, su: 4, sv: 2 });
  K.mat(0xf0e8d8, 'planks'); K.grid(12, 2, (u, v) => hull(u, v * 0.12, 1.03), { two: true }); K.grid(12, 2, (u, v) => hull(u, 1 - v * 0.12, 1.03), { two: true });
  wood(K, 0xc08a58); for (const q of [-1, 0.2, 1.2]) K.box(0, 0.6, q, 1.6 - Math.abs(q) * 0.4, 0.07, 0.35);
  K.box(0, 0.2, 0, 0.9, 0.05, 3);
  K.mat(0xe8f0ff); K.ball(0, 0.3, -0.3, 0.5, 0.15, 1.1, 8, 4);
  wood(K, 0xd0a070); K.rod([-0.5, 0.7, -1.6], [0.9, 1.0, 1.8], 0.04, 0.04, 5); K.rbox(1.05, 1.03, 2.15, 0.22, 0.04, 0.8, -0.08, 0.39, 0);
  K.pop();
  C.claim(x, z, 3);
}

/** Striped measuring post. */
export function gauge(C, x, z, h = 3.4, dial = false) {
  const K = C.K; K.push(x, 0, z, 0);
  for (let i = 0; i < h / 0.4; i++) { K.mat(i % 2 ? 0xf4f4f0 : 0xd83a30); K.box(0, i * 0.4 + 0.2, 0, 0.22, 0.4, 0.22, { b: 0.01 }); }
  K.mat(0x2a3040); for (let i = 1; i < h / 0.4; i += 2) K.box(0.2, i * 0.4, 0, 0.2, 0.05, 0.26, { b: 0 });
  if (dial) {
    iron(K, 0xb08a50); K.rod([0, 1.6, 0.1], [0, 1.6, 0.25], 0.4, 0.4, 14, { bottom: true });
    K.mat(0xc8c0a8); K.rod([0, 1.6, 0.25], [0, 1.6, 0.27], 0.32, 0.32, 14);
    K.mat(0xd83a30); K.rbox(0.08, 1.68, 0.29, 0.04, 0.26, 0.02, 0, 0, -0.8, { b: 0 });
  }
  snowCap(K, 0, h + 0.05, 0, 0.2, 0.2);
  K.pop();
  C.A.circ(x, z, 0.3); C.claim(x, z, 1.2);
}

/** Lectern with an open logbook. */
export function lectern(C, x, z, ry) {
  const K = C.K; K.push(x, 0, z, ry);
  wood(K, WOOD_D); K.box(0, 0.5, 0, 0.16, 1.1, 0.16); K.box(0, 0.05, 0, 0.7, 0.1, 0.5);
  K.push(0, 1.1, 0, 0, 0.4);
  wood(K); K.box(0, 0, 0, 0.9, 0.06, 0.65);
  K.mat(0x8a3a40); K.box(0, 0.05, 0, 0.75, 0.04, 0.52, { b: 0 });
  K.mat(0xf4ecd8); for (const s of [-1, 1]) K.rbox(s * 0.18, 0.09, 0, 0.34, 0.04, 0.46, 0, 0, s * 0.08, { b: 0 });
  K.mat(0x5a6a80); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) K.box(s * 0.18, 0.115, -0.14 + i * 0.09, 0.22, 0.01, 0.02, { b: 0 });
  K.pop(); K.pop();
  C.A.circ(x, z, 0.4); C.claim(x, z, 1.2);
}

export function sled(C, x, z, ry) {
  const K = C.K;
  K.at(x, 0, z, ry, () => {
    K.mat(0xb07040, 'wood'); for (let i = -2; i <= 2; i++) K.box(i * 0.16, 0.35, 0, 0.13, 0.05, 1.6);
    K.mat(0xc83a30, 'plain', FX.gloss); for (const s of [-0.3, 0.3]) K.tube([[s, 0.05, -0.9], [s, 0.05, 0.7], [s, 0.25, 1.05], [s, 0.5, 0.95]], 0.03, 5);
    K.mat(WOOD_D, 'wood'); for (const s of [-0.3, 0.3]) for (const q of [-0.5, 0.5]) K.box(s, 0.2, q, 0.05, 0.3, 0.06);
    K.mat(0x4a7ab0, 'cloth'); K.box(0, 0.6, -0.2, 0.6, 0.45, 0.8, { b: 0.12 });
    snowCap(K, 0, 0.84, -0.2, 0.3, 0.4, 0.08);
  });
  C.collide(x, z, 0.7); C.claim(x, z, 1.5);
}

export function crates(C, x, z, ry) {
  C.K.at(x, 0, z, ry, () => { crate(C.K, 0.9, 0xc08a55); C.K.at(1, 0, 0.3, 0, () => barrel(C.K, 1)); snowCap(C.K, 0, 0.92, 0, 0.45, 0.45); });
  C.collide(x, z, 0.9); C.claim(x, z, 1.8);
}

/** Pennants strung between two points. */
export function pennants(C, a, b, n = 9) {
  const K = C.K, pts = sag(a, b, 0.7, n), cols = [0xe8503c, 0xf0b030, 0x40a0e0];
  rope(K); K.tube(pts, 0.02, 3);
  const dx = (b[0] - a[0]), dz = (b[2] - a[2]), l = Math.hypot(dx, dz), ux = (dx / l) * 0.22, uz = (dz / l) * 0.22;
  for (let i = 1; i < n; i++) {
    const [x, y, z] = pts[i], t = [[x - ux, y, z - uz], [x + ux, y, z + uz], [x, y - 0.5, z]];
    K.mat(cols[i % 3], 'cloth'); K.face(t, [-uz / 0.22, 0, ux / 0.22]); K.face(t, [uz / 0.22, 0, -ux / 0.22]);
  }
}

/** Floating slab of ice. */
export function floe(C, x, z, r, y = WATER_Y + 0.12, M = C.ice) {
  const n = 8, rot = C.r(0, 6), top = rgb(0xc8dcf8), side = rgb(0x48a0e8);
  const ring = Array.from({ length: n }, (_, k) => { const a = rot + (k / n) * 6.283, q = r * C.r(0.75, 1.15); return [x + Math.cos(a) * q, z + Math.sin(a) * q]; });
  const c = M.v(x, y + 0.03, z, 0, 1, 0, top, 1.1, 0.95, 1, 0.2, 0);
  const inn = ring.map(([a, b]) => M.v(lerp(x, a, 0.85), y, lerp(z, b, 0.85), 0, 1, 0, top, 1.05, 0.8, 1, 0.2, 0));
  for (let k = 0; k < n; k++) {
    const l = (k + 1) % n, [ax, az] = ring[k], [bx, bz] = ring[l], nx = (ax + bx) / 2 - x, nz = (az + bz) / 2 - z, nl = Math.hypot(nx, nz);
    M.otri(c, inn[k], inn[l]);
    const e = (px, pz, yy, col, up, kk = 1) => M.v(px, yy, pz, nx / nl, up, nz / nl, col, kk, 0.4, 0, 0.35, 0.3);
    M.quad(e(lerp(x, ax, 0.85), lerp(z, az, 0.85), y, top, 1), e(lerp(x, bx, 0.85), lerp(z, bz, 0.85), y, top, 1), e(bx, bz, y - 0.1, top, 0.5), e(ax, az, y - 0.1, top, 0.5));
    M.quad(e(ax, az, y - 0.1, side, 0), e(bx, bz, y - 0.1, side, 0), e(bx, bz, y - 0.8, side, 0, 0.6), e(ax, az, y - 0.8, side, 0, 0.6));
  }
}

/** Arch hung with icicles. */
export function rib(C, a, b, h, r = 0.9, o = {}) {
  const at = arch(o.solid ? C.solid : C.ice, a, b, h, r, o);
  for (let i = 0, n = count(o.n || 18); i < n; i++) {
    const p = at(0.2 + ((i + C.R()) / n) * 0.6), l = Math.min(p.y - 4.2, C.r(0.5, o.len || 1.8));
    if (l > 0.3) icicle(C.ice, p.x + C.r(-0.3, 0.3), p.y - r * 0.5, p.z + C.r(-0.3, 0.3), l, 0.08 + l * 0.08, { glow: o.iglow ?? 0.5, col: o.icol, top: o.itop });
  }
  C.claim(a[0], a[1], r + 1.5); C.claim(b[0], b[1], r + 1.5);
  return at;
}

/** Arch across the path at (x, z), spanning across direction (dx, dz). */
export function ribAcross(C, x, z, dx, dz, h, r, o = {}) {
  const l = Math.hypot(dx, dz), sx = -dz / l, sz = dx / l;
  const foot = (s) => { let d = 1; while (d < 14 && C.S.walkD(x + sx * s * d, z + sz * s * d) < (o.gap ?? 1.3)) d += 0.4; return [x + sx * s * d, z + sz * s * d]; };
  return rib(C, foot(-1), foot(1), h, r, o);
}

export function column(C, x, z, r = 1.3, o = {}) {
  pillar(C.solid, x, Math.min(C.S.floor(x, z), 0.5), z, C.S.ceil(x, z) + 0.5, r, { glow: 0.3, ...o });
  C.claim(x, z, r + 1.2); C.block(x, z, r * 0.9);
}

/** Tiered chandelier of icicles and crystal. */
export function chandelier(C, x, z, r, low, col = GEM.ice) {
  const top = C.S.ceil(x, z) + 0.8, len = top - low, hang = Math.min(len, r * 1.8 + 2), t0 = 1 - hang / len;
  body(C.ice, (t) => V(x, top - t * len, z), (t) => r * 0.4 * Math.pow(1 - t, 0.8) * (1 + 0.15 * Math.sin(t * 30)), ICE.blue, { top: ICE.pale, sides: seg(16, 10), rings: seg(18, 10), len, flute: 0.15, flutes: 9, snow: 0, glow: (t) => 0.2 + t * 0.8, flow: 1 });
  [[0.15, 1], [0.45, 0.68], [0.72, 0.4]].forEach(([t, k], i) => {
    const y = top - (t0 + t * (1 - t0)) * len, q = r * k;
    body(C.ice, (u) => V(x, y + 0.5 - u, z), (u) => q * Math.sin(u * Math.PI) ** 0.6 + 0.05, ICE.cyan, { top: ICE.pale, sides: seg(24, 12), rings: 6, rough: 0.2, flute: 0.1, flutes: 11, snow: 0.5, glow: 0.5, ao: () => 1 });
    for (let j = 0, n = count(26 * k + 6); j < n; j++) {
      const a = (j / n) * 6.283 + i, l = Math.min(y - low + 0.8, C.r(0.8, 2.6) * (0.6 + k * 0.6)), d = q * C.r(0.75, 0.98);
      icicle(C.ice, x + Math.cos(a) * d, y - 0.1, z + Math.sin(a) * d, l, 0.09 + l * 0.08, { col: ICE.cyan, top: ICE.white, glow: 0.7 });
    }
    for (let j = 0; j < 6; j++) { const a = j * 1.047 + i; C.gem(x + Math.cos(a) * q * 0.8, y, z + Math.sin(a) * q * 0.8, Math.cos(a), 0.5, Math.sin(a), 0.6 + k, 0.16 * (0.6 + k), j % 2 ? col : GEM.silver); }
  });
  C.gem(x, low + 1.2, z, 0, -1, 0, 1.6, 0.35, col);
  const y = low + hang * 0.5;
  C.lightAt(x, y - 1, z, col, 2.2, 18, { through: true });
  C.halo(x, y, z, r * 2.2, col, 0.2);
  C.refl.push({ x, y, z, col, size: r * 2, k: 1.1 });
  C.skyAt.push([x, z, r + 1]);
}

/** A great icicle and the spire rising to meet it, nearly touching. */
export function hourglass(C, x, z, r, col = GEM.violet) {
  const top = C.S.ceil(x, z) + 1, mid = 4.2;
  body(C.solid, (t) => V(x, -0.5 + t * (mid + 0.5), z), (t) => (t >= 1 ? 0 : r * (0.12 + 0.95 * Math.pow(1 - t, 1.6)) * (1 + 0.08 * Math.sin(t * 25))), ICE.violet, { top: ICE.pale, sides: seg(20, 12), rings: seg(16, 10), len: mid, flute: 0.14, flutes: 9, snow: 0.5, glow: (t) => 0.2 + t, flow: 1 });
  body(C.ice, (t) => V(x, lerp(top, mid + 0.8, t), z), (t) => (t >= 1 ? 0 : r * (0.1 + 1.5 * Math.pow(1 - t, 2.2)) * (1 + 0.07 * Math.sin(t * 40))), ICE.blue, { top: ICE.pale, sides: seg(22, 12), rings: seg(24, 12), len: top - mid, flute: 0.14, flutes: 10, twist: 1, snow: 0, glow: (t) => 0.2 + t, flow: 1 });
  for (let i = 0, n = count(28); i < n; i++) {
    const a = (i / n) * 6.283, k = C.r(0.15, 0.4), d = r * (0.1 + 1.5 * Math.pow(1 - k, 2.2)) * 0.95, l = C.r(1.2, 3.2);
    icicle(C.ice, x + Math.cos(a) * d, lerp(top, mid, k), z + Math.sin(a) * d, l, 0.12 + l * 0.08, { col: ICE.cyan, top: ICE.white, glow: 0.7 });
  }
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.3, ca = Math.cos(a), sa = Math.sin(a); C.gemsAt(x + ca * r * 0.75, 0.1, z + sa * r * 0.75, i % 2 ? 1.4 : 2.2, i % 2 ? GEM.ice : col, [ca * 0.5, 1, sa * 0.5], { n: 6, base: false, power: 0.6, reach: 8 }); }
  C.gem(x, mid + 0.4, z, 0, 1, 0, 0.7, 0.3, col);
  C.lightAt(x, mid, z, col, 2.4, 18, { through: true });
  C.halo(x, mid + 0.4, z, 5, col, 0.35);
  C.refl.push({ x, y: mid, z, col, size: 5, k: 1.1 });
  C.shards(x, 6, z, 5, 8, 0.9, [col, GEM.silver]);
  C.claim(x, z, r + 1); C.block(x, z, r * 1.1); C.skyAt.push([x, z, r * 2]);
}

/** Frames the narrow exit of a reserved chamber with jambs of ice, all outside the chamber. */
export function narrows(C, site, col = GEM.ice) {
  const [ex, ez] = site.exit, [cx, cz] = site.at, dx = ex - cx, dz = ez - cz;
  const [ox, oz] = Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx), 0] : [0, Math.sign(dz)], hw = site.exitW / 2;
  const at = (o, s) => [ex + ox * o - oz * s, ez + oz * o + ox * s];
  for (const s of [-1, 1]) {
    for (const [o, off, r, h] of [[2.4, 1.0, 0.8, 4.5], [2.8, 1.9, 1.2, 6.5], [5.5, 1.2, 0.9, 5]]) {
      const [x, z] = at(o, s * (hw + off));
      slab(C.solid, C.R, x, -0.5, z, r, h, r * 1.2, { taper: 0.65, lean: [0, 0], rot: Math.atan2(ox, oz) });
    }
    const [x, z] = at(2.6, s * (hw + 3.8));
    C.gemsAt(x, 0.2, z, 1.8, col, [-ox * 0.5, 1, -oz * 0.5], { n: 6, power: 1.2, reach: 9 });
    C.claim(...at(4, s * (hw + 2)), 3);
  }
  rib(C, at(3, -hw - 1.6), at(3, hw + 1.6), 6.2, 0.8, { n: 12, len: 1.1 });
  const [x, z] = at(5); C.lightAt(x, 4, z, col, 1, 9);
}

/** Glowing rails and studs marking a slick run. */
export function slick(C, pts, hw, col = 0x70d8ff) {
  const cv = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z))), n = Math.floor(cv.getLength() / 2.2), K = C.K;
  for (let i = 0; i <= n; i++) {
    const t = i / n, p = cv.getPointAt(t), d = cv.getTangentAt(t), ry = Math.atan2(d.x, d.z);
    K.phase = (i % 5) / 5; K.mat(col, 'plain', CFX.soft);
    K.at(p.x, 0.06, p.z, ry, () => { for (const s of [-1, 1]) K.box(s * hw, 0, 0, 0.16, 0.1, 1.3, { b: 0 }); K.rbox(0, 0, 0, 0.4, 0.08, 0.4, 0, 0.785, 0, { b: 0 }); });
    if (i % 3 === 0) C.lightAt(p.x, 1.5, p.z, col, 0.8, 7);
    for (let k = 0; k < 3; k++) C.flake(p.x + C.r(-hw, hw), 0.1, p.z + C.r(-1, 1), 0.8, col, { s: 0.05, k: 2.5, star: true, speed: 0.3 });
  }
  K.phase = 0;
}

/** Ring of prismatic crystals around a hidden hollow. */
export function prismRing(C, x, z, r, skip, cols) {
  C.U.uGrotto.value.set(x, z, r + 2, 1);
  for (let i = 0; i < 11; i++) {
    const a = skip + 0.8 + (i / 10) * 4.7, ca = Math.cos(a), sa = Math.sin(a), s = i % 3 === 1 ? 4.2 : C.r(2, 3);
    const d = r + 1.6 + s * 0.3;
    C.gemsAt(x + ca * d, 0.1, z + sa * d, s, cols[i % cols.length], [-ca * 0.45, 1, -sa * 0.45], { n: 9, alt: GEM.silver, power: s > 3.5 ? 1.2 : 0.6, reach: 10 });
  }
  const cy = C.S.ceil(x, z);
  cluster(C.gems, C.R, V(x, cy + 0.5, z), V(0, -1, 0), Math.min(4, cy - 5), cols[0], 10, cols[1]);
  C.halo(x, cy - 2.5, z, 5, cols[1], 0.2);
  C.lightAt(x, 5, z, cols[0], 0.9, 13, { through: true });
  C.shards(x, 5, z, 4, 10, 0.7, cols);
  for (let i = 0; i < count(160); i++) { const a = C.r(0, 6.28), d = Math.sqrt(C.R()) * (r + 2); C.flake(x + Math.cos(a) * d, C.r(0.2, 7), z + Math.sin(a) * d, C.r(0.5, 2), cols[i % cols.length], { s: C.r(0.03, 0.06), k: 3, speed: 0.25, star: i % 2 === 0 }); }
  C.claim(x, z, r + 4);
}

/** Surface of open water over the carved basins. */
export function waterSheet(S, mat) {
  const M = new Mesh3(4096), [x0, z0, x1, z1] = S.water.box, s = 0.7, nx = Math.ceil((x1 - x0 + 2) / s), nz = Math.ceil((z1 - z0 + 2) / s), map = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
  const dep = (x, z) => WATER_Y - S.floorRaw(x, z);
  const vid = (i, j) => { const k = j * (nx + 1) + i; if (map[k] < 0) { const x = x0 - 1 + i * s, z = z0 - 1 + j * s; map[k] = M.v(x, WATER_Y, z, 0, 1, 0, [0, 0, 0], 1, x, z, dep(x, z), 0); } return map[k]; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 - 1 + (i + 0.5) * s, z = z0 - 1 + (j + 0.5) * s;
    if (S.wetD(x, z) > 1.2 || S.floor(x, z) > WATER_Y + 0.25) continue;
    const a = vid(i, j), b = vid(i + 1, j), c = vid(i + 1, j + 1), d = vid(i, j + 1); M.tri(a, c, b); M.tri(a, d, c);
  }
  const m = new THREE.Mesh(M.geometry(), mat); m.renderOrder = 2; m.userData.noReflect = true;
  return m;
}

/** A live waterfall sheet, for waterMat. */
export function fallSheet(mat, x, z, top, w, dx, dz, reach = 2.4) {
  const M = new Mesh3(600), sx = -dz, sz = dx;
  for (const [layer, wk, off] of [[0, 1, 0], [1, 0.75, 0.4]]) {
    const nu = 10, nv = 18, v0 = M.n;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, out = Math.sqrt(v) * reach + Math.sin(u * Math.PI) * 0.5 + off, l = (u - 0.5) * w * wk * (0.85 + v * 0.3);
      M.v(x + dx * out + sx * l, lerp(top, WATER_Y - 0.2, v), z + dz * out + sz * l, dx, 0, dz, [layer, 0, 0], 1, v, u, 1, 1);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = v0 + j * (nu + 1) + i; M.quad(q, q + 1, q + nu + 2, q + nu + 1); }
  }
  const m = new THREE.Mesh(M.geometry(), mat); m.renderOrder = 2; m.userData.noReflect = true;
  return m;
}
