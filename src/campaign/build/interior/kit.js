import * as THREE from 'three';
import { CKit, Atlas, mix, mul, rgb, archPts, roundRect, circlePts, curve, sag, seg, Q, PI, TAU } from '../../../hd/rooms/civic/kit.js';
import { Flora } from '../../../hd/rooms/civic/flora.js';
import { L } from '../../../hd/town/tex.js';
import { rng } from '../../../core.js';
import { F } from './mat.js';

export { F, mix, mul, rgb, archPts, roundRect, circlePts, curve, sag, seg, Q, PI, TAU };

/** Kit that tags every vertex with the wall it belongs to, for the cutaway. */
export class IKit extends CKit {
  constructor(seed) { super(seed); this.A8 = new Float32Array(this.cap * 8); this.tag = [0, 0, 0, 0, 0, 0, 0, 0]; this.slide = null; }
  grow() { super.grow(); const a = new Float32Array(this.cap * 8); a.set(this.A8); this.A8 = a; }
  release() { /* buffers are not shared */ }
  v(x, y, z, nx, ny, nz, u, w, k) {
    const i = super.v(x, y, z, nx, ny, nz, u, w, k), A = this.A8, t = this.tag, o = i * 8;
    for (let j = 0; j < 8; j++) A[o + j] = t[j];
    if (this.slide) {
      // follow the wall line so long pieces bend smoothly
      const s = this.slide, X = this.P[i * 3], Z = this.P[i * 3 + 2];
      const d = Math.min(s.len, Math.max(0, (X - s.ax) * s.tx + (Z - s.az) * s.tz));
      A[o] = s.ax + s.tx * d; A[o + 1] = s.az + s.tz * d;
      if (this.baseFn) A[o + 2] = this.baseFn(X, Z);
      if (s.joinA && d < 1.3) { A[o] = s.ax; A[o + 1] = s.az; A[o + 6] = s.joinA; }
      else if (s.joinB && d > s.len - 1.3) { A[o] = s.bx; A[o + 1] = s.bz; A[o + 6] = s.joinB; }
    }
    return i;
  }
  mat(c, layer = 'plain', fx = 0) { return super.mat(c, typeof layer === 'number' || L[layer] !== undefined ? layer : 'plain', fx); }
  m(c, fx = 0, layer = 'plain') { this.mat(c, layer, fx); return this; }
  e(c, k = 1, fx = F.glow) { this.mat(mul(c, k), 'plain', fx); return this; }
  /** Box from y0 to y1, standing against the wall (z from 0 to d). */
  wb(x, y0, y1, w, d, o = {}) { return this.box(x, (y0 + y1) / 2, (o.z || 0) + d / 2, w, y1 - y0, d, { skip: 'z', ...o }); }
  geometry() {
    const g = super.geometry(), C = new Float32Array(this.n * 4), N = new Float32Array(this.n * 4);
    for (let i = 0; i < this.n; i++) for (let j = 0; j < 4; j++) { C[i * 4 + j] = this.A8[i * 8 + j]; N[i * 4 + j] = this.A8[i * 8 + 4 + j]; }
    g.setAttribute('aC', new THREE.BufferAttribute(C, 4)); g.setAttribute('aN', new THREE.BufferAttribute(N, 4));
    return g;
  }
}

const atlases = new Map();
/** One shared atlas per style and palette. */
export function sharedAtlas(key) {
  let a = atlases.get(key);
  if (!a) { a = new Atlas(2048, 2048); a.count = 0; atlases.set(key, a); }
  return a;
}

/** Collects everything one interior is made of. */
export class Builder {
  constructor(seed, atlasKey) {
    this.seed = seed; this.R = rng(seed);
    this.W = new IKit(seed + 1); // walls, no shadows
    this.K = new IKit(seed + 2); // trim and dressing
    this.T = new IKit(seed + 3); // decals
    this.G = new IKit(seed + 4); // additive light
    this.O = new IKit(seed + 5); // surroundings
    this.kits = [this.W, this.K, this.T, this.G];
    this.T.m(0xffffff);
    this.K.flora = new Flora(this.K, seed + 7);
    this.atlas = sharedAtlas(atlasKey);
    this.lights = []; this.halos = []; this.motes = []; this.mists = []; this.beams = [];
    this.movers = []; this.ups = []; this.extra = [];
    this.base = 0;
  }
  r(a = 0, b = 1) { return a + (b - a) * this.R(); }
  pick(l) { return l[Math.floor(this.R() * l.length)]; }

  // ---- cutaway tagging
  tagAll(t, slide = null) { for (const k of this.kits) { k.tag = t; k.slide = slide; } }
  /** Long pieces along edge e. */
  onEdge(e, base, share = 1) { this.base = base; this.tagAll([e.ax, e.az, base, share ? 1 : 0, e.nx, e.nz, 0, share], e); }
  /** A rigid piece anchored at (x, z). mode 1 clamps, 2 hides. */
  anchor(x, z, base, nx = 0, nz = 0, mode = 2, top = 3, share = 1) { this.base = base; this.tagAll([x, z, base, share ? mode : 0, nx, nz, top, share]); }
  free(base = 0) { this.base = base; this.tagAll([0, 0, base, 0, 0, 0, 0, 0]); }

  at(x, y, z, ry, fn, s = 1) { for (const k of this.kits) k.push(x, y, z, ry, 0, 0, s); fn(); for (const k of this.kits) k.pop(); }
  world(x, y, z) { return this.K.world(x, y, z); }

