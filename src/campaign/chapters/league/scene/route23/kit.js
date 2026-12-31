import * as THREE from 'three';
import { rng, clamp, smooth, noise } from '../../../../../core.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { Kit, FX, mul, mix, rgb, curve, sag, chamferRect, circlePts, archPts } from '../../../../../hd/town/kit.js';
import { mesh, clothMat } from '../../../../../hd/town/mat.js';
import { PAL, label, lantern } from '../../../../../hd/town/parts.js';
import { CFX, civicMat, Atlas } from '../../../../../hd/world/civic/mat.js';
import { record, simplify, coarse } from '../../../../../hd/world/civic/lod.js';
import { disc, polyPts, ballBadge, HP, TAU } from '../../../../../hd/world/civic/common.js';
import { prism } from '../../../../../hd/world/regions/pewter/stone.js';
import { RockGeo } from '../../../../../hd/world/regions/pewter/rock.js';
import { rockMat } from '../../../../../hd/world/regions/pewter/rockmat.js';
import { Foliage } from '../../../../../hd/world/regions/viridian/foliage.js';
import { Paving } from '../../../../../hd/world/regions/viridian/paving.js';
import { face } from '../../../../geo.js';

export { FX, CFX, mul, mix, rgb, curve, sag, chamferRect, circlePts, archPts, PAL, lantern, disc, polyPts, prism, HP, TAU, face };

// Shared construction kit for Route 23: one builder that merges static geometry per stretch of road,
// the League palette and the architectural parts every landmark reuses.

export const Q = clamp(QUALITY.k, 0.4, 1.4);
export const LOW = Q < 0.6;
export const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(0.45 + 0.55 * Q, 0.6, 1.15)));
export const count = (n) => Math.max(1, Math.round(n * clamp(Q, 0.45, 1.3)));

// Matches the outer face of the League gate on Route 22.
export const L = {
  stone: 0xd8cdb9, warm: 0xc4b59e, pale: 0xeae2d2, dark: 0x8e8690, roof: 0x3c4a9a, roof2: 0x5468b8, roofD: 0x2c346e,
  red: 0xb8323a, gold: 0xeab648, door: 0x5a3a4a, iron: 0x34364a, wood: 0x8a5a38,
};
export const PLAQUE = { bg: '#2c346e', fg: '#ffd878', edge: '#eab648', shadow: 'rgba(10,10,40,0.8)', style: 'serif', size: 0.72, track: 0.04 };
export const WARM = [0.22, 0.12, 0.04];

export const gold = (K, c = L.gold) => K.mat(c, 'plain', FX.gloss);
export const iron = (K, c = L.iron) => K.mat(c, 'plain', FX.gloss);
export const stone = (K, c = L.stone) => K.mat(K.vary(c, 0.04, 0.02), 'stone');
export const masonry = (K, c = L.stone, s = 0.6) => { K.mat(c, 'masonry'); K.us *= s; return K; };

// Pewter's stratified rock, with greener turf and a lower snow line for this range.
let alpine;
function alpineRock() {
  if (alpine) return alpine;
  const src = rockMat();
  alpine = src.clone(); alpine.userData = src.userData;
  alpine.customProgramCacheKey = () => 'hd|r23-rock';
  alpine.onBeforeCompile = (s, r) => {
    src.onBeforeCompile(s, r);
    s.fragmentShader = s.fragmentShader
      .replace('float gold = (1.-smoothstep(115., 150., P.x))*.5 + .45;', 'float gold = .12;')
      .replace('(P.y - 160.)*.05', '(P.y - 78.)*.04')
      .replace('smoothstep(10., 110., P.y)', 'smoothstep(5., 70., P.y)');
  };
  return alpine;
}

const CELL = 64;

