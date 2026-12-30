import * as THREE from 'three';
import { clamp, lerp, rng } from '../../../../../core.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { CKit, rgb, mix, mul, roundRect, archPts, circlePts, curve, sag } from '../../../../../hd/rooms/civic/kit.js';
import { surf, boulder, column, cluster, stack, crag, cliff, rockTube, crystals, loft, ngon, facets, archRing, archWall, oct } from '../../../../../hd/arenas/rock/geo.js';
import { contours, rim, smin, sdBox, sdSeg } from '../../../../../hd/arenas/water/deck.js';
import { M } from './mat.js';

// Geometry helpers for the League halls, on top of the civic builder and the rock kit.

export { M, rgb, mix, mul, roundRect, archPts, circlePts, curve, sag, boulder, column, cluster, stack, crag, cliff, rockTube, crystals, loft, ngon, facets, archRing, archWall, oct, contours, rim, smin, sdBox, sdSeg };
export const Q = QUALITY.k, PI = Math.PI, TAU = Math.PI * 2;
export const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(0.45 + 0.55 * Q, 0.6, 1.2)));
export const count = (n, min = 1) => Math.max(min, Math.round(n * Q));
export const SIDES = [-1, 1];

export class HK extends CKit {
  constructor(seed = 1) { super(seed); this.us = 1; this.uo = this.vo = 0; }
  /** Surface: color, kind, detail. */
  s(c, kind = M.cut, det = 0) { surf(this, c, kind, det); return this; }
  gold(c = 0xe8b04a) { return this.s(c, M.metal); }
  glow(c, k = 1) { return this.s(mul(c, k), M.glow); }
  lamp(c, k = 1) { return this.s(mul(c, k), M.lamp); }
  chase(c, ph, k = 1) { return this.s(mul(c, k), M.chase, ph); }
  /** Box standing on y. */
  blk(x, y, z, w, h, d, o) { return this.box(x, y + h / 2, z, w, h, d, o); }
  /** Run fn inside a transform. */
  in(x, y, z, ry, fn, s = 1, rx = 0, rz = 0) { this.push(x, y, z, ry, rx, rz, s); fn(this); this.pop(); return this; }
  /** Faceted prism standing on y. */
  prism(x, y, z, r0, r1, h, n = 8, o = {}) { return this.cyl(x, y, z, r0, r1, h, n, { crease: 2, a0: o.a0 ?? PI / n, ...o }); }
  /** Flat ring on the ground. */
  annulus(x, y, z, r0, r1, n = 48, o) { return this.lathe(x, y, z, [[r1, 0], [r0, 0]], n, o); }
  /** Tapered spike from a to b. */
  spike(a, b, r, n = 6) { return this.rod(a, b, r, 0.001, n, { crease: 2, b: 0 }); }
  /** Smooth tapered horn along points. */
  horn(pts, r0, r1 = 0.01, n = 8, steps = 10) { return this.tube(curve(pts, steps), (t) => lerp(r0, r1, t), n); }
}

const cache = new Map();
/** Geometry built once and stamped many times. */
export function proto(key, fn) { let g = cache.get(key); if (!g) { const K = new HK(key.length * 13 + 7); fn(K); cache.set(key, (g = K.geometry())); } return g; }

