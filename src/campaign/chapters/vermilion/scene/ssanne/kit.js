import * as THREE from 'three';
import { rng } from '../../../../../core.js';
import { G } from '../../../../../state.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { Kit, mul, mix, roundRect } from '../../../../../hd/town/kit.js';
import { canvasTexture, paintSign } from '../../../../../hd/town/tex.js';
import { windDepth } from '../../../../../hd/town/mat.js';
import { PAL } from '../../../../../hd/town/parts.js';
import { roomUniforms } from '../../../../../hd/rooms/cozy/mat.js';
import { Sprites, Screens, Blobs } from '../../../../../hd/rooms/cozy/fx.js';
import { ART } from '../../../../../hd/rooms/cozy/art.js';
import { F, surfaceMat, artMat, poolMat } from './mat.js';

export { F, mul, mix };
export const HP = Math.PI / 2, TAU = Math.PI * 2, PI = Math.PI;
export const Q = QUALITY.k;
export const seg = (n, min = 6) => Math.max(min, Math.round(n * Math.min(1.2, Math.max(0.6, Q))));
/** Decoration count scaled by quality. */
export const many = (n, min = 1) => Math.max(min, Math.round(n * Math.min(1.3, Q)));

export const C = {
  teak: 0xb87a48, teakD: 0x8a5432, teakL: 0xd09a62, deck: 0xc8945e, mahog: 0x7a3e2c,
  white: 0xf6f2e8, cream: 0xf4e6c8, linen: 0xfbf6ec,
  navy: 0x26407a, navyD: 0x1a2c58, blue: 0x3a6ab8, sky: 0x8ac4e8, teal: 0x2a8a98,
  brass: 0xe4ae48, gold: 0xf0c050, red: 0xc83a34, carpet: 0xb02a30, coral: 0xf06a4a,
  steel: 0xb8c2cc, iron: 0x3d4350, ink: 0x2a2c38, rope: PAL.rope, copper: 0xd08050,
};

// The ship holds many rooms' worth of furniture, so curved detail is tessellated a little coarser.
const LOD = Q < 0.6 ? 0.6 : 0.75;
class ShipKit extends Kit {
  lathe(x, y, z, prof, n = 12, o) { return super.lathe(x, y, z, prof, n > 10 && n < 40 ? Math.max(8, Math.round(n * LOD)) : n, o); }
  ball(x, y, z, rx, ry, rz, n = 8, m = 6, o) { return n > 8 ? super.ball(x, y, z, rx, ry, rz, Math.round(n * LOD), Math.max(4, Math.round(m * LOD)), o) : super.ball(x, y, z, rx, ry, rz, n, m, o); }
  // cushions and pillows from the cozy set
  grid(nu, nv, f, o) { return (nu === 20 && nv === 12) ? super.grid(14, 8, f, o) : (nu === 8 && nv === 8) ? super.grid(6, 6, f, o) : super.grid(nu, nv, f, o); }
  box(x, y, z, w, h, d, o = {}) { return super.box(x, y, z, w, h, d, Math.min(w, h, d) < 0.035 ? { ...o, b: 0 } : o); }
}

export const brass = (K) => K.mat(C.brass, 'plain', F.metal);
export const metal = (K, c = C.steel) => K.mat(c, 'plain', F.metal);
export const wood = (K, c = C.teak) => K.mat(c, 'wood', F.floor);
export const paint = (K, c = C.white) => K.mat(c, 'plain', F.enamel);
export const cloth = (K, c) => K.mat(c, 'cloth', F.velvet);

