import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { Kit, FX, mix, mul, rgb } from '../../../../../hd/town/kit.js';
import { label } from '../../../../../hd/town/parts.js';
import { mesh, clothMat } from '../../../../../hd/town/mat.js';
import { CFX, civicMat, RigidKit, waveMesh, Atlas } from '../../../../../hd/world/civic/mat.js';
import { record, simplify, coarse } from '../../../../../hd/world/civic/lod.js';
import { FKit } from './facade.js';
import { bannerSet } from './banners.js';

export { FX, CFX, mix, mul, rgb, Kit };
export const PI = Math.PI, HP = PI / 2, TAU = PI * 2;
export const Q = Math.min(1.3, Math.max(0.4, QUALITY.k));
export const HI = Q >= 0.7, LO = Q < 0.6;
export const seg = (n, min = 4) => Math.max(min, Math.round(n * Math.min(1.2, 0.45 + 0.55 * Q)));
export const count = (n, floor = 0.4) => Math.max(1, Math.round(n * Math.max(floor, Q)));

export const C = {
  cream: 0xf3e2c0, ivory: 0xf8eedb, sand: 0xe6c48e, gold: 0xe2b45c, ochre: 0xd49a4a, amber: 0xc9823c, honey: 0xeccb92,
  brass: 0xe0aa48, gilt: 0xf0c050, bronze: 0x5a4030, iron: 0x3a3440, copper: 0x5fa898, teal: 0x2f7a78, navy: 0x34466e,
  terra: 0xc86a44, rose: 0xe0a080, stone: 0xcbb898, stoneDark: 0xa89478, wood: 0x8a5636, woodDark: 0x5c3a2a, woodLight: 0xb98050,
  leaf: 0x5a9a40, ginkgo: 0xf2b82a, glow: 0xffc070, black: 0x26242c, red: 0xe02a2a,
};
export const FESTIVE = [0xe8503e, 0xf6c445, 0x3aa0a0, 0xfff4e0, 0xf07a9a, 0x5a8ae0];
export const BLOOMS = [[0xff5a6e, 0xff9aa8, 0xfff4e0], [0xffc93a, 0xfff6dc, 0xff8a3a], [0xb48cff, 0xff8ac0, 0xfff4f0], [0xff7a3a, 0xffd84a, 0xe8402f]];

export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

/** Cheap unbevelled box standing on y. */
export const blk = (K, x, y, z, w, h, d, ao = 0.15) => K.box(x, y + h / 2, z, w, h, d, { b: 0, skip: 'y', ao });
/** Bevelled box standing on y. */
export const soft = (K, x, y, z, w, h, d, b = 0.04, ao = 0.15) => K.box(x, y + h / 2, z, w, h, d, { b: LO ? 0 : b, skip: 'y', ao });
/** Two-sided quad. */
export function quad2(K, p, n, k = 1) { K.face(p, n, k); K.face(p, [-n[0], -n[1], -n[2]], k * 0.85); }

/** Splits one merged mesh into square chunks that share its vertices, so each culls on its own. */
export function chunks(m, size, pad = 0) {
  if (!m) return [];
  const g = m.geometry, P = g.attributes.position.array, lo = m.userData.lod?.lo;
  const key = (I, i) => { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3; return Math.floor((P[a] + P[b] + P[c]) / 3 / size + 0.5) * 1000 + Math.floor((P[a + 2] + P[b + 2] + P[c + 2]) / 3 / size + 0.5); };
  const sort = (I) => {
    const n = I.length / 3, ks = new Int32Array(n), cnt = new Map();
    for (let t = 0; t < n; t++) { const k = (ks[t] = key(I, t * 3)); cnt.set(k, (cnt.get(k) || 0) + 3); }
    const out = new Map(), at = new Map();
    for (const [k, c] of cnt) { out.set(k, new I.constructor(c)); at.set(k, 0); }
    for (let t = 0; t < n; t++) { const k = ks[t], o = out.get(k), j = at.get(k); o[j] = I[t * 3]; o[j + 1] = I[t * 3 + 1]; o[j + 2] = I[t * 3 + 2]; at.set(k, j + 3); }
    return out;
  };
  const hi = sort(g.index.array), low = lo && sort(lo.index.array), res = [];
  const make = (I, box, sph) => { const c = new THREE.BufferGeometry(); for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); c.setIndex(new THREE.BufferAttribute(I, 1)); c.boundingBox = box; c.boundingSphere = sph; return c; };
  for (const [k, I] of hi) {
    const box = new THREE.Box3(), { min, max } = box;
    for (let i = 0; i < I.length; i++) { const a = I[i] * 3, x = P[a], y = P[a + 1], z = P[a + 2]; if (x < min.x) min.x = x; if (y < min.y) min.y = y; if (z < min.z) min.z = z; if (x > max.x) max.x = x; if (y > max.y) max.y = y; if (z > max.z) max.z = z; }
    if (pad) box.expandByScalar(pad);
    const sph = box.getBoundingSphere(new THREE.Sphere()), c = new THREE.Mesh(make(I, box, sph), m.material);
    c.name = m.name; c.castShadow = m.castShadow; c.receiveShadow = m.receiveShadow; c.matrixAutoUpdate = false;
    if (m.customDepthMaterial) c.customDepthMaterial = m.customDepthMaterial;
    if (low?.get(k)?.length) c.userData.lod = { m: c, hi: c.geometry, lo: make(low.get(k), box, sph), low: false };
    res.push(c);
  }
  return res;
}

