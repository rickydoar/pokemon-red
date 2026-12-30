import { rng, clamp, lerp, smooth } from '../../../../core.js';
import { QUALITY } from '../../../shared.js';
import { Solid, Leaves, ST, tube, frame, V, UP, TAU, dirA, lin, TILE } from './geo.js';
import { PAL } from './mats.js';
import { BARK, shelf, shroom, frond } from './floor.js';

// Old-growth giants, the roof of leaves they carry, root arches and hanging growth.

const Q = clamp(QUALITY.k, 0.4, 1.4);
const DK = 1 / Math.sqrt(clamp(Q, 0.6, 1.2));

/** One clump of foliage around c with radii rx, ry. */
export function clump(L, R, c, rx, ry, o = {}) {
  const { size = 2.2, density = 1, sw = 0.16, bias = 0, ao = 1, lod = 0, under = -1, up = 0.1, out = null, mix = 0.4 } = o;
  const far = lod > 0, cs = size * (far ? 1.6 : 1) * DK;
  const area = (rx * rx + rx * ry * 2) / 3;
  const n = Math.max(far ? 5 : 8, Math.round(((area * 12.5) / (cs * cs)) * 2.5 * density));
  const j = R() * 6, lb = (R() - 0.5) * 0.08;
  for (let i = 0; i < n; i++) {
    const dy = 1 - (2 * (i + 0.5)) / n, rr = Math.sqrt(Math.max(0, 1 - dy * dy)), a = i * 2.39996 + j;
    if (dy < under) continue;
    const dx = Math.cos(a) * rr, dz = Math.sin(a) * rr, k = 0.68 + R() * 0.3;
    let nx = dx, ny = dy + up, nz = dz;
    if (out) { nx = lerp(nx, out.x, mix); ny = lerp(ny, out.y, mix); nz = lerp(nz, out.z, mix); }
    const tile = far ? TILE.far : i % 4 === 0 ? TILE.dense : i % 2 ? TILE.leaf : TILE.leaf2;
    L.card(c.x + dx * rx * k, c.y + dy * ry * k, c.z + dz * rx * k, nx, ny, nz, cs * (0.8 + R() * 0.4), R() * TAU, tile, R(), sw + 0.04, ao * lerp(0.72, 1, dy * 0.5 + 0.5), bias + lb + dy * 0.1);
  }
  const nf = far ? 2 : 3;
  for (let i = 0; i < nf; i++) {
    const a = j + (i / nf) * TAU;
    L.card(c.x + Math.cos(a) * rx * 0.3, c.y + (i - 1) * ry * 0.2, c.z + Math.sin(a) * rx * 0.3, Math.cos(a) * 0.6, 0.1 + up, Math.sin(a) * 0.6, Math.min(ry * 1.9, rx * 1.6), (R() - 0.5) * 0.5, far ? TILE.far : TILE.dense, R(), sw, ao * 0.6, bias - 0.14, 1.3);
  }
  if (!far) for (let i = 0; i < Math.round(n * 0.22); i++) {
    const d = V(R() - 0.5, R() - 0.6, R() - 0.5).normalize();
    L.card(c.x + d.x * rx * 1.08, c.y + d.y * ry * 1.08, c.z + d.z * rx * 1.08, d.x, d.y + up, d.z, cs * 0.9, R() * TAU, TILE.sprig, R(), sw + 0.08, 1, bias + 0.06);
  }
}

/** Hanging growth: 'vine', 'moss' or a blossom color. */
export function hang(L, R, p, w, h, kind = 'vine', bias = 0) {
  const pal = L.pal, c = L.c;
  if (kind === 'moss') { L.use(PAL.moss); L.hang(p.x, p.y, p.z, w * 0.8, h * 1.15, TILE.moss, R(), 0.05, 0.3, 0.95, bias, R() - 0.5, R() - 0.5); }
  else if (kind === 'vine') { L.use(PAL.under); L.hang(p.x, p.y, p.z, w, h, TILE.vine, R(), 0.05, 0.4, 1, bias, R() - 0.5, R() - 0.5); }
  else { L.use(0, kind); L.hang(p.x, p.y, p.z, w, h, TILE.wisteria, R(), 0.05, 0.25, 1, bias + 0.15, R() - 0.5, R() - 0.5); }
  L.use(pal, c);
}

// ---------- sculpted trunk ----------
/**
 * A fluted, twisting trunk whose flutes flare into buttresses at the foot.
 * Returns { axis(y), surf(y, a, k) }.
 */
