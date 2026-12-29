import { rng, lerp, smooth, clamp } from '../../../../core.js';
import { Solid, Leaves, ST, tube, frame, V, UP, TAU, dirA, lin, mixc, mulc, TILE } from './geo.js';
import { PAL } from './mats.js';
import { tileUV } from './tex.js';

// Models for the forest floor: fungi, deadwood, moss and undergrowth.

export const BARK = [0x8c7460, 0x85705e, 0x947a64, 0x8a6e5c];

export const CAPS = {
  red: { cap: 0xd8402e, rim: 0xf08050, stem: 0xf2e6cc, gill: 0xe8d4b4, spots: 1, glow: 0, shape: 0 },
  amber: { cap: 0xc87a38, rim: 0xeab468, stem: 0xeedcbc, gill: 0xdcc098, spots: 0, glow: 0, shape: 1 },
  glow: { cap: 0x2478a8, rim: 0x50c8d8, stem: 0x88b0c0, gill: 0x70e8f0, spots: 1, glow: 0.75, shape: 2 },
  violet: { cap: 0x6448b8, rim: 0xa888e8, stem: 0xa898c8, gill: 0xc8a8ff, spots: 1, glow: 0.75, shape: 2 },
};

/** One mushroom of height h standing at p and leaning along dir. */
export function shroom(S, R, p, dir, h, kind, lod = 0, wide = 1) {
  const K = CAPS[kind], g = K.glow, seg = [lod < 0 ? 28 : 12, 7][Math.max(lod, 0)], ph = R() * 6;
  const M = frame(p, dir, h, R() * 6);
  const [cr0, ch, cy] = [[0.5, 0.36, 0.64], [0.46, 0.4, 0.6], [0.44, 0.4, 0.62]][K.shape], cr = cr0 * wide;
  const sr = [0.11, 0.15, 0.075][K.shape] * (lod < 0 ? 1.15 : 1);
  const cap = lin(K.cap), rim = lin(K.rim), stem = lin(K.stem), gill = lin(K.gill);
  S.set(stem, ST.smooth, 0, g * 0.3);
  const bend = (R() - 0.5) * 0.12;
  const b0 = S.n;
  S.lathe(lod > 0 ? [[sr * 1.3, -0.1, 0.6], [sr, cy + 0.05, 0.8]] : [[sr * 1.5, -0.12, 0.55], [sr * 1.4, 0.06, 0.75], [sr * 1.08, 0.22, 0.95], [sr * 0.95, cy * 0.7, 1, mixc(stem, rim, 0.15)], [sr * 0.9, cy + 0.08, 0.65, mixc(stem, rim, 0.3)]], lod < 0 ? 14 : lod ? 5 : 7);
  if (lod <= 0 && K.shape === 0) S.lathe([[sr, cy - 0.2, 0.8], [sr * 1.8, cy - 0.25, 0.9], [sr * 1.05, cy - 0.13, 1]], lod < 0 ? 14 : 7, { wob: (a, i) => [1, i === 1 ? Math.sin(a * 5) * 0.015 : 0] });
  const dome = (t) => {
    const a = t * Math.PI * 0.5;
    if (K.shape === 2) return [cr * Math.pow(Math.cos(a), 1.15) * (1 + 0.1 * (1 - t)), cy + ch * Math.pow(t, 0.85)];
    return [cr * Math.cos(a), cy + ch * Math.pow(Math.sin(a), 0.9)];
  };
  const cs = K.spots ? ST.spots : ST.smooth;
  const prof = [[sr * 0.8, cy + 0.05, 0.6, mulc(gill, 0.8), g * 1.1, ST.gills], [cr * 0.6, cy + 0.01, 0.8, gill, g * 1.3, ST.gills], [cr * 0.97, cy - 0.03, 0.9, gill, g * 1.3, ST.gills]];
  if (lod <= 0) prof.push([cr * 1.02, cy + 0.01, 1, rim, g, ST.smooth]);
  const n = lod < 0 ? 9 : lod ? 3 : 5;
  for (let i = 0; i <= n; i++) {
    const t = (lod > 0 ? 0 : 0.07) + (i / n) * (lod > 0 ? 1 : 0.93), [r, y] = dome(t);
    prof.push([Math.max(r, 0.002), y, 1, mixc(rim, cap, smooth(0, 0.5, t)), g * lerp(0.8, 0.3, t), cs]);
  }
  S.lathe(prof, seg, { us: 1.3, v: (i, r, y) => r * 1.6 + y * 0.5, wob: lod > 0 ? null : (a, i) => [1 + 0.05 * Math.sin(a * 3 + ph), i < 6 ? 0.018 * Math.sin(a * 2 + ph) + 0.008 * Math.sin(a * 7) : 0.006 * Math.sin(a * 2 + ph)] });
  for (let i = b0; i < S.n; i++) S.position[i * 3] += bend * Math.sin(clamp(S.position[i * 3 + 1] / cy, 0, 1) * Math.PI);
  S.xform(b0, M);
}

