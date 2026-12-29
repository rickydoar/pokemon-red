import * as THREE from 'three';
import { Kit, FX, mul, mix, rgb, chamferRect, curve, sag, archPts, circlePts } from '../../../town/kit.js';
import { QUALITY } from '../../../shared.js';
import { rng } from '../../../../core.js';
import { CFX, solidMat, sailMat, motionDepth } from './mat.js';

export { FX, CFX, mul, mix, rgb, chamferRect, curve, sag, archPts, circlePts };
export const Q = QUALITY.k;
export const HP = Math.PI / 2, TAU = Math.PI * 2;
export const seg = (n, min = 4) => Math.max(min, Math.round(n * Math.min(1.15, 0.55 + 0.45 * Q)));
export const count = (n) => Math.max(1, Math.round(n * Q));
export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

export const C = {
  ivory: 0xf2e2c4, ivory2: 0xe2cdaa, marble: 0xfbf0da, sand: 0xd6bc98, base: 0xb8a690,
  gold: 0xf4c45a, goldDeep: 0xe8a848,
  blue: 0x2c5cb0, blueDeep: 0x1f3f86, roof: 0x2f6cc0, roof2: 0x4a8ed8,
  red: 0xd8483a, white: 0xfbf6ec, teal: 0x2a8a94, iron: 0x34404e, wood: 0xa8703f, woodDark: 0x7e5034,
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

/** Faceted gold nugget made of a few overlapping lumps. */
export function nugget(K, x, y, z, r, flat = 1, lumps = 1) {
  gold(K);
  const one = (cx, cy, cz, rr) => {
    const n = rr > 0.5 ? 9 : 7, m = 5, ph = K.R() * 6, P = [];
    for (let i = 0; i <= m; i++) {
      const row = [], t = (i / m) * Math.PI;
      for (let j = 0; j < n; j++) {
        const a = ((j + (i % 2) * 0.5) / n) * TAU + ph, kk = rr * (i === 0 || i === m ? 0.85 : 0.82 + K.R() * 0.36);
        row.push([cx + Math.cos(a) * Math.sin(t) * kk * 1.1, cy - Math.cos(t) * kk, cz + Math.sin(a) * Math.sin(t) * kk * flat]);
      }
      P.push(row);
    }
    const tri = (a, b, c) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0];
      const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return; nx /= l; ny /= l; nz /= l;
      if (nx * (a[0] + b[0] + c[0] - 3 * cx) + ny * (a[1] + b[1] + c[1] - 3 * cy) + nz * (a[2] + b[2] + c[2] - 3 * cz) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const id = [a, b, c].map((p) => { const o = [p[0] - cx, p[1] - cy, p[2] - cz], ol = Math.hypot(...o) || 1; return K.v(p[0], p[1], p[2], nx + (o[0] / ol) * 0.25, ny + (o[1] / ol) * 0.25, nz + (o[2] / ol) * 0.25); });
      K.otri(...id);
    };
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) {
      const a = P[i][j], b = P[i][(j + 1) % n], c = P[i + 1][(j + 1) % n], d = P[i + 1][j];
      tri(a, b, c); tri(a, c, d);
    }
  };
  one(x, y, z, r);
  for (let i = 1; i < lumps; i++) { const [ox, oy, k] = [[0.62, -0.42, 0.62], [-0.6, -0.38, 0.55], [0.3, 0.55, 0.5]][(i - 1) % 3]; one(x + ox * r, y + oy * r, z, r * k, flat); }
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

/** Sunburst emblem in the XY plane. */
export function sunburst(K, x, y, z, r, n = 12, depth = 0.08, back = true) {
  gold(K);
  K.push(x, y, z);
  for (let i = 0; i < n; i++) {
    const L = i % 2 ? r * 0.74 : r, w = r * (n > 12 ? 0.13 : 0.17);
    K.push(0, 0, 0, 0, 0, (i / n) * TAU);
    for (const f of back ? [1, -1] : [1]) {
      const a = K.v(-w, r * 0.3, 0, -0.7, 0.1, f), b = K.v(w, r * 0.3, 0, 0.7, 0.1, f), t = K.v(0, L, 0, 0, 0.3, f), m = K.v(0, r * 0.3, depth * f, 0, 0.1, f);
      K.otri(a, m, t); K.otri(m, b, t);
    }
    K.pop();
  }
  K.pop();
}

/** Enamel roundel with a gilded sun, facing +Z. */
export function roundel(K, x, y, z, r) {
  K.push(x, y, z);
  enamel(K, C.blueDeep); K.extrude(circlePts(r, 18), -0.1, 0.06, { b: 0, back: false });
  gold(K); K.torus(0, 0, 0.07, r, r * 0.12, seg(16, 12), 4);
  sunburst(K, 0, 0, 0.09, r * 0.84, 12, r * 0.14, false);
  K.ball(0, 0, 0.12, r * 0.3, r * 0.3, r * 0.2, 10, 5);
  K.pop();
}

/** Raised lozenge on a +Z face. */
export function lozenge(K, x, y, z, w, h, d = 0.06) {
  const P = [[0, h], [w, 0], [0, -h], [-w, 0]];
  for (let i = 0; i < 4; i++) {
    const a = P[i], b = P[(i + 1) % 4], nx = (a[0] + b[0]) / w, ny = (a[1] + b[1]) / h;
    K.otri(K.v(x + a[0], y + a[1], z, nx * 0.6, ny * 0.6, 1), K.v(x + b[0], y + b[1], z, nx * 0.6, ny * 0.6, 1), K.v(x, y, z + d, nx * 0.6, ny * 0.6, 1));
  }
}

/** Smooth glazed dome with gilded ribs. shape(t) -> radius fraction. */
export function dome(K, x, y, z, r, h, { col = C.roof, alt = C.roof2, ribs = 8, shape, n = 16, rows = 8 } = {}) {
  const S = shape || ((t) => (t < 0.08 ? 1 - t * 1.2 : Math.pow(Math.max(0, Math.cos(((t - 0.08) / 0.92) * HP)), 0.9) * 0.9 * (1 - 0.35 * t * t) + 0.03));
  const prof = (o = 0) => Array.from({ length: rows + 1 }, (_, i) => { const t = i / rows; return [S(t) * r + o, t * h, 0.8 + t * 0.3]; });
  K.mat(C.ivory2, 'plain'); K.lathe(x, y, z, [[0, 0.1, 0.6], [S(0) * r, 0, 0.8]], n);
  // alternating glazed gores
  for (let i = 0; i < ribs; i++) {
    K.mat(i % 2 ? alt : col, 'clay', FX.gloss);
    K.lathe(x, y, z, prof(), Math.max(2, Math.round(n / ribs) + 1), { a0: (i / ribs) * TAU, arc: TAU / ribs });
  }
  gold(K);
  ring(K, x, y + 0.02, z, S(0) * r - 0.15, S(0) * r + 0.1, 0.2, n);
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * TAU;
    K.tube(prof(0.03).slice(0, rows).map(([rr, yy]) => [x + Math.cos(a) * rr, y + yy, z + Math.sin(a) * rr]), (t) => r * 0.05 * (1 - t * 0.6), 4);
  }
}