export function trunk(S, R, o) {
  const { H, r0, flare = 1.2, ribs = 7, twist = 1.2, lean = 0.8, lod = 0, top = H, hollow = null, moss = 0.5, y0 = -2.5 } = o;
  const la = R() * TAU, ph = R() * 6, ph2 = R() * 6;
  const ribA = Array.from({ length: ribs }, (_, i) => (i / ribs) * TAU + (R() - 0.5) * 0.4), ribL = ribA.map(() => 0.7 + R() * 0.6);
  const burls = Array.from({ length: 4 }, () => [R() * TAU, 1.5 + R() * (top * 0.6), 0.12 + R() * 0.12]);
  const axis = (y) => { const t = clamp(y / H, 0, 1.2); return V(Math.cos(la) * lean * t * 1.5 + Math.sin(t * 4 + ph) * 0.3 * r0 * t * 2, y, Math.sin(la) * lean * t * 1.5 + Math.cos(t * 3 + ph2) * 0.25 * r0 * t * 2); };
  const core = (y) => r0 * lerp(1, o.taper ?? 0.55, smooth(top * 0.3, top, y)) * (1 + 0.25 * Math.exp(-Math.max(y, 0) / 2));
  const angd = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const mult = (y, a) => {
    const tw = (twist * Math.max(y, 0)) / H, low = Math.exp(-Math.max(y, -0.3) / (1.6 + r0 * 0.6));
    let m = 0.9;
    for (let i = 0; i < ribs; i++) { const d = angd(a, ribA[i] + tw); const w = lerp(0.32, 0.2, low); m += Math.exp(-(d * d) / (w * w)) * (0.16 + flare * low * ribL[i]); }
    for (const [ba, by, bs] of burls) { const d = angd(a, ba), e = (y - by) / 0.9; m += bs * Math.exp(-(d * d) / 0.15 - e * e); }
    if (hollow) { const d = angd(a, hollow.a) / (hollow.w * (y > hollow.y ? 1 - 0.4 * Math.min(1, (y - hollow.y) / hollow.h) : 1)), e = (y - hollow.y) / hollow.h, q = d * d + e * e; if (q < 1) m = lerp(m, 1 - hollow.depth, smooth(1, 0.55, q)); else if (q < 2.2) m += 0.14 * Math.sin(((q - 1) / 1.2) * Math.PI); }
    return m;
  };
  const surf = (y, a, k = 1) => { const c = axis(y), r = core(y) * mult(y, a) * k; return c.set(c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r); };
  const sides = lod ? 10 : ribs * (o.detail || 5), segs = lod ? 7 : o.segs || 26;
  const rows = [], cs = [], ms = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, y = y0 + (top - y0) * Math.pow(t, 1.5), c = axis(y), row = [], mr = [];
    const cap = i === segs ? 0.5 : 1;
    for (let j = 0; j <= sides; j++) { const a = ((j % sides) / sides) * TAU, m = mult(y, a), r = core(y) * m * cap; row.push([c.x + Math.cos(a) * r, y, c.z + Math.sin(a) * r]); mr.push(m); }
    rows.push(row); cs.push([c.x, y, c.z]); ms.push(mr);
  }
  const circ = Math.max(2, Math.round((r0 * TAU) / 3));
  S.rings(rows, cs, (i, j, p, ny, st) => {
    const y = p[1], m = ms[i][j], low = Math.exp(-Math.max(y, -0.3) / (1.6 + r0 * 0.6));
    const rel = (m - 0.9) / (0.16 + flare * low);
    st.k = lerp(0.62, 1.05, clamp(rel, 0, 1)) * lerp(0.75, 1, smooth(-0.3, 1.2, y)) * lerp(1, 0.65, smooth(top * 0.6, top, y));
    if (m < 0.85) { st.k = 0.1; st.c = [0.3, 0.9, 1.0]; st.glow = 0.02; }
    st.moss = m < 0.85 ? 0 : moss + 0.35 * smooth(5, 0, y);
    st.u = (j / sides) * circ + (twist * y) / H * 0.5; st.v = y / 4.5;
  });
  return { axis, surf, core, ribA, ribL };
}

/** Surface roots running out from a trunk over the ground. `keep(x, z)` must hold along the whole root. */
export function groundRoots(S, R, x, z, r0, F, o = {}) {
  const { n = 6, len = 4, th = 0.4, col = BARK[0], angles = null, ok = () => true, keep = null, lod = 0 } = o;
  S.set(col, ST.bark, 0.5);
  const attr = (t, px, py, pz, ny, m, st) => { st.k = lerp(0.8, 0.95, t); st.moss = 0.55; };
  for (let i = 0; i < n; i++) {
    const a = angles ? angles[i % angles.length] : (i / n) * TAU + R() * 0.5, L = len * (0.7 + R() * 0.6), w = (R() - 0.5) * 0.8, t0 = th * (0.8 + R() * 0.4);
    const P = (d, da, y) => { const px = x + Math.cos(a + da) * d, pz = z + Math.sin(a + da) * d; return V(px, F.height(px, pz) + y, pz); };
    const held = (l) => { if (!keep) return true; for (let k = 1; k <= 6; k++) { const q = k / 6, d = r0 + l * q, b = a + w * 1.1 * q; if (!keep(x + Math.cos(b) * d, z + Math.sin(b) * d, t0)) return false; } return true; };
    let l = L; while (l > 1 && (!ok(x + Math.cos(a + w) * (r0 + l), z + Math.sin(a + w) * (r0 + l)) || !held(l))) l -= 0.7;
    if (l <= 1) continue;
    const pts = [P(r0 * 0.7, 0, t0 * 2.2), P(r0 + l * 0.2, w * 0.2, t0 * 0.6), P(r0 + l * 0.5, w * 0.6, t0 * 0.25 + (R() < 0.3 ? 0.25 : 0)), P(r0 + l * 0.8, w, 0), P(r0 + l, w * 1.1, -0.6)];
    tube(S, pts, (t) => t0 * lerp(1.2, 0.2, t), { seg: lod ? 4 : 10, sides: lod ? 4 : 7, attr, seed: R(), flat: 0.8 });
    if (!lod && R() < 0.7) { const s = R() < 0.5 ? 0.5 : -0.5; if (keep && ![P(r0 + l * 0.75, w + s, 0), P(r0 + l * 0.95, w + s * 1.4, 0)].every((p) => keep(p.x, p.z, t0 * 0.5))) continue; tube(S, [pts[2], P(r0 + l * 0.75, w + s, 0.05), P(r0 + l * 0.95, w + s * 1.4, -0.4)], (t) => t0 * lerp(0.5, 0.12, t), { seg: 5, sides: 5, attr, flat: 0.8 }); }
  }
}