/** Bracket fungus growing out of a surface along horizontal dir. */
export function shelf(S, p, dir, r, col = 0xd89a50, glow = 0) {
  const M = frame(p, UP, r, Math.atan2(-dir.z, dir.x));
  S.set(col, ST.band, 0, glow);
  const under = glow ? mixc(col, 0xffffff, 0.4) : lin(0xf0dcb0);
  S.lathe([[0.01, -0.25, 0.7, under, glow * 1.3, ST.smooth], [0.95, -0.08, 0.9, under, glow * 1.3, ST.smooth], [1.02, 0.04, 1.1, glow ? under : 0xf6d890, glow, ST.smooth], [0.7, 0.24, 1, col], [0.3, 0.36, 0.85, mulc(col, 0.8)], [0.01, 0.4, 0.7, mulc(col, 0.7)]], 8, { arc: Math.PI * 1.1, a0: -Math.PI * 0.55, m: M, v: (i, rr) => rr, wob: (a) => [1 + 0.1 * Math.sin(a * 5 + p.y), 0.05 * Math.sin(a * 4 + p.x)] });
}

export function mound(S, R, x, z, r, h, lod = 0, y = 0) {
  const ph = R() * 6, c0 = 0x3a6a34, c1 = 0x6e9a40;
  S.set(c0, ST.moss);
  S.lathe([[r, -0.1, 0.7, c0], [r * 0.8, h * 0.55, 0.9, mixc(c0, c1, 0.5)], [r * 0.4, h, 1, c1], [0.01, h * 1.05, 1, c1]], lod ? 6 : 10, { m: frame(V(x, y, z), UP), wob: (a) => [1 + 0.15 * Math.sin(a * 3 + ph), 0] });
}

function cluster(seed, kind, lod) {
  const R = rng(seed), S = new Solid();
  mound(S, R, 0, 0, 0.4, 0.08, lod);
  const set = [[0, 0, 0.6], [0.24, 0.1, 0.4], [-0.2, 0.16, 0.32], [0.04, -0.24, 0.26], [-0.22, -0.14, 0.2]];
  set.forEach(([x, z, h], i) => { if (lod && i > 2) return; shroom(S, R, V(x, 0.02, z), V(x * 1.2 + (R() - 0.5) * 0.15, 1, z * 1.2 + (R() - 0.5) * 0.15), h, kind, lod); });
  return { S };
}

/** Oversized fungi used as landmarks. */
function giantShroom(seed, kind, lod) {
  const R = rng(seed), S = new Solid(), l = lod ? 0 : -1;
  mound(S, R, 0, 0, 1.3, 0.3, lod);
  shroom(S, R, V(0, 0.1, 0), V(0.12, 1, 0.05), 2.6, kind, l, 1.05);
  shroom(S, R, V(0.8, 0.05, 0.5), V(0.45, 1, 0.25), 1.5, kind, l);
  shroom(S, R, V(-0.7, 0.05, 0.6), V(-0.4, 1, 0.35), 1.0, kind, lod);
  if (!lod) for (let i = 0; i < 5; i++) { const a = 2 + i * 0.8; shroom(S, R, V(Math.cos(a) * 1.0, 0.05, Math.sin(a) * 1.0), V(Math.cos(a) * 0.5, 1, Math.sin(a) * 0.5), 0.35 + R() * 0.3, kind, 0); }
  return { S };
}

