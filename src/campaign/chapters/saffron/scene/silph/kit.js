import * as THREE from 'three';
import { CKit, Atlas, rgb, mul, mix, PI, TAU, seg, Q, roundRect, circlePts, curve, sag, cached } from '../../../../../hd/rooms/civic/kit.js';
import { Flora } from '../../../../../hd/rooms/civic/flora.js';
import { FX } from './mats.js';

export { CKit, rgb, mul, mix, PI, TAU, seg, Q, roundRect, circlePts, curve, sag, FX };
export const HP = PI / 2;
export const HI = Q > 0.6;

// Silph corporate palette.
export const C = {
  white: 0xf1f3f6, pearl: 0xdfe5ec, mist: 0xc3cedb, steel: 0x4f7fb5, blue: 0x35609c, navy: 0x233a66, deep: 0x1a2744,
  gold: 0xe8b54a, brass: 0xc8923a, chrome: 0xb4c0cf, grey: 0x8a96a8, slate: 0x55627a, ink: 0x2a3142, black: 0x1c1f2a,
  wood: 0xb98252, walnut: 0x7a4a32, oak: 0xd2a878, cyan: 0x58d8ff, teal: 0x3fb8b0, green: 0x58d890, red: 0xe23a3a, paper: 0xfbfaf4,
};
/** Palette slot of the accent lighting, which follows the state of the building. */
export const ACCENT = 1;

export class SKit extends CKit {
  /** Box standing on y. */
  b(x, y, z, w, h, d, bev, o) { return this.box(x, y + h / 2, z, w, h, d, { b: bev, skip: 'y', ...o }); }
  /** Unbeveled box standing on y. */
  q(x, y, z, w, h, d) { return this.box(x, y + h / 2, z, w, h, d, { b: 0, skip: 'y' }); }
  /** Flat rectangle on the XY plane facing +Z. */
  fr(x, y, z, w, h, k = 1) { this.face([[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], [0, 0, 1], k); return this; }
  /** Flat rectangle lying on y. */
  top(x, y, z, w, d, k = 1) { this.face([[x - w / 2, y, z - d / 2], [x + w / 2, y, z - d / 2], [x + w / 2, y, z + d / 2], [x - w / 2, y, z + d / 2]], [0, 1, 0], k); return this; }
  /** Flat disc lying on y. */
  fdisc(x, y, z, r, n = 20, r0 = 0) { return this.lathe(x, y, z, [[r, 0], [r0, 0]], n); }
  gl(c) { return this.m(c, FX.gloss); }
  mt(c = C.chrome) { return this.m(c, FX.metal); }
  au(c = C.gold) { return this.m(c, FX.metal); }
  wd(c = C.wood) { return this.m(c, 0, 'wood'); }
  cl(c) { return this.m(c, FX.cloth, 'cloth'); }
  acc(k = 1.4, fx = FX.glow) { return this.p(ACCENT, k, fx); }
  led(c, k = 1.6) { this.e(c, k, FX.blink); this.phase = this.R(); return this; }
  br(c, k = 1.4, ph = 0) { this.e(c, k, FX.breathe); this.phase = ph; return this; }
  /** Cylinder along Z. */
  zc(x, y, z, r, len, n = 12) { this.push(x, y, z, 0, HP); this.cyl(0, 0, 0, r, r, len, n, { b: 0 }); return this.pop(); }
  /** Cylinder along X centered. */
  xc(x, y, z, r, len, n = 10) { this.push(x - len / 2, y, z, 0, 0, -HP); this.cyl(0, 0, 0, r, r, len, n, { b: 0, bottom: true }); return this.pop(); }
}

/** Cached geometry of a repeated piece. */
export const part = (key, fn) => cached(key, () => { const K = new SKit(7); fn(K); const g = K.geometry(); K.release(); return g; });

/** One switchable set of merged geometry. */
export class Layer {
  constructor(seed) {
    this.K = new SKit(seed); this.T = new SKit(seed + 1); this.L = new SKit(seed + 2); this.X = new SKit(seed + 3); this.G = new SKit(seed + 4);
    this.T.m(0xffffff);
    this.all = [this.K, this.T, this.L, this.X, this.G];
  }
}

/** Collects everything static on one floor. Props draw through B.K, B.T ... of the active layer. */
export class Builder {
  constructor(seed, atlas) {
    this.A = atlas || new Atlas(2048, 2048);
    this.base = new Layer(seed); this.rocket = new Layer(seed + 20); this.calm = new Layer(seed + 40);
    this.S = new SKit(seed + 60); this.D = new SKit(seed + 61); this.W = new SKit(seed + 62); this.Wa = new SKit(seed + 63);
    this.base.K.flora = new Flora(this.base.K, seed + 7);
    this.kits = [...this.base.all, ...this.rocket.all, ...this.calm.all, this.D, this.W, this.Wa];
    this.use(this.base);
    this.cols = []; this.lights = []; this.anims = []; this.extra = []; this.beacons = [];
  }
  use(l) { this.layer = l; this.K = l.K; this.T = l.T; this.L = l.L; this.X = l.X; this.G = l.G; }
  /** Draw into another layer for the duration of fn. */
  on(l, fn) { const p = this.layer; this.use(l); fn(this.K); this.use(p); }
  at(x, y, z, ry, fn, rx = 0, rz = 0, s = 1) {
    for (const k of this.kits) k.push(x, y, z, ry, rx, rz, s);
    fn(this.K);
    for (const k of this.kits) k.pop();
  }
  decal(r, x, y, z, w, h, mode = 0, k = 1) { this.T.fx = mode; this.T.c = [k, k, k]; this.T.quadUV(r, x, y, z, w, h); }
  flat(r, x, y, z, w, d, mode = 0, k = 1) { this.T.fx = mode; this.T.c = [k, k, k]; this.T.flatUV(r, x, y, z, w, d); }
  poly(r, pts, z, mode = 0, k = 1) { this.T.fx = mode; this.T.c = [k, k, k]; this.T.polyUV(r, pts, z); }
  /** Decal tilted back toward the camera. */
  tilt(r, x, y, z, w, h, a = 0.6, mode = 3, k = 1) { this.T.push(x, y, z, 0, -a); this.decal(r, 0, 0, 0, w, h, mode, k); this.T.pop(); }