// ---------- giant templates ----------
function giant(seed, lod) {
  const R = rng(seed), LR = rng(seed * 7 + lod), S = new Solid(), L = new Leaves();
  const col = BARK[seed % 4], H = 20 + R() * 5, r0 = 1.25 + R() * 0.4, fork = 8.5 + R() * 2.5;
  S.set(col, ST.bark, 0.4);
  const T = trunk(S, R, { H, r0, top: H - 4, flare: 1.3, ribs: 6 + (seed % 2), twist: (R() < 0.5 ? -1 : 1) * (1 + R()), lean: 0.6 + R() * 0.8, lod, moss: 0.4 });
  const attr = (t, x, y, z, ny, m, st) => { st.k = lerp(0.95, 0.65, smooth(fork, fork + 6, y)); st.moss = 0.6; st.sway = 0.08 * smooth(8, 22, y); };
  const pal = [PAL.deep, PAL.mid, PAL.warm][seed % 3], alt = pal === PAL.deep ? PAL.mid : PAL.deep;
  const nl = 5, a0 = R() * TAU;
  for (let i = 0; i < nl; i++) {
    const a = a0 + (i / nl) * TAU + (R() - 0.5) * 0.6, sp = 5.5 + R() * 2.5, y0 = fork - 1 + R() * 3, y1 = y0 + 3 + R() * 2.5, s = 2.8 + R() * 0.8;
    const st = T.axis(y0), d = dirA(a);
    const m1 = st.clone().addScaledVector(d, r0 + 0.8).setY(y0 + 1.2), mid = st.clone().addScaledVector(dirA(a + 0.15), sp * 0.55).setY(y0 + (y1 - y0) * 0.55), end = st.clone().addScaledVector(d, sp).setY(y1);
    tube(S, [st.clone().setY(y0 - 1.2), m1, mid, end], (t) => r0 * lerp(0.5, 0.1, t), { seg: lod ? 3 : 10, sides: lod ? 4 : 9, attr, seed: R(), shape: lod ? null : (t, an) => 1 + 0.08 * Math.sin(an * 3 + t * 8) });
    L.use(pal);
    clump(L, LR, end.clone().setY(y1 + 0.9), s, s * 0.62, { lod, out: d.clone().setY(0.3), sw: 0.2 });
    const e2 = mid.clone().addScaledVector(dirA(a + (i % 2 ? 0.9 : -0.9)), 3.4).setY(y1 - 1.4);
    if (!lod) tube(S, [mid, mid.clone().lerp(e2, 0.5).add(V(0, -0.3, 0)), e2], (t) => lerp(0.3, 0.07, t), { seg: 4, sides: 5, attr });
    L.use(alt);
    clump(L, LR, e2.clone().setY(e2.y + 0.5), s * 0.75, s * 0.5, { lod, out: d, sw: 0.2, bias: -0.04 });
    if (!lod) { hang(L, LR, mid, 1.8, 2.4 + LR() * 1.8, i % 2 ? 'moss' : 'vine'); if (i % 2) hang(L, LR, mid.clone().lerp(end, 0.5), 1.5, 2 + LR(), 'moss'); }
  }
  L.use(pal);
  for (let i = 0; i < 3; i++) clump(L, LR, T.axis(H - 4).addScaledVector(dirA(a0 + i * 2.1), 2.8), 3.6, 2.3, { lod, sw: 0.22, bias: 0.05 });
  clump(L, LR, T.axis(H - 2), 3.6, 2.2, { lod, sw: 0.22, bias: 0.08 });
  if (!lod) {
    const fa = R() * TAU;
    for (let i = 0; i < 6; i++) { const y = 1.6 + i * 0.38 + R() * 0.15, a = fa + ((i % 3) - 1) * 0.35; shelf(S, T.surf(y, a, 0.93), dirA(a), 0.45 - i * 0.04 + R() * 0.1, seed % 2 ? 0xe09a48 : 0xc88a58); }
    // ivy climbing one flank
    const va = R() * TAU; L.use(PAL.ivy);
    for (let k = 0; k < 34; k++) {
      const y = 0.4 + (k / 34) * (fork - 1) + R() * 0.4, a = va + y * 0.25 + (R() - 0.5) * (1.6 - y * 0.1), p = T.surf(y, a, 1.04);
      L.card(p.x, y, p.z, Math.cos(a), 0.35, Math.sin(a), (1.3 - y * 0.07) * (0.8 + R() * 0.4), R() * 6, TILE.ivy, R(), 0.02, 0.85, 0.05);
    }
    // epiphyte ferns in the crooks
    L.use(PAL.under);
    for (let k = 0; k < 3; k++) { const y = 3.5 + k * 1.7 + R(), a = R() * TAU, p = T.surf(y, a, 0.95); for (let i = 0; i < 6; i++) frond(L, R, p.x, p.y, p.z, a + (i - 2.5) * 0.45, 1.1 + R() * 0.5, 0.9, 1.8, 4); }
  }
  return { S, L, r: r0, col };
}

/** Free-standing canopy mass, several lobes around the origin. */
function mass(seed, lod, pal, alt) {
  const R = rng(seed), LR = rng(seed + lod * 11), L = new Leaves();
  const lobes = [[0, 0.4, 0, 3.4, 1.9]];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + R(); lobes.push([Math.cos(a) * 2.9, (R() - 0.6) * 1.8, Math.sin(a) * 2.9, 2.3 + R() * 0.6, 1.4 + R() * 0.4]); }
  lobes.forEach(([x, y, z, rx, ry], i) => {
    L.use(i % 3 === 1 ? alt : pal);
    clump(L, LR, V(x, y, z), rx, ry, { lod, size: 2.5, density: 0.8, out: V(x * 0.25, 0.35 + y * 0.3, z * 0.25).normalize(), ao: i ? 0.95 : 0.85, bias: y * 0.05 });
  });
  // flat backing so the sky stays hidden from straight below
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + seed, x = Math.cos(a) * 1.6, z = Math.sin(a) * 1.6, r = 3.6, ux = Math.cos(a) * r, uz = Math.sin(a) * r, y = 0.6 + i * 0.3;
    L.strip([[x + uz, y - 0.5, z - ux, ux, 0, uz, 0.2, -1, 0.1, 0, 0.1, 0.5, -0.15], [x - uz, y + 0.5, z + ux, ux, 0, uz, 0.2, -1, 0.1, 1, 0.1, 0.5, -0.15]], TILE.far, i * 0.3);
  }
  if (!lod) for (let i = 0; i < 2; i++) { const l = lobes[1 + i * 2]; hang(L, LR, V(l[0], l[1] - 0.6, l[2]), 1.8, 2 + LR() * 1.5, i ? 'moss' : 'vine'); }
  return { L };
}