/** Fallen log along X, 5 m long. */
function log(seed, lod) {
  const R = rng(seed), S = new Solid(), r = 0.5, L = 2.5;
  S.set(BARK[seed % 4], ST.bark, 0.6);
  const attr = (t, x, y, z, ny, m, st) => { st.k = lerp(0.6, 1, smooth(0, 0.6, y)); st.moss = 0.7; };
  const pts = [V(-L, r * 0.8, 0), V(-0.8, r * 0.88, 0.1), V(0.8, r * 0.82, -0.08), V(L, r * 0.72, 0.05)];
  const cv = tube(S, pts, (t) => r * lerp(1.1, 0.85, t), { seg: lod ? 3 : 10, sides: lod ? 7 : 14, attr, shape: lod ? null : (t, a) => 1 + 0.06 * Math.sin(a * 5 + t * 4), seed: R() });
  S.disc(pts[0], cv.getTangentAt(0).negate(), r * 1.1, lod ? 7 : 14, 0xd0a878); S.disc(pts[3], cv.getTangentAt(1), r * 0.86, lod ? 7 : 14, 0xd0a878);
  if (!lod) {
    tube(S, [V(0.5, r, 0), V(1.0, r * 2, 0.4), V(1.3, r * 2.6, 0.7)], (t) => lerp(0.16, 0.08, t), { seg: 3, sides: 6, attr });
    for (let i = 0; i < 5; i++) { const p = cv.getPointAt(0.15 + R() * 0.7), s = i % 2 ? 1 : -1; p.z += s * r * 0.85; p.y += (R() - 0.4) * 0.3; shelf(S, p, V(0, 0, s), 0.16 + R() * 0.1); }
    for (let i = 0; i < 3; i++) mound(S, R, -1.8 + i * 1.7, i % 2 ? 0.45 : -0.45, 0.4, 0.16);
  }
  return { S };
}

function stump(seed, lod) {
  const R = rng(seed), S = new Solid(), r = 0.5, h = 0.9;
  S.set(BARK[1], ST.bark, 0.5);
  const attr = (t, x, y, z, ny, m, st) => { st.k = lerp(0.65, 1, smooth(-0.2, 0.5, y)); st.moss = 0.6 - t * 0.3; };
  tube(S, [V(0, -0.6, 0), V(0, 0.1, 0), V(0, h, 0)], (t) => r * (1 + 0.5 * smooth(0.65, 0.3, t)), { seg: lod ? 2 : 5, sides: lod ? 8 : 16, attr, shape: lod ? null : (t, a) => 1 + 0.15 * Math.sin(a * 5) * (1 - t) });
  S.disc(V(0, h, 0), UP, r, lod ? 8 : 16, 0xd4ac7c);
  if (!lod) {
    for (let i = 0; i < 5; i++) { const a = i * 1.256 + R() * 0.4; tube(S, [dirA(a).multiplyScalar(0.3).setY(0.4), dirA(a).multiplyScalar(0.85).setY(0.08), dirA(a + 0.2).multiplyScalar(1.4).setY(-0.3)], (t) => lerp(0.2, 0.06, t), { seg: 4, sides: 6, attr }); }
    for (let i = 0; i < 3; i++) { const d = dirA(i * 0.5); shelf(S, d.clone().multiplyScalar(r * 0.95).setY(0.35 + i * 0.14), d, 0.18 - i * 0.02); }
  }
  return { S };
}

function mossMound(seed, lod) {
  const R = rng(seed), S = new Solid();
  mound(S, R, 0, 0, 1.1, 0.35, lod); mound(S, R, 0.8, 0.4, 0.7, 0.25, lod); if (!lod) mound(S, R, -0.6, 0.6, 0.6, 0.2);
  return { S };
}

