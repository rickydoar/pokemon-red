import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { QUALITY } from '../../../../hd/shared.js';
import { Kit, FX, mix, mul, curve, sag, roundRect } from '../../../../hd/town/kit.js';
import { mesh } from '../../../../hd/town/mat.js';
import { label } from '../../../../hd/town/parts.js';
import { Atlas } from '../../../../hd/world/civic/mat.js';
import { SeaKit, SFX, clothMat, leafMat } from './sea-mat.js';
import { Rocks } from './sea-rock.js';
import { Effects } from './sea-fx.js';
import { SEA, seaCoast } from '../layout/sea.js';
import { SEA_Y } from '../util.js';

export { FX, SFX, mix, mul, curve, sag };
export const Q = QUALITY.k;
export const HP = Math.PI / 2, TAU = Math.PI * 2, WY = SEA_Y;
export const seg = (n, min = 4) => Math.max(min, Math.round(n * Math.min(1.15, 0.55 + 0.45 * Q)));
export const count = (n) => Math.max(1, Math.round(n * Math.min(1.3, Q)));
export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

export const C = {
  white: 0xfff8ec, coral: 0xff6a55, red: 0xe8483a, sun: 0xffc93c, aqua: 0x2cc0c0, teal: 0x1f8f9a, sky: 0x48a8e8,
  navy: 0x2c4a80, pink: 0xf270a8, magenta: 0xd8408a, orange: 0xff9440, lime: 0x8cc84a,
  wood: 0xb98454, woodDark: 0x8a5c3c, woodLight: 0xd8ac78, bamboo: 0xd8b878, thatch: 0xe0b868, drift: 0xc8bca8,
  rope: 0xe0c890, iron: 0x3d4654, brass: 0xe8b048, ice: 0x8fd4f8,
};
export const BRIGHT = [C.coral, C.sun, C.aqua, C.pink, C.sky, C.orange];
export const HIBISCUS = [0xff3f6a, 0xff7aa8, 0xffb03a, 0xfff0e0];