export const GIANTS = [];
export function defineGrove(I) {
  GIANTS.length = 0;
  for (let i = 0; i < 3; i++) {
    const a = giant(4 + i, 0), b = giant(4 + i, 1);
    I.define('giant' + i, { lods: [a, b], dist: [45, 240], r: 10, h: 22, cast: true });
    GIANTS.push({ name: 'giant' + i, r: a.r, col: a.col });
  }
  [[PAL.deep, PAL.mid], [PAL.mid, PAL.deep], [PAL.warm, PAL.mid]].forEach(([p, q], i) => I.define('mass' + i, { lods: [mass(70 + i, 0, p, q), mass(70 + i, 1, p, q)], dist: [50, 240], r: 5, h: 0 }));
}

// ---------- one-off structures ----------
export const both = (C, pts, rad, o, col = BARK[1]) => {
  C.S.set(col, ST.bark, 0.5); C.s.set(col, ST.bark, 0.5);
  const cv = tube(C.S, pts, rad, o);
  tube(C.s, pts, rad, { ...o, seg: Math.max(3, Math.round((o.seg || 8) / 3)), sides: Math.max(4, Math.round((o.sides || 8) / 2)), shape: null });
  return cv;
};
export const bothClump = (C, R, c, rx, ry, pal, o = {}) => { C.L.use(pal); C.l.use(pal); clump(C.L, R, c, rx, ry, o); clump(C.l, R, c, rx, ry, { ...o, lod: 1 }); };

/** A limb reaching from a trunk out over the trail. Returns hanging points. */
export function bough(C, R, from, to, r, pal, o = {}) {
  const d = to.clone().sub(from), side = V(-d.z, 0, d.x).normalize(), len = d.length();
  const m1 = from.clone().lerp(to, 0.25).add(V(0, 1.3, 0)), m2 = from.clone().lerp(to, 0.62).addScaledVector(side, (R() - 0.5) * 2.4).add(V(0, 0.6, 0));
  const attr = (t, x, y, z, ny, m, st) => { st.k = lerp(0.95, 0.72, t); st.moss = 0.65; st.sway = t * 0.08; };
  const cv = both(C, [from, m1, m2, to], (t) => r * lerp(1.15, 0.18, t), { seg: 14, sides: 10, attr, seed: R(), shape: (t, a) => 1 + 0.08 * Math.sin(a * 3 + t * 9) }, o.col);
  const hooks = [];
  for (let i = 0; i < 3; i++) {
    const t = 0.4 + i * 0.22, p = cv.getPointAt(t), s = i % 2 ? 1 : -1;
    const e = p.clone().addScaledVector(side, s * (2.5 + R() * 1.5)).addScaledVector(d, 1.5 / len).add(V(0, 0.8 + R(), 0));
    both(C, [p, p.clone().lerp(e, 0.5).add(V(0, -0.2, 0)), e], (q) => r * lerp(0.4, 0.1, q), { seg: 5, sides: 6, attr }, o.col);
    bothClump(C, R, e.clone().add(V(0, 0.7, 0)), 2.3 + R() * 0.6, 1.4, i === 1 ? PAL.mid : pal);
    hooks.push(p.clone().lerp(e, 0.6));
  }
  bothClump(C, R, to.clone().add(V(0, 0.9, 0)), 3.0, 1.7, pal);
  bothClump(C, R, m2.clone().add(V(0, 1.5, 0)), 2.4, 1.4, pal, { ao: 0.85 });
  for (let i = 0; i < 5; i++) {
    const p = cv.getPointAt(0.3 + i * 0.14 + R() * 0.05), room = p.y - (o.floor ?? 5);
    if (room > 1) hang(C.L, R, p, 1.5 + R() * 0.8, Math.min(room, 1.8 + R() * 2.2), o.bloom && i % 2 ? o.bloom : i % 2 ? 'moss' : 'vine');
  }
  // ferns riding the limb
  C.L.use(PAL.under);
  for (let i = 0; i < 2; i++) { const p = cv.getPointAt(0.2 + i * 0.25); p.y += r * 0.5; for (let k = 0; k < 6; k++) frond(C.L, R, p.x, p.y, p.z, k * 1.05, 1.2, 0.9, 1.9, 3); }
  hooks.push(cv.getPointAt(0.5), cv.getPointAt(0.75));
  return hooks;
}

/** Liana slung between two points. */
export function liana(C, R, a, b, drop, leaves = true) {
  const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6, p = a.clone().lerp(b, t); p.y -= drop * 4 * t * (1 - t); pts.push(p); }
  C.S.set(0x6a5a40, ST.bark, 0.5);
  const cv = tube(C.S, pts, 0.1 + R() * 0.06, { seg: 14, sides: 5, attr: (t, x, y, z, ny, m, st) => { st.sway = Math.sin(t * Math.PI) * 0.15; } });
  if (leaves) {
    C.L.use(PAL.ivy);
    const n = Math.round(a.distanceTo(b) * 1.3);
    for (let i = 1; i < n; i++) { const t = i / n, p = cv.getPointAt(t); if (R() < 0.25) continue; C.L.card(p.x, p.y, p.z, R() - 0.5, 0.8, R() - 0.5, 0.7 + R() * 0.5, R() * 6, TILE.ivy, R(), Math.sin(t * Math.PI) * 0.15, 0.9, 0.05); }
    for (let i = 0; i < 3; i++) hang(C.L, R, cv.getPointAt(0.2 + R() * 0.6), 1.2, 1 + R() * 1.2, i % 2 ? 'moss' : 'vine');
  }
  return cv;
}

