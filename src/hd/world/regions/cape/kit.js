import * as THREE from 'three';
import { Kit, FX, mul, mix, rgb, chamferRect, curve, sag } from '../../../town/kit.js';
import { QUALITY } from '../../../shared.js';
import { rng } from '../../../../core.js';
import { CFX, solidMat, sailMat, motionDepth } from './mat.js';

export { FX, CFX, mul, mix, rgb, chamferRect, curve, sag };
export const Q = QUALITY.k;
export const HP = Math.PI / 2, TAU = Math.PI * 2;
export const seg = (n, min = 4) => Math.max(min, Math.round(n * Math.min(1.15, 0.55 + 0.45 * Q)));
export const count = (n) => Math.max(1, Math.round(n * Q));
export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

export const C = {
  ivory: 0xf3e7cf, ivory2: 0xe6d6b8, marble: 0xfbf3e2, sand: 0xd8c4a2, base: 0xb9ab98,
  gold: 0xf4c45a, goldDeep: 0xe8a848,
  blue: 0x2f62b8, blueDeep: 0x24458c, roof: 0x2c6cc4, roof2: 0x3f8ad6,
  red: 0xd8483a, white: 0xfbf6ec, teal: 0x2a8a94, iron: 0x34404e, wood: 0xa8703f, woodDark: 0x7e5034,
};

export const gold = (K, c = C.gold) => K.mat(c, 'plain', CFX.gold);
export const glow = (K, c = 0xffb45a) => K.mat(c, 'plain', FX.glow);

/** Kit that also records a floating pivot per vertex. */
export class CapeKit extends Kit {
  constructor(seed) { super(seed); this.bob = []; this.cur = null; }
  float(x, y, z, amp, fn) {
    const a = this.n; fn(); this.bob.push([a, this.n, x, y, z, amp]);
  }
  geometry() {
    const g = super.geometry(), m = new Float32Array(this.n * 4);
    for (const [a, b, x, y, z, amp] of this.bob) for (let i = a; i < b; i++) m.set([x, y, z, amp], i * 4);
    g.setAttribute('aM', new THREE.BufferAttribute(m, 4));
    if (this.bob.length) g.boundingSphere.radius += 1;
    return g;
  }
}