/** Silk cocoon hanging from the origin. */
function cocoon(col) {
  const S = new Solid(), drop = 3;
  S.set(0xd8dcd0, ST.smooth);
  tube(S, [V(0, 0.4, 0), V(0, -drop * 0.5, 0), V(0, -drop - 0.05, 0)], 0.018, { seg: 2, sides: 3, attr: (t, x, y, z, ny, m, st) => { st.sway = t * 0.1; } });
  S.set(col, ST.silk, 0, 0, 0.1);
  const prof = []; for (let i = 0; i <= 12; i++) { const t = i / 12, y = -drop - 1.3 + t * 1.35, r = 0.34 * Math.sin(Math.PI * t ** 1.2) ** 0.8 * (1 + 0.1 * Math.sin(t * 22)); prof.push([Math.max(r, 0.01), y, 0.75 + t * 0.3 + (i % 2) * 0.08, mixc(col, 0xffffff, t * 0.15)]); }
  const b = S.lathe(prof, 12, { wob: (a) => [1 + 0.14 * Math.cos(a * 3), 0] });
  for (let i = b; i < S.n; i++) { const q = (-S.position[i * 3 + 1] - drop) / 1.3; S.position[i * 3] += 0.3 * q * q; }
  return { S };
}

// ---------- plants ----------
function frond(L, R, x, y, z, a, len, lift, droop, segs, tile = TILE.fern, wk = 0.3) {
  const dx = Math.cos(a), dz = Math.sin(a), w = len * wk, rows = [];
  for (let k = 0; k <= segs; k++) {
    const t = k / segs, el = lift - t * droop;
    rows.push([x, y, z, -dz * w, 0, dx * w, dx * 0.5, 1, dz * 0.5, t, t * 0.1, 0.45 + Math.min(1, t * 1.4) * 0.55, t * 0.16 - 0.08]);
    x += (dx * Math.cos(el) * len) / segs; z += (dz * Math.cos(el) * len) / segs; y += (Math.sin(el) * len) / segs;
  }
  L.strip(rows, tile, R());
}
export { frond };

function fernBed(seed, lod) {
  const R = rng(seed), L = new Leaves();
  for (let j = 0; j < 4; j++) {
    L.use(j % 2 ? PAL.under : PAL.mid);
    const ox = Math.cos(j * 2.1) * (j ? 1.1 : 0), oz = Math.sin(j * 2.1) * (j ? 1.1 : 0), n = lod ? 5 : 8;
    for (let i = 0; i < n; i++) frond(L, R, ox, -0.12, oz, (i / n) * TAU + R() * 0.5, 1 + R() * 0.5, 1.2 + R() * 0.2, 1.6, lod ? 2 : 4, TILE.fern, lod ? 0.38 : 0.3);
  }
  return { L };
}

/** Broad veined leaves on arching stems. */
function broadleaf(seed, lod, pal = PAL.under) {
  const R = rng(seed), L = new Leaves(); L.use(pal);
  const n = lod ? 5 : 8;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R() * 0.3, dx = Math.cos(a), dz = Math.sin(a), sx = -dz, sz = dx;
    const h = 0.45 + R() * 0.75, reach = 0.3 + R() * 0.35, len = 0.65 + R() * 0.35, ph = R();
    if (!lod) {
      let p0 = -1;
      for (let k = 0; k <= 2; k++) {
        const t = k / 2, x = dx * reach * t * t, y = h * t, z = dz * reach * t * t;
        const id = L.sv(x - sx * 0.03, y, z - sz * 0.03, dx, 0.5, dz, ph, t * 0.06, 0.5 + t * 0.3, -0.1); L.sv(x + sx * 0.03, y, z + sz * 0.03, dx, 0.5, dz, ph, t * 0.06, 0.5 + t * 0.3, -0.1);
        if (p0 >= 0) L.quad(p0, p0 + 1, id + 1, id); p0 = id;
      }
    }
    const segs = lod ? 2 : 5, w = len * 0.48, [u0, v0, u1, v1] = [...tileUV(TILE.broad, 0, 0), ...tileUV(TILE.broad, 1, 1)];
    let prev = -1;
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, f = reach + len * (t - 0.1), y = h + len * (0.35 * t - 0.8 * t * t), v = v0 + (v1 - v0) * t, sw = 0.06 + t * 0.06, b = L.n;
      for (let e = -1; e <= 1; e++) L.v(dx * f + sx * w * e, y - Math.abs(e) * w * 0.3 * Math.sin(Math.PI * Math.min(1, t + 0.15)), dz * f + sz * w * e, dx * (0.2 + t * 0.6) + sx * e * 0.45, 1, dz * (0.2 + t * 0.6) + sz * e * 0.45, u0 + (u1 - u0) * (e * 0.5 + 0.5), v, 0, 0, ph, sw, 0.7 + t * 0.3, -0.04 + t * 0.1);
      if (prev >= 0) { L.quad(prev, prev + 1, b + 1, b); L.quad(prev + 1, prev + 2, b + 2, b + 1); }
      prev = b;
    }
  }
  return { L };
}