/** Hanging luminous pod on a tendril. */
export function pod(S, p, len, glows, col = 0x60e0d0) {
  S.set(0x4a6a3a, ST.smooth);
  tube(S, [p.clone(), V(p.x + 0.08, p.y - len * 0.5, p.z), V(p.x, p.y - len, p.z)], 0.022, { seg: 3, sides: 3, attr: (t, x, y, z, ny, m, st) => { st.sway = t * 0.05; } });
  S.set(col, ST.smooth, 0, 1.4, 0.05);
  S.lathe([[0.005, 0], [0.08, 0.08], [0.14, 0.22], [0.11, 0.34], [0.04, 0.42]], 8, { m: frame(V(p.x, p.y - len - 0.42, p.z), UP) });
  S.set(0x4a7a3a, ST.smooth, 0, 0, 0.05);
  S.lathe([[0.13, 0.33], [0.06, 0.44], [0.01, 0.47]], 6, { m: frame(V(p.x, p.y - len - 0.42, p.z), UP) });
  glows.push({ x: p.x, y: p.y - len - 0.22, z: p.z, r: 0.8, c: lin(col), k: 0.4 });
}

/** Braided roots arching over the trail. f = frame from trail.at(). */
export function arch(C, R, f, F, half, H, glows, o = {}) {
  const y0 = F.height(f.x, f.z), nx = -f.dz, nz = f.dx, col = BARK[(R() * 4) | 0], bloom = o.bloom || 0xc8a8ff;
  const W = (u, y, w) => V(f.x + nx * u + f.dx * w, y0 + y, f.z + nz * u + f.dz * w);
  const gy = (u, w) => { const p = W(u, 0, w); return F.height(p.x, p.z) - y0; };
  const skew = (R() - 0.5) * 0.2, ph0 = R() * 6;
  // centerline in local (u, y, w)
  const line = (t) => {
    const a = Math.PI * t, c = Math.cos(a), s = Math.sin(a);
    const u = -Math.sign(c) * Math.pow(Math.abs(c), 0.75) * half;
    const y = Math.pow(Math.max(s, 0), 0.7) * H * (1 + skew * c) + gy(u, 0) * (1 - s);
    return [u, y, Math.sin(t * 5 + ph0) * 0.5];
  };
  const thick = (t) => 0.72 + 0.8 * Math.pow(Math.abs(t * 2 - 1), 2.6);
  const attr = (t, x, y, z, ny, m, st) => { st.k = lerp(0.72, 1, smooth(0, 1.5, y - y0)) * clamp(1 + (m - 1) * 1.5, 0.75, 1.1); st.moss = 0.6; };
  // strands wind around the centerline
  const strandPts = (k, n, spread, turns, ph) => {
    const pts = [], N = 16;
    for (let i = -1; i <= N + 1; i++) {
      const t = clamp(i / N, 0, 1), [u, y, w] = line(t), [u2, y2] = line(clamp(t + 0.01, 0, 1)), [u1, y1] = line(clamp(t - 0.01, 0, 1));
      let tu = u2 - u1, ty = y2 - y1; const l = Math.hypot(tu, ty) || 1; tu /= l; ty /= l;
      const a = (k / n) * TAU + t * turns * TAU + ph, r = thick(t) * spread * (1 + 0.5 * Math.pow(Math.abs(t * 2 - 1), 4));
      let pu = u - ty * Math.cos(a) * r, py = y + tu * Math.cos(a) * r, pw = w + Math.sin(a) * r;
      if (i < 0 || i > N) { py -= 1.8; pu *= 1.15; pw *= 1.4; }
      pts.push(W(pu, py, pw));
    }
    return pts;
  };
  both(C, strandPts(0, 1, 0, 0, 0), (t) => thick(t) * 0.75, { seg: 44, sides: 14, attr, seed: R(), twist: 4, shape: (t, a) => 1 + 0.1 * Math.sin(a * 5 + t * 6) }, col);
  for (let k = 0; k < 4; k++) both(C, strandPts(k, 4, 0.72, 1.3, ph0), (t) => thick(t) * 0.42 * (0.85 + 0.3 * Math.sin(t * 13 + k)), { seg: 40, sides: 7, attr, seed: R() }, col);
  // loose strands that bow away from the bundle
  for (let k = 0; k < 2; k++) {
    const s = k ? 1 : -1, pts = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10, [u, y, w] = line(t), b = Math.sin(Math.PI * t); pts.push(W(u * (1 + 0.12 * (1 - b)), y + (k ? 0.75 : 0.1) * b - (i === 0 || i === 10 ? 1.5 : 0), w + s * (1.5 * (1 - b) + 0.75 * Math.abs(Math.sin(t * 7 + k)) + 0.2))); }
    both(C, pts, (t) => 0.26 + 0.3 * Math.pow(Math.abs(t * 2 - 1), 2), { seg: 30, sides: 7, attr, seed: R() }, col);
  }
  const feet = [W(-half, 0, 0), W(half, 0, 0)];
  for (const [i, p] of feet.entries()) {
    const out = Math.atan2(nz, nx) + (i ? 0 : Math.PI);
    groundRoots(C.S, R, p.x, p.z, 0.8, F, { n: 6, len: 3.5, th: 0.38, col, angles: [-1.6, -1, -0.4, 0.3, 1, 1.6].map((a) => a + out), ok: o.ok, keep: o.keep });
  }
  // growth along the crown
  const at = (t, up = 0) => { const [u, y, w] = line(t); return W(u, y + up, w); };
  for (let i = 0; i < 11; i++) {
    const t = 0.12 + (i / 10) * 0.76 + (R() - 0.5) * 0.03;
    if (i % 4 === 3) continue;
    const p = at(t, thick(t) * 0.9), s = 1.1 + R() * 0.8;
    p.x += f.dx * (R() - 0.5); p.z += f.dz * (R() - 0.5);
    bothClump(C, R, p, s * 1.25, s * 0.75, i % 3 ? PAL.mid : PAL.warm, { size: 1.15, sw: 0.06, bias: 0.04 });
    C.L.use(0, bloom);
    for (let k = 0; k < 4; k++) { const a = R() * TAU; C.L.card(p.x + Math.cos(a) * s * 1.1, p.y + (R() - 0.2) * s * 0.6, p.z + Math.sin(a) * s * 1.1, Math.cos(a), 0.5, Math.sin(a), 0.6, R() * 6, TILE.bloom, R(), 0.06, 1, 0.2); }
  }
  C.L.use(PAL.under);
  for (let i = 0; i < 6; i++) { const t = 0.15 + R() * 0.7, p = at(t, thick(t) * 0.7); for (let k = 0; k < 6; k++) frond(C.L, R, p.x, p.y, p.z, k * 1.05 + i, 1.1 + R() * 0.4, 1, 1.9, 4); }
  for (let i = 0; i < 12; i++) {
    const t = 0.2 + (i / 11) * 0.6 + (R() - 0.5) * 0.02, p = at(t, -0.2), room = p.y - y0 - 4.7;
    if (room > 0.7) hang(C.L, R, p, 1.3 + R() * 0.5, Math.min(room, 1 + R() * 1.6), i % 3 === 0 ? bloom : i % 3 === 1 ? 'moss' : 'vine', 0.03);
  }
  for (const t of [0.33, 0.45, 0.56, 0.67]) { const p = at(t + (R() - 0.5) * 0.03, -0.3), len = Math.min(1.6, p.y - y0 - 4.8) * (0.6 + R() * 0.4); if (len > 0.4) pod(C.S, p, len, glows, o.pod); }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const t = s < 0 ? 0.06 + i * 0.025 : 0.94 - i * 0.025, [u, y, w] = line(t), d = V(f.dx, 0, f.dz).multiplyScalar(i % 2 ? 1 : -1); shelf(C.S, W(u, y + 0.6, w).addScaledVector(d, thick(t) * 0.8), d, 0.35 - i * 0.04); }
  return feet;
}

