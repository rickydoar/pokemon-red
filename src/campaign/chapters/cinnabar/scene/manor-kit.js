import * as THREE from 'three';
import { CKit, rgb, mix, mul } from '../../../../hd/rooms/civic/kit.js';
import { Flora } from '../../../../hd/rooms/civic/flora.js';
import { Atlas, ART } from '../../../../hd/rooms/cozy/art.js';
import { Screens } from '../../../../hd/rooms/cozy/fx.js';
import { chunk } from '../../../../hd/cave/geo.js';
import { canvasTexture } from '../../../../hd/town/tex.js';
import { QUALITY } from '../../../../hd/shared.js';
import { rng, clamp, smooth } from '../../../../core.js';
import { FLOORS } from '../layout/mansion.js';
import { Bake, Motes, manorUniforms, surfaceMat, artMat, floorMat, leafMat, glassMat, doorDepth, shafts, F } from './manor-mat.js';

// Builder shared by both floors. It speaks the cozy room interface (at, art, flat, glow, lamp, screen, mover)
// so that kit's props work unchanged, and tags geometry with the wall it belongs to for the cutaway.

export const PI = Math.PI, HP = PI / 2, TAU = PI * 2;
export const Q = clamp(QUALITY.k, 0.4, 1.4);
export const cnt = (n) => Math.max(1, Math.round(n * Q));
export const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(Q, 0.6, 1.15)));
export { rgb, mix, mul, F, ART };

const NONE = [0, 0, 0, 0];
const CIVIC = { 2: F.metal, 6: F.soft, 7: F.pulse, 8: F.marble, 9: 0 };

export class MKit extends CKit {
  constructor(seed) { super(seed); this.cut = NONE; this.marks = []; this.age = null; }
  /** Everything built from here on follows this cutaway anchor. */
  tag(c = NONE) { this.cut = c; this.marks.push([this.n, c]); return this; }
  m(c, fx = 0, layer = 'plain') { this.mat(c, layer, CIVIC[fx] ?? fx); return this; }
  e(c, k = 1, fx = F.glow) { this.mat(mul(c, k), 'plain', fx); return this; }
  /** Emissive in the mansion's own codes. */
  lit(c, k = 1, fx = F.glow, ph = 0) { this.mat(mul(c, k), 'plain', fx); this.phase = ph; return this; }
  s(c, layer = 'plain', fx = 0) { this.phase = 0; return this.mat(c, layer, fx); }
  geometry() {
    const g = super.geometry(), A = new Float32Array(this.n * 4);
    this.marks.forEach(([i0, c], j) => {
      if (c === NONE) return;
      const i1 = j + 1 < this.marks.length ? this.marks[j + 1][0] : this.n;
      for (let i = i0; i < i1; i++) A.set(c, i * 4);
    });
    g.setAttribute('aC', new THREE.BufferAttribute(A, 4));
    return g;
  }
  /** Flat horizontal quad. */
  flat(x0, z0, x1, z1, y = 0, k = 1) { return this.face([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, 1, 0], k); }
  /** Irregular flat patch lying on the floor. */
  patch(x, y, z, rx, rz, n = 12, jit = 0.25, kc = 1, ke = 1) {
    const c = this.v(x, y, z, 0, 1, 0, x, z, kc), ids = [], ph = this.R() * 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, r = 1 + (Math.sin(a * 3 + ph) * 0.6 + (this.R() - 0.5)) * jit;
      const px = x + Math.cos(a) * rx * r, pz = z + Math.sin(a) * rz * r;
      ids.push(this.v(px, y, pz, 0, 1, 0, px, pz, ke));
    }
    for (let i = 0; i < n; i++) this.otri(c, ids[i], ids[(i + 1) % n]);
    return this;
  }
  /** Faceted chunk of rubble. */
  chunky(x, y, z, sx, sy, sz, ry = this.R() * 6) {
    this.push(x, y, z, ry, this.rnd(-0.4, 0.4), this.rnd(-0.4, 0.4));
    const j = () => this.rnd(0.7, 1.1);
    const P = [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [-0.7, 1, -0.8], [0.8, 0.8, -0.6], [0.6, 1, 0.7], [-0.8, 0.7, 0.8]].map(([a, b, c]) => [a * sx * j(), b * sy * j(), c * sz * j()]);
    const faces = [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
    for (const f of faces) {
      const [a, b, c] = f.map((i) => P[i]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const m = f.reduce((s, i) => [s[0] + P[i][0], s[1] + P[i][1], s[2] + P[i][2]], [0, 0, 0]);
      if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) n = n.map((q) => -q);
      this.face(f.map((i) => P[i]), n, f[0] === 4 ? 1.1 : 0.85);
    }
    return this.pop();
  }
  /** Weather everything built since vertex i0: darken, desaturate and soot. */
  weather(i0, k = 0.3, soot = 0.3) {
    const C = this.C, P = this.P, S = this.S;
    for (let i = i0; i < this.n; i++) {
      const fx = S[i * 4 + 2];
      if (fx === 3 || fx === 6 || (fx >= 11 && fx <= 13) || fx === 16 || (fx >= 20 && fx <= 22) || fx === 26) continue;
      const r = C[i * 3], g = C[i * 3 + 1], b = C[i * 3 + 2], l = r * 0.3 + g * 0.55 + b * 0.15;
      const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      const n = 0.5 + 0.25 * Math.sin(x * 2.3 + y * 1.7 + z) + 0.25 * Math.sin(z * 3.1 - y * 2.9 + x * 0.7);
      const d = 1 - soot * smooth(0.45, 0.95, n);
      C[i * 3] = (r + (l - r) * k) * d; C[i * 3 + 1] = (g + (l - g) * k) * d * 0.98; C[i * 3 + 2] = (b + (l - b) * k) * d * 0.96;
    }
  }
}