export function capeMesh(K, { mat = solidMat(), cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(K.geometry(), mat);
  m.castShadow = cast; m.receiveShadow = receive;
  if (K.bob.length) m.customDepthMaterial = motionDepth();
  return m;
}

// Fixed NPC and pickup spots near the cape, kept clear even when the story module is not loaded.
const SPOTS = [[292, -234], [292, -246], [290, -252], [294, -261], [290, -270], [294, -279], [290, -288], [293, -302], [340, -312.8], [340, -318], [250, -226]];

/** Shared build state for the region. */
export function makeBuilder(ctx) {
  const { F, G, area } = ctx;
  const root = new THREE.Group(); root.name = 'cape-dressing';
  const chunks = [], anims = [];
  let seed = 2500, mowFn = () => {};
  ctx.site.chunk(0, 0, 0, 0, (c) => { mowFn = c.mow; });
  const B = {
    ctx, F, G, area, root, R: rng(2425), D: rng(777), wy: G.WATER_Y, skipped: [],
    h: (x, z) => F.height(x, z),
    /** G.clear plus the fixed spots and spacing against other props. */
    ok(x, z, m = 0.5) {
      if (!G.clear(x, z, m)) return false;
      for (const [a, b] of SPOTS) if (Math.hypot(a - x, b - z) < m + 2.5) return false;
      return ctx.free(x, z, m);
    },
    take: (x, z, r) => ctx.take(x, z, r),
    circ: (x, z, r, tall = 0) => area.circ(x, z, r, tall),
    rect: (x, z, hw, hd, ry = 0, tall = 0) => area.rect(x, z, hw, hd, ry, tall),
    mow: (...a) => mowFn(...a),
    kit: () => new CapeKit(seed++),
    /** One culled static mesh. fn(K, at) where at(x, z, ry, f, y) builds in a local frame on the ground. */
    chunk(fn, o = {}) {
      const K = B.kit();
      const at = (x, z, ry, f, y = F.height(x, z), s = 1) => { K.push(x, y, z, ry, 0, 0, s); f(K); K.pop(); };
      fn(K, at);
      return B.add(K, o);
    },
    add(K, { far = 320, cast = true, reflect = true, mat, receive = true } = {}) {
      if (!K.n) return null;
      const m = capeMesh(K, { cast, receive, ...(mat ? { mat } : {}) });
      m.matrixAutoUpdate = false;
      if (!reflect) m.userData.noReflect = true;
      B.object(m, far);
      return m;
    },
    object(o, far = 320, sphere) {
      root.add(o);
      const s = sphere || o.geometry?.boundingSphere;
      if (s) chunks.push({ o, s, far: far * (0.6 + 0.4 * Q) });
      return o;
    },
    anim: (f) => anims.push(f),
    /** Adapter so the town props can draw into a CapeKit. */
    town(K, x = 0, y = 0, z = 0, ry = 0) {
      const c = Math.cos(ry), s = Math.sin(ry), wx = (a, b) => x + a * c + b * s, wz = (a, b) => z - a * s + b * c;
      return {
        K, W: B.cloth, F, L: G,
        circ: (a, b, r, t = 0) => area.circ(wx(a, b), wz(a, b), r, t),
        rect: (a, b, hw, hd, r = 0, t = 0) => area.rect(wx(a, b), wz(a, b), hw, hd, ry + r, t),
        block: (a, b, r) => ctx.take(wx(a, b), wz(a, b), r),
        mow: (a, b, hw, hd, r = 0, keep = 0) => mowFn(wx(a, b), wz(a, b), hw, hd, ry + r, keep),
        gy: (a, b) => F.height(wx(a, b), wz(a, b)) - y,
      };
    },
    /** Place a solid prop on clear ground. */
    prop(K, x, z, ry, m, fn, col = m) {
      if (!B.ok(x, z, m)) { B.skipped.push([x, z]); return false; }
      const y = F.height(x, z);
      K.push(x, y, z, ry); B.cloth.push(x, y, z, ry);
      fn(K, B.town(K, x, y, z, ry));
      K.pop(); B.cloth.pop();
      if (col) area.circ(x, z, col);
      if (m > 0.3) mowFn(x, z, m * 0.8, m * 0.8, ry, 0.3);
      ctx.take(x, z, Math.max(0.4, m));
      return true;
    },
    finish() {
      if (B.cloth.n) { const m = B.add(B.cloth, { mat: sailMat(), far: 300 }); m.customDepthMaterial = motionDepth(); }
      const update = (dt, t, cam) => {
        t = t || 0; dt = dt || 0;
        for (const f of anims) f(dt, t, cam);
        if (cam) for (const ch of chunks) ch.o.visible = ch.s.center.distanceTo(cam.position) - ch.s.radius < ch.far;
      };
      update(0, 0);
      root.userData.skipped = B.skipped;
      return { object: root, update };
    },
  };
  B.cloth = B.kit();
  return B;
}

// ---------- shared shapes ----------
/** Gilded finial: bulb and spike. */
export function finial(K, x, y, z, s = 1) {
  gold(K);
  K.push(x, y, z, 0, 0, 0, s);
  K.lathe(0, 0, 0, [[0.22, 0], [0.26, 0.06], [0.14, 0.16], [0.12, 0.24], [0.24, 0.36], [0.27, 0.48], [0.22, 0.6], [0.1, 0.7], [0.08, 0.8], [0.12, 0.86], [0.05, 0.94], [0, 1.5]], seg(10, 6));
  K.pop();
}

/** Ornate standing or hanging lantern centered at (x,y,z). */
export function lamp(K, x, y, z, s = 1, o = {}) {
  K.push(x, y, z, o.ry || 0, 0, 0, s);
  const n = 6;
  glow(K, o.col || 0xffb45a);
  K.lathe(0, -0.2, 0, [[0.1, 0], [0.17, 0.14], [0.17, 0.26], [0.12, 0.4]], n);
  gold(K);
  K.lathe(0, 0.18, 0, [[0, 0], [0.24, 0], [0.25, 0.04], [0.12, 0.12], [0.05, 0.2], [0.07, 0.25], [0, 0.36]], n);
  K.lathe(0, -0.34, 0, [[0, -0.06], [0.05, 0.02], [0.06, 0.07], [0.15, 0.13], [0.15, 0.17], [0, 0.17]], n);
  if (!o.lite && Q > 0.5) {
    K.mat(C.iron, 'plain', FX.gloss);
    for (let i = 0; i < n; i += o.half ? 2 : 1) { const a = (i / n) * TAU, c = Math.cos(a), d = Math.sin(a); K.tube([[c * 0.11, -0.2, d * 0.11], [c * 0.185, 0, d * 0.185], [c * 0.13, 0.2, d * 0.13]], 0.014, 3); }
  }
  K.pop();
}

/** Lumpy gold nugget. */
export function nugget(K, x, y, z, r, flat = 1) {
  gold(K);
  const n = seg(18, 10), m = seg(12, 8), base = K.n, ph = K.R() * 6;
  const rad = (a, b, c) => 1 + 0.16 * Math.sin(a * 3.1 + b * 1.7 + ph) + 0.12 * Math.sin(b * 4.3 - c * 2.9 + ph * 2) + 0.08 * Math.sin(c * 5.1 + a * 4.7);
  const P = (i, j) => {
    const t = (i / m) * Math.PI, a = (j / n) * TAU, dx = Math.cos(a) * Math.sin(t), dy = -Math.cos(t), dz = Math.sin(a) * Math.sin(t), k = rad(dx, dy, dz) * r;
    return [dx * k * 1.1, dy * k * 0.95, dz * k * flat];
  };
  for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) {
    const p = P(i, j), u = P(i, j + 0.5), v = P(Math.min(m, i + 0.5), j), u0 = P(i, j - 0.5), v0 = P(Math.max(0, i - 0.5), j);
    const A = [u[0] - u0[0], u[1] - u0[1], u[2] - u0[2]], Bv = [v[0] - v0[0], v[1] - v0[1], v[2] - v0[2]];
    let nx = Bv[1] * A[2] - Bv[2] * A[1], ny = Bv[2] * A[0] - Bv[0] * A[2], nz = Bv[0] * A[1] - Bv[1] * A[0];
    if (i === 0 || i === m) { nx = 0; ny = i ? 1 : -1; nz = 0; }
    K.v(x + p[0], y + p[1], z + p[2], nx, ny, nz);
  }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = base + i * (n + 1) + j, b = a + n + 1; K.quad(a, a + 1, b + 1, b); }
}