/** The Elder: a colossal hollow tree with a glowing heart. Faces +dir (angle). */
export function elder(C, R, x, z, F, face, glows, ok, keep) {
  const y0 = F.height(x, z) - 0.3, col = 0x9a8068, r0 = 3.8, H = 34;
  const S = new Solid(), s = new Solid();
  const spec = { H, r0, top: 22, taper: 0.7, flare: 1.1, ribs: 9, twist: 1.3, lean: 0.4, moss: 0.45, hollow: { a: face, y: 3.0, w: 0.4, h: 3.4, depth: 0.6 }, detail: 8, segs: 48 };
  S.set(col, ST.bark, 0.4); s.set(col, ST.bark, 0.4);
  const T = trunk(S, rng(555), spec); trunk(s, rng(555), { ...spec, lod: 1 });
  C.S.stamp(S, x, y0, z); C.s.stamp(s, x, y0, z);
  const O = V(x, y0, z), W = (p) => p.clone().add(O);
  groundRoots(C.S, R, x, z, r0 * 1.6, F, { n: 8, len: 7, th: 0.75, col, angles: T.ribA.filter((a) => Math.abs(Math.atan2(Math.sin(a - face), Math.cos(a - face))) > 0.5), ok, keep });
  groundRoots(C.s, R, x, z, r0 * 1.6, F, { n: 6, len: 6, th: 0.75, col, angles: T.ribA, ok, keep, lod: 1 });
  // braided strands climbing the trunk
  const attr = (t, px, py, pz, ny, m, st) => { st.k = lerp(0.95, 0.65, smooth(10, 20, py - y0)); st.moss = 0.6; };
  for (let i = 0; i < 5; i++) {
    const a = face + 0.75 + i * 1.15, pts = [];
    for (let k = 0; k <= 6; k++) { const y = k * 2.2 - 0.5; pts.push(W(T.surf(y, a + (i % 2 ? 1 : -1) * Math.sin(k * 0.8) * 0.15 + k * 0.05, 0.97))); }
    tube(C.S, pts, (t) => 0.55 * (0.4 + 0.7 * Math.sin(Math.PI * clamp(t, 0.05, 0.95))), { seg: 20, sides: 8, attr, seed: R(), col });
  }
  // crown
  const hooks = [];
  for (let i = 0; i < 8; i++) {
    const a = face + ((i + 0.5) / 8) * TAU + (R() - 0.5) * 0.4, d = dirA(a), y = 9 + R() * 5, sp = 11 + R() * 4, y1 = y + 4 + R() * 4;
    const st = W(T.axis(y - 1.5)), m1 = W(T.axis(y + 1.5).addScaledVector(d, 4)), m2 = W(dirA(a + 0.2).multiplyScalar(sp * 0.65).setY(y1 - 1.5)), e = W(d.clone().multiplyScalar(sp).setY(y1));
    both(C, [st, m1, m2, e], (t) => lerp(1.4, 0.25, t), { seg: 16, sides: 11, attr, seed: R(), shape: (t, an) => 1 + 0.1 * Math.sin(an * 4 + t * 8) }, col);
    bothClump(C, R, e.clone().add(V(0, 1.2, 0)), 5, 3, i % 2 ? PAL.deep : PAL.mid, { size: 3, out: d.clone().setY(0.3), sw: 0.22 });
    bothClump(C, R, m2.clone().add(V(0, 2.4, 0)), 4, 2.5, PAL.deep, { size: 3, sw: 0.2 });
    const e2 = m2.clone().addScaledVector(dirA(a + (i % 2 ? 1 : -1)), 5).add(V(0, -1.5, 0));
    both(C, [m2, m2.clone().lerp(e2, 0.5), e2], (t) => lerp(0.5, 0.12, t), { seg: 6, sides: 6, attr }, col);
    bothClump(C, R, e2.clone().add(V(0, 0.8, 0)), 3.4, 2.1, PAL.mid, { size: 2.6, sw: 0.2 });
    for (let k = 0; k < 4; k++) hang(C.L, R, m1.clone().lerp(e, 0.25 + k * 0.2), 2.4, 3 + R() * 3, k % 2 ? 'moss' : 'vine');
    if (Math.cos(a - face) > -0.3) for (let k = 0; k < 3; k++) pod(C.S, m2.clone().lerp(k ? e : m1, k === 2 ? 0.6 : 0.2), 3 + R() * 3, glows);
    hooks.push(m1.clone().lerp(m2, 0.7));
  }
  for (let i = 0; i < 5; i++) bothClump(C, R, W(dirA(i * 1.26).multiplyScalar(i ? 5 : 0).setY(i ? 21 : 24)), 6, 3.4, PAL.deep, { size: 3.2, sw: 0.2, bias: 0.05 });
  // glowing heart in the hollow: a floating seed of light above a bed of fungi
  const fd = dirA(face), fs = dirA(face + Math.PI / 2), heart = W(T.axis(3.1).addScaledVector(fd, T.core(3.1) * 0.68));
  C.S.set(0x70e8e0, ST.smooth, 0, 2.4, 0.04);
  C.S.lathe([[0.01, -0.55], [0.22, -0.3], [0.32, 0], [0.22, 0.3], [0.01, 0.55]], 12, { m: frame(heart, UP, 1.5) });
  // roots cradling the seed
  for (let i = 0; i < 5; i++) { const q = (i / 5) * TAU, o = V(Math.cos(q), 0, Math.sin(q)); tube(C.S, [heart.clone().add(V(0, -3.4, 0)), heart.clone().addScaledVector(o, 0.3).add(V(0, -1.6, 0)), heart.clone().addScaledVector(o, 0.8).add(V(0, -0.5, 0)), heart.clone().addScaledVector(o, 0.6).add(V(0, 0.5, 0))], (t) => lerp(0.2, 0.03, t), { seg: 10, sides: 6, col: 0x5a4a40 }); }
  for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU, p = heart.clone().addScaledVector(fs, Math.cos(q) * 1.0).add(V(0, Math.sin(q) * 1.3, 0)).addScaledVector(fd, 0.2); C.S.set(0x70e8e0, ST.smooth, 0, 2, 0.06); C.S.lathe([[0.01, -0.12], [0.07, 0], [0.01, 0.12]], 6, { m: frame(p, UP) }); }
  for (let i = 0; i < 6; i++) { const p = heart.clone().addScaledVector(fs, (R() - 0.5) * 1.8).addScaledVector(fd, 0.3 + R() * 0.8); p.y = F.height(p.x, p.z) - 0.05; shroom(C.S, R, p, V((R() - 0.5) * 0.5, 1, (R() - 0.5) * 0.5), 0.4 + R() * 0.6, 'glow'); }
  glows.push({ x: heart.x + fd.x * 0.6, y: heart.y, z: heart.z + fd.z * 0.6, r: 4, c: lin(0x50e0d0), k: 0.45 });
  // luminous seams in the furrows above the hollow
  C.S.set(0x40c8d8, ST.smooth, 0, 0.9);
  for (let i = 0; i < 9; i++) {
    const a0 = T.ribA[i], a1 = T.ribA[(i + 1) % 9], mid = a0 + (((a1 - a0) % TAU) + TAU) % TAU / 2;
    if (Math.cos(mid - face) < -0.2) continue;
    const pts = [], y1 = 5 + R() * 3, len = 3 + R() * 5;
    for (let k = 0; k <= 6; k++) { const y = y1 + (k / 6) * len; pts.push(W(T.surf(y, mid + (1.3 * y) / H + Math.sin(k * 2 + i) * 0.03, 1.0))); }
    tube(C.S, pts, (t) => 0.05 * Math.sin(Math.PI * clamp(t, 0.05, 0.95)) + 0.01, { seg: 12, sides: 4 });
  }
  for (let i = 0; i < 10; i++) { const sd = i % 2 ? 1 : -1, a = face + sd * (0.62 + R() * 0.4), y = 1 + R() * 4.5; shelf(C.S, W(T.surf(y, a, 0.95)), dirA(a), 0.4 + R() * 0.4, 0x3a98b8, 0.7); }
  for (let i = 0; i < 16; i++) {
    const a = face + (R() - 0.5) * 2.2, d = r0 * 1.5 + R() * 3, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (ok(px, pz)) shroom(C.P, R, V(px, F.height(px, pz), pz), V(Math.cos(a) * 0.3, 1, Math.sin(a) * 0.3), 0.4 + R() * 0.7, i % 4 ? 'glow' : 'violet');
  }
  C.L.use(PAL.ivy);
  for (let k = 0; k < 70; k++) { const a = face + 1 + R() * 4.3, y = R() * 11, p = W(T.surf(y, a + y * 0.1, 1.03)); if (Math.sin(a * 3) > 0) C.L.card(p.x, p.y, p.z, Math.cos(a), 0.35, Math.sin(a), 1.8, R() * 6, TILE.ivy, R(), 0.02, 0.85, 0.05); }
  C.L.use(PAL.under);
  for (let k = 0; k < 8; k++) { const a = face + 0.7 + R() * 4.8, p = W(T.surf(4 + R() * 7, a, 0.95)); for (let i = 0; i < 7; i++) frond(C.L, R, p.x, p.y, p.z, a + (i - 3) * 0.4, 1.8 + R() * 0.6, 0.9, 1.8, 4); }
  return { r: r0, heart, hooks };
}