// ---------------------------------------------------------------- outlines
export const star = (r, inner = 0.45, n = 5, rot = PI / 2) => Array.from({ length: n * 2 }, (_, i) => { const a = rot + (i / (n * 2)) * TAU, q = i % 2 ? r * inner : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
export const diamond = (w, h, y = 0) => [[0, y - h], [w, y], [0, y + h], [-w, y]];
export const move = (pts, x, y, s = 1, sx = 1) => pts.map(([a, b]) => [x + a * s * sx, y + b * s]);

/** Pointed gothic arch outline, base at y 0. */
export function gothic(w, h, rise = w * 0.8, n = 8) {
  const r = w / 2, y0 = h - rise, side = [];
  for (let i = 0; i <= n; i++) { const t = i / n, a = t * 1.15; side.push([r * (1 - (1 - Math.cos(a)) / (1 - Math.cos(1.15))), y0 + (rise * Math.sin(a)) / Math.sin(1.15)]); }
  return [[-r, 0], [r, 0], ...side, ...side.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
}
/** Path around an arch outline (open at the bottom). */
export const archPath = (pts, z = 0) => [...pts.slice(1), pts[0]].map(([x, y]) => [x, y, z]);
/** Wall slab with an opening cut from the bottom. `open` is an outline from archPts/gothic. */
export function wallWith(K, w, h, open, z0, z1, b = 0.05) {
  const o = [open[0], ...open.slice(2).reverse(), open[1]];
  K.extrude([[-w / 2, 0], ...o, [w / 2, 0], [w / 2, h], [-w / 2, h]], z0, z1, { b });
}
/** Moulding swept around an arch outline. */
export function moulding(K, pts, z, w, d) {
  K.sweep(archPath(pts, z), [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2 - w * 0.2], [w * 0.3, d / 2], [-w * 0.3, d / 2], [-w / 2, d / 2 - w * 0.2]], { up: [0, 0, 1] });
}

/** Faceted gem in XY facing +Z. */
export function gem(K, x, y, z, r, n = 6, depth = r * 0.5, sy = 1, rot = PI / 2) {
  const P = ngon(n, rot).map(([a, b]) => [x + a * r, y + b * r * sy]);
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], mx = (a[0] + b[0]) / 2 - x, my = (a[1] + b[1]) / 2 - y;
    K.face([[a[0], a[1], z], [b[0], b[1], z], [x, y, z + depth]], [mx / r, my / r, 1.2], 0.8 + 0.4 * (my / (r * sy)));
  }
}
/** Bipyramid crystal centered at (x,y,z). */
export function shard(K, x, y, z, r, h, n = 6, o = {}) {
  K.push(x, y, z, o.ry || 0, o.rx || 0, o.rz || 0);
  const mid = o.mid ?? 0;
  loft(K, ngon(n), [{ y: -h, s: r * 0.03, k: 0.6 }, { y: -mid, s: r, k: 0.9 }, ...(mid ? [{ y: mid, s: r, k: 1 }] : []), { y: h, s: r * 0.03, k: 1.3 }], { fold: 0.999, chamfer: 0.08, cap: false });
  K.pop();
}
/** Crystal spire standing on y. */
export function spire(K, x, y, z, r, h, { n = 6, tip = 0.35, lean = 0, dir = 0, k0 = 0.6, k1 = 1.2, twist = 0 } = {}) {
  K.push(x, y, z, dir, 0, -lean);
  loft(K, ngon(n, twist), [{ y: -0.3, s: r * 1.05, k: k0 }, { y: h * (1 - tip), s: r * 0.82, k: lerp(k0, k1, 0.7) }, { y: h, s: r * 0.02, k: k1 }], { fold: 0.999, chamfer: 0.07, cap: false });
  K.pop();
}

/** Fluted classical column. */
export function pillar(K, x, y, z, r, h, { col = 0xe8e0d0, trim = 0xe8b04a, base = col, kind = M.marble, trimKind = M.metal, flutes = 12 } = {}) {
  K.push(x, y, z);
  const n = seg(20, 10);
  K.s(base, kind); K.blk(0, 0, 0, r * 2.8, r * 0.5, r * 2.8, { b: r * 0.08, ao: 0.3 });
  K.s(col, kind); K.lathe(0, r * 0.5, 0, [[r * 1.3, 0, 0.85], [r * 1.35, r * 0.15], [r * 1.15, r * 0.3], [r * 1.2, r * 0.42], [r, r * 0.6]], n);
  const y0 = r * 1.1, y1 = h - r * 1.2;
  const fl = Q < 0.6 ? 0 : flutes;
  if (fl) K.grid(fl * 4, 3, (u, v) => { const a = u * TAU, g = Math.abs(Math.sin(a * fl * 0.5)), rr = r * (1 - v * 0.14) * (1 - 0.07 * g * g * (v > 0 && v < 1 ? 1 : 0.6)); return [Math.cos(a) * rr, lerp(y0, y1, v), -Math.sin(a) * rr, lerp(0.8, 1, v) * (1 - g * 0.12)]; }, { su: r * 6, sv: h });
  else K.cyl(0, y0, 0, r, r * 0.86, y1 - y0, n, { top: false, k0: 0.8 });
  K.s(trim, trimKind);
  K.lathe(0, y0, 0, [[r, 0], [r * 1.08, r * 0.06], [r * 1.08, r * 0.2], [r, r * 0.26]], n);
  K.lathe(0, y1 - r * 0.3, 0, [[r * 0.86, 0], [r * 0.96, r * 0.06], [r * 0.96, r * 0.24], [r * 0.86, r * 0.3]], n);
  K.lathe(0, y1, 0, [[r * 0.86, 0, 0.8], [r * 1.05, r * 0.4], [r * 1.4, r * 0.8], [r * 1.4, r * 0.85]], n);
  K.s(col, kind); K.blk(0, h - r * 0.38, 0, r * 3, r * 0.38, r * 3, { b: r * 0.07 });
  K.pop();
}