/** Shared build state. Geometry is gathered per region so each region costs a handful of draw calls. */
export function makeBuilder(ctx) {
  const { A, D, F } = ctx;
  const root = new THREE.Group(); root.name = 'sea-scenery';
  const solid = new THREE.Group(), soft = new THREE.Group(); root.add(solid, soft);
  const regions = new Map(), anims = [], culled = [];
  let seed = 1900, mow = () => {};
  ctx.site.chunk(0, 0, 0, 0, (c) => { mow = c.mow; });
  const atlas = new Atlas(1024, 1024), T = new Kit(3);
  const W = new SeaKit(seed++), B2 = new SeaKit(seed++), BW = new SeaKit(seed++);
  const R = rng(1920);

  // spots people stand on, kept clear of solid props
  const keep = ['lifeguard', 'sign', 'palmFolk', 'raftFolk', 'caveFolk', 'twinFolk', 'wreckFolk', 'coveMon', 'dock'].map((k) => SEA[k]);
  for (const [x, z] of D.spots) keep.push([x, z]);

  const B = {
    A, D, F, R, W,
    fx: new Effects(WY),
    rnd: (a, b) => a + (b - a) * R(),
    pick: (l) => l[Math.floor(R() * l.length)],
    h: (x, z) => F.height(x, z),
    coast: seaCoast,
    edge: (x, z) => D.walk.d(x, z, 40),
    surf: (x, z) => D.surfSet.d(x, z, 40),
    clear: (x, z, m = 2) => keep.every(([a, b]) => Math.hypot(a - x, b - z) > m),
    free: (x, z, r) => ctx.free(x, z, r),
    take: (x, z, r) => ctx.take(x, z, r),
    circ: (x, z, r, tall = 0) => A.circ(x, z, r, tall),
    rect: (x, z, hw, hd, ry = 0, tall = 0) => A.rect(x, z, hw, hd, ry, tall),
    mow: (...a) => mow(...a),
    add: (kind, x, z, s = 1, o) => ctx.add(kind, x, z, s, o),
    anim: (f) => anims.push(f),
    kit: () => new SeaKit(seed++),

    /** Region batches: K props, L foliage, rocks. */
    region(name, far = 300) {
      let g = regions.get(name);
      if (!g) regions.set(name, (g = { K: new SeaKit(seed++), L: new SeaKit(seed++), rocks: new Rocks(WY, seed++), far }));
      return g;
    },

    /** Build in a local frame on the ground. fn(K, S) where S places colliders in that frame. */
    at(K, x, z, ry, fn, y = F.height(x, z), s = 1) {
      const c = Math.cos(ry), sn = Math.sin(ry), wx = (a, b) => x + (a * c + b * sn) * s, wz = (a, b) => z + (-a * sn + b * c) * s;
      const S = {
        w: (a, b) => [wx(a, b), wz(a, b)],
        gy: (a, b) => (F.height(wx(a, b), wz(a, b)) - y) / s,
        circ: (a, b, r, t = 0) => A.circ(wx(a, b), wz(a, b), r * s, t),
        rect: (a, b, hw, hd, r = 0, t = 0) => A.rect(wx(a, b), wz(a, b), hw * s, hd * s, ry + r, t),
      };
      K.push(x, y, z, ry, 0, 0, s); W.push(x, y, z, ry, 0, 0, s);
      const out = fn(K, S);
      K.pop(); W.pop();
      return out;
    },
    text(K, t, x, y, z, w, h, o = {}, px = 96) {
      T.M.copy(K.M); T.NM.copy(K.NM);
      label(T, atlas.get(t, w / h, o, px), x, y, z, w, h);
    },
    /** Something bobbing on the water. fn(K, W) builds at the waterline. */
    float(x, z, ry, fn, { s = 1, amp = 0.08 } = {}) {
      const y = WY;
      B2.float(x, y, z, amp, () => BW.float(x, y, z, amp, () => {
        B2.push(x, y, z, ry, 0, 0, s); BW.push(x, y, z, ry, 0, 0, s); fn(B2, BW); B2.pop(); BW.pop();
      }));
    },
    object(o, far = 0, group = root) {
      if (!o) return null;
      group.add(o);
      if (far && o.geometry?.boundingSphere) culled.push({ o, s: o.geometry.boundingSphere, far: far * (0.7 + 0.3 * Q) });
      return o;
    },
    finish() {
      const put = (m, far, group) => { if (m) { m.matrixAutoUpdate = false; B.object(m, far, group); } return m; };
      for (const g of regions.values()) {
        put(g.K.build(), g.far, solid);
        put(g.rocks.build(), g.far + 120, solid);
        put(g.L.build(leafMat()), g.far, soft);
        g.K.release(); g.L.release();
      }
      put(W.build(clothMat()), 0, soft);
      put(B2.build(), 0, soft);
      put(BW.build(clothMat()), 0, soft);
      if (T.n) put(mesh(T, atlas.material(), { cast: false }), 0, soft);
      for (const m of B.fx.build()) root.add(m);
      fires = null;
      const update = (dt, t, cam) => {
        for (const f of anims) f(dt || 0, t || 0, cam);
        if (cam) for (const c of culled) c.o.visible = c.s.center.distanceTo(cam.position) - c.s.radius < c.far;
      };
      update(0, 0);
      return { object: root, update, solid, soft };
    },
  };
  fires = B.fx;
  return B;
}

// ---------------- small shared shapes ----------------

export const paint = (K, c) => K.mat(c, 'plain', SFX.enamel);
export const gloss = (K, c) => K.mat(c, 'plain', FX.gloss);
export const lamp = (K, c = 0xffb860) => K.mat(c, 'plain', SFX.lamp);
export const wood = (K, c = C.wood) => K.mat(K.vary(c, 0.07), 'wood');

/** Horizontal torus. */
export function hring(K, x, y, z, R, r, n = 16, rs = 5) { K.push(x, y, z, 0, HP); K.torus(0, 0, 0, R, r, n, rs); K.pop(); }