/** One merged layer of scenery: solid props, waving cloth and moving parts. */
function layer(name, seed, atlas) {
  const K = new Kit(seed), W = new Kit(seed + 1), T = new Kit(seed + 2), rig = new RigidKit(), bn = bannerSet(), done = record(K);
  const L = {
    name, K, F2: W, W, T, banner: bn.add, banners: bn.build,
    spin: (x, y, z, axis, speed, fn, swing = 0, ry = 0) => rig.part(K, x, y, z, axis, speed, fn, swing, ry),
    text: (text, x, y, z, w, h, o, px) => { T.M.copy(K.M); T.NM.copy(K.NM); label(T, atlas.get(text, w / h, o, px), x, y, z, w, h); },
    gy: () => 0,
    /** Runs fn in a frame at (x, z). */
    at(x, z, ry, fn, y = 0) { K.push(x, y, z, ry); fn(K, L); K.pop(); },
    finish(group, signMat, o = {}) {
      const out = [];
      const add = (m, suffix, size, pad) => {
        if (!m) return; m.name = name + suffix; m.matrixAutoUpdate = false;
        for (const c of size ? chunks(m, size, pad) : [m]) { group.add(c); out.push(c); }
      };
      const low = simplify(K, done());
      if (K.n) { const m = mesh(K, civicMat(), { cast: o.cast ?? true }); m.userData.lod = { lo: coarse(m.geometry, low) }; add(m, '', o.size || 64); }
      const w = waveMesh(W); if (w) w.castShadow = false;
      add(w, '-cloth', 128, 1);
      if (T.n) add(mesh(T, signMat, { cast: false }), '-signs');
      const r = rig.build(); if (r && o.light) r.castShadow = false;
      add(r, '-moving', 128, 4);
      if (L.banners) add(L.banners(), '-banners', 128, 1);
      K.release(); W.release(); T.release(); rig.release();
      return out;
    },
  };
  return L;
}

/** Everything the builders of Saffron share. */
export function makeCity(ctx) {
  const { A, D } = ctx;
  const atlas = new Atlas(2048, 2048);
  const R = rng(4242);
  const root = new THREE.Group(); root.name = 'saffron-city';
  const X = {
    ctx, A, D, R, root, atlas,
    rnd: (a, b) => a + (b - a) * R(),
    pick: (l) => l[Math.floor(R() * l.length)],
    base: layer('saffron-props', 11, atlas),
    near: layer('saffron-detail', 21, atlas),
    held: layer('saffron-held', 31, atlas),
    free: layer('saffron-free', 41, atlas),
    towers: new FKit(5),
    skyline: new FKit(6),
    updates: [],
    anchors: { banners: [], lamps: [], planters: [], fronts: [], roofs: [] },
    smoke: [],
    cloth: new Kit(51),
    gates: [],
    walk: (x, z) => D.walk.d(x, z, 40),
    circ: (x, z, r, tall = 0) => A.circ(x, z, r, tall),
    rect: (x, z, hw, hd, ry = 0, tall = 0) => A.rect(x, z, hw, hd, ry, tall),
    /** Collider for an axis-aligned box given by corners. */
    solid: (x0, z0, x1, z1, tall = 0) => A.rect((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2, 0, tall),
    tree: (kind, x, z, s = 1, o = {}) => ctx.add(kind, x, z, s, o),
    clear: (x, z, r = 0.5) => ctx.free(x, z, r),
    take: (x, z, r) => ctx.take(x, z, r),
  };
  for (const L of [X.base, X.near, X.held, X.free]) {
    // civic helpers ask their context for colliders; state layers never add any
    const fixed = L === X.base || L === X.near;
    L.circ = (x, z, r, t) => { if (fixed) { const p = L.K.world(x, 0, z); A.circ(p.x, p.z, r, t || 0); } };
    L.rect = (x, z, hw, hd, r = 0, t = 0) => { if (fixed) { const e = L.K.M.elements, p = L.K.world(x, 0, z); A.rect(p.x, p.z, hw, hd, Math.atan2(e[8], e[10]) + r, t); } };
    L.block = () => {};
    L.mow = (x, z, hw, hd, r = 0, keep = 0) => { const e = L.K.M.elements, p = L.K.world(x, 0, z); X.mow(p.x, p.z, hw, hd, Math.atan2(e[8], e[10]) + r, keep); };
  }
  ctx.site.chunk(0, 0, 0, 0, (S) => { X.mow = S.mow; });
  X.finish = () => {
    const signMat = atlas.material();
    const out = { base: new THREE.Group(), near: new THREE.Group(), held: new THREE.Group(), free: new THREE.Group(), city: new THREE.Group() };
    for (const k of ['base', 'near', 'held', 'free']) { out[k].name = X[k].name; X[k].finish(out[k], signMat, k === 'base' ? {} : { size: 80, light: true, cast: k !== 'near' }); root.add(out[k]); }
    const t = X.towers.build('saffron-towers'), f = X.skyline.build('saffron-skyline', false);
    if (f) f.receiveShadow = false;
    for (const m of chunks(t, 110)) out.city.add(m);
    if (f) out.city.add(f);
    root.add(out.city);
    if (X.cloth.n) { const m = mesh(X.cloth, clothMat()); m.name = 'saffron-laundry'; m.matrixAutoUpdate = false; out.base.add(m); }
    X.cloth.release();
    return out;
  };
  return X;
}