/** Brazier bowl on a turned stem. Returns the flame anchor. */
export function brazier(K, x, y, z, s = 1, h = 1.4, { col = 0x6a6070, trim = 0xe8b04a, bowl = 0x3e3a48, kind = M.cut, ember = 0xff7a28, emberKind = M.flow } = {}) {
  K.push(x, y, z, 0, 0, 0, s);
  const n = seg(14, 8);
  K.s(col, kind); K.lathe(0, 0, 0, [[0.55, 0, 0.7], [0.55, 0.15], [0.4, 0.25], [0.26, 0.4, 0.85], [0.2, h * 0.6], [0.3, h - 0.05], [0.36, h]], n);
  K.gold(trim); K.lathe(0, h * 0.55, 0, [[0.2, 0], [0.28, 0.05], [0.28, 0.14], [0.2, 0.19]], n);
  K.s(bowl, M.metal); K.lathe(0, h, 0, [[0.2, -0.02, 0.7], [0.45, 0.08], [0.62, 0.24], [0.7, 0.4], [0.6, 0.4], [0.5, 0.28, 0.6]], n);
  K.gold(trim); K.lathe(0, h, 0, [[0.67, 0.33], [0.74, 0.37], [0.74, 0.44], [0.64, 0.45]], n);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.spike([Math.cos(a) * 0.7, h + 0.4, Math.sin(a) * 0.7], [Math.cos(a) * 0.82, h + 0.78, Math.sin(a) * 0.82], 0.06, 5); }
  K.s(ember, emberKind); K.lathe(0, h, 0, [[0.58, 0.32], [0.35, 0.44], [0, 0.48]], n);
  const w = K.world(0, h + 0.38, 0); K.pop();
  return { x: w.x, y: w.y, z: w.z, s };
}

/** Poké Ball. */
export function pokeball(K, x, y, z, r, top = 0xe8483c, ry = 0) {
  K.push(x, y, z, ry, 0, 0, r);
  K.stamp(proto('ball' + top, (B) => {
    const half = (s) => { const p = []; for (let i = 0; i <= 5; i++) { const a = (i / 5) * (PI / 2); p.push([i === 5 ? 0 : Math.cos(a), s * (0.08 + Math.sin(a) * 0.92)]); } return s > 0 ? p : p.reverse(); };
    B.s(0xf6f2ea, M.gloss); B.lathe(0, 0, 0, half(-1), 16, { crease: -1 });
    B.s(top, M.gloss); B.lathe(0, 0, 0, half(1), 16, { crease: -1 });
    B.s(0x2a2634, M.plain); B.lathe(0, 0, 0, [[0.99, -0.1], [1.02, 0], [0.99, 0.1]], 16, { crease: -1 });
    B.push(0, 0, 0.9, 0, PI / 2); B.cyl(0, 0, 0, 0.36, 0.34, 0.16, 12, { b: 0 });
    B.s(0xffffff, M.gloss); B.cyl(0, 0.1, 0, 0.22, 0.2, 0.12, 10, { b: 0 }); B.pop();
  }));
  K.pop();
}

/** A feather or blade in XY from the origin along +Y. */
export function feather(K, len, w, bend = 0, th = 0.08) {
  const L = [], R = [], n = 6;
  for (let i = 0; i <= n; i++) { const t = i / n, cx = bend * t * t * len, hw = w * Math.sin(Math.min(1, t * 1.15 + 0.12) * PI) * (1 - t * 0.3) * 0.5; L.push([cx - hw, t * len]); R.push([cx + hw, t * len]); }
  K.extrude([...R.slice(0, n), [(R[n][0] + L[n][0]) / 2, len], ...L.slice(0, n).reverse()], -th / 2, th / 2, { b: th * 0.3 });
}