/** Striped swim ring lying flat. */
export function swimRing(K, x, y, z, R, r, a = C.red, b = C.white, n = 8) {
  for (let i = 0; i < n; i++) {
    gloss(K, i % 2 ? b : a);
    K.push(x, y, z, (i * TAU) / n, HP); K.torus(0, 0, 0, R, r, 4, 7, TAU / n); K.pop();
  }
}
export function lifeRing(K, x, y, z, r = 0.34, a = C.red) {
  K.push(x, y, z, 0, -HP); swimRing(K, 0, 0, 0, r, r * 0.3, a); K.pop();
}

export function piling(K, x, z, y0, y1, r, wy, col = 0x9a6c48) {
  wood(K, col);
  const wet = Math.min(y1 - 0.2, Math.max(y0 + 0.1, wy + 0.35));
  K.lathe(x, 0, z, [[r * 1.05, y0, 0.45], [r, wet - 0.15, 0.6], [r, wet + 0.1, 0.95], [r * 0.97, y1 - 0.05, 1.05], [r * 0.8, y1, 1.2], [0, y1, 1.25]], 8);
}
export function ropeWrap(K, x, y, z, r, n = 3) { K.mat(C.rope, 'rope'); for (let i = 0; i < n; i++) K.lathe(x, y + i * 0.06, z, [[r, 0, 0.7], [r + 0.035, 0.03], [r, 0.06, 0.7]], 8); }
export const rope = (K, a, b, drop = 0.3, r = 0.03) => { K.mat(C.rope, 'rope'); K.tube(sag(a, b, drop, 8), r, 4); };

/** Bamboo pole with nodes. */
export function bamboo(K, a, b, r = 0.08, col = C.bamboo) {
  wood(K, col); K.rod(a, b, r, r * 0.92, 7, { bottom: true });
  const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.floor(L / 0.7);
  K.col(mul(col, 0.72));
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1), e = 0.03 / L, p = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
    K.rod(p(t - e), p(t + e), r * 1.15, r * 1.15, 6, { top: false });
  }
}

let fires = null;
/** A flame at a point in K's frame, drawn by the effects of the builder in use. */
export function flame(K, x, y, z, r, h) { const p = K.world(x, y, z), q = K.world(x, y + h, z); fires?.fire(p.x, p.y, p.z, r * (q.distanceTo(p) / h), q.distanceTo(p)); }

/** Tiki torch. */
export function torch(K, x, y, z, h = 2.2) {
  bamboo(K, [x, y - 0.3, z], [x, y + h, z], 0.06);
  K.mat(0x8a5a38, 'thatch'); K.lathe(x, y + h - 0.25, z, [[0.07, 0], [0.15, 0.18], [0.16, 0.36], [0.11, 0.38], [0, 0.34, 0.5]], 8);
  K.mat(C.rope, 'rope'); K.lathe(x, y + h - 0.3, z, [[0.09, 0], [0.1, 0.1]], 8);
  flame(K, x, y + h + 0.08, z, 0.2, 0.62);
}

/** Flag flying downwind from a point in K's frame. cols from top to bottom. */
export function flag(K, W, x, y, z, w, h, cols, o = {}) {
  const p = K.world(x, y, z), list = Array.isArray(cols) ? cols : [cols];
  W.pushM(new THREE.Matrix4().copy(W.M).invert());
  W.push(p.x, p.y, p.z, -0.64 + (o.turn || 0));
  W.mat(list[0], 'cloth', FX.cloth); W.phase = W.R();
  const amp = o.amp ?? w * 0.16;
  W.swayFn = (lx) => (lx / w) * amp;
  list.forEach((c, k) => {
    W.col(c);
    const v0 = k / list.length, v1 = (k + 1) / list.length;
    W.grid(8, 1, (u, v) => { const t = v0 + (v1 - v0) * v, s = o.pennant ? 1 - u * 0.92 : 1; return [u * w, -h / 2 + (0.5 - t) * h * s - u * u * 0.12, Math.sin(u * 7) * 0.06 * u, 1 - t * 0.1]; }, { n: () => [0, 0.4, 1] });
  });
  W.swayFn = null;
  W.pop(); W.pop();
}
export function flagPole(K, W, x, y, z, h, w, fh, cols, o = {}) {
  paint(K, o.pole ?? C.white); K.cyl(x, y - 0.3, z, o.r ?? 0.06, (o.r ?? 0.06) * 0.7, h + 0.3, 7);
  gloss(K, C.brass); K.ball(x, y + h + 0.06, z, 0.1, 0.1, 0.1, 8, 5);
  flag(K, W, x, y + h - 0.08, z, w, fh, cols, o);
}

