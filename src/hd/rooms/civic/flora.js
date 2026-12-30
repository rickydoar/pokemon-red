import * as THREE from 'three';
import { toon, U, GLSL, QUALITY } from '../../shared.js';
import { getAtlas, TILE, tileUV } from '../../nature/atlas.js';
import { makeBroadleaf, makeBush } from '../../nature/trees.js';
import { makeRock } from '../../nature/rocks.js';
import { rgb } from '../../town/kit.js';
import { rng, clamp, lerp } from '../../../core.js';

// Painterly indoor foliage built from the shared leaf atlas, merged into one mesh per room.

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const dirA = (a, y = 0) => V(Math.cos(a), y, Math.sin(a));
const QK = clamp(QUALITY.k, 0.5, 1.2);

const PALS = {
  custom: [0, 0, 0, 0],
  green: [0x1d5a55, 0x2f7a48, 0x5c9a36, 0xa9c94a],
  cool: [0x1f5c5c, 0x2c7a52, 0x4f9440, 0x93c552],
  warm: [0x2a5e48, 0x457f3c, 0x7aa636, 0xc2cf52],
  blossom: [0xa86aa8, 0xe58cb6, 0xf8b4cc, 0xffe6ec],
  fern: [0x1a5a48, 0x2f8046, 0x5aa444, 0xa8d45a],
  autumn: [0x7a3440, 0xc0582e, 0xe88a30, 0xffc860],
  maple: [0x6a2a48, 0xa83a3a, 0xd85a34, 0xf8a050],
  ginkgo: [0x8a5a30, 0xc88a28, 0xe8b830, 0xffe27a],
};
const PAL_ID = {}, PAL_ARR = [];
Object.entries(PALS).forEach(([k, p], i) => { PAL_ID[k] = i; for (const h of p) PAL_ARR.push(new THREE.Color(h)); });

const VERT = /* glsl */`
attribute vec4 aQ; attribute vec4 aD;
vec3 civLeaf(out vec3 off){
  vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec3 Up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float ph = aQ.z * 40.;
  float fl = sin(uTime * 1.9 + ph) * .05;
  vec2 q = mat2(cos(fl), sin(fl), -sin(fl), cos(fl)) * aQ.xy;
  off = R * q.x + Up * q.y;
  float s = position.x * .8 + position.z * .6;
  vec3 sw = vec3(sin(uTime * 1.2 + s) + .35 * sin(uTime * 2.7 + ph), .3 * sin(uTime * 1.7 + ph), .7 * cos(uTime * 1.0 + s * 1.3)) * aQ.w;
  return position + off + sw;
}`;

/** Foliage material sharing the room's light and haze uniforms. */
export function floraMat(u, head) {
  const map = getAtlas();
  return toon({
    map, side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: QUALITY.k >= 1, keepNormal: true, key: 'civic-flora',
    uniforms: { ...u, uFlora: { value: PAL_ARR } },
    vhead: VERT + 'attribute vec3 aC; varying vec4 vD; varying vec3 vC; varying vec3 vN;',
    vert: `vec3 off; transformed = civLeaf(off);
      float ol = length(off); vN = normalize(normal + off / max(ol, 1e-4) * aD.w * step(1e-5, ol));
      vD = aD; vC = aC;`,
    fhead: `uniform vec3 uFlora[${PAL_ARR.length}]; varying vec4 vD; varying vec3 vC; varying vec3 vN; ${head}`,
    frag: `
      vec4 tx = diffuseColor;
      vec3 N = normalize(vN);
      float nl = dot(N, uSunDir);
      int pi = int(vD.z + .5) * 4;
      float leafv = tx.r - .55;
      float g = clamp(nl * .42 + .5 + vD.y + leafv * .45 + (tx.g - .5) * .06, 0., 1.2) * mix(.5, 1., vD.x);
      vec3 c0, c1, c2, c3;
      if (pi == 0) { c2 = vC; c0 = c2 * vec3(.6, .6, .85); c1 = c2 * vec3(.82, .82, .95); c3 = c2 * vec3(1.1, 1.06, 1.); }
      else { c0 = uFlora[pi]; c1 = uFlora[pi + 1]; c2 = uFlora[pi + 2]; c3 = uFlora[pi + 3]; }
      vec3 alb = mix(c0, c1, smoothstep(.12, .42, g));
      alb = mix(alb, c2, smoothstep(.36, .66, g));
      alb = mix(alb, c3, smoothstep(.66, 1.08, g));
      if (pi == 16) alb = mix(alb, vec3(.8, .2, .38), tx.b * .35);
      if (pi == 0) alb = mix(alb, vec3(1., .6, .08), tx.b * .85);
      diffuseColor.rgb = alb;`,
    fnorm: 'normal = normalize((viewMatrix * vec4(N, 0.)).xyz);',
    outc: `
      vec3 Vd = normalize(cameraPosition - vHdW);
      float sh = mix(1., hdShadow, .6);
      float lit = smoothstep(.34, .74, g) * sh;
      vec3 amb = hdAmbient(N);
      vec3 shadeC = mix(c0, c1, smoothstep(.05, .6, g + leafv * .2));
      if (pi == 16) shadeC = mix(shadeC, vec3(.7, .18, .35), tx.b * .3) * 1.3;
      if (pi >= 24) shadeC *= 1.2;
      vec3 col = mix(shadeC * amb * vec3(1.1, 1.2, 1.3) * mix(.8, 1.1, vD.x), alb * (amb * .7 + uSunCol * 1.15), lit);
      col += alb * uSunCol * .1 * smoothstep(.2, .6, g) * sh;
      float fr = 1. - max(dot(N, Vd), 0.);
      col += alb * uSunCol * smoothstep(.6, 1., fr) * smoothstep(-.1, .6, nl) * .2 * sh;
      outgoingLight = civHaze(col + alb * civLights(vHdW, N), vHdW);`,
  });
}