/** Construction context handed to every part of the scenery. */
export function makeBuilder(ctx) {
  const { A, D, F } = ctx;
  const root = new THREE.Group(); root.name = 'route23';
  const solids = new THREE.Group(), cloth = new THREE.Group(), rocks = new THREE.Group();
  root.add(solids, cloth, rocks);
  const cells = new Map(), rockCells = new Map();
  const W = new Kit(23), T = new Kit(24), atlas = new Atlas(2048, 1024);
  const keep = [...(D.keep || []), ...D.spots];
  const cellKey = (x, z) => Math.floor((x + 32) / CELL) + ',' + Math.floor((z + 20) / CELL);
  let seed = 2300;

  const cellsIn = (x0, z0, x1, z1, fn) => {
    const i0 = clamp(Math.floor((x0 - F.x0) / F.step), 0, F.nx - 1), i1 = clamp(Math.ceil((x1 - F.x0) / F.step), 0, F.nx - 1);
    const j0 = clamp(Math.floor((z0 - F.z0) / F.step), 0, F.nz - 1), j1 = clamp(Math.ceil((z1 - F.z0) / F.step), 0, F.nz - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn((j * F.nx + i) * 4, F.x0 + i * F.step, F.z0 + j * F.step);
  };
  const mow = (x, z, hw, hd, ry = 0, k = 0) => {
    const c = Math.cos(ry), s = Math.sin(ry), e = Math.hypot(hw, hd) + 1;
    cellsIn(x - e, z - e, x + e, z + e, (i, X, Z) => {
      const dx = X - x, dz = Z - z, d = Math.hypot(Math.max(Math.abs(dx * c - dz * s) - hw, 0), Math.max(Math.abs(dx * s + dz * c) - hd, 0));
      F.B[i] = Math.min(F.B[i], Math.round(255 * Math.min(1, k + d * 1.5)));
    });
  };

  const kitAt = (x, z, key) => {
    const k = key || cellKey(x, z);
    let K = cells.get(k); if (!K) { cells.set(k, (K = new Kit(seed++))); if (key) K.done = record(K); }
    return K;
  };

  // A frame compatible with the town, civic and Pewter prop builders.
  const frame = (K, x, y, z, ry) => {
    const c = Math.cos(ry), s = Math.sin(ry), wx = (a, b) => x + a * c + b * s, wz = (a, b) => z - a * s + b * c;
    const text = (t, lx, ly, lz, w, h, o, px) => { T.M.copy(K.M); T.NM.copy(K.NM); label(T, atlas.get(t, w / h, o, px || 128), lx, ly, lz, w, h); };
    return {
      K, W, F, x, y, z, ry, wx, wz, smoke: B.smoke,
      circ: (a, b, r, tall = 0) => A.circ(wx(a, b), wz(a, b), r, tall),
      rect: (a, b, hw, hd, r = 0, tall = 0) => A.rect(wx(a, b), wz(a, b), hw, hd, ry + r, tall),
      block: (a, b, r) => ctx.take(wx(a, b), wz(a, b), r),
      mow: (a, b, hw, hd, r = 0, k = 0) => mow(wx(a, b), wz(a, b), hw, hd, ry + r, k),
      gy: (a, b) => F.height(wx(a, b), wz(a, b)) - y,
      label: text, text,
      put: (a, b, r, fn, y0) => B.at(wx(a, b), y0 ?? F.height(wx(a, b), wz(a, b)), wz(a, b), ry + r, fn, K),
    };
  };

  const B = {
    ...ctx, ctx, root, solids, rocks, W, keep,
    R: rng(2323), // layout stream: never consumed by quality-dependent code
    Rn: rng(77), // decoration stream
    fires: [], glows: [], smoke: [], mist: [], anims: [], overhead: [],
    fol: new Foliage(F.height), pave: new Paving(F.height),
    h: F.height, edge: (x, z) => D.walk.d(x, z, 40),
    /** Build inside a frame at a world position. */
    at(x, y, z, ry, fn, K = kitAt(x, z)) {
      K.push(x, y, z, ry); W.push(x, y, z, ry);
      fn(frame(K, x, y, z, ry));
      K.pop(); W.pop();
    },
    /** A landmark in a mesh of its own. */
    landmark(name, x, y, z, ry, fn) { B.at(x, y, z, ry, fn, kitAt(x, z, name)); },
    /** World-space frame for the stretch of road around (x, z). */
    world(x, z, fn) { B.at(0, 0, 0, 0, fn, kitAt(x, z)); },
    rock(x, z, key) {
      const k = key || cellKey(x, z);
      let R = rockCells.get(k); if (!R) rockCells.set(k, (R = new RockGeo(seed++, { ground: F.height, big: 0.5 })));
      return R;
    },
    clear(x, z, m = 0) { for (const [a, b, r] of keep) if (Math.hypot(a - x, b - z) < r + m) return false; return true; },
    inGrass(x, z, m = 0) { return D.patches.some((g) => Math.hypot(g.x - x, g.z - z) < g.r + m); },
    ok(x, z, m = 0.5, o = {}) {
      if (!B.clear(x, z, m) || B.inGrass(x, z, m + 0.8) || !ctx.free(x, z, o.space ?? m)) return false;
      if (o.road !== false && D.roadSet.d(x, z, 6) < m + (o.road ?? 0.8)) return false;
      if (o.out !== undefined && B.edge(x, z) < o.out) return false;
      return D.waterSet.d(x, z, 6) > m + 1 && D.deckSet.d(x, z, 6) > m + 1;
    },
    find(x, z, m, reach = 3, o = {}) {
      for (let r = 0; r <= reach; r += 0.5) {
        const n = r ? Math.ceil(r * 6) : 1;
        for (let i = 0; i < n; i++) { const a = (i / n) * TAU, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (B.ok(px, pz, m, o)) return [px, pz]; }
      }
      return null;
    },
    /**
     * Place a prop near (x, z). fn(C). o: { r collider, reach, space, force, y, tall, sink }.
     * Returns [x, z, ry] or null.
     */
    prop(x, z, ry, m, fn, o = {}) {
      const p = o.force ? [x, z] : B.find(x, z, m, o.reach ?? 2.5, o);
      if (!p) return null;
      const [px, pz] = p, a = typeof ry === 'function' ? ry(px, pz) : ry;
      const y = o.y ?? (o.sink ? B.low(px, pz, m * 0.8) : F.height(px, pz));
      B.at(px, y, pz, a, (C) => {
        fn(C, C.K);
        const r = o.r ?? m;
        if (r > 0 && B.edge(px, pz) < r + 1) C.circ(0, 0, r, o.tall || 0);
        if (m > 0.3) C.mow(0, 0, m * 0.8, m * 0.8, 0, 0.2);
      });
      ctx.take(px, pz, o.space ?? m + 0.3);
      return [px, pz, a];
    },
    low(x, z, r) { let h = F.height(x, z); for (let i = 0; i < 8; i++) h = Math.min(h, F.height(x + Math.cos(i * 0.785) * r, z + Math.sin(i * 0.785) * r)); return h; },
    slope(x, z, e = 1.5) { return Math.hypot(F.height(x + e, z) - F.height(x - e, z), F.height(x, z + e) - F.height(x, z - e)) / (2 * e); },
    fire(K, x, y, z, s = 1) { const p = K.world(x, y, z); B.fires.push({ x: p.x, y: p.y, z: p.z, s }); },
    glow(K, x, y, z, r, c = WARM, motes = 0) { const p = K.world(x, y, z); B.glows.push({ x: p.x, y: p.y, z: p.z, r, c, motes }); },
    /** Keeps the camera out of an arch overhead. */
    lintel(x, z, hw, hd, y0, y1) { B.overhead.push([x - hw, z - hd, x + hw, z + hd, y0, y1]); },
    tread(x, z, rx, rz = rx) {
      const e = Math.max(rx, rz) + 2;
      cellsIn(x - e, z - e, x + e, z + e, (k, px, pz) => {
        const d = (Math.hypot((px - x) / rx, (pz - z) / rz) - 1) * Math.min(rx, rz) + (noise(px * 0.4, pz * 0.4) - 0.5) * 1.6, v = smooth(0.8, -0.8, d);
        if (v <= 0) return;
        F.A[k] = Math.max(F.A[k], Math.round(v * 255)); F.B[k] = Math.min(F.B[k], Math.round(255 * (1 - smooth(0.1, 0.5, v))));
      });
    },
    court(x, z, r, inlay = 1) {
      B.pave.patch(x, z, r, { inlay });
      cellsIn(x - r - 2, z - r - 2, x + r + 2, z + r + 2, (k, px, pz) => { if (Math.hypot(px - x, pz - z) < r + 0.6) F.B[k] = 0; });
    },
    mow, cellsIn,
    /** Nature item with a rotation that leaves the shared stream alone. */
    add(kind, x, z, s = 1, o = {}) { ctx.add(kind, x, z, s, { r: (((x * 12.9898 + z * 78.233) % TAU) + TAU) % TAU, ...o }); },
    finish() {
      for (const k of ['uFieldA', 'uFieldB', 'uFieldC']) F.uniforms[k].value.needsUpdate = true;
      // only what stands near the lake is worth mirroring in it
      const mirror = (m) => { m.userData.noReflect = Math.abs(m.geometry.boundingSphere.center.z - B.lakeZ) > 70; };
      for (const [k, K] of cells) {
        if (K.n) {
          const lo = K.done ? simplify(K, K.done()) : null, m = mesh(K, civicMat());
          m.matrixAutoUpdate = false; m.name = 'r23-' + k; mirror(m); solids.add(m);
          if (lo) m.userData.lod = { m, hi: m.geometry, lo: coarse(m.geometry, lo), low: false };
        }
        K.release();
      }
      for (const R of rockCells.values()) if (R.I.length) { const m = rockMesh(R, { name: 'r23-rock' }); mirror(m); rocks.add(m); }
      if (W.n) { const m = mesh(W, clothMat()); m.userData.noReflect = true; m.matrixAutoUpdate = false; m.geometry.boundingSphere.radius += 1; cloth.add(m); }
      if (T.n) { const m = mesh(T, atlas.material(), { cast: false }); m.matrixAutoUpdate = false; cloth.add(m); }
      W.release(); T.release();
      if (B.pave.I.length) root.add(B.pave.build());
      const fol = B.fol.build(); root.add(fol.object);
      const block = A.camBlock;
      A.camBlock = (x, h, z) => {
        for (const [x0, z0, x1, z1, y0, y1] of B.overhead) if (x > x0 && x < x1 && z > z0 && z < z1 && h > y0 && h < y1) return true;
        return block(x, h, z);
      };
      return { object: root, update(dt, t, cam) { fol.update(dt, t, cam); for (const f of B.anims) f(dt || 0, t || 0, cam); } };
    },
  };
  return B;
}

export function rockMesh(R, o) { const m = R.mesh(o); m.material = alpineRock(); return m; }

// ---------------- architecture ----------------

/** Spandrel wall over an arched opening of half width r springing at sy, up to `top` and out to `hw`. */
export function archWall(K, r, sy, top, hw, z0, z1, o = {}) {
  const rise = o.rise ?? r, n = seg(o.n ?? 12, 8), y0 = o.y0 ?? -0.5;
  const pts = [[-hw, y0], [-hw, top], [hw, top], [hw, y0], [r, y0]];
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; pts.push([Math.cos(a) * r, sy + Math.sin(a) * rise]); }
  pts.push([-r, y0]);
  K.extrude(pts, z0, z1, { b: 0, ks: o.ks ?? 0.72, smooth: 0.8 });
}