/** Extrude a plan outline [[x,z]] from y0 to y1. */
export function slab(K, pts, y0, y1, o = {}) { K.push(0, 0, 0, 0, -HP); K.extrude(pts.map(([x, z]) => [x, -z]), y0, y1, { back: false, ...o }); K.pop(); }
export const rslab = (K, x, z, w, d, r, y0, y1, o) => slab(K, roundRect(w, d, r, 4).map(([a, b]) => [x + a, z + b]), y0, y1, o);
/** Disc facing +Z. */
export function disc(K, x, y, z, r, d = 0.05, n = 20, b = 0.012) { K.push(x, y, z, 0, HP); K.cyl(0, 0, 0, r, r, d, n, { b }); K.pop(); }
export function hring(K, x, y, z, R, r, n = 20, rs = 5) { K.push(x, y, z, 0, HP); K.torus(0, 0, 0, R, r, n, rs); K.pop(); }
/** Flat quad on the floor. */
export function flat(K, x0, z0, x1, z1, y = 0) { return K.face([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], [0, 1, 0]); }
/** Flat quad with explicit uv (u along x, v along z) for the procedural patterns. */
export function pat(K, x0, z0, x1, z1, y, uv = (x, z) => [x, z]) {
  const ids = flat(K, x0, z0, x1, z1, y);
  [[x0, z1], [x1, z1], [x1, z0], [x0, z0]].forEach(([x, z], i) => K.rawUV(ids[i], ...uv(x, z)));
}
/** Rewrite the uv of every vertex added since `n0` from its local position. */
export function remap(K, n0, fn) {
  const inv = K.M.clone().invert(), v = new THREE.Vector3();
  for (let i = n0; i < K.n; i++) { v.fromArray(K.P, i * 3).applyMatrix4(inv); K.rawUV(i, ...fn(v.x, v.y, v.z)); }
}
/** Pane in the XY plane with 0..1 uv. */
export function pane(K, pts, z, fx = F.view, tint = 0xffffff) {
  K.mat(tint, 'plain', fx);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const ids = pts.map(([x, y]) => K.rawUV(K.v(x, y, z, 0, 0, 1), (x - x0) / (x1 - x0), (y - y0) / (y1 - y0)));
  for (let i = 1; i < ids.length - 1; i++) K.otri(ids[0], ids[i], ids[i + 1]);
}

// Atlas that packs every tile at the end, tallest first.
class Packer {
  constructor() { this.tiles = new Map(); this.uses = []; }
  tile(key, aspect, fn, px) {
    let t = this.tiles.get(key);
    if (!t) {
      const s = Q < 0.6 ? 0.6 : 1, p = px * s;
      t = { key, fn, w: Math.max(8, Math.round(aspect > 1 ? p : p * aspect)), h: Math.max(8, Math.round(aspect > 1 ? p / aspect : p)) };
      this.tiles.set(key, t);
    }
    return t;
  }
  build(T) {
    const list = [...this.tiles.values()].sort((a, b) => b.h - a.h), pad = 8;
    let W = 2048, H = 2048;
    const pack = () => {
      let x = 0, y = 0, row = 0;
      for (const t of list) {
        if (x + t.w + pad * 2 > W) { x = 0; y += row; row = 0; }
        t.x = x + pad; t.y = y + pad; x += t.w + pad * 2; row = Math.max(row, t.h + pad * 2);
      }
      return y + row;
    };
    let used = pack();
    if (used > H) { W = 4096; used = pack(); }
    H = Math.min(4096, 2 ** Math.ceil(Math.log2(Math.max(256, used))));
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.fillStyle = '#e8dcc4'; g.fillRect(0, 0, W, H);
    for (const t of list) {
      g.save(); g.beginPath(); g.rect(t.x - pad, t.y - pad, t.w + pad * 2, t.h + pad * 2); g.clip(); g.translate(t.x, t.y);
      let seed = 7; for (const ch of String(t.key)) seed = (seed * 31 + ch.charCodeAt(0)) % 9973;
      t.fn(g, t.w, t.h, rng(seed)); g.restore();
    }
    for (const [i, t] of this.uses) {
      const u = T.T[i * 2], v = T.T[i * 2 + 1];
      T.rawUV(i, (t.x + 1.5 + u * (t.w - 3)) / W, 1 - (t.y + 1.5 + (1 - v) * (t.h - 3)) / H);
    }
    return canvasTexture(c);
  }
}

/**
 * Builder for the ship. Offers the calls of a cozy room (K, C, at, put, round, art, flat,
 * cloth, rug, mover, glow, sprite, screen) so that its furniture works unchanged. Geometry is merged
 * into one mesh per `chunk`.
 */