/** A huge hollow fallen trunk lying along angle `a`. */
export function hollowLog(C, R, x, z, a, len, r, F, glows) {
  const d = dirA(a), side = dirA(a + Math.PI / 2), col = lin(BARK[2]), inner = lin(0x6a5040), rim = lin(0x9a7c5c);
  const segs = 16, sides = 28, ph = R() * 6;
  const axis = (t) => { const p = V(x, 0, z).addScaledVector(d, (t - 0.5) * len).addScaledVector(side, Math.sin(t * 3 + ph) * 0.3); p.y = F.height(p.x, p.z) + r * 0.72; return p; };
  const ya = axis(0).y, yb = axis(1).y, ax = (t) => axis(t).setY(lerp(ya, yb, t));
  const rad = (t, q) => r * lerp(1.12, 0.9, t) * (1 + 0.25 * Math.exp(-t * 9)) * (1 + 0.08 * Math.sin(q * 6 + t * 5 + ph) + 0.04 * Math.sin(q * 11 + t * 3));
  const jag = (q, e) => (Math.sin(q * 2 + e * 2 + ph) * 0.5 + Math.sin(q * 5 + e) * 0.2 + Math.pow(Math.max(0, Math.sin(q * 4 + e * 4)), 2) * 0.35) * r * 0.4;
  const P = (t, q, k) => { const e = t === 0 ? -jag(q, 0) : t === 1 ? jag(q, 1) : 0, c = ax(t).addScaledVector(d, e), rr = rad(t, q) * k; return [c.x + side.x * Math.sin(q) * rr, c.y + Math.cos(q) * rr, c.z + side.z * Math.sin(q) * rr]; };
  const build = (S, sg, sd, inside) => {
    const rows = [], cs = [], irows = [];
    for (let i = 0; i <= sg; i++) {
      const t = i / sg, c = ax(t), row = [], ir = [];
      for (let j = 0; j <= sd; j++) { const q = ((j % sd) / sd) * TAU; row.push(P(t, q, 1)); ir.push(P(t, q, 0.7 + 0.06 * Math.sin(q * 3 + ph))); }
      rows.push(row); irows.push(ir); cs.push([c.x, c.y, c.z]);
    }
    S.set(col, ST.bark, 0.7);
    S.rings(rows, cs, (i, j, p, ny, st) => { st.k = lerp(0.6, 1, smooth(-0.6, 0.4, ny)); st.moss = 0.7; st.u = (j / sd) * 3; st.v = ((i / sg) * len) / 4; });
    if (!inside) return;
    // winding of the outer wall decides the inner wall and the rims
    const o0 = V(...rows[0][0]), o1 = V(...rows[0][1]), o2 = V(...rows[1][1]), n = o1.sub(o0).cross(o2.sub(o0)), out = n.dot(o0.clone().sub(ax(0))) > 0;
    const b = S.n; S.set(inner, ST.bark, 0);
    for (let i = 0; i <= sg; i++) for (let j = 0; j <= sd; j++) {
      const p = irows[i][j], c = cs[i], t = i / sg;
      S.v(p[0], p[1], p[2], c[0] - p[0], c[1] - p[1], c[2] - p[2], (j / sd) * 2, (t * len) / 4, lerp(0.9, 0.3, Math.sin(Math.PI * t)));
      if (i && j) { const q = b + i * (sd + 1) + j, o = q - sd - 1; if (out) S.quad(o - 1, q - 1, q, o); else S.quad(o - 1, o, q, q - 1); }
    }
    for (const [i, e] of [[0, -1], [sg, 1]]) {
      const b2 = S.n; S.set(rim, ST.moss);
      for (let j = 0; j <= sd; j++) {
        const p = rows[i][j], q = irows[i][j]; S.v(p[0], p[1], p[2], d.x * e, 0, d.z * e, j / sd, 0); S.v(q[0], q[1], q[2], d.x * e, 0, d.z * e, j / sd, 0.5, 0.6);
        if (j) { const k = b2 + j * 2; if (out === (e > 0)) S.quad(k - 2, k, k + 1, k - 1); else S.quad(k - 2, k - 1, k + 1, k); }
      }
    }
  };
  build(C.S, segs, sides, true); build(C.s, 4, 8, false);
  C.L.use(PAL.under);
  for (let i = 0; i < 7; i++) {
    const c = ax(0.1 + i * 0.13); c.y += r * 0.9;
    if (i % 2) for (let k = 0; k < 7; k++) frond(C.L, R, c.x, c.y, c.z, k * 0.9 + i, 1.2 + R() * 0.5, 1.1, 1.8, 4);
    else { C.L.use(PAL.ivy); for (let k = 0; k < 6; k++) { const o = (k - 2.5) * 0.4; C.L.card(c.x + side.x * o * r + d.x * (R() - 0.5), c.y - o * o * r * 0.6, c.z + side.z * o * r, side.x * o, 1, side.z * o, 1.1, R() * 6, TILE.ivy, R(), 0.02, 0.9, 0.05); } C.L.use(PAL.under); }
  }
  for (let i = 0; i < 10; i++) { const t = 0.1 + R() * 0.8, s = i % 2 ? 1 : -1, c = ax(t).addScaledVector(side, s * r * 0.95); c.y += (R() - 0.3) * r * 0.6; shelf(C.S, c, side.clone().multiplyScalar(s), 0.3 + R() * 0.25, i % 3 ? 0xe0a050 : 0x3aa8c8, i % 3 ? 0 : 0.9); }
  for (let i = 0; i < 8; i++) { const t = i < 4 ? 0.04 + R() * 0.1 : 0.86 + R() * 0.1, c = ax(t).addScaledVector(side, (R() - 0.5) * r * 0.6); c.y -= r * 0.72; shroom(C.S, R, c, V((R() - 0.5) * 0.4, 1, (R() - 0.5) * 0.4), 0.3 + R() * 0.4, 'glow'); }
  for (const t of [0.05, 0.95]) { const c = ax(t); glows.push({ x: c.x, y: c.y - r * 0.3, z: c.z, r: r * 1.1, c: lin(0x50d0e0), k: 0.2 }); }
  // a sapling sprouting from the top
  const sp = ax(0.55); sp.y += r * 0.8;
  const tip = sp.clone().add(V(0.3, 2.6, 0.2));
  both(C, [sp, sp.clone().lerp(tip, 0.5).add(V(-0.15, 0, 0)), tip], (t) => lerp(0.14, 0.04, t), { seg: 5, sides: 6 });
  bothClump(C, R, tip, 1.3, 0.9, PAL.warm, { size: 1.1, sw: 0.1, bias: 0.08 });
  bothClump(C, R, tip.clone().add(V(0.8, -0.7, 0.3)), 0.9, 0.6, PAL.mid, { size: 1, sw: 0.1 });
}