/** Moulded band following an arch, optionally running down the jambs to y0. */
export function archivolt(K, r, sy, z, w, d, o = {}) {
  const rise = o.rise ?? r, n = seg(o.n ?? 16, 10), path = [];
  if (o.y0 !== undefined) path.push([r, o.y0, z]);
  for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI; path.push([Math.cos(a) * r, sy + Math.sin(a) * rise, z]); }
  if (o.y0 !== undefined) path.push([-r, o.y0, z]);
  K.sweep(path, chamferRect(w, d, Math.min(w, d) * 0.2), { up: [0, 0, 1] });
}

/** Ring of wedge stones around an arch, with a gilded keystone. */
export function wedges(K, r, sy, z, t, d, col, o = {}) {
  const n = o.n ?? 13, rise = o.rise ?? r;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI + 0.01, a1 = ((i + 1) / n) * Math.PI - 0.01, am = (a0 + a1) / 2, key = i === (n - 1) / 2, T = key ? t * 1.35 : t * (i % 2 ? 0.88 : 1);
    if (key) gold(K, o.key ?? L.gold); else stone(K, i % 2 ? mul(col, 0.93) : col);
    const P = (a, e) => [Math.cos(a) * (r + e), sy + Math.sin(a) * (rise + e)];
    K.extrude([P(a0, 0), P(a0, T), P(am, T), P(a1, T), P(a1, 0), P(am, 0)], z, z + (key ? d + 0.15 : d), { b: 0.05, back: false, smooth: 0.5 });
  }
}