  quadTo(K, pts, uv = [[0, 0], [1, 0], [1, 1], [0, 1]], n = [0, 1, 0]) {
    const ids = pts.map((p, i) => K.rawUV(K.v(p[0], p[1], p[2], n[0], n[1], n[2]), uv[i][0], uv[i][1]));
    K.quad(...ids);
  }
  card(pts, col, kind = 0, k = 1) { const L = this.L; L.c = mul(col, k); L.fx = kind; this.quadTo(L, pts); }
  pool(x, y, z, rx, rz, col, k = 0.3) { this.card([[x - rx, y, z - rz], [x + rx, y, z - rz], [x + rx, y, z + rz], [x - rx, y, z + rz]], col, 0, k); }
  halo(x, y, z, rx, ry, col, k = 0.3) { this.card([[x - rx, y - ry, z], [x + rx, y - ry, z], [x + rx, y + ry, z], [x - rx, y + ry, z]], col, 0, k); }
  blob(x, z, hw, hd, soft = 0.45, k = 0.4, y = 0.012) {
    const D = this.D; D.c = [1 - k, 1 - k * 1.02, 1 - k * 0.82];
    const ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
      const i = D.rawUV(D.v(x + a * (hw + soft), y, z + b * (hd + soft), 0, 1, 0), a * (hw + soft), b * (hd + soft));
      D.S.set([0, hw, hd, soft], i * 4); return i;
    });
    D.quad(...ids);
  }
  glass(pts, col = 0xcfeeff) {
    const G = this.G; G.c = rgb(col);
    const a = new THREE.Vector3(...pts[0]), n = new THREE.Vector3(...pts[1]).sub(a).cross(new THREE.Vector3(...pts[2]).sub(a)).normalize();
    G.face(pts, [n.x, n.y, n.z]);
  }
  glassBox(x, y, z, w, h, d, col, lid = true) {
    const a = w / 2, b = d / 2, y1 = y + h;
    for (const s of [-1, 1]) {
      this.glass([[x - a, y, z + s * b], [x + a, y, z + s * b], [x + a, y1, z + s * b], [x - a, y1, z + s * b]], col);
      this.glass([[x + s * a, y, z - b], [x + s * a, y, z + b], [x + s * a, y1, z + b], [x + s * a, y1, z - b]], col);
    }
    if (lid) this.glass([[x - a, y1, z - b], [x + a, y1, z - b], [x + a, y1, z + b], [x - a, y1, z + b]], col);
  }
  glassCyl(x, y, z, r, h, col = 0xcfeeff, n = 16) { this.G.c = rgb(col); this.G.lathe(x, y, z, [[r, 0], [r, h]], n); }

  // ---- animated light
  fxSet(kind, col, k = 1, a = 0, b = 0, ph = 0) { const X = this.X; X.c = mul(col, k); X.layer = a; X.sway = b; X.fx = kind; X.phase = ph; return X; }
  fxFlat(kind, x, y, z, rx, rz, col, k = 1, a = 0, b = 0, ph = 0) { this.quadTo(this.fxSet(kind, col, k, a, b, ph), [[x - rx, y, z + rz], [x + rx, y, z + rz], [x + rx, y, z - rz], [x - rx, y, z - rz]]); }
  fxWall(kind, x, y, z, w, h, col, k = 1, a = 0, b = 0, ph = 0) { this.quadTo(this.fxSet(kind, col, k, a, b, ph), [[x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z]], undefined, [0, 0, 1]); }
  fxTube(kind, x, y, z, r0, r1, h, col, k = 1, n = 20, ph = 0) {
    const X = this.fxSet(kind, col, k, 0, 0, ph), b0 = X.n;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * TAU, c = Math.cos(t), s = Math.sin(t);
      X.rawUV(X.v(x + c * r0, y, z + s * r0, c, 0, s), i / n, 0); X.rawUV(X.v(x + c * r1, y + h, z + s * r1, c, 0, s), i / n, 1);
      if (i) { const j = b0 + i * 2; X.quad(j - 2, j, j + 1, j - 1); }
    }
  }
  /** Hologram made from a lathe profile. */
  holo(x, y, z, prof, col, k = 1, n = 16) { const X = this.fxSet(5, col, k); X.us = 1; X.uo = X.vo = 0; X.lathe(x, y, z, prof, n); }
  motes(x, y, z, r, h, n, col, size = 0.07, k = 1.5) {
    const cnt = Math.max(2, Math.round(n * Q));
    for (let i = 0; i < cnt; i++) {
      const X = this.fxSet(2, col, k, size, h, ((i * 0.618034 + x * 0.137 + z * 0.071) % 1 + 1) % 1);
      const a = i * 2.4, d = r * Math.sqrt((i + 0.5) / cnt), p = [x + Math.cos(a) * d, y, z + Math.sin(a) * d];
      const ids = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => X.rawUV(X.v(p[0], p[1], p[2], 0, 1, 0), u, v));
      X.tri(ids[0], ids[1], ids[2]); X.tri(ids[0], ids[2], ids[3]);
    }
  }
  water(pts, col, kind = 0, n = [0, 1, 0]) { this.Wa.c = rgb(col); this.Wa.fx = kind; this.quadTo(this.Wa, pts, undefined, n); }
  light(x, y, z, r, col, k, o = {}) { this.lights.push({ x, y, z, r, col, k, ...o }); }
}