/** Pennant string between two points in K's frame. */
export function bunting(K, W, A, Bp, drop = 0.5, n = 10, cols = BRIGHT, size = 0.45) {
  K.mat(0xf0e6d0, 'rope'); K.tube(sag(A, Bp, drop, 12), 0.018, 3);
  const ang = Math.atan2(-(Bp[2] - A[2]), Bp[0] - A[0]), len = Math.hypot(Bp[0] - A[0], Bp[2] - A[2]), w = Math.min(size, (len / n) * 0.8);
  W.pushM(new THREE.Matrix4().copy(W.M).invert().multiply(K.M));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    W.push(A[0] + (Bp[0] - A[0]) * t, A[1] + (Bp[1] - A[1]) * t - drop * 4 * t * (1 - t), A[2] + (Bp[2] - A[2]) * t, ang);
    W.mat(cols[i % cols.length], 'cloth', FX.cloth); W.phase = W.R();
    W.swayFn = (x, y) => (-y / w) * 0.15;
    W.grid(1, 2, (u, v) => [(u - 0.5) * w * (1 - v * 0.97), -v * w * 1.25, 0], { n: () => [0, 0.4, 1] });
    W.pop();
  }
  W.swayFn = null; W.pop();
}

/** Run fn with W sharing K's frame. */
export function withCloth(K, W, fn) { W.pushM(new THREE.Matrix4().copy(W.M).invert().multiply(K.M)); fn(W); W.pop(); }

/** String of round paper lanterns. */
export function lanterns(K, A, Bp, drop = 0.6, n = 7, cols = [0xff8a70, 0xffc060, 0x80e0d0]) {
  K.mat(0x6a5a50, 'rope'); K.tube(sag(A, Bp, drop, 12), 0.018, 3);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, x = A[0] + (Bp[0] - A[0]) * t, y = A[1] + (Bp[1] - A[1]) * t - drop * 4 * t * (1 - t) - 0.28, z = A[2] + (Bp[2] - A[2]) * t;
    K.phase = K.R(); K.sway = 0.05;
    lamp(K, mul(cols[i % cols.length], 0.8)); K.ball(x, y, z, 0.17, 0.2, 0.17, 8, 5, { ao: 0 });
    K.mat(C.woodDark); K.cyl(x, y + 0.17, z, 0.08, 0.08, 0.06, 6, { b: 0 }); K.cyl(x, y - 0.23, z, 0.07, 0.07, 0.05, 6, { b: 0, bottom: true });
    K.sway = 0;
  }
}

/** Framed sign on the XY plane. */
export function board(B, K, text, x, y, z, w, h, o = {}) {
  const f = o.f ?? 0.1, d = o.d ?? 0.12;
  K.mat(o.frame ?? C.woodDark, 'wood');
  K.push(x, y, z); K.extrude(roundRect(w + f * 2, h + f * 2, Math.min(0.15, h / 2), 2), 0, d, { b: 0.03 }); K.pop();
  const st = { bg: '#1f8f9a', fg: '#fff8e8', ...o.style };
  B.text(K, text, x, y, z + d + 0.012, w, h, st, o.px || 96);
  if (o.back) { K.push(x, y, z, Math.PI); B.text(K, o.back === true ? text : o.back, 0, 0, 0.012, w, h, st, o.px || 96); K.pop(); }
}