/** Alternating corner blocks up a vertical edge. */
export function quoins(K, x, z, y0, y1, sx, sz, col = L.pale, s = 1) {
  for (let i = 0, y = y0; y < y1 - 0.3 * s; i++, y += 0.9 * s) {
    const a = (i % 2 ? 1.4 : 0.85) * s, b = (i % 2 ? 0.85 : 1.4) * s;
    stone(K, col); K.box(x - sx * (a / 2 - 0.08), y + 0.42 * s, z - sz * (b / 2 - 0.08), a, 0.8 * s, b, { b: 0.06 });
  }
}

export function merlons(K, x0, x1, y, z, w = 1, h = 1, d = 0.7, col = L.stone) {
  const n = Math.max(1, Math.round((x1 - x0) / (w * 1.8)));
  for (let i = 0; i < n; i++) { stone(K, col); K.box(x0 + ((i + 0.5) * (x1 - x0)) / n, y + h / 2, z, w, h, d, { b: 0.07, skip: 'y' }); }
}

/** Classical column with a gilded neck. */
export function pillar(K, x, y, z, r, h, col = L.pale, base = L.warm) {
  const n = seg(14, 8);
  stone(K, base); K.box(x, y + r * 0.5, z, r * 2.8, r, r * 2.8, { b: 0.05, ao: 0.2 });
  K.mat(col, 'stone');
  K.lathe(x, y + r, z, [[r * 1.3, 0], [r * 1.25, r * 0.4], [r * 1.05, r * 0.6, 0.85], [r, h * 0.5], [r * 0.88, h - r * 2.6, 0.9], [r * 1.15, h - r * 2.2], [r * 1.4, h - r * 1.7]], n);
  gold(K); K.lathe(x, y + h - r * 1.75, z, [[r * 0.9, 0], [r * 1.04, r * 0.15], [r * 0.9, r * 0.3]], n);
  K.lathe(x, y + r * 1.7, z, [[r * 1.02, 0], [r * 1.1, r * 0.12], [r * 1.02, r * 0.24]], n);
  stone(K, base); K.box(x, y + h - r * 0.35, z, r * 3, r * 0.7, r * 3, { b: 0.05 });
}

