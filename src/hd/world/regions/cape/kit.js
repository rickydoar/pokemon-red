import * as THREE from 'three';
import { Kit, FX, curve, sag, archPts } from '../../../town/kit.js';
import { QUALITY } from '../../../shared.js';
import { rng } from '../../../../core.js';
import { CFX, solidMat, sailMat, motionDepth } from './mat.js';

export { FX, CFX, curve, sag, archPts };
export const Q = QUALITY.k;
export const HP = Math.PI / 2, TAU = Math.PI * 2;
export const seg = (n, min = 4) => Math.max(min, Math.round(n * Math.min(1.15, 0.55 + 0.45 * Q)));
export const count = (n) => Math.max(1, Math.round(n * Q));
export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

export const C = {
  gold: 0xf2b23a, goldDeep: 0xd8942c,
  teal: 0x2a8a94, iron: 0x34404e, woodDark: 0x7e5034,
};

export const gold = (K, c = C.gold) => K.mat(c, 'plain', CFX.gold);
export const glow = (K, c = 0xffa040) => K.mat(c, 'plain', FX.glow);
export const enamel = (K, c = C.blue) => K.mat(c, 'plain', FX.gloss);
/** Dressed stone courses. */
export const ashlar = (K, c = C.ivory) => K.mat(c, 'stone', CFX.ashlar);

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
  if (s < 0.9) K.lathe(0, 0, 0, [[0.24, 0], [0.13, 0.22], [0.27, 0.45], [0.1, 0.72], [0.08, 0.85], [0, 1.5]], 6);
  else K.lathe(0, 0, 0, [[0.24, 0], [0.26, 0.07], [0.13, 0.18], [0.12, 0.26], [0.25, 0.38], [0.27, 0.5], [0.2, 0.62], [0.08, 0.72], [0.12, 0.82], [0.05, 0.92], [0, 1.5]], seg(8, 6));
  K.pop();
}

/** Ornate lantern centered at (x,y,z): a warm teardrop globe in a gilded cage. */
export function lamp(K, x, y, z, s = 1, o = {}) {
  K.push(x, y, z, o.ry || 0, 0, 0, s);
  const n = o.lite ? 6 : 8;
  glow(K, o.col || 0xff9a38);
  K.lathe(0, 0, 0, o.lite ? [[0.07, -0.2, 0.7], [0.18, 0.02, 1.1], [0.12, 0.2, 0.9]] : [[0.06, -0.22, 0.6], [0.15, -0.1, 0.9], [0.19, 0.03, 1.15], [0.16, 0.14, 1], [0.11, 0.21, 0.8]], n);
  gold(K);
  K.lathe(0, 0.18, 0, o.lite ? [[0.1, 0], [0.24, 0.02], [0.08, 0.14], [0, 0.34]] : [[0.1, 0], [0.25, 0.03], [0.13, 0.12], [0.06, 0.2], [0.08, 0.25], [0, 0.38]], n);
  K.lathe(0, -0.2, 0, o.lite ? [[0, -0.16], [0.1, -0.02], [0.1, 0.03]] : [[0, -0.2], [0.05, -0.08], [0.12, 0], [0.1, 0.05]], n);
  if (!o.lite && Q > 0.5) {
    gold(K, C.goldDeep);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4, c = Math.cos(a), d = Math.sin(a); K.tube([[c * 0.11, -0.17, d * 0.11], [c * 0.205, 0.02, d * 0.205], [c * 0.14, 0.2, d * 0.14]], 0.014, 3); }
  }
  K.pop();
}

/** Flat ring in the XZ plane. */
export function ring(K, x, y, z, r0, r1, h, n = 16) {
  const b = Math.min(h * 0.3, (r1 - r0) * 0.5);
  K.lathe(x, y - h / 2, z, [[r0, 0], [r1, b], [r1, h - b], [r0, h]], n);
}

/** Tapered prism with crisp faces and softened corners. prof: [[halfWidth, y, k]]. */
export function prism(K, x, y, z, prof, { n = 4, ch = 0.12, cap = true, a0 = 0, sz = 1 } = {}) {
  // outline in unit apothem space
  const out = [], ap = 1 / Math.cos(Math.PI / n);
  const C0 = Array.from({ length: n }, (_, i) => { const a = a0 + ((i + 0.5) / n) * TAU; return [Math.sin(a) * ap, Math.cos(a) * ap]; });
  for (let i = 0; i < n; i++) {
    const c = C0[i], p = C0[(i + n - 1) % n], q = C0[(i + 1) % n];
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU;
    out.push([c[0] + (p[0] - c[0]) * ch, c[1] + (p[1] - c[1]) * ch, Math.sin(a), Math.cos(a)], [c[0] + (q[0] - c[0]) * ch, c[1] + (q[1] - c[1]) * ch, Math.sin(b), Math.cos(b)]);
  }
  const m = out.length;
  for (let i = 0; i < prof.length - 1; i++) {
    const [r0, y0, k0 = 1] = prof[i], [r1, y1, k1 = 1] = prof[i + 1], dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1;
    let u = 0;
    for (let j = 0; j < m; j++) {
      const A = out[j], Bq = out[(j + 1) % m], w = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]) * r0;
      const V = (o, r, yy, k, uu) => K.v(x + o[0] * r, y + yy, z + o[1] * r * sz, o[2] * (dy / l), -dr / l, o[3] * (dy / l), uu, yy + r, k);
      K.quad(V(A, r0, y0, k0, u), V(Bq, r0, y0, k0, u + w), V(Bq, r1, y1, k1, u + w), V(A, r1, y1, k1, u));
      u += w;
    }
  }
  const [r, yy, k = 1] = prof[prof.length - 1];
  if (cap && r > 0) K.face(out.map((o) => [x + o[0] * r, y + yy, z + o[1] * r * sz]), [0, 1, 0], k);
}