let depthM;
export function floraDepth() {
  if (depthM) return depthM;
  depthM = new THREE.MeshDepthMaterial();
  depthM.customProgramCacheKey = () => 'civic-flora-d';
  depthM.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\n${VERT}`).replace('#include <begin_vertex>', 'vec3 off; vec3 transformed = civLeaf(off);');
  };
  return depthM;
}

const memo = new Map();
const once = (k, f) => { if (!memo.has(k)) memo.set(k, f()); return memo.get(k); };
const fib = (i, n, j) => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.39996 + j; return V(Math.cos(a) * r, y, Math.sin(a) * r); };

/** Accumulates foliage in room space, following the transform of its host kit. */
export class Flora {
  constructor(K, seed = 3) { this.K = K; this.R = rng(seed); this.p = []; this.n = []; this.uv = []; this.q = []; this.d = []; this.c = []; this.i = []; this.pal = 1; this.col = [1, 1, 1]; }
  get count() { return this.p.length / 3; }
  use(pal) { if (typeof pal === 'number') { this.pal = 0; this.col = rgb(pal); } else { this.pal = PAL_ID[pal] ?? 1; this.col = [1, 1, 1]; } return this; }
  v(p, n, uv, ox, oy, ph, sw, ao, bias, bend) {
    this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(uv[0], uv[1]);
    this.q.push(ox, oy, ph, sw); this.d.push(ao, bias, this.pal, bend); this.c.push(this.col[0], this.col[1], this.col[2]);
    return this.count - 1;
  }
  scale() { return this.K.M.getMaxScaleOnAxis(); }
  w(p) { return p.clone().applyMatrix4(this.K.M); }
  wn(n) { return n.clone().applyMatrix3(this.K.NM).normalize(); }
  /** Camera-facing card in room space. */
  cardW(p, n, size, tile, { ph = 0, sw = 0.02, ao = 1, bias = 0, bend = 0.5 } = {}) {
    const b = this.count, rot = this.R() * TAU, cs = Math.cos(rot), sn = Math.sin(rot), h = size / 2, f = this.R() < 0.5 ? -1 : 1;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const X = x * h, Y = y * h;
      this.v(p, n, tileUV(tile, f * x * 0.5 + 0.5, y * 0.5 + 0.5), X * cs - Y * sn, X * sn + Y * cs, ph, sw, ao, bias, bend);
    }
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  /** Fixed strip in local space. rows: { c, s (half width), n, t, sw, ao, bias }. */
  strip(rows, tile, ph, u0 = 0, u1 = 1) {
    const b = this.count, sc = this.scale();
    rows.forEach((r, k) => {
      const n = this.wn(r.n);
      for (const s of [-1, 1]) this.v(this.w(r.c.clone().addScaledVector(r.s, s)), n, tileUV(tile, s < 0 ? u0 : u1, r.t), 0, 0, ph, r.sw * sc, r.ao, r.bias, 0);
      if (k) { const a = b + (k - 1) * 2; this.i.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    });
  }
  /** Leafy clump. */
  clump(x, y, z, rx, ry = rx * 0.85, rz = rx, { pal = 'green', size, sw = 0.02, bias = 0.04, minY = -0.7, flowers, nf = 5, fs = 0.3, dens = 1 } = {}) {
    const R = this.R, sc = this.scale(), c = this.w(V(x, y, z)), e = V(rx, ry, rz).multiplyScalar(sc);
    const bloom = pal === 'blossom', tiles = bloom ? [TILE.bloom, TILE.bloom] : [TILE.leaf, TILE.leaf2];
    const avg = (e.x + e.y + e.z) / 3, cs = size ? size * sc : clamp(avg * 0.95, 0.16, 0.6);
    const n = Math.max(7, Math.round(((avg * avg * 30) / (cs * cs)) * dens * QK)), j = R() * 6;
    this.use(pal);
    for (let i = 0; i < n; i++) {
      const d = fib(i, n, j); d.x += (R() - 0.5) * 0.3; d.y += (R() - 0.5) * 0.3; d.z += (R() - 0.5) * 0.3; d.normalize();
      if (d.y < minY) continue;
      const rr = 0.62 + R() * 0.25, p = c.clone().addScaledVector(d.clone().multiply(e), rr);
      this.cardW(p, d.clone().setY(d.y + 0.15).normalize(), cs * (0.8 + R() * 0.4), tiles[i % 2], { ph: R(), sw, ao: 0.7 + 0.3 * (d.y * 0.5 + 0.5), bias: bias + d.y * 0.08, bend: 0.55 });
    }
    for (let i = 0; i < 4; i++) { const d = fib(i, 4, j + 1); this.cardW(c.clone().addScaledVector(d.clone().multiply(e), 0.3), d, Math.min(e.x, e.y * 1.2, e.z) * 1.5, bloom ? TILE.bloomDense : TILE.leafDense, { ph: R(), sw, ao: 0.6, bias: bias - 0.12, bend: 0.7 }); }
    if (QK > 0.6) for (let i = 0; i < n * 0.2; i++) {
      const d = V(R() - 0.5, R() * 1.1 - 0.35, R() - 0.5).normalize();
      this.cardW(c.clone().addScaledVector(d.clone().multiply(e), 1.0), d, cs * 0.8, bloom ? TILE.bloom2 : TILE.sprig, { ph: R(), sw: sw * 1.5, bias: bias + 0.05, bend: 0.4 });
    }
    if (flowers) for (let i = 0; i < nf; i++) {
      const a = i * 2.4 + R(), el = 0.05 + R() * 1.2, d = dirA(a).multiplyScalar(Math.cos(el)).setY(Math.sin(el));
      this.use(flowers[i % flowers.length]);
      this.cardW(c.clone().addScaledVector(d.clone().multiply(e), 1.08), d.clone().setY(d.y + 0.4).normalize(), fs * sc * (0.85 + R() * 0.4), TILE.bloom2, { ph: R(), sw, bias: 0.25, bend: 0.2 });
    }
  }
  /** Rounded shrub made of several clumps. */
  shrub(x, y, z, r, o = {}) {
    const R = this.R, n = o.n ?? 4, a0 = R() * 6;
    this.clump(x, y + r * 0.18, z, r * 0.72, r * 0.62, r * 0.72, o);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU, s = r * (0.45 + R() * 0.12);
      this.clump(x + Math.cos(a) * r * 0.5, y - r * 0.12 + R() * r * 0.1, z + Math.sin(a) * r * 0.5, s, s * 0.85, s, { ...o, nf: Math.ceil((o.nf ?? 6) * 0.5) });
    }
  }
  /** One arching frond. */
  frond(x, y, z, a, len, wid, lift, droop, { tile = TILE.fern, sw = 0.03, segs = 6, bias = 0 } = {}) {
    const d = dirA(a), s = dirA(a + 1.5708), p = V(x, y, z), rows = [];
    for (let k = 0; k <= segs; k++) {
      const t = k / segs, el = lift - t * droop;
      rows.push({ c: p.clone(), s: s.clone().multiplyScalar(wid), n: d.clone().multiplyScalar(Math.sin(el) * 0.8).setY(Math.cos(el) + 0.7), t, sw: t * sw, ao: lerp(0.5, 1, Math.min(1, t * 1.6)), bias: bias + t * 0.18 - 0.06 });
      p.addScaledVector(d, (Math.cos(el) * len) / segs); p.y += (Math.sin(el) * len) / segs;
    }
    this.strip(rows, tile, this.R());
  }
  fern(x, y, z, s = 1, pal = 'fern') {
    const R = this.R, n = Math.round(13 * QK); this.use(pal);
    for (let i = 0; i < n; i++) {
      const inner = i >= n * 0.65, len = (inner ? 0.85 : 1.0) * s * (0.85 + R() * 0.3);
      this.frond(x, y, z, i * 2.4 + R() * 0.4, len, len * 0.3, inner ? 1.4 : 1.0 + R() * 0.25, inner ? 1.0 : 1.6);
    }
  }
  /** Broad-leaved house plant. */
  broadleaf(x, y, z, s = 1, pal = 'cool') {
    const R = this.R, n = Math.round(14 * QK);
    for (let i = 0; i < n; i++) {
      const t = i / n, len = (0.75 + t * 0.5) * s * (0.9 + R() * 0.2);
      this.use(i % 3 ? pal : 'green');
      this.frond(x, y, z, i * 2.4, len, len * 0.3, 0.95 + t * 0.5, 1.5 - t * 0.8, { tile: TILE.petal, bias: t * 0.1 });
    }
  }
  /** Hanging curtain of ivy facing +Z. */
  ivy(x, y, z, w, h, pal = 'green') {
    const rows = [0, 0.5, 1].map((t) => ({ c: V(x, y - h * (1 - t), z + (1 - t) * 0.06), s: V(w / 2, 0, 0), n: V(0, 0.5, 1), t, sw: (1 - t) * 0.04, ao: 1, bias: 0.05 }));
    this.use(pal).strip(rows, TILE.vine, this.R());
  }
  grass(x, y, z, s = 0.5, pal = 'warm') {
    this.use(pal);
    for (let i = 0; i < 2; i++) { const sd = dirA(this.R() * 3).multiplyScalar(s * 0.6); this.strip([0, 1].map((t) => ({ c: V(x, y + t * s, z), s: sd, n: V(0, 1, 0.3), t, sw: t * 0.03, ao: 0.7 + t * 0.3, bias: 0.05 })), TILE.grass, this.R()); }
  }
  /** Copy a shared nature model in, recolored, for the garden outside. */
  outdoor(kind, x, y, z, s, ry, idx, K) {
    const bush = kind === 'autumnbush', pal = bush ? 'autumn' : kind;
    const g = once(bush ? 'b' + idx : 't' + idx, () => (bush ? makeBush(idx, 1) : makeBroadleaf(idx, 1)));
    const M = new THREE.Matrix4().compose(V(x, y - 0.1 * s, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(s, s, s));
    const A = g.leaf.attributes, P = A.position.array, N = A.normal.array, T = A.uv.array, Q = A.aQ.array, D = A.aD.array, base = this.count;
    const p = V(), n = V(); this.use(pal);
    for (let i = 0; i < A.position.count; i++) {
      p.fromArray(P, i * 3).applyMatrix4(M); n.fromArray(N, i * 3).transformDirection(M);
      this.v(p, n, [T[i * 2], T[i * 2 + 1]], Q[i * 4] * s, Q[i * 4 + 1] * s, Q[i * 4 + 2], Q[i * 4 + 3] * s * 0.5, D[i * 4], D[i * 4 + 1], D[i * 4 + 3]);
    }
    for (const i of g.leaf.index.array) this.i.push(base + i);
    if (g.wood) { K.pushM(M); K.mat(0x8a6e58); bake(K, g.wood, (ao) => 0.6 + 0.4 * ao); K.pop(); }
  }
  build() {
    if (!this.count) return null;
    const g = new THREE.BufferGeometry(), at = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    at('position', this.p, 3); at('normal', this.n, 3); at('uv', this.uv, 2); at('aQ', this.q, 4); at('aD', this.d, 4); at('aC', this.c, 3);
    g.setIndex(this.i); g.computeBoundingSphere(); g.boundingSphere.radius += 2;
    return g;
  }
}

function bake(K, g, shade) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array, W = g.attributes.aW.array, I = g.index.array;
  const base = K.n, c0 = K.c, ref = C[0] || 1;
  for (let i = 0, n = P.length / 3; i < n; i++) {
    const i3 = i * 3, k = shade(W[i * 4 + 1], W[i * 4], N[i3 + 1], C[i3] / ref);
    K.v(P[i3], P[i3 + 1], P[i3 + 2], N[i3], N[i3 + 1], N[i3 + 2], P[i3] + P[i3 + 1] * 0.7, P[i3 + 2] + P[i3 + 1] * 0.6, k);
  }
  for (let i = 0; i < I.length; i += 3) K.tri(base + I[i], base + I[i + 1], base + I[i + 2]);
  K.c = c0;
}

/** Chiseled stone standing on y. r is roughly its radius. */
export function stone(K, x, y, z, r, col = 0xb09a84, sy = 1, idx) {
  const v = idx ?? [1, 2, 0, 3][(K.R() * 4) | 0], g = once('r' + v, () => makeRock(v, 0).wood);
  K.mat(K.vary(col, 0.06), 'stone'); K.us = 0.5;
  const s = r / 0.55;
  K.push(x, y - 0.05 * s, z, K.R() * TAU, 0, 0, [s, s * sy, s]);
  bake(K, g, (ao, e, ny, t) => (0.62 + 0.38 * ao) * (1 + e * 0.14) * (0.9 + 0.16 * ny) * clamp(t, 0.9, 1.1));
  K.pop();
}