/** Stepped cornice around a box of half size hw, hd. */
export function cornice(K, x, y, z, hw, hd, s = 1, col = L.pale, gild = true) {
  stone(K, mul(col, 0.9)); K.box(x, y + 0.15 * s, z, hw * 2 + 0.3 * s, 0.3 * s, hd * 2 + 0.3 * s, { b: 0.05 });
  if (gild) { gold(K); K.box(x, y + 0.38 * s, z, hw * 2 + 0.5 * s, 0.16 * s, hd * 2 + 0.5 * s, { b: 0.03 }); }
  stone(K, col); K.box(x, y + 0.66 * s, z, hw * 2 + 0.9 * s, 0.42 * s, hd * 2 + 0.9 * s, { b: 0.08 });
  return y + 0.87 * s;
}

export function finial(K, x, y, z, s = 1) {
  gold(K); K.push(x, y, z, 0, 0, 0, s);
  K.lathe(0, 0, 0, [[0.3, 0], [0.3, 0.1], [0.14, 0.25], [0.26, 0.45], [0.26, 0.55], [0.1, 0.75], [0.14, 0.85], [0, 1.6]], 8);
  K.pop();
}

/** Gilded wings spreading from the origin in the XY plane. */
export function wings(K, r, n = 4, col = L.gold, d = 0.14) {
  gold(K, col);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const len = r * (2.4 - i * 0.4), y = r * (0.55 - i * 0.4);
    K.col(mul(col, 1 - i * 0.07));
    K.extrude([[s * r * 0.8, y - r * 0.2], [s * (r + len * 0.8), y + r * 0.4], [s * (r + len), y + r * (0.8 - i * 0.05)], [s * r * 0.8, y + r * 0.25]], 0, d * (1 - i * 0.1), { b: 0.03, back: false });
  }
}

/** The League crest: a winged Poké Ball medallion facing +Z. */
export function crest(K, x, y, z, r) {
  K.push(x, y, z);
  wings(K, r, 4, L.gold, r * 0.12);
  ballBadge(K, 0, 0, 0, r, { rim: L.gold, top: 0xd8403a });
  K.pop();
}