/** Chain between two points. */
export function chain(K, a, b, drop = 0.5, link = 0.3) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), len = A.distanceTo(B), n = Math.max(2, Math.round(len / (link * 0.8)));
  const P = sag(a, b, drop, n).map((p) => new THREE.Vector3(...p)), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const T = P[i + 1].clone().sub(P[i]).normalize(), S = new THREE.Vector3().crossVectors(T, Math.abs(T.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : up).normalize(), U = new THREE.Vector3().crossVectors(S, T);
    const c = P[i].clone().lerp(P[i + 1], 0.5);
    if (i % 2) K.basis(c, T, S, U.clone().negate()); else K.basis(c, T, U, S);
    K.push(0, 0, 0, 0, 0, 0, [1.4, 0.9, 1]); K.torus(0, 0, 0, link * 0.38, link * 0.11, 8, 4); K.pop(); K.pop();
  }
}

// ---------------------------------------------------------------- decks
/** Evenly spaced samples along a closed loop: [{x,z,nx,nz,ry}] with n pointing outward. */
export function along(loop, f, step, off = 0) {
  const out = []; let acc = step / 2, tot = 0;
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i], b = loop[(i + 1) % loop.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (acc <= l) {
      const t = acc / l, x = lerp(a[0], b[0], t), z = lerp(a[1], b[1], t), e = 0.1;
      let nx = f(x + e, z) - f(x - e, z), nz = f(x, z + e) - f(x, z - e); const g = Math.hypot(nx, nz) || 1; nx /= g; nz /= g;
      out.push({ x: x + nx * off, z: z + nz * off, nx, nz, ry: Math.atan2(nx, nz), s: tot + acc, i: out.length });
      acc += step;
    }
    acc -= l; tot += l;
  }
  return out;
}

/** Deck outline and distance texture for a signed field (negative inside). */
export function makeDeck(f, box, step = 0.25) {
  const [x0, z0, x1, z1] = box;
  const loops = contours(f, x0, z0, x1, z1, step).sort((a, b) => b.length - a.length);
  const W = 192, H = Math.round((W * (z1 - z0)) / (x1 - x0)), data = new Uint16Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) data[j * W + i] = THREE.DataUtils.toHalfFloat(clamp(-f(x0 + ((i + 0.5) / W) * (x1 - x0), z0 + ((j + 0.5) / H) * (z1 - z0)), -20, 20));
  const t = new THREE.DataTexture(data, W, H, THREE.RedFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const geo = (y = 0) => {
    const shapes = loops.map((l) => new THREE.Shape(l.map(([x, z]) => new THREE.Vector2(x, -z))));
    return new THREE.ShapeGeometry(shapes).rotateX(-PI / 2).translate(0, y, 0);
  };
  return { f, loops, loop: loops[0], geo, uniforms: { uDeck: { value: t }, uDeckK: { value: new THREE.Vector4(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0)) } }, along: (s, off) => along(loops[0], f, s, off) };
}

/** Smooth union of an area's walkable shapes. */
export function walkField(D, k = 1.2, grow = 0) {
  const S = D.walk.shapes;
  return (x, z) => { let d = 1e9; for (const s of S) d = d > 1e8 ? s.d(x, z, 40) : smin(d, s.d(x, z, 40), k); return d - grow; };
}

/** Walkable field carried on past the entrance (south) and through the door (north). */
export function hallField(D, L, { k = 1.2, grow = 0.25, south = 2.5, north = 2.5, door = 0, run = 24 } = {}) {
  const walk = walkField(D, k, grow), ez = L.entry[1];
  return (x, z) => {
    let e = sdBox(x, z, L.entry[0], ez + run / 2 - 4, south, run / 2 + 4);
    if (L.exit) e = Math.min(e, sdBox(x, z, L.exit[0], door, north, 5));
    const d = Math.min(walk(x, z), e);
    return L.exit ? Math.max(d, door - 3 - z) : d;
  };
}

export { rng };