class MFlora extends Flora {
  constructor(K, seed) { super(K, seed); this.marks = []; }
  tag(c = NONE) { this.marks.push([this.count, c]); }
  build() {
    const g = super.build(); if (!g) return null;
    const A = new Float32Array(this.count * 4);
    this.marks.forEach(([i0, c], j) => {
      if (c === NONE) return;
      const i1 = j + 1 < this.marks.length ? this.marks[j + 1][0] : this.count;
      for (let i = i0; i < i1; i++) A.set(c, i * 4);
    });
    g.setAttribute('aCut', new THREE.BufferAttribute(A, 4));
    return g;
  }
}

/** Wall frame of a room side. Local x runs left to right seen from inside, +z points into the room. */
export function sideFrame(r, side) {
  const [x0, z0, x1, z1] = r, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (side === 'n') return { x: cx, z: z0, ry: 0, len: x1 - x0, nx: 0, nz: 1, at: (w) => w - cx };
  if (side === 's') return { x: cx, z: z1, ry: PI, len: x1 - x0, nx: 0, nz: -1, at: (w) => cx - w };
  if (side === 'w') return { x: x0, z: cz, ry: HP, len: z1 - z0, nx: 1, nz: 0, at: (w) => cz - w };
  return { x: x1, z: cz, ry: -HP, len: z1 - z0, nx: -1, nz: 0, at: (w) => w - cz };
}

/** Passage rectangle between the two rooms a door joins. */
export function passageOf(plan, d) {
  const a = plan.rooms[d.from], b = plan.rooms[d.to];
  if (d.axis === 'x') return [Math.min(a[2], b[2]), d.z - d.hw, Math.max(a[0], b[0]), d.z + d.hw];
  return [d.x - d.hw, Math.min(a[3], b[3]), d.x + d.hw, Math.max(a[1], b[1])];
}