/** Thatched cone roof with layered, ragged courses. */
export function thatchCone(K, x, y, z, r, h, o = {}) {
  const n = seg(o.seg ?? 20, 12), tiers = o.tiers ?? 4, col = o.col ?? C.thatch, sx = o.sx || 1, sz = o.sz || 1;
  const R = (t) => r * (1 - t) * (1 - 0.12 * Math.sin(t * Math.PI)) + 0.03;
  K.push(x, y, z, 0, 0, 0, [sx, 1, sz]);
  K.mat(mul(col, 0.6), 'thatch'); K.lathe(0, 0, 0, [[0, h * 0.5, 0.5], [r * 0.98, 0.02, 0.8]], n);
  const jag = Array.from({ length: n }, () => K.rnd(0.6, 1.4));
  for (let i = 0; i < tiers; i++) {
    const t0 = (i / tiers) * 0.85, t1 = Math.min(1, t0 + 1.5 / tiers), base = K.n, m = n * 2;
    K.mat(K.vary(mix(col, 0xc89a50, i / tiers * 0.5), 0.05), 'thatch');
    for (let j = 0; j <= 3; j++) for (let k = 0; k <= m; k++) {
      const v = j / 3, a = ((k % m) / m) * TAU, t = t0 + (t1 - t0) * v, lip = (1 - v) * 0.16 * (r / 3 + 0.4);
      const drop = j === 0 ? (k % 2 ? 0.22 : 0.05) * jag[(k >> 1) % n] * (r / 3 + 0.4) : 0;
      const rr = R(t) + lip + (j === 1 ? 0.08 : 0), yy = h * t - drop - (j === 0 ? 0.08 : 0);
      K.v(Math.cos(a) * rr, yy, Math.sin(a) * rr, Math.cos(a) * h, r, Math.sin(a) * h, (k / m) * r * 6, t * h * 1.5, [0.72, 1.05, 0.95, 0.7][j]);
    }
    for (let j = 0; j < 3; j++) for (let k = 0; k < m; k++) { const a = base + j * (m + 1) + k; K.quad(a, a + 1, a + m + 2, a + m + 1); }
  }
  K.mat(mul(col, 0.7), 'rope'); K.lathe(0, h * 0.82, 0, [[R(0.82) + 0.08, 0], [R(0.88) + 0.08, h * 0.06]], 10);
  wood(K, C.woodDark); K.lathe(0, h * 0.9, 0, [[0.12, 0], [0.08, h * 0.25], [0, h * 0.35]], 6);
  K.pop();
}

/** Striped beach umbrella canopy centred at (x, y, z) (the apex). */
export function canopy(K, x, y, z, r, a, b = C.white, n = 10, drop = r * 0.32) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU;
    K.mat(i % 2 ? b : a, 'cloth');
    const P = (u, v) => {
      const t = a0 + (a1 - a0) * u, sagk = Math.sin(u * Math.PI), rr = 0.02 + (r - 0.02) * v * (1 - 0.06 * sagk);
      return [x + Math.cos(t) * rr, y - drop * Math.pow(v, 1.4) - sagk * 0.06 * v, z + Math.sin(t) * rr];
    };
    K.grid(2, 3, P, { two: true });
    K.grid(2, 1, (u, v) => { const p = P(u, 1); return [p[0], p[1] - v * (0.12 + 0.1 * Math.sin(u * Math.PI)), p[2]]; }, { two: true });
  }
  paint(K, C.white); K.ball(x, y + 0.04, z, 0.07, 0.09, 0.07, 6, 4);
}

/** Surfboard standing on its tail, face toward +Z. */
export function surfboard(K, x, y, z, h, col, stripe = C.white, ry = 0, lean = 0) {
  K.push(x, y, z, ry, lean);
  const w = h * 0.13, pts = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([w * Math.pow(Math.sin(Math.PI * (0.12 + t * 0.88)), 0.7) * (t > 0.6 ? 1 - (t - 0.6) * 0.5 : 1), t * h]); }
  const out = [...pts, ...pts.slice(0, -1).reverse().map(([a, b]) => [-a, b])];
  paint(K, col); K.extrude(out, -0.035, 0.035, { b: 0.025 });
  paint(K, stripe);
  for (const s of [-1, 1]) {
    K.box(0, h * 0.47, s * 0.037, 0.06, h * 0.86, 0.01, { b: 0 });
    K.box(0, h * 0.62, s * 0.038, w * 1.7, 0.12, 0.01, { b: 0 });
  }
  K.pop();
}