export function createBuilder(A, seed = 11) {
  const U2 = roomUniforms();
  const T = new Kit(3), W = new Kit(4), L = new Kit(8);
  const atlas = new Packer(), sprites = new Sprites(seed), screens = new Screens(), blobs = new Blobs();
  const group = new THREE.Group(); group.name = 'ssanne';
  const anims = [], movers = [], chunks = [], view = new THREE.Frustum(), pm = new THREE.Matrix4();
  const mat = surfaceMat(U2);
  let n = 0;

  const B = {
    A, K: new Kit(seed), C: W, U2, blobs,
    anim: (f) => anims.push(f),
    add: (o) => (group.add(o), o),
    /** Merge everything built inside fn into one static mesh. */
    chunk(fn) {
      const prev = B.K, K = (B.K = new ShipKit(seed + ++n * 13));
      fn(K);
      if (K.n) {
        const m = new THREE.Mesh(K.geometry(), mat); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false;
        // margin keeps shadows cast into view from just outside it
        m.userData.reach = m.geometry.boundingBox.clone().expandByScalar(3);
        group.add(m); chunks.push(m);
      }
      K.release(); B.K = prev;
    },
    at(x, y, z, ry, fn, rx = 0, rz = 0, s = 1) {
      const ks = [B.K, W, T, L];
      for (const k of ks) k.push(x, y, z, ry, rx, rz, s);
      fn(B.K);
      for (const k of ks) k.pop();
    },
    /** Furniture on the floor, facing +Z in its own frame, with a collider and contact shadow. */
    put(x, z, ry, w, d, fn, o = {}) {
      B.at(x, o.y || 0, z, ry, fn);
      if (o.solid !== false) A.rect(x, z, (o.cw ?? w) / 2, (o.cd ?? d) / 2, ry);
      if (o.blob !== 0) blobs.add(x, z, w / 2, d / 2, ry, o.blob ?? 0.32, (o.y || 0) + 0.045);
    },
    round(x, z, r, fn, o = {}) {
      B.at(x, o.y || 0, z, o.ry || 0, fn);
      if (o.solid !== false) A.circ(x, z, r);
      if (o.blob !== 0) blobs.add(x, z, r * 0.8, r * 0.8, 0, o.blob ?? 0.3, (o.y || 0) + 0.045);
    },
    world: (x, y, z) => B.K.world(x, y, z).toArray(),
    lamp(x, y, z, col, r = 3, k = 0.5) { const p = B.K.world(x, y, z); L.pushM(L.M.clone().invert()); B.light(p.x, p.z, r * 0.6, col, k * 0.12); L.pop(); return new THREE.Vector3(); },
    sprite(kind, x, y, z, col, size, o) { sprites.add(kind, B.world(x, y, z), col, size, o); },
    many(kind, cnt, x, y, z, col, size, o) { sprites.many(kind, cnt, B.world(x, y, z), col, size, o); },
    glow(x, y, z, col = 0xffb060, size = 0.8, k = 0.35, flick = 0.05) { B.sprite(3, x, y, z, col, size, { k, a: flick }); },
    screen(x, y, z, w, h, mode, col) { screens.add(B.K.M, x, y, z, w, h, mode, col); },
    /** Soft pool of light on the floor, in the current frame. */
    light(x, z, r, col = 0xffb060, k = 0.15, rz = r, y = 0.05) {
      L.mat(mul(col, k), 'plain', 0);
      const v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => L.rawUV(L.v(x + a * r, y, z + b * rz, 0, 1, 0), a, b));
      L.quad(...v);
    },
    /** Patch of sunlight thrown from a window in the current wall frame. */
    sun(x, w, len, skew = 0.6, k = 0.1, z0 = 0.5) {
      L.mat(mul(0xffe2b0, k), 'plain', 1);
      const v = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => { const t = b > 0 ? 0 : 1; return L.rawUV(L.v(x + a * w * 0.6 + skew * t, 0.05, z0 + t * len, 0, 1, 0), a, b); });
      L.quad(...v);
    },
    art(key, fn, x, y, z, w, h, o = {}) {
      const t = atlas.tile(key, w / h, fn, o.px ?? 256);
      T.mat(o.tint ?? 0xffffff, 'plain', o.glow ? 3 : 0);
      const v = (px, py, u, w2) => { const i = T.rawUV(T.v(px, py, z, 0, 0, 1), u, w2); atlas.uses.push([i, t]); return i; };
      if (o.round) {
        const c = v(x, y, 0.5, 0.5), m = 40, ids = [];
        for (let i = 0; i <= m; i++) { const a = (i / m) * TAU, s = Math.sin(a), q = Math.cos(a); ids.push(v(x + q * w / 2, y + s * h / 2, 0.5 + q / 2, 0.5 + s / 2)); }
        for (let i = 0; i < m; i++) T.otri(c, ids[i], ids[i + 1]);
        return;
      }
      T.quad(v(x - w / 2, y - h / 2, 0, 0), v(x + w / 2, y - h / 2, 1, 0), v(x + w / 2, y + h / 2, 1, 1), v(x - w / 2, y + h / 2, 0, 1));
    },
    flat(key, fn, x, y, z, w, d, o) { B.at(x, y, z, o?.ry || 0, () => B.art(key, fn, 0, 0, 0, w, d, o), -HP); },
    cloth(key, fn, aspect, nu, nv, f, o = {}) {
      const t = atlas.tile(key, aspect, fn, o.px ?? 256);
      T.mat(o.tint ?? 0xffffff, 'plain', 4); T.uo = T.vo = 0; T.us = 1;
      const b = T.n; T.grid(nu, nv, f, { two: true, su: 1, sv: 1 });
      for (let i = b; i < T.n; i++) atlas.uses.push([i, t]);
    },
    rug(key, cols, x, z, w, d, o = {}) {
      const K = B.K;
      K.mat(cols[0], 'cloth'); K.box(x, 0.012, z, w + 0.03, 0.024, d + 0.03, { b: 0.008, skip: 'y' });
      B.flat(key, o.paint || ART.rug(...cols), x, 0.028, z, w, d, { px: o.px ?? 384 });
      if (o.fringe === false || Q < 0.6) return;
      K.mat(0xf4e8cc, 'cloth');
      const along = w >= d, len = along ? d : w, m = Math.floor(len / 0.14);
      for (const s of [-1, 1]) for (let i = 0; i < m; i++) {
        const t = ((i + 0.5) / m - 0.5) * (len - 0.1);
        if (along) { const e = x + s * (w / 2 + 0.08); flat(K, e - 0.07, z + t - 0.03, e + 0.07, z + t + 0.03, 0.012); }
        else { const e = z + s * (d / 2 + 0.08); flat(K, x + t - 0.03, e - 0.07, x + t + 0.03, e + 0.07, 0.012); }
      }
    },
    roundRug(key, cols, x, z, r, fn) {
      B.K.mat(cols[0], 'cloth'); B.K.cyl(x, 0, z, r + 0.02, r + 0.02, 0.024, 40, { b: 0.01 });
      B.flat(key, fn || ART.roundRug(cols), x, 0.028, z, r * 2, r * 2, { round: true, px: 384 });
    },
    /** Lettering on a plaque in the XY plane. */
    sign(text, x, y, z, w, h, o = {}) {
      const bg = o.bg || '#1f3566', fg = o.fg || '#f6d27a';
      if (o.frame !== false) { B.K.mat(o.frame ?? C.brass, 'plain', F.metal); B.K.box(x, y, z - 0.03, w + 0.1, h + 0.1, 0.05, { b: 0.015 }); }
      B.art('sign:' + text + bg + fg + (w / h).toFixed(2), (g, pw, ph) => paintSign(g, 0, 0, pw, ph, text, { bg, fg, edge: o.edge ?? fg, size: o.size ?? 0.6, shadow: 'rgba(10,10,30,.5)' }), x, y, z, w, h, { px: o.px ?? Math.min(512, Math.max(160, w * 160)), glow: o.glow });
    },
    /** Separately animated piece. Only animated while near the camera. */
    mover(x, y, z, build, fn, o = {}) {
      const k = new Kit(seed + movers.length + 40); build(k);
      const m = new THREE.Mesh(k.geometry(), mat); m.castShadow = !!o.cast; m.receiveShadow = true; k.release();
      const piv = new THREE.Group();
      B.K.M.decompose(piv.position, piv.quaternion, piv.scale);
      piv.add(m); m.position.set(x, y, z); group.add(piv);
      movers.push({ m, piv, fn, p: B.K.world(x, y, z), far: o.far || 45 });
      fn?.(m, 0, 0);
      return m;
    },
    finish() {
      const mk = (kit, m, cast = false) => { if (!kit.n) return null; const me = new THREE.Mesh(kit.geometry(), m); me.castShadow = cast; me.receiveShadow = true; me.matrixAutoUpdate = false; group.add(me); return me; };
      const cl = mk(W, surfaceMat(U2, true), true); if (cl) cl.customDepthMaterial = windDepth();
      if (T.n) mk(T, artMat(atlas.build(T)));
      const lm = mk(L, poolMat()); if (lm) lm.renderOrder = 2;
      for (const m of [sprites.build(U2), screens.build(U2), blobs.build()]) if (m) group.add(m);
      return {
        object: group,
        update(dt, t, cam) {
          t = t || 0; dt = dt || 0;
          U2.uPhase.value += dt * (1 + U2.uEvent.value * 4);
          for (const f of anims) f(dt, t, cam);
          // rooms outside the view drop out, which also spares the shadow passes
          const cull = cam && G.area === A && !G.freeCam;
          if (cull) { cam.updateMatrixWorld(); view.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
          for (const m of chunks) m.visible = !cull || view.intersectsBox(m.userData.reach);
          for (const q of movers) {
            const near = !cam || q.p.distanceTo(cam.position) < q.far;
            q.piv.visible = near;
            if (near && q.fn) q.fn(q.m, t, dt);
          }
        },
      };
    },
  };
  return B;
}