export function createManor(ctx, fl, o) {
  const { A, D } = ctx, plan = FLOORS[fl];
  const seed = o.seed || 5;
  const K = new MKit(seed), S = new MKit(seed + 1), T = new MKit(seed + 2), G = new MKit(seed + 3), DK = new MKit(seed + 4), O = new MKit(seed + 5), FL = new MKit(seed + 6);
  const flora = new MFlora(K, seed + 7); K.flora = flora;
  const atlas = new Atlas(2048), pxk = 0.8, motes = new Motes(seed), screens = new Screens();
  const kits = [K, S, T, G, DK];
  const b = D.box, pad = 4;
  const box = [b[0] - pad, b[1] - pad, b[2] + pad, b[3] + pad];
  const bake = new Bake([b[0] - 8, b[1] - 8, b[2] + 8, b[3] + 8], o.sunDir, Q < 0.6 ? 0.5 : 0.4);
  const ids = Object.keys(plan.rooms);
  const roomId = (x, z) => { for (let i = 0; i < ids.length; i++) { const r = plan.rooms[ids[i]]; if (x > r[0] - 0.6 && x < r[2] + 0.6 && z > r[1] - 0.6 && z < r[3] + 0.6) return i + 1; } return 0; };
  bake.room = roomId;
  // signed distance to the floor plan, from rooms and doorways
  const rects = [...Object.values(plan.rooms), ...plan.doors.map((d) => passageOf(plan, d))];
  const edge = (x, z) => {
    let e = 1e9;
    for (const r of rects) {
      const dx = Math.max(r[0] - x, x - r[2]), dz = Math.max(r[1] - z, z - r[3]);
      const d = dx > 0 || dz > 0 ? Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) : Math.max(dx, dz);
      if (d < e) e = d;
    }
    return e;
  };
  bake.occlude((x, z) => { const e = edge(x, z); return e > 0 ? 0.6 : 0.62 + 0.38 * smooth(0, 1.8, -e); });

  // floor painting canvas in world metres
  const ppm = Q < 0.6 ? 14 : 24, cv = document.createElement('canvas');
  cv.width = Math.round((box[2] - box[0]) * ppm); cv.height = Math.round((box[3] - box[1]) * ppm);
  const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(ppm, 0, 0, ppm, -box[0] * ppm, -box[1] * ppm);

  const group = new THREE.Group(); group.name = 'manor-' + fl;
  const beams = [], anims = [], movers = [], pending = [];
  let cur = NONE;

  const R = {
    A, D, fl, plan, rects, K, S, T, G, DK, O, FL, flora, atlas, motes, bake, g, group, beams, edge, R: rng(seed * 7 + 1), H: o.H || 4, o,
    rnd: (a = 0, c = 1) => a + (c - a) * R.R(),
    pick: (l) => l[Math.floor(R.R() * l.length)],
    world: (x, y, z) => K.world(x, y, z).toArray(),
    at(x, y, z, ry, fn, rx = 0, rz = 0, s = 1) { for (const k of kits) k.push(x, y, z, ry, rx, rz, s); fn(); for (const k of kits) k.pop(); },
    tag(c = NONE) { cur = c; for (const k of [K, S, T, G]) k.tag(c); flora.tag(c); },
    get cut() { return cur; },

    /** Work on a wall of the current room. `w` is the world coordinate along that wall. */
    wall(side, w, fn, off = 0, mode = 2) {
      const f = sideFrame(plan.rooms[R.room], side), lx = f.at(w);
      const c = Math.cos(f.ry), s = Math.sin(f.ry), x = f.x + lx * c, z = f.z - lx * s;
      const prev = cur;
      R.tag(mode ? [x, z, f.nx * mode, f.nz * mode] : NONE);
      R.at(x + f.nx * off, 0, z + f.nz * off, f.ry, fn);
      R.tag(prev);
    },
    /** Solid furniture backed against a wall. Tall pieces are cut away with the wall. */
    against(side, w, width, depth, fn, opt = {}) {
      const f = sideFrame(plan.rooms[R.room], side), lx = f.at(w), c = Math.cos(f.ry), s = Math.sin(f.ry);
      const off = depth / 2 + (opt.gap ?? 0.05), x = f.x + lx * c + f.nx * off, z = f.z - lx * s + f.nz * off;
      const prev = cur;
      if (opt.tall !== false) R.tag([x - f.nx * off, z - f.nz * off, f.nx * 2, f.nz * 2]);
      R.put(x, z, f.ry + (opt.turn || 0), width, depth, fn, opt);
      R.tag(prev);
    },
    put(x, z, ry, w, d, fn, opt = {}) {
      const i0 = K.n;
      R.at(x, opt.y || 0, z, ry, fn, opt.rx || 0, opt.rz || 0, opt.s || 1);
      if (opt.age !== 0) K.weather(i0, opt.age ?? o.age ?? 0.25, opt.soot ?? o.soot ?? 0.3);
      if (opt.solid !== false) {
        A.rect(x, z, w / 2, d / 2, ry);
        // close slivers between furniture and the wall behind it
        if (opt.fill !== false) R.fillGap(x, z, w / 2, d / 2, ry);
      }
      if (opt.blob !== 0) bake.shade(x, z, w / 2, d / 2, ry, opt.blob ?? 0.4);
    },
    round(x, z, r, fn, opt = {}) {
      const i0 = K.n;
      R.at(x, opt.y || 0, z, opt.ry || 0, fn, 0, 0, opt.s || 1);
      if (opt.age !== 0) K.weather(i0, opt.age ?? o.age ?? 0.25, opt.soot ?? o.soot ?? 0.3);
      if (opt.solid !== false) A.circ(x, z, r);
      bake.shade(x, z, r * 0.75, r * 0.75, 0, opt.blob ?? 0.4);
    },
    fillGap(x, z, hw, hd, ry) {
      const r = plan.rooms[R.room]; if (!r) return;
      const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), ex = hw * c + hd * s, ez = hw * s + hd * c;
      const gaps = [[x - ex - r[0], -1, 0], [r[2] - x - ex, 1, 0], [z - ez - r[1], 0, -1], [r[3] - z - ez, 0, 1]];
      for (const [gp, dx, dz] of gaps) if (gp > 0.3 && gp < 1.3) {
        if (dx) A.rect(x + dx * (ex + gp / 2), z, gp / 2 + 0.05, ez * 0.9);
        else A.rect(x, z + dz * (ez + gp / 2), ex * 0.9, gp / 2 + 0.05);
      }
    },
    /** Mark a free-standing tall prop so it is cut when it hides the player. */
    tall(x, z, fn, hero) { const prev = cur; R.tag([x, z, 0, hero ? 4 : 3]); fn(); R.tag(prev); },

    // ---- light ----
    light(x, z, col, power = 1, r = 6, through) { const p = K.world(x, 0, z); bake.light(p.x, p.z, col, power, r, through); },
    lamp(x, y, z, col, r = 3, k = 0.5) { R.light(x, z, col, k * 1.6, r * 1.5); },
    glow(x, y, z, col = 0xffb060, size = 0.8, k = 0.35, flick = 0.05, grp = 0) { motes.add(0, R.world(x, y, z), col, size, { k, a: flick, grp, cut: cur }); },
    sprite(kind, x, y, z, col, size, opt = {}) { motes.add(kind === 3 ? 0 : kind === 7 ? 2 : kind === 1 ? 5 : kind === 2 ? 4 : 3, R.world(x, y, z), col, size, { ...opt, cut: cur }); },
    many(kind, n, x, y, z, col, size, opt = {}) { motes.many(kind === 2 ? 4 : kind === 1 ? 5 : 3, n, R.world(x, y, z), col, size, { ...opt, cut: cur }); },
    fx(kind, n, x, y, z, col, size, opt = {}) { motes.many(kind, n, R.world(x, y, z), col, size, { ...opt, cut: cur }); },
    /** Dusty sunlight through a hole in the roof, landing at (x, z). */
    shaft(x, z, r = 2, k = 1, col = o.shaftCol || 0xffc888) {
      const d = bake.dir, h = 9;
      bake.pool(x, z, r, Math.min(1, k));
      bake.light(x, z, col, 0.35 * k, r * 3);
      beams.push({ a: [x + (d.x / d.y) * h, h, z + (d.z / d.y) * h], b: [x, -0.3, z], r0: r * 0.8, r1: r, col, k: (o.shaftK || 0.16) * k });
      for (let i = 0, n = cnt(26 * r * 0.6); i < n; i++) {
        const y = R.rnd(0.4, 5), a = R.R() * TAU, q = Math.sqrt(R.R()) * r * 0.85;
        motes.add(1, [x + (d.x / d.y) * y + Math.cos(a) * q, y, z + (d.z / d.y) * y + Math.sin(a) * q], col, R.rnd(0.025, 0.05), { k: 1.6 });
      }
    },
    beam(a, bb, r0, r1, col, k = 0.15) { beams.push({ a: R.world(...a), b: R.world(...bb), r0, r1, col, k }); },

    // ---- painted surfaces ----
    screen(x, y, z, w, h, mode, col) { screens.add(K.M, x, y, z, w, h, mode, col); },
    tile(key, aspect, paint, px = 256) { return atlas.tile(key, aspect, paint, Math.round(px * pxk)); },
    art(key, paint, x, y, z, w, h, opt = {}) {
      const r = R.tile(key, w / h, paint, opt.px ?? 256), k = opt.k ?? 1;
      T.mat(opt.tint ?? [k, k, k], 'plain', opt.mode ?? (opt.glow ? 1 : 0)); T.phase = 0;
      if (opt.round) {
        const [u0, v0, u1, v1] = r, c = T.rawUV(T.v(x, y, z, 0, 0, 1), (u0 + u1) / 2, (v0 + v1) / 2), n = 32, ids2 = [];
        for (let i = 0; i <= n; i++) { const a = (i / n) * TAU, s = Math.sin(a), q = Math.cos(a); ids2.push(T.rawUV(T.v(x + q * w / 2, y + s * h / 2, z, 0, 0, 1), (u0 + u1) / 2 + (q * (u1 - u0)) / 2, (v0 + v1) / 2 + (s * (v1 - v0)) / 2)); }
        for (let i = 0; i < n; i++) T.otri(c, ids2[i], ids2[i + 1]);
        return;
      }
      T.quadUV(r, x, y, z, w, h);
    },
    artPoly(key, paint, pts, z, aspect, opt = {}) {
      const r = R.tile(key, aspect, paint, opt.px ?? 256), k = opt.k ?? 1;
      T.mat([k, k, k], 'plain', opt.mode ?? 0); T.polyUV(r, pts, z);
    },
    flat(key, paint, x, y, z, w, d, opt) { R.at(x, y, z, opt?.ry || 0, () => R.art(key, paint, 0, 0, 0, w, d, opt), -HP); },
    cloth(key, paint, aspect, nu, nv, f, opt = {}) {
      const [u0, v0, u1, v1] = R.tile(key, aspect, paint, opt.px ?? 256), k = opt.k ?? 1;
      T.mat([k, k, k], 'plain', opt.mode ?? 0); T.uo = T.vo = 0; T.us = 1;
      const i0 = T.n; T.swayFn = opt.sway || null; T.grid(nu, nv, f, { su: 1, sv: 1 }); T.swayFn = null;
      for (let i = i0; i < T.n; i++) T.rawUV(i, u0 + T.T[i * 2] * (u1 - u0), v0 + T.T[i * 2 + 1] * (v1 - v0));
    },
    /** Torn, scorched carpet. */
    rug(key, paint, x, z, w, d, wear = 0.5, opt = {}) {
      const [u0, v0, u1, v1] = R.tile(key, w / d, paint, opt.px ?? 384), k = opt.k ?? 0.9, y = opt.y ?? 0.02;
      T.push(x, y, z, opt.ry || 0); T.mat([k, k, k], 'plain', 3);
      const uv = [[0, 0], [1, 0], [1, 1], [0, 1]];
      let ids2;
      if (opt.round) {
        const mk = (u, v) => { const i = T.rawUV(T.v((u - 0.5) * w, 0, (0.5 - v) * d, 0, 1, 0), u0 + u * (u1 - u0), v0 + v * (v1 - v0)); T.S.set([-1.5, 0.5, 3, wear], i * 4); return i; };
        const c = mk(0.5, 0.5), n = 40, ring = [];
        for (let i = 0; i <= n; i++) ring.push(mk(0.5 + Math.cos((i / n) * TAU) * 0.5, 0.5 + Math.sin((i / n) * TAU) * 0.5));
        for (let i = 0; i < n; i++) T.otri(c, ring[i], ring[i + 1]);
      } else {
        ids2 = uv.map(([u, v]) => { const i = T.rawUV(T.v((u - 0.5) * w, 0, (0.5 - v) * d, 0, 1, 0), u0 + u * (u1 - u0), v0 + v * (v1 - v0)); T.S.set([-1 - u, v, 3, wear], i * 4); return i; });
        T.quad(...ids2);
      }
      T.pop();
    },
    /** A patch of floor with its own pattern. */
    floor(x0, z0, x1, z1, style, wear = 0.5, y = 0) {
      FL.fx = style; FL.phase = wear; FL.c = [1, 1, 1];
      for (const i of FL.flat(x0, z0, x1, z1, y)) FL.rawUV(i, (FL.P[i * 3] - box[0]) / (box[2] - box[0]), 1 - (FL.P[i * 3 + 2] - box[1]) / (box[3] - box[1]));
    },
    /** Cozy movers are baked in place; pass live to animate one. */
    mover(x, y, z, build, fn, live) {
      if (!live) { K.push(x, y, z); build(K); K.pop(); return null; }
      const k = new MKit(seed + 40 + movers.length); build(k);
      const piv = new THREE.Group(); K.M.decompose(piv.position, piv.quaternion, piv.scale);
      const m = new THREE.Mesh(k.geometry()); m.position.set(x, y, z); m.receiveShadow = true; piv.add(m); group.add(piv); movers.push(m);
      if (fn) anims.push((dt, t) => fn(m, t, dt));
      return m;
    },
    anim: (f) => anims.push(f),
    later: (f) => pending.push(f),

    finish() {
      const u = (R.u = manorUniforms(bake, o.light));
      const mat = (R.mat = surfaceMat(u));
      const add = (geo, m, cast, order = 0) => { const me = new THREE.Mesh(geo, m); me.castShadow = cast; me.receiveShadow = true; me.renderOrder = order; me.matrixAutoUpdate = false; group.add(me); return me; };
      const split = (kit, m, cast, size) => { if (!kit.n) return; const geo = kit.geometry(); for (const c of size ? chunk(geo, size) : [geo]) add(c, m, cast); kit.release(); };
      add(FL.geometry(), floorMat(u, canvasTexture(cv)), false);
      split(K, mat, true, 24);
      split(S, mat, false, 0);
      split(O, mat, false, 0);
      if (DK.n) { const me = add(DK.geometry(), mat, true); me.customDepthMaterial = doorDepth(u); me.frustumCulled = false; }
      for (const m of movers) m.material = mat;
      if (T.n) add(T.geometry(), artMat(u, atlas.texture()), false);
      const fg = flora.build();
      if (fg) { const lm = leafMat(u, o.leaf ?? 1); add(fg, lm, false); }
      if (G.n) add(G.geometry(), glassMat(u), false, 5).receiveShadow = false;
      const sc = screens.build(u);
      if (sc) group.add(sc);
      const sh = shafts(u, beams); if (sh) group.add(sh);
      const mo = motes.build(u); if (mo) group.add(mo);
      for (const f of pending) f(u, mat);
      ctx.part({ object: group, update: (dt, t, cam) => { for (const f of anims) f(dt, t || 0, cam); } });
      return u;
    },
  };
  return R;
}