/** Sunburst of gilded rays in the XY plane. */
export function sunburst(K, x, y, z, r0, r1, n = 16, col = L.gold, a0 = 0, arc = TAU) {
  gold(K, col);
  for (let i = 0; i < n; i++) {
    const a = a0 + ((i + (arc < TAU ? 0.5 : 0)) / n) * arc, w = (arc / n) * 0.32, r = i % 2 ? r0 + (r1 - r0) * 0.65 : r1;
    K.col(mul(col, i % 2 ? 0.85 : 1));
    K.extrude([[x + Math.cos(a - w) * r0, y + Math.sin(a - w) * r0], [x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(a + w) * r0, y + Math.sin(a + w) * r0]], z, z + 0.1, { b: 0.02, back: false });
  }
}

/** Gilded plaque with lettering. */
export function plaque(C, text, x, y, z, w, h, o = PLAQUE) {
  const { K } = C, f = Math.min(0.22, h * 0.14);
  gold(K); K.box(x, y, z + 0.08, w + f * 2, h + f * 2, 0.24, { b: 0.06 });
  C.text(text, x, y, z + 0.215, w, h, o, h > 1.2 ? 160 : 112);
}

// ---------------- cloth ----------------

/** Heraldic banner hanging from (x, y, z) in C's frame. */
export function banner(C, x, y, z, w, h, col = L.red, o = {}) {
  const { K, W } = C, trim = o.trim ?? L.gold, amp = o.amp ?? 0.22, ry = o.ry || 0;
  K.push(x, y, z, ry);
  iron(K); K.rod([-w / 2 - 0.15, 0, 0], [w / 2 + 0.15, 0, 0], 0.05, 0.05, 5, { bottom: true });
  if (o.back) for (const s of [-1, 1]) K.rod([s * w * 0.4, 0, -o.back], [s * w * 0.4, 0, 0], 0.04, 0.04, 4);
  gold(K); for (const s of [-1, 1]) K.ball(s * (w / 2 + 0.18), 0, 0, 0.09, 0.09, 0.09, 6, 4);
  K.pop();
  W.push(x, y, z, ry);
  const ph = (W.phase = W.R());
  W.swayFn = (a, b) => Math.pow(Math.max(0, -b / h), 1.3) * amp;
  const at = (u, v, e = 0) => {
    const tail = v > 0.78 ? ((v - 0.78) / 0.22) * 0.13 * (o.point ? Math.abs(u * 2 - 1) : 1 - Math.abs(u * 2 - 1)) : 0;
    return [(u - 0.5) * w, -(v - tail) * h, Math.sin(u * 7 + ph * 6) * 0.03 + e, 1 - 0.08 * Math.sin(u * 7 + ph * 6)];
  };
  const n = () => [0, 0.3, 1], nv = LOW ? 6 : 10;
  W.mat(col, 'cloth', FX.cloth); W.grid(6, nv, (u, v) => at(u, v), { n, su: w, sv: h });
  W.mat(trim, 'cloth', FX.cloth);
  const cy = o.cy ?? 0.38, asp = w / h;
  for (const e of o.one ? [0.03] : [0.03, -0.03]) {
    W.col(trim);
    for (const u0 of [0.07, 0.85]) W.grid(1, nv, (u, v) => at(u0 + u * 0.08, v, e), { n });
    W.grid(6, 1, (u, v) => at(u, 0.05 + v * 0.03, e * 1.3), { n });
    W.grid(16, 1, (u, v) => { const a = u * TAU, r = 0.22 + v * 0.07; return at(0.5 + Math.cos(a) * r, cy + Math.sin(a) * r * asp, e * 1.3); }, { n });
    // device: the given outline or a diamond
    const mark = o.mark || [[0, 1.2], [0.9, 0], [0, -1.2], [-0.9, 0]];
    W.col(o.markCol ?? trim);
    const V = (a, b) => { const p = at(0.5 + a * 0.17, cy - b * 0.17 * asp, e * 1.4); return W.v(p[0], p[1], p[2], 0, 0.3, 1); };
    const c = V(0, 0), ids = mark.map(([a, b]) => V(a, b));
    for (let i = 0; i < ids.length; i++) W.otri(c, ids[i], ids[(i + 1) % ids.length]);
  }
  W.swayFn = null; W.pop();
}