  // ---- light
  light(x, y, z, col, power = 1, r = 6, o) { const p = this.world(x, y, z); this.lights.push({ x: p.x, y: p.y, z: p.z, col, power, r, ...o }); }
  halo(x, y, z, r, col, k = 0.3, o = {}) { const p = this.world(x, y, z), t = this.K.tag; this.halos.push({ x: p.x, y: p.y, z: p.z, r, col, k, tag: t[3] ? [t[0], t[1], t[4], t[5], t[7]] : null, ...o }); }
  mote(x, y, z, col, o = {}) { const p = this.world(x, y, z); this.motes.push({ x: p.x, y: p.y, z: p.z, col, s: o.s ?? this.r(0.03, 0.06), ...o }); }
  mist(x, y, z, r, col, k = 0.08) { const p = this.world(x, y, z); this.mists.push({ x: p.x, y: p.y, z: p.z, r, col, k }); }
  beam(a, b, r0, r1, col, k = 0.15, fade = 0.3) { this.beams.push({ a: this.world(...a).toArray(), b: this.world(...b).toArray(), r0, r1, col, k, fade }); }
  card(pts, col, kind = 0, k = 1) {
    const G = this.G; G.c = mul(col, k); G.fx = kind;
    const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
    G.quad(...pts.map((p, i) => G.rawUV(G.v(p[0], p[1], p[2], 0, 1, 0), uv[i][0], uv[i][1])));
  }
  pool(x, y, z, rx, rz, col, k = 0.3, kind = 0) { this.card([[x - rx, y, z - rz], [x + rx, y, z - rz], [x + rx, y, z + rz], [x - rx, y, z + rz]], col, kind, k); }
  wash(x, y, z, rx, ry, col, k = 0.3) { this.card([[x - rx, y - ry, z], [x + rx, y - ry, z], [x + rx, y + ry, z], [x - rx, y + ry, z]], col, 0, k); }
  /** Daylight through a window in the local XY plane. */
  sun(x, y0, w, h, col = 0xffe0a8, k = 0.16, { dx = 0.8, len = 3.4, round = false } = {}) {
    const fy = 0.03, z1 = len * 0.5, z2 = z1 + h * 1.0;
    this.card([[x - w / 2 + dx, fy, z1], [x + w / 2 + dx, fy, z1], [x + w / 2 + dx * 1.6, fy, z2], [x - w / 2 + dx * 1.6, fy, z2]], col, round ? 3 : 2, k);
    for (const o of [-0.22, 0.2]) this.card([[x + o * w - w * 0.3, y0 + h, 0.15], [x + o * w + w * 0.3, y0 + h, 0.15], [x + o * w + w * 0.35 + dx * 1.3, 0, (z1 + z2) / 2], [x + o * w - w * 0.35 + dx * 1.3, 0, (z1 + z2) / 2]], col, 1, k * 0.45);
    for (let i = 0, n = Math.round(6 * Q); i < n; i++) { const t = this.r(0.2, 0.9); this.mote(x + this.r(-0.5, 0.5) * w + dx * t, (y0 + h * 0.6) * (1 - t) + 0.2, t * (z1 + z2) / 2, col, { rise: 0.6, drift: 0.3, k: 2, s: this.r(0.02, 0.04) }); }
  }

  // ---- decals
  art(key, w, h, fn) {
    const a = this.atlas;
    if (a.memo[key]) return a.memo[key];
    if (a.x + w + 12 > a.W ? a.y + a.row + h + 12 > a.H : a.y + h + 12 > a.H) return a.memo.__any || [0, 0, 0.01, 0.01];
    const r = a.add(w, h, (g, W, H) => fn(g, W, H, rng(key.length * 131 + w)), key);
    a.memo.__any ||= r; a.dirty = true;
    return r;
  }
  decal(r, x, y, z, w, h, mode = 0, k = 1) { this.T.fx = mode; this.T.c = [k, k, k]; this.T.quadUV(r, x, y, z, w, h); }
  decalPoly(r, pts, z, mode = 0, k = 1) { this.T.fx = mode; this.T.c = [k, k, k]; this.T.polyUV(r, pts, z); }
  flat(r, x, y, z, w, d, mode = 0, k = 1) { this.T.fx = mode; this.T.c = [k, k, k]; this.T.flatUV(r, x, y, z, w, d); }
  /** Hanging cloth with a picture, top edge at y. */
  cloth(r, x, y, z, w, h, { sway = 0.03, tail = 0, wave = 0.03, mode = 0, k = 1 } = {}) {
    const T = this.T; T.fx = mode; T.c = [k, k, k]; T.us = 1; T.uo = T.vo = 0; T.phase = this.R();
    const b = T.n; T.swayFn = (px, py) => ((y - py) / h) * sway;
    T.grid(6, 6, (u, v) => [x + (u - 0.5) * w, y - h * (1 - v) + (v < 0.01 ? tail * (1 - Math.abs(u - 0.5) * 2) : 0), z + Math.sin(u * 9 + v * 2) * wave, 0.9 + 0.1 * Math.sin(u * 9 + v * 2)], { su: 1, sv: 1 });
    T.swayFn = null; T.phase = 0;
    for (let i = b; i < T.n; i++) T.rawUV(i, r[0] + T.T[i * 2] * (r[2] - r[0]), r[1] + T.T[i * 2 + 1] * (r[3] - r[1]));
  }
  /** Quad with 0..1 uv on the main kit, for screens and portals. */
  pane(pts, z, K = this.K) { K.polyUV([0, 0, 1, 1], pts, z); }
  screen(x, y, z, w, h, col, k = 1) { const K = this.K; K.e(col, k, F.screen); K.phase = this.R(); K.quadUV([0, 0, 1, 1], x, y, z, w, h); K.phase = 0; }
}