/** Flat ring in the XZ plane. */
export function ring(K, x, y, z, r0, r1, h, n = 16) {
  const b = Math.min(h * 0.3, (r1 - r0) * 0.5);
  K.lathe(x, y - h / 2, z, [[r0, 0], [r1 - b, 0], [r1, b], [r1, h - b], [r1 - b, h], [r0, h]], n);
}

/** Sunburst emblem in the XY plane. */
export function sunburst(K, x, y, z, r, n = 12, depth = 0.08) {
  gold(K);
  K.push(x, y, z);
  for (let i = 0; i < n; i++) {
    const L = i % 2 ? r * 0.72 : r, w = r * 0.16;
    K.push(0, 0, 0, 0, 0, (i / n) * TAU);
    const a = K.v(-w, r * 0.3, 0, -0.6, 0, 1), b = K.v(w, r * 0.3, 0, 0.6, 0, 1), t = K.v(0, L, 0, 0, 0.3, 1), m = K.v(0, r * 0.3, depth, 0, 0, 1);
    const a2 = K.v(-w, r * 0.3, 0, -0.6, 0, -1), b2 = K.v(w, r * 0.3, 0, 0.6, 0, -1), t2 = K.v(0, L, 0, 0, 0.3, -1), m2 = K.v(0, r * 0.3, -depth, 0, 0, -1);
    K.otri(a, m, t); K.otri(m, b, t); K.otri(a2, m2, t2); K.otri(m2, b2, t2);
    K.pop();
  }
  K.pop();
}
