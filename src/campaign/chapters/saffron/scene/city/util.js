import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { Kit, FX, mix, mul, rgb } from '../../../../../hd/town/kit.js';
import { label } from '../../../../../hd/town/parts.js';
import { mesh, clothMat } from '../../../../../hd/town/mat.js';
import { CFX, civicMat, RigidKit, waveMesh, Atlas } from '../../../../../hd/world/civic/mat.js';
import { FKit } from './facade.js';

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

/** One merged layer of scenery: solid props, waving cloth and moving parts. */
function layer(name, seed, atlas) {
  const K = new Kit(seed), W = new Kit(seed + 1), T = new Kit(seed + 2), rig = new RigidKit();
  const L = {
    name, K, F2: W, W, T,
    spin: (x, y, z, axis, speed, fn, swing = 0, ry = 0) => rig.part(K, x, y, z, axis, speed, fn, swing, ry),
    text: (text, x, y, z, w, h, o, px) => { T.M.copy(K.M); T.NM.copy(K.NM); label(T, atlas.get(text, w / h, o, px), x, y, z, w, h); },
    gy: () => 0,
    /** Runs fn in a frame at (x, z). */
    at(x, z, ry, fn, y = 0) { K.push(x, y, z, ry); fn(K, L); K.pop(); },
    finish(group, signMat, o = {}) {
      const out = [];
      const add = (m, suffix) => { if (!m) return; m.name = name + suffix; m.matrixAutoUpdate = false; group.add(m); out.push(m); };
      if (K.n) add(mesh(K, civicMat(), { cast: o.cast ?? true }), '');
      add(waveMesh(W), '-cloth');
      if (T.n) add(mesh(T, signMat, { cast: false }), '-signs');
      add(rig.build(), '-moving');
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
    for (const k of ['base', 'near', 'held', 'free']) { out[k].name = X[k].name; X[k].finish(out[k], signMat); root.add(out[k]); }
    const t = X.towers.build('saffron-towers'), f = X.skyline.build('saffron-skyline', false);
    if (f) f.receiveShadow = false;
    for (const m of [t, f]) if (m) out.city.add(m);
    root.add(out.city);
    if (X.cloth.n) { const m = mesh(X.cloth, clothMat()); m.name = 'saffron-laundry'; m.matrixAutoUpdate = false; out.base.add(m); }
    X.cloth.release();
    return out;
  };
  return X;
}