/** Faceted crystal shard. */
export function shard(K, x, y, z, h, r, rx = 0, rz = 0, col = C.ice, fx = SFX.ice) {
  K.push(x, y, z, K.R() * 6, rx, rz);
  K.mat(col, 'plain', fx); K.phase = K.R();
  const n = 6, P = (i, rr, yy) => [Math.cos((i / n) * TAU) * rr, yy, Math.sin((i / n) * TAU) * rr];
  const tip = [r * 0.2, h, 0];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU, k = [1, 0.7, 0.88, 0.62, 0.95, 0.78][i], nn = [Math.cos(a), 0, Math.sin(a)];
    K.face([P(i, r * 0.85, -h * 0.15), P(i + 1, r * 0.85, -h * 0.15), P(i + 1, r, h * 0.68), P(i, r, h * 0.68)], nn, [k * 0.55, k * 0.55, k, k]);
    K.face([P(i, r, h * 0.68), P(i + 1, r, h * 0.68), tip], [nn[0], 0.7, nn[2]], [k, k, k * 1.3]);
  }
  K.pop();
}
export function cluster(K, x, y, z, s = 1, cols = [C.ice], fx = SFX.ice, n = 5, lean = null) {
  const [lx, lz] = lean || [0, 0];
  shard(K, x, y, z, 1.6 * s, 0.3 * s, lz + 0.08, -lx + 0.1, cols[0], fx);
  for (let i = 1; i < n; i++) {
    const a = i * 2.4 + K.R() * 0.6, h = K.rnd(0.6, 1.15) * s;
    shard(K, x + Math.cos(a) * 0.3 * s, y - 0.05 * s, z + Math.sin(a) * 0.3 * s, h, h * 0.2, Math.sin(a) * 0.6 + lz, -Math.cos(a) * 0.6 - lx, cols[i % cols.length], fx);
  }
}
/** Icicle hanging from (x, y, z). */
export function icicle(K, x, y, z, len, r) {
  K.mat(K.vary(0xa8e0ff, 0.08), 'plain', SFX.ice);
  K.lathe(x, y, z, [[0, -len, 1.2], [r * 0.45, -len * 0.5, 1], [r, 0, 0.8], [r * 1.1, 0.15, 0.8]], 5);
}

export function starfish(K, x, y, z, r, col) {
  K.push(x, y, z, K.R() * 6, -HP);
  K.mat(col, 'clay');
  const pts = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * TAU, q = i % 2 ? r * 0.42 : r; return [Math.cos(a) * q, Math.sin(a) * q, 0]; });
  for (let i = 0; i < 10; i++) { const a = pts[i], b = pts[(i + 1) % 10]; K.face([a, b, [0, 0, r * 0.25]], [(a[0] + b[0]) / r, (a[1] + b[1]) / r, 2], [0.85, 0.85, 1.1]); }
  K.pop();
}

/** Scallop shell fanning up +Y in the XY plane, hollow toward +Z. */
export function scallop(K, r, col, fx = SFX.enamel, ribs = 9, nv = 4) {
  for (let i = 0; i < ribs; i++) {
    const a0 = 0.25 + (i / ribs) * (Math.PI - 0.5), a1 = 0.25 + ((i + 1) / ribs) * (Math.PI - 0.5), am = (a0 + a1) / 2;
    K.mat(i % 2 ? col : mul(col, 0.9), 'plain', fx);
    K.grid(2, nv, (u, v) => {
      const a = a0 + (a1 - a0) * u, rr = r * (0.08 + 0.92 * v) * (0.85 + 0.15 * Math.sin(am)) * (u === 0.5 ? 1.04 : 1);
      return [Math.cos(a) * rr, Math.sin(a) * rr, -Math.sin(v * Math.PI * 0.8) * r * 0.3 - (u === 0.5 ? 0.06 * r * v : 0), 0.75 + v * 0.3];
    }, { two: true });
  }
}