/** Flag pole flying downwind. */
export function flagPole(C, x, y, z, h, w, col = L.red, o = {}) {
  const { K, W } = C;
  iron(K, o.pole ?? L.iron); K.rod([x, y - 0.3, z], [x, y + h, z], 0.06 + h * 0.012, 0.05, 6);
  gold(K); K.ball(x, y + h + 0.12, z, 0.14 + h * 0.015, 0.14 + h * 0.015, 0.14 + h * 0.015, 8, 5);
  const p = K.world(x, y + h - w * 0.25, z), M = W.M.clone(), NM = W.NM.clone();
  W.M.identity(); W.NM.identity();
  W.push(p.x, p.y, p.z, -0.64);
  const fh = w * 0.45, cols = o.cols || [col];
  W.mat(cols[0], 'cloth', FX.cloth); W.phase = W.R(); W.swayFn = (a) => (a / w) * w * 0.2;
  cols.forEach((c, i) => {
    W.col(c);
    W.grid(8, 2, (u, v) => { const t = (i + v) / cols.length, k = o.rect ? 1 : 1 - u * 0.9; return [u * w, (t - 0.5) * fh * k - u * u * w * 0.06, Math.sin(u * 7) * 0.06 * u * w * 0.4]; }, { n: () => [0, 0.4, 1] });
  });
  W.swayFn = null; W.pop(); W.M = M; W.NM = NM;
}

/** String of pennants between two points in C's frame. */
export function pennants(C, A, Bp, drop, n, cols = [L.red, L.gold, L.roof, 0xfff4e0]) {
  const { K, W } = C;
  K.mat(0xf0e6d0, 'rope'); K.tube(sag(A, Bp, drop, 12), 0.02, 4);
  const ang = Math.atan2(-(Bp[2] - A[2]), Bp[0] - A[0]), len = Math.hypot(Bp[0] - A[0], Bp[2] - A[2]), w = Math.min(0.6, (len / n) * 0.8);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    W.push(A[0] + (Bp[0] - A[0]) * t, A[1] + (Bp[1] - A[1]) * t - drop * 4 * t * (1 - t), A[2] + (Bp[2] - A[2]) * t, ang);
    W.mat(cols[i % cols.length], 'cloth', FX.cloth); W.phase = W.R(); W.swayFn = (a, b) => (-b / w) * 0.16;
    W.grid(1, 3, (u, v) => [(u - 0.5) * w * (1 - v * 0.97), -v * w * 1.3, 0], { n: () => [0, 0.3, 1] });
    W.swayFn = null; W.pop();
  }
}

// ---------------- fixtures ----------------

/** Bronze fire bowl sitting on y. */
export function fireBowl(B, K, x, y, z, r = 0.6) {
  iron(K, 0x5a4a40);
  K.lathe(x, y, z, [[0.3 * r, 0], [0.5 * r, 0.1 * r], [0.95 * r, 0.5 * r], [1.1 * r, 0.62 * r], [1.1 * r, 0.75 * r], [0.95 * r, 0.75 * r], [0.8 * r, 0.55 * r, 0.5]], seg(12, 8));
  gold(K); K.lathe(x, y + 0.58 * r, z, [[1.13 * r, 0], [1.13 * r, 0.14 * r]], seg(12, 8));
  K.mat(0xc8401a, 'stone', FX.glow); K.ball(x, y + 0.62 * r, z, 0.85 * r, 0.25 * r, 0.85 * r, 8, 4, { wob: 0.2 });
  B.fire(K, x, y + 0.65 * r, z, r * 2.1);
}

/** Stone brazier on a pedestal. */
export function brazier(B, K, h = 1.4, s = 1, col = L.stone) {
  K.push(0, 0, 0, 0, 0, 0, s);
  stone(K, mul(col, 0.8)); prism(K, 0, -0.5, 0, [[0.62, 0, 0.7], [0.62, 0.75], [0.54, 0.85], [0.4, 0.85]]);
  stone(K, col); prism(K, 0, 0.35, 0, [[0.38, 0, 0.8], [0.28, 0.25], [0.25, h - 0.65], [0.4, h - 0.48], [0.4, h - 0.38], [0, h - 0.38]]);
  gold(K); prism(K, 0, h * 0.6, 0, [[0.29, 0], [0.29, 0.1]]);
  K.pop();
  fireBowl(B, K, 0, (h - 0.05) * s, 0, 0.55 * s);
}