/** Tree fern: a shaggy trunk crowned with long fronds. */
function treeFern(seed, lod) {
  const R = rng(seed), S = new Solid(), L = new Leaves(), h = 2.2 + R() * 0.8;
  S.set(0x6e5644, ST.bark, 0.4);
  const top = V(0.3, h, 0.1);
  tube(S, [V(0, -0.5, 0), V(0.05, h * 0.5, 0), top], (t) => lerp(0.26, 0.16, t) + 0.05 * smooth(0.8, 1, t), { seg: lod ? 2 : 5, sides: lod ? 5 : 8, uvs: 2, attr: (t, x, y, z, ny, m, st) => { st.k = 0.6 + t * 0.4; } });
  L.use(PAL.under);
  const n = lod ? 9 : 14;
  for (let i = 0; i < n; i++) { const inner = i >= n * 0.65; frond(L, R, top.x, top.y - 0.05, top.z, i * 2.4, (inner ? 1.7 : 2.3) * (0.85 + R() * 0.3), inner ? 1.3 : 0.85, inner ? 1.3 : 1.7, lod ? 3 : 6, TILE.fern, 0.24); }
  return { S, L };
}

/** Nodding woodland bells. */
function bells(seed, col, lod, glow) {
  const R = rng(seed), L = new Leaves();
  const n = lod ? 4 : 6;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = 0.1 + (i / n) * 0.45, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.55 + R() * 0.4, ph = R(), dx = Math.cos(a), dz = Math.sin(a);
    L.use(PAL.under);
    const at = (t) => { const o = 0.4 * t * t * t; return [x + dx * o, h * Math.sin(t * 2.0) * 1.05, z + dz * o]; };
    let p0 = -1;
    for (let k = 0; k <= 5; k++) { const t = k / 5, [px, py, pz] = at(t); const id = L.sv(px + dz * 0.014, py, pz - dx * 0.014, 0, 1, 0, ph, t * 0.08, 0.8, 0); L.sv(px - dz * 0.014, py, pz + dx * 0.014, 0, 1, 0, ph, t * 0.08, 0.8, 0); if (p0 >= 0) L.quad(p0, p0 + 1, id + 1, id); p0 = id; }
    if (!lod) for (const o of [-1, 1]) frond(L, R, x, 0, z, a + o * 1.2, 0.55, 1.2, 1.5, 2, TILE.petal, 0.22);
    if (glow) L.use(PAL.glow); else L.use(0, mixc(col, 0xffffff, R() * 0.25));
    const m = lod ? 2 : 4;
    for (let k = 0; k < m; k++) {
      const t = 0.55 + (k / m) * 0.5, [px, py, pz] = at(Math.min(t, 1)), s = 0.06 * (1.25 - k * 0.12), b = L.n, sw = t * 0.08;
      L.sv(px, py, pz, 0, 1, 0, ph, sw, 1, 0.1);
      for (const [rr, yy] of [[0.75, 0.5], [1, 1.6]]) for (let j = 0; j < 5; j++) { const q = (j / 5) * TAU; L.sv(px + Math.cos(q) * s * rr, py - s * yy, pz + Math.sin(q) * s * rr, Math.cos(q), 0.5, Math.sin(q), ph, sw, 1, 0.15 + yy * 0.1); }
      for (let j = 0; j < 5; j++) { const j2 = (j + 1) % 5; L.tri(b, b + 1 + j, b + 1 + j2); L.quad(b + 1 + j, b + 6 + j, b + 6 + j2, b + 1 + j2); }
    }
  }
  return { L };
}