/** Ornate lantern head sitting on y. */
export function lampHead(B, K, x, y, z, s = 1, col = 0xffb45a) {
  K.push(x, y, z, 0, 0, 0, s);
  iron(K); prism(K, 0, 0, 0, [[0.12, 0], [0.24, 0.12], [0.24, 0.18], [0, 0.18]], 6, 0);
  K.mat(col, 'plain', FX.glow); prism(K, 0, 0.16, 0, [[0.17, 0], [0.25, 0.5]], 6, 0);
  iron(K);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.rod([Math.cos(a) * 0.18, 0.16, Math.sin(a) * 0.18], [Math.cos(a) * 0.26, 0.66, Math.sin(a) * 0.26], 0.022, 0.022, 4, { top: false }); }
  prism(K, 0, 0.64, 0, [[0, 0], [0.34, 0], [0.34, 0.06], [0.16, 0.2], [0.06, 0.32], [0, 0.34]], 6, 0);
  gold(K); K.lathe(0, 0.3 + 0.64, 0, [[0.06, 0], [0.09, 0.08], [0, 0.3]], 6);
  K.pop();
  B.glow(K, x, y + 0.42 * s, z, 1.1 * s, WARM);
}

/** League lamp post. */
export function lampPost(B, K, h = 3.4, twin = false) {
  stone(K, L.warm); prism(K, 0, -0.4, 0, [[0.42, 0, 0.7], [0.4, 0.8], [0.3, 0.92], [0, 0.92]], 8);
  iron(K); K.lathe(0, 0.5, 0, [[0.2, 0], [0.18, 0.3], [0.12, 0.45], [0.13, 0.6], [0.08, 0.75], [0.065, h - 0.6], [0.12, h - 0.5]], 8);
  gold(K); for (const y of [1.05, h - 0.5]) K.lathe(0, y, 0, [[0.1, 0], [0.15, 0.06], [0.1, 0.12]], 8);
  if (!twin) { lampHead(B, K, 0, h, 0, 1.15); return; }
  finial(K, 0, h, 0, 0.5);
  for (const s of [-1, 1]) {
    iron(K); K.tube(curve([[0, h - 0.9, 0], [s * 0.3, h - 0.55, 0], [s * 0.65, h - 0.35, 0], [s * 0.8, h - 0.5, 0]], 8), 0.035, 5);
    lantern(K, s * 0.8, h - 0.82, 0, 1.5, L.iron);
    B.glow(K, s * 0.8, h - 0.82, 0, 1.0);
  }
}

/** Obelisk carrying a banner on an arm toward local +X (side 1) or -X. */
export function standard(C, h = 5.5, col = L.red, side = 1, o = {}) {
  const { K } = C, st = o.stone ?? L.stone;
  stone(K, mul(st, 0.72)); K.box(0, 0, 0, 1.3, 1.2, 1.3, { b: 0.08, ao: 0.3 });
  stone(K, mul(st, 0.9)); K.box(0, 0.7, 0, 1.08, 0.24, 1.08, { b: 0.05 });
  K.mat(st, 'stone'); prism(K, 0, 0.8, 0, [[0.58, 0, 0.85], [0.4, h - 0.8], [0.54, h - 0.65], [0.54, h - 0.4], [0, h - 0.4]], 4, 0.785);
  gold(K); prism(K, 0, 1.3, 0, [[0.6, 0], [0.58, 0.16]], 4, 0.785);
  finial(K, 0, h + 0.4, 0, 0.9);
  const y = h - 0.2, w = o.w ?? 1.05;
  iron(K); K.rod([0, y, 0], [side * (w + 0.5), y, 0], 0.05, 0.05, 5);
  banner(C, side * (w / 2 + 0.5), y, 0, w, o.len ?? h * 0.52, col, { amp: 0.3, mark: o.mark, markCol: o.markCol });
}

/** Flat inlaid ring on the ground. */
export function inlay(K, x, y, z, r0, r1, n = 32) { K.lathe(x, y, z, [[r1, 0], [r0, 0]], n); }