/** Low rosettes of ground cover with a few small blossoms. */
function carpet(seed, col) {
  const R = rng(seed), L = new Leaves();
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, d = i ? 0.35 + R() * 0.55 : 0, x = Math.cos(a) * d, z = Math.sin(a) * d;
    L.use(i % 2 ? PAL.under : PAL.mid);
    for (let k = 0; k < 6; k++) frond(L, R, x, -0.02, z, k * 1.05 + i, 0.28 + R() * 0.15, 0.9, 1.3, 2, TILE.petal, 0.45);
    if (col && i % 2 === 0) {
      L.use(0, col);
      for (let k = 0; k < 3; k++) {
        const q = k * 2.1 + i, cx = x + Math.cos(q) * 0.12, cz = z + Math.sin(q) * 0.12, y = 0.2 + R() * 0.1, b = L.n;
        L.sv(cx, y, cz, 0, 1, 0, 0.5, 0.02, 1, -0.1);
        for (let j = 0; j < 10; j++) { const e = (j / 10) * TAU, r = j % 2 ? 0.03 : 0.075; L.sv(cx + Math.cos(e) * r, y + 0.02, cz + Math.sin(e) * r, Math.cos(e) * 0.4, 1, Math.sin(e) * 0.4, 0.5, 0.02, 1, 0.3); }
        for (let j = 0; j < 10; j++) L.tri(b, b + 1 + j, b + 1 + ((j + 1) % 10));
      }
    }
  }
  return { L };
}

export function defineFloor(I) {
  const two = (f) => [f(0), f(1)];
  const small = (name, f, o = {}) => I.define(name, { lods: two(f), dist: [22, 62], r: 1, h: 1, small: true, ...o });
  Object.keys(CAPS).forEach((k, i) => small('m-' + k, (l) => cluster(10 + i, k, l), { r: 0.6, h: 0.6 }));
  ['red', 'glow', 'violet'].forEach((k, i) => I.define('big-' + k, { lods: two((l) => giantShroom(20 + i, k, l)), dist: [35, 110], r: 2, h: 2.8 }));
  small('log', (l) => log(31, l), { r: 2.6 }); small('stump', (l) => stump(32, l));
  small('mound', (l) => mossMound(33, l), { r: 1.5 });
  I.define('cocoon-g', { lods: [cocoon(0x8cc85a)], dist: [70], r: 3, h: -4 });
  I.define('cocoon-y', { lods: [cocoon(0xe8c050)], dist: [70], r: 3, h: -4 });
  small('bed0', (l) => fernBed(40, l), { r: 2.4, dist: [20, 58] }); small('bed1', (l) => fernBed(41, l), { r: 2.4, dist: [20, 58] });
  small('broad0', (l) => broadleaf(42, l), { r: 1.3 }); small('broad1', (l) => broadleaf(43, l, PAL.mid), { r: 1.3 });
  I.define('treefern', { lods: two((l) => treeFern(44, l)), dist: [28, 90], r: 2.6, h: 3 });
  small('bells-b', (l) => bells(45, 0x7a9cff, l)); small('bells-w', (l) => bells(46, 0xf4ece0, l)); small('bells-p', (l) => bells(47, 0xc890f0, l)); small('bells-g', (l) => bells(48, 0, l, true));
  I.define('carpet', { lods: [carpet(50, 0)], dist: [45], r: 1.5, h: 0.3, small: true });
  I.define('carpet-w', { lods: [carpet(51, 0xffffff)], dist: [45], r: 1.5, h: 0.3, small: true });
  I.define('carpet-y', { lods: [carpet(52, 0xffe070)], dist: [45], r: 1.5, h: 0.3, small: true });
}
