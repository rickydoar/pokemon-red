import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../core.js';
import { n3, f3, smin } from '../../../hd/cave/geo.js';
import { shapeSet } from '../../geo.js';

// Distance fields and the sculpted height field of one cave.

export class Grid {
  constructor(x0, z0, W, H, s, fill = 0) { Object.assign(this, { x0, z0, W, H, s }); this.a = new Float32Array(W * H); if (fill) this.a.fill(fill); }
  like(fill = 0) { return new Grid(this.x0, this.z0, this.W, this.H, this.s, fill); }
  at(x, z) {
    let fx = (x - this.x0) / this.s, fz = (z - this.z0) / this.s;
    fx = fx < 0 ? 0 : fx > this.W - 1.001 ? this.W - 1.001 : fx; fz = fz < 0 ? 0 : fz > this.H - 1.001 ? this.H - 1.001 : fz;
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * this.W + i, a = this.a;
    const t = a[k] + (a[k + 1] - a[k]) * u, b = a[k + this.W] + (a[k + this.W + 1] - a[k + this.W]) * u;
    return t + (b - t) * v;
  }
  idx(x, z) { return clamp(Math.round((z - this.z0) / this.s), 0, this.H - 1) * this.W + clamp(Math.round((x - this.x0) / this.s), 0, this.W - 1); }
  near(x, z) { return this.a[this.idx(x, z)]; }
  grad(x, z, e = this.s * 1.2) {
    const gx = this.at(x + e, z) - this.at(x - e, z), gz = this.at(x, z + e) - this.at(x, z - e), l = Math.hypot(gx, gz);
    return l < 1e-6 ? [0, 0] : [gx / l, gz / l];
  }
  /** Calls fn(k, x, z) for every sample inside a rectangle. */
  each(x0, z0, x1, z1, fn) {
    const i0 = Math.max(0, Math.floor((x0 - this.x0) / this.s)), i1 = Math.min(this.W - 1, Math.ceil((x1 - this.x0) / this.s));
    const j0 = Math.max(0, Math.floor((z0 - this.z0) / this.s)), j1 = Math.min(this.H - 1, Math.ceil((z1 - this.z0) / this.s));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(j * this.W + i, this.x0 + i * this.s, this.z0 + j * this.s);
  }
  blur(r = 1, passes = 1) {
    const { W, H, a } = this, t = new Float32Array(W * H), n = 1 / (2 * r + 1);
    for (let p = 0; p < passes; p++) {
      for (let j = 0; j < H; j++) {
        const o = j * W; let s = 0;
        for (let k = -r; k <= r; k++) s += a[o + clamp(k, 0, W - 1)];
        for (let i = 0; i < W; i++) { t[o + i] = s * n; s += a[o + Math.min(W - 1, i + r + 1)] - a[o + Math.max(0, i - r)]; }
      }
      for (let i = 0; i < W; i++) {
        let s = 0;
        for (let k = -r; k <= r; k++) s += t[clamp(k, 0, H - 1) * W + i];
        for (let j = 0; j < H; j++) { a[j * W + i] = s * n; s += t[Math.min(H - 1, j + r + 1) * W + i] - t[Math.max(0, j - r) * W + i]; }
      }
    }
    return this;
  }
}

/** Rasterizes a shape set from geo.js, shape by shape. */
export function raster(G, set, reach) {
  const a = G.a; a.fill(reach);
  if (!set || set.empty) return G;
  for (const s of set.shapes) {
    const b = s.box;
    if (s.cut) { G.each(b[0] - reach, b[1] - reach, b[2] + reach, b[3] + reach, (k, x, z) => { if (a[k] < reach) { const d = -s.d(x, z, reach); if (d > a[k]) a[k] = Math.min(reach, d); } }); continue; }
    if (s.segs) {
      for (const g of s.segs) G.each(g.x0 - reach, g.z0 - reach, g.x1 + reach, g.z1 + reach, (k, x, z) => {
        const u = clamp(((x - g.ax) * g.dx + (z - g.az) * g.dz) / g.l2, 0, 1), ex = x - g.ax - g.dx * u, ez = z - g.az - g.dz * u;
        const d = Math.sqrt(ex * ex + ez * ez) - (g.aw + g.dw * u); if (d < a[k]) a[k] = d;
      });
    } else G.each(b[0] - reach, b[1] - reach, b[2] + reach, b[3] + reach, (k, x, z) => { const d = s.d(x, z, reach); if (d < a[k]) a[k] = d; });
  }
  return G;
}

/** Chamfer distance (metres) from seed cells, carrying a value along. */
function spread(G, seed, val) {
  const { W, H, s } = G, D = new Float32Array(W * H).fill(1e9), V = Float32Array.from(val), dg = s * 1.4142;
  for (let k = 0; k < W * H; k++) if (seed(k)) D[k] = 0;
  const tryk = (k, q, c) => { if (D[q] + c < D[k]) { D[k] = D[q] + c; V[k] = V[q]; } };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = j * W + i;
    if (i > 0) tryk(k, k - 1, s);
    if (j > 0) { tryk(k, k - W, s); if (i > 0) tryk(k, k - W - 1, dg); if (i < W - 1) tryk(k, k - W + 1, dg); }
  }
  for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) {
    const k = j * W + i;
    if (i < W - 1) tryk(k, k + 1, s);
    if (j < H - 1) { tryk(k, k + W, s); if (i < W - 1) tryk(k, k + W + 1, dg); if (i > 0) tryk(k, k + W - 1, dg); }
  }
  return { D, V };
}

/** Separable max filter. */
function maxFilter(G, src, r) {
  const { W, H } = G, t = new Float32Array(W * H), o = new Float32Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let m = -1e9; for (let k = Math.max(0, i - r); k <= Math.min(W - 1, i + r); k++) m = Math.max(m, src[j * W + k]); t[j * W + i] = m; }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let m = -1e9; for (let k = Math.max(0, j - r); k <= Math.min(H - 1, j + r); k++) m = Math.max(m, t[k * W + i]); o[j * W + i] = m; }
  return o;
}

const hash2 = (i, j, s = 0) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// Voronoi: returns [edge distance, random a, random b, dx, dz] in cell units.
const VO = [0, 0, 0, 0, 0];
export function voro(x, z, seed = 0) {
  const gi = Math.floor(x), gj = Math.floor(z);
  let d1 = 9, d2 = 9, bi = 0, bj = 0, ax = 0, az = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const ci = gi + i, cj = gj + j, dx = x - (ci + 0.15 + 0.7 * hash2(ci, cj, seed)), dz = z - (cj + 0.15 + 0.7 * hash2(ci, cj, seed + 7)), d = dx * dx + dz * dz;
    if (d < d1) { d2 = d1; d1 = d; bi = ci; bj = cj; ax = dx; az = dz; } else if (d < d2) d2 = d;
  }
  VO[0] = (Math.sqrt(d2) - Math.sqrt(d1)) * 0.5; VO[1] = hash2(bi, bj, seed + 13); VO[2] = hash2(bi, bj, seed + 29); VO[3] = ax; VO[4] = az;
  return VO;
}

const asShape = (q) => (Array.isArray(q) ? { disc: q } : q);
/** Shape set from a loose list of [x, z, r] or geo.js shapes; null when there is nothing usable. */
export function looseSet(list) {
  const ok = (Array.isArray(list) ? list : []).filter((q) => q && (Array.isArray(q) ? q.length >= 3 : q.path?.length || q.disc || q.oval || q.rect));
  return ok.length ? shapeSet(ok.map(asShape), 24) : null;
}
const boxOf = (set) => (set && !set.empty && set.box[0] < set.box[2] ? set.box : null);

/**
 * mode: 'high' (orbiting camera), 'room' (fixed south camera), 'low' (roofed cavern).
 */
export class CaveField {
  constructor(A, D, L, { mode, seed, q }) {
    Object.assign(this, { A, D, L, mode, q });
    this.ox = (seed % 211) * 1.37; this.oz = (seed % 97) * 2.11;
    const b = [...(D.box || D.walk.box)];
    if (!(b[0] < b[2])) b.splice(0, 4, -5, -5, 5, 5);
    this.extraList = Array.isArray(L.opt('open')) ? [...L.opt('open')] : [];
    this.poolList = Array.isArray(L.opt('pools')) ? [...L.opt('pools')] : [];
    this.extra = looseSet(this.extraList); this.pools = looseSet(this.poolList);
    for (const set of [D.waterSet, D.surfSet, D.deckSet, this.extra, this.pools]) {
      const w = boxOf(set); if (!w) continue;
      // decorative water far outside is clipped to a sane reach
      b[0] = Math.min(b[0], Math.max(w[0], b[0] - 30)); b[1] = Math.min(b[1], Math.max(w[1], b[1] - 30));
      b[2] = Math.max(b[2], Math.min(w[2], b[2] + 30)); b[3] = Math.max(b[3], Math.min(w[3], b[3] + 30));
    }
    this.inner = b;
    const M = mode === 'low' ? 10 : 16, span = Math.max(b[2] - b[0], b[3] - b[1]) + 2 * M, area = (b[2] - b[0] + 2 * M) * (b[3] - b[1] + 2 * M);
    const s = Math.max(mode === 'room' ? 0.35 : 0.45, Math.sqrt(area / (110000 * clamp(q, 0.5, 1.2))), span / 600);
    const B = 8, W = Math.ceil((b[2] - b[0] + 2 * M) / s / B) * B + 1, H = Math.ceil((b[3] - b[1] + 2 * M) / s / B) * B + 1;
    this.M = M; this.B = B; this.s = s;
    const G = (this.G = new Grid(b[0] - M, b[1] - M, W, H, s));
    this.box = [G.x0, G.z0, G.x0 + (W - 1) * s, G.z0 + (H - 1) * s];
    this.reach = 24;
    this.carves = [];
    this.fields();
  }

  fields() {
    const { G, D, reach } = this, N = G.W * G.H;
    const walk = (this.walk = raster(G.like(), D.walk, reach));
    const hasW = !!boxOf(D.waterSet) || !!boxOf(this.pools), hasS = !!boxOf(D.surfSet), hasD = !!boxOf(D.deckSet);
    const wet = (this.wet = G.like(reach)), open = (this.open = G.like());
    open.a.set(walk.a);
    this.hasWater = hasW || hasS;
    if (this.hasWater) {
      if (hasW) raster(wet, D.waterSet, reach);
      // decorative pools stay off the walkable floor
      if (this.pools) { const q = this.inside(raster(G.like(), this.pools, reach)); for (let k = 0; k < N; k++) { const v = Math.max(q.a[k], 0.3 - walk.a[k]); if (v < wet.a[k]) wet.a[k] = v; } }
      const surf = (this.surf = hasS ? raster(G.like(), D.surfSet, reach) : null);
      for (let k = 0; k < N; k++) {
        if (surf) { const v = Math.max(surf.a[k], -walk.a[k] - 0.2); if (v < wet.a[k]) wet.a[k] = v; }
        if (wet.a[k] < open.a[k]) open.a[k] = wet.a[k];
      }
    }
    if (this.extra) { const x = this.inside(raster(G.like(), this.extra, reach)); for (let k = 0; k < N; k++) if (x.a[k] < open.a[k]) open.a[k] = x.a[k]; }
    this.deck = hasD ? raster(G.like(), D.deckSet, 6) : null;
    if (hasD) for (let k = 0; k < N; k++) if (this.deck.a[k] < open.a[k]) open.a[k] = this.deck.a[k];

    // floor height, carried outward under the rock
    const base = (this.base = G.like());
    this.flat = !D.floorY;
    let lo = 0, hi = 0;
    if (!this.flat) {
      lo = 1e9; hi = -1e9;
      const g = this.A.ground || D.floorY, val = new Float32Array(N);
      for (let j = 0; j < G.H; j++) for (let i = 0; i < G.W; i++) {
        const k = j * G.W + i; if (open.a[k] > G.s) continue;
        let y = +g(G.x0 + i * G.s, G.z0 + j * G.s); if (!Number.isFinite(y)) y = 0;
        val[k] = y; if (open.a[k] < 0) { if (y < lo) lo = y; if (y > hi) hi = y; }
      }
      if (lo > hi) lo = hi = 0;
      const { V } = spread(G, (k) => open.a[k] <= G.s, val);
      base.a.set(V);
      const soft = G.like(); soft.a.set(V); soft.blur(Math.max(1, Math.round(2 / G.s)), 2);
      for (let k = 0; k < N; k++) if (open.a[k] > 0) base.a[k] = lerp(V[k], soft.a[k], smooth(0, 3, open.a[k]));
    }
    this.lo = lo; this.hi = hi;

    // water level per body
    this.level = G.like(-0.18);
    const fixed = this.L.opt('waterY');
    if (this.hasWater) {
      const drop = this.L.opt('waterDrop') ?? 0.18;
      if (fixed !== undefined) this.level.a.fill(fixed);
      else if (!this.flat) this.levels(drop);
      else this.level.a.fill(-drop);
    }

    this.measure();
  }

  /** Keeps a rim of rock around extra openings near the border of the grid. */
  inside(g) {
    const [x0, z0, x1, z1] = this.box, m = 6;
    g.each(x0, z0, x1, z1, (k, x, z) => { const d = m - Math.min(x - x0, z - z0, x1 - x, z1 - z); if (d > g.a[k]) g.a[k] = d; });
    return g;
  }

  /** Opens more ground, or floods it, beyond the walkable floor. Call sculpt() afterwards. */
  openUp(shapes, water = false) {
    if (water) { this.poolList.push(...shapes); this.pools = looseSet(this.poolList); }
    else { this.extraList.push(...shapes); this.extra = looseSet(this.extraList); }
    this.fields();
  }

  measure() {
    const { G, open } = this, N = G.W * G.H;
    // half thickness of the rock between corridors, and half width of the corridors
    const r = Math.max(2, Math.round(3.2 / G.s));
    this.thick = G.like(); this.thick.a.set(maxFilter(G, open.a, r)); this.thick.blur(Math.max(1, r >> 1), 1);
    const inv = new Float32Array(N); for (let k = 0; k < N; k++) inv[k] = -open.a[k];
    const r2 = Math.max(2, Math.round(5 / G.s));
    this.wide = G.like(); this.wide.a.set(maxFilter(G, inv, r2)); this.wide.blur(Math.max(1, r2 >> 1), 2);
    const r3 = Math.max(2, Math.round(7 / G.s));
    this.mass = G.like(); this.mass.a.set(maxFilter(G, open.a, r3)); this.mass.blur(Math.max(1, r3 >> 1), 2);
    this.islands();
  }

  /** Free-standing lumps of rock surrounded by floor. */
  islands() {
    const { G, open } = this, { W, H, s } = G, N = W * H, seen = new Uint8Array(N), o = open.a;
    this.pillars = []; this.isle = new Uint8Array(N);
    for (let k0 = 0; k0 < N; k0++) {
      if (seen[k0] || o[k0] <= 0) continue;
      const cells = [k0]; seen[k0] = 1; let edge = false, best = k0;
      for (let n = 0; n < cells.length; n++) {
        const k = cells[n], i = k % W, j = (k / W) | 0;
        if (o[k] > o[best]) best = k;
        if (i === 0 || j === 0 || i === W - 1 || j === H - 1) { edge = true; }
        for (const q of [i > 0 ? k - 1 : -1, i < W - 1 ? k + 1 : -1, k - W, k + W]) if (q >= 0 && q < N && !seen[q] && o[q] > 0) { seen[q] = 1; cells.push(q); }
      }
      if (edge) continue;
      const area = cells.length * s * s, r = o[best] + s * 0.5;
      if (r < 3.2 && area < r * r * 6) {
        for (const k of cells) this.isle[k] = 1;
        this.pillars.push({ x: G.x0 + (best % W) * s, z: G.z0 + ((best / W) | 0) * s, r });
      }
    }
  }

  levels(drop) {
    const { G, wet, base, level } = this, { W, H } = G, N = W * H, seen = new Uint8Array(N), val = new Float32Array(N), stack = [];
    for (let k0 = 0; k0 < N; k0++) {
      if (seen[k0] || wet.a[k0] >= 0) continue;
      const cells = [k0]; seen[k0] = 1; stack.push(k0);
      while (stack.length) {
        const k = stack.pop(), i = k % W;
        for (const q of [i > 0 ? k - 1 : -1, i < W - 1 ? k + 1 : -1, k - W, k + W]) if (q >= 0 && q < N && !seen[q] && wet.a[q] < 0) { seen[q] = 1; stack.push(q); cells.push(q); }
      }
      const ys = cells.map((k) => base.a[k]).sort((a, b) => a - b), y = ys[ys.length >> 1] - drop;
      for (const k of cells) val[k] = y;
    }
    level.a.set(spread(G, (k) => seen[k], val).V);
  }

  /** Reshapes rock near (x, z). fn(x, z, crown, wall) -> [weight, floor offset, wall?, crown?] or null. */
  carve(x, z, r, fn) { this.carves.push({ x, z, r, fn }); }

  /** Builds the fields the rock is sculpted from. */
  sculpt() {
    const { G, L, mode, open, wet, thick, wide, base, level } = this, { W, H, s } = G, N = W * H;
    const wall = (this.wall = G.like()), crown = (this.crown = G.like()), fl = (this.fl = G.like()), amp = (this.amp = G.like());
    const H0 = mode === 'low' ? Math.max(L.height * 2.2, 10) : L.height, rough = L.rough, soft = L.soft, ox = this.ox, oz = this.oz;
    this.H0 = H0;
    const chunky = (1 - soft * 0.75) * rough;
    this.chunky = chunky;
    // walls close in around obstacles that seal a passage
    const pinch = (this.D.blocks || []).filter((b) => b && Number.isFinite(b.x) && wide.at(b.x, b.z) < 5).map((b) => [b.x, b.z, Math.max(b.r || 1.6, b.box ? Math.max(b.box[0], b.box[1]) : 0) + 1]);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i, x = G.x0 + i * s, z = G.z0 + j * s, e = open.a[k], T = Math.max(thick.a[k], e);
      const X = x + ox, Z = z + oz;
      if (e < -8) { wall.a[k] = e - 1; crown.a[k] = H0; amp.a[k] = 1; continue; }
      const room = smooth(0.6, 3.4, T);
      const big = f3(X * 0.07, 3.1, Z * 0.07), mid = n3(X * 0.19, 7.7, Z * 0.19);
      // setback of the cliff foot from the walkable edge, with the odd alcove
      let back = 0.3 + (0.45 + 1.8 * smooth(0.48, 0.72, big) + 0.6 * mid) * room * (mode === 'low' ? 1.6 : 1);
      if (this.hasWater && wet.a[k] < this.walk.a[k]) back *= 0.4;
      let tight = 0;
      for (const [bx, bz, br] of pinch) { const d = Math.hypot(x - bx, z - bz); if (d < br + 4) tight = Math.max(tight, 1 - smooth(br, br + 4, d)); }
      back *= 1 - tight;
      back = Math.min(back, Math.max(0.0, (T - 0.5) * 0.4));
      wall.a[k] = e - back;
      amp.a[k] = room * (1 - tight * 0.8);
      const width = clamp(wide.a[k], 1.5, 14);
      let c = H0 * (0.7 + 0.6 * f3(X * 0.05, 11.3, Z * 0.05)) * lerp(0.85, 1.15, smooth(2, 10, width));
      c *= lerp(0.6, 1, smooth(0.4, 2.8, T));
      if (e > 0) {
        const w = e - back;
        // broad masses and tilted slabs on the crown
        const v = voro(X / 5.5 + mid * 0.25, Z / 5.5, 41);
        const slab = ((v[1] - 0.5) * 1.6 + (v[3] * (v[2] - 0.5) + v[4] * (v[1] - 0.5)) * 1.4 - (1 - smooth(0, 0.1, v[0])) * 0.5) * chunky;
        c += slab * smooth(-0.5, 2, w) * room + (f3(X * 0.13, 5.5, Z * 0.13) - 0.5) * 2.6 * rough;
        if (mode !== 'low') c += smooth(3, 7, w + (mid - 0.5) * 3) * H0 * 0.3 * big + smooth(7, 16, e) * 2;
        fl.a[k] = smooth(0, 2.2, e) * (0.1 + 0.4 * mid) * room;
      }
      // rock squeezed between close corridors stays lower so the plan reads from above
      if (mode === 'high') c *= lerp(0.62, 1, smooth(3, 8, this.mass.a[k]));
      if (this.isle[k]) { wall.a[k] = -1; c = 0.5; }
      crown.a[k] = this.isle[k] ? 0.5 : Math.max(1.2, c);
    }
    crown.blur(1, 1);
    if (mode === 'room') this.lowerSouth();
    this.carved = G.like();
    for (const c of this.carves) G.each(c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r, (k, x, z) => {
      const r = c.fn(x, z, crown.a[k], wall.a[k]); if (!r) return;
      fl.a[k] = lerp(fl.a[k], r[1], r[0]);
      if (r[2] !== undefined) wall.a[k] = Math.min(wall.a[k], r[2]);
      if (r[3] !== undefined) crown.a[k] = r[3];
      if (r[4] !== undefined) amp.a[k] = Math.min(amp.a[k], r[4]);
      this.carved.a[k] = Math.max(this.carved.a[k], r[0]);
    });

    // ground under and in front of the rock
    const gnd = (this.gnd = G.like()), rel = (this.rel = G.like()), surf = (this.surfY = G.like()), top = (this.top = G.like());
    const depth = L.opt('waterDepth') ?? 2.0;
    for (let k = 0; k < N; k++) {
      let y = base.a[k] + fl.a[k];
      if (this.hasWater) {
        const wd = wet.a[k], lv = level.a[k];
        if (wd < 1.6) {
          const bed = wd < 0 ? lv - 0.06 - depth * smooth(0, -5, wd) - 0.25 * smooth(0, -1, wd) : lerp(lv - 0.04, Math.max(y, lv + 0.12), smooth(0, 1.1, wd));
          y = lerp(bed, Math.max(y, lv + 0.1), smooth(1.0, 1.6, wd));
          if (wd < 0) y = bed;
        }
      }
      gnd.a[k] = y;
      const w = wall.a[k], rise = smooth(-0.2, 0.6 + amp.a[k] * 0.9, w);
      rel.a[k] = Math.max(fl.a[k], crown.a[k] * rise);
      surf.a[k] = rise > 0 ? Math.max(y, lerp(y, base.a[k] + crown.a[k], rise)) : y;
    }
    top.a.set(maxFilter(G, rel.a, Math.max(1, Math.round(1.5 / s)))); top.blur(Math.max(1, Math.round(1.2 / s)), 1);
    for (let k = 0; k < N; k++) top.a[k] = Math.max(top.a[k], rel.a[k], 1.5);
  }

  /** Signed rock field at a column sample: > 0 inside rock. h is height above the local floor. */
  sdf(x, h, z, w, e, c, a) {
    const L = this.L, X = x + this.ox, Z = z + this.oz, k = this.chunky, soft = L.soft;
    const t = clamp(h / c, 0, 1.2);
    // the face steps back as it climbs
    let lean = (0.25 + 0.9 * a) * t * t * (1 + soft * 1.8) + 0.25 * a * t;
    if (this.mode === 'low') lean = 0.8 * a * t - smooth(0.55, 1, t) * 1.5 * a;
    const sc = 0.35 + 0.65 * a;
    const big = f3(X * 0.11, h * 0.13, Z * 0.11) - 0.5;
    const rib = 1 - Math.abs(n3(X * 0.32 + 9, h * 0.07, Z * 0.32) * 2 - 1);
    const ly = h / (L.ice ? 3.2 : 2.1) + big * 1.4 + X * 0.03, f = ly - Math.floor(ly);
    const ledge = smooth(0, 0.3, f) * (1 - f) * smooth(0.35, 0.6, n3(X * 0.12 + 3, ly * 0.5, Z * 0.12));
    let disp = (big * 2.6 * L.rough + ((rib - 0.55) * 1.5 + ledge * 0.9 * L.strata) * k) * sc;
    // talus swelling at the foot
    disp += (1 - smooth(0, 1.2, h)) * 0.35 * a;
    let d = w - lean + disp;
    // thin walls keep a solid core; nothing enters the walkable floor at body height
    if (a < 1) d = Math.max(d, w - a * 3);
    const guard = this.mode === 'low' && h > 4 ? e + (h - 4) * 0.8 : e + 0.15;
    d = Math.min(d, guard);
    const capd = c - h + big * 0.8 * a;
    return smin(d, capd, 0.5 + soft * 1.2 + 0.3 * a);
  }

  /** Rooms keep a fixed camera to the south: walls in front of the floor stay low. */
  lowerSouth() {
    const { G, open, crown } = this, { W, H, s } = G, f = G.like();
    const low = this.L.opt('low') ?? 0.8;
    for (let i = 0; i < W; i++) {
      let d = 1e9;
      for (let j = 0; j < H; j++) {
        const k = j * W + i;
        if (open.a[k] < 0) d = 0; else d += s;
        f.a[k] = open.a[k] < 0 ? 0 : 1 - smooth(3, 11, d);
      }
    }
    // widen sideways so corners drop too
    const m = maxFilter(G, f.a, Math.max(1, Math.round(1.2 / s))); f.a.set(m); f.blur(Math.max(1, Math.round(1.5 / s)), 2);
    this.south = f;
    for (let k = 0; k < W * H; k++) if (crown.a[k] > low) crown.a[k] = lerp(crown.a[k], low + (crown.a[k] - low) * 0.1, clamp(f.a[k] * 1.3, 0, 1));
  }

  height(x, z) { return this.surfY.at(x, z); }
  sdfAt(x, y, z) { return this.sdf(x, y - this.base.at(x, z), z, this.wall.at(x, z), this.open.at(x, z), this.crown.at(x, z), this.amp.at(x, z)); }
  /** Distance along (nx,nz) from (x,z) to the rock face at height h above the floor. */
  face(x, z, nx, nz, h) {
    const y = this.base.at(x, z) + h;
    for (let t = -2; t < 5; t += 0.2) if (this.sdfAt(x + nx * t, y, z + nz * t) > 0) return t;
    return null;
  }

  /** Texture read by the cutaway: base, column top, openness. */
  texture() {
    const { G, base, top, open, wall } = this, st = Math.max(1, Math.round(1 / G.s)), W = Math.floor((G.W - 1) / st) + 1, H = Math.floor((G.H - 1) / st) + 1;
    const data = new Uint16Array(W * H * 4), hf = THREE.DataUtils.toHalfFloat;
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * st * G.W + i * st, o = (j * W + i) * 4;
      data[o] = hf(base.a[k]); data[o + 1] = hf(top.a[k]); data[o + 2] = hf(clamp(open.a[k], -20, 24)); data[o + 3] = hf(clamp(wall.a[k], -20, 24));
    }
    const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
    t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
    const sp = G.s * st;
    return { tex: t, xf: new THREE.Vector4(G.x0 - sp / 2, G.z0 - sp / 2, 1 / (W * sp), 1 / (H * sp)) };
  }

  /** Points along the foot of the walls, roughly `gap` metres apart: {x, z, nx, nz} with n pointing into the rock. */
  rim(gap = 1, off = 0) {
    const { G, wall } = this, { W, H, s } = G, out = [], seen = new Set(), st = Math.max(1, Math.floor(gap / s / 2));
    for (let j = 1; j < H - 1; j += st) for (let i = 1; i < W - 1; i += st) {
      const k = j * W + i, w = wall.a[k] - off;
      if (Math.abs(w) > s * st * 0.75) continue;
      let x = G.x0 + i * s, z = G.z0 + j * s;
      const [nx, nz] = wall.grad(x, z, Math.max(0.6, s * 1.5));
      if (!nx && !nz) continue;
      x -= nx * w; z -= nz * w;
      const key = Math.floor(x / gap) + ',' + Math.floor(z / gap);
      if (seen.has(key)) continue; seen.add(key);
      out.push({ x, z, nx, nz });
    }
    return out;
  }

  /** The roomiest far-off spot, seen from `from`. */
  deepest([fx, fz]) {
    const { G, walk } = this; let best = 0, hit = null;
    for (let j = 0; j < G.H; j += 3) for (let i = 0; i < G.W; i += 3) {
      const e = -walk.a[j * G.W + i]; if (e < 2) continue;
      const x = G.x0 + i * G.s, z = G.z0 + j * G.s, sc = e * 3 + Math.hypot(x - fx, z - fz) * 0.5;
      if (sc > best) { best = sc; hit = [x, z]; }
    }
    return hit;
  }

  /** Worn trail joining the portals through the middle of the corridors. */
  trails(points, own = []) {
    const { G, walk, wet } = this, st = Math.max(1, Math.round(1 / G.s)), W = Math.floor((G.W - 1) / st) + 1, H = Math.floor((G.H - 1) / st) + 1, sp = G.s * st;
    const T = (this.trail = new Grid(G.x0, G.z0, W, H, sp, 20));
    const stamp = (x, z, r = 4) => T.each(x - r, z - r, x + r, z + r, (k, px, pz) => { const d = Math.hypot(px - x, pz - z); if (d < T.a[k]) T.a[k] = d; });
    const lines = (only) => {
      for (const sh of this.D.walk.shapes) {
        if (sh.cut || !sh.pts || sh.src.trail?.kind === 'hidden' || sh.src.trail?.path === 0 || (only && !sh.src.trail)) continue;
        for (let i = 0; i < sh.pts.length - 1; i++) {
          const [ax, az] = sh.pts[i], [bx, bz] = sh.pts[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.8));
          for (let q = 0; q <= n; q++) stamp(lerp(ax, bx, q / n), lerp(az, bz, q / n));
        }
      }
    };
    const cost = new Float32Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * st * G.W + i * st, e = walk.a[k];
      cost[j * W + i] = e > -0.3 || wet.a[k] < 0.5 ? 0 : 1 + 6 * (1 - smooth(0.5, 6, -e)) + 1.5 * n3(i * sp * 0.12, 3, j * sp * 0.12);
    }
    const cellOf = ([x, z]) => {
      const ci = clamp(Math.round((x - G.x0) / sp), 0, W - 1), cj = clamp(Math.round((z - G.z0) / sp), 0, H - 1);
      let best = -1, bd = 1e9;
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const a = ci + i, b = cj + j; if (a < 0 || b < 0 || a >= W || b >= H) continue; const d = i * i + j * j; if (cost[b * W + a] && d < bd) { bd = d; best = b * W + a; } }
      return best;
    };
    for (const line of own) for (let i = 0; i < line.length - 1; i++) {
      const [ax, az] = line[i], [bx, bz] = line[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.8));
      for (let q = 0; q <= n; q++) stamp(lerp(ax, bx, q / n), lerp(az, bz, q / n));
    }
    if (own.length) return T;
    const ends = points.map(cellOf).filter((c) => c >= 0);
    if (ends.length > 1) lines(true); else lines(false);
    if (ends.length > 1) {
      const dist = new Float32Array(W * H).fill(1e9), prev = new Int32Array(W * H).fill(-1), heap = [];
      const push = (d, k) => { heap.push([d, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= d) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
      const pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
      dist[ends[0]] = 0; push(0, ends[0]);
      const want = new Set(ends.slice(1)); let left = want.size;
      const nb = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [-1, 1, 1.414], [1, -1, 1.414], [-1, -1, 1.414]];
      while (heap.length && left > 0) {
        const [d, k] = pop(); if (d > dist[k]) continue;
        if (want.has(k)) { want.delete(k); left--; }
        const i = k % W, j = (k / W) | 0;
        for (const [a, b, c] of nb) {
          const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= W || v >= H) continue;
          const q = v * W + u; if (!cost[q]) continue;
          const nd = Math.fround(d + c * cost[q]); if (nd < dist[q]) { dist[q] = nd; prev[q] = k; push(nd, q); }
        }
      }
      for (const e of ends.slice(1)) {
        if (prev[e] < 0) continue;
        const pts = []; for (let k = e; k >= 0; k = prev[k]) pts.push([G.x0 + (k % W) * sp, G.z0 + ((k / W) | 0) * sp]);
        for (let i = 0; i < pts.length; i++) { // smooth the staircase
          let x = 0, z = 0, n = 0; for (let q = Math.max(0, i - 3); q <= Math.min(pts.length - 1, i + 3); q++) { x += pts[q][0]; z += pts[q][1]; n++; }
          stamp(x / n, z / n);
        }
      }
    }
    return T;
  }
}

function paintRange(M, v0, paint) {
  const o = [0, 0, 0, 0, 0, 0, 0];
  for (let i = v0; i < M.n; i++) {
    const a = i * 3;
    paint(M.P[a], M.P[a + 1], M.P[a + 2], M.N[a], M.N[a + 1], M.N[a + 2], o);
    M.C[a] = o[0]; M.C[a + 1] = o[1]; M.C[a + 2] = o[2];
    M.D[i * 4] = o[3]; M.D[i * 4 + 1] = o[4]; M.D[i * 4 + 2] = o[5]; M.D[i * 4 + 3] = o[6];
  }
}

/**
 * Height field over grid G with adaptive blocks. lodOf(k0..) picks 1, 2, 4 or 0 (skip) per block.
 */
export function meshGrid(G, Y, B, M, lodOf, paint, skirt = 0) {
  const { W, H, s } = G, bw = (W - 1) / B, bh = (H - 1) / B, lod = new Uint8Array(bw * bh);
  Y = Float32Array.from(Y);
  for (let bj = 0; bj < bh; bj++) for (let bi = 0; bi < bw; bi++) lod[bj * bw + bi] = lodOf(bi * B, bj * B);
  const map = new Int32Array(W * H).fill(-1), v0 = M.n, i0 = M.ni, white = [1, 1, 1];
  const vert = (i, j) => { const k = j * W + i; if (map[k] < 0) map[k] = M.v(G.x0 + i * s, Y[k], G.z0 + j * s, 0, 1, 0, white); return map[k]; };
  const L = (bi, bj) => (bi < 0 || bj < 0 || bi >= bw || bj >= bh ? 0 : lod[bj * bw + bi]);
  for (let bj = 0; bj < bh; bj++) for (let bi = 0; bi < bw; bi++) {
    const l = lod[bj * bw + bi]; if (!l) continue;
    const a0 = bi * B, b0 = bj * B;
    for (const [n, di, dj, si, sj] of [[L(bi, bj - 1), 1, 0, a0, b0], [L(bi, bj + 1), 1, 0, a0, b0 + B], [L(bi - 1, bj), 0, 1, a0, b0], [L(bi + 1, bj), 0, 1, a0 + B, b0]]) {
      if (n > l) for (let t = 0; t < B; t++) {
        const a = Math.floor(t / n) * n, f = (t - a) / n; if (!f) continue;
        Y[(sj + dj * t) * W + si + di * t] = lerp(Y[(sj + dj * a) * W + si + di * a], Y[(sj + dj * (a + n)) * W + si + di * (a + n)], f);
      }
    }
  }
  for (let bj = 0; bj < bh; bj++) for (let bi = 0; bi < bw; bi++) {
    const l = lod[bj * bw + bi]; if (!l) continue;
    for (let j = bj * B; j < bj * B + B; j += l) for (let i = bi * B; i < bi * B + B; i += l) {
      const a = vert(i, j), b = vert(i + l, j), c = vert(i + l, j + l), d = vert(i, j + l);
      M.tri(a, c, b); M.tri(a, d, c);
    }
  }
  if (skirt) {
    const ring = [];
    for (let i = 0; i < W - 1; i += B) ring.push([i, 0]);
    for (let j = 0; j < H - 1; j += B) ring.push([W - 1, j]);
    for (let i = W - 1; i > 0; i -= B) ring.push([i, H - 1]);
    for (let j = H - 1; j > 0; j -= B) ring.push([0, j]);
    const inner = ring.map(([i, j]) => vert(i, j));
    const outer = ring.map(([i, j]) => M.v(G.x0 + i * s + (i === 0 ? -skirt : i === W - 1 ? skirt : 0), Y[j * W + i] + 2, G.z0 + j * s + (j === 0 ? -skirt : j === H - 1 ? skirt : 0), 0, 1, 0, white));
    for (let q = 0; q < ring.length; q++) { const r = (q + 1) % ring.length; M.quad(inner[q], inner[r], outer[r], outer[q]); }
  }
  M.smooth(v0, i0);
  paintRange(M, v0, paint);
  return v0;
}

/**
 * Sparse surface nets: only the cells near the rock surface of each column are evaluated.
 * Columns are sampled every `s` metres; `band(w)` says which columns take part.
 */
export function meshRock(F, M, s, reach, paint) {
  const [x0, z0, x1, z1] = F.box, nx = Math.floor((x1 - x0) / s) + 1, nz = Math.floor((z1 - z0) / s) + 1, NC = nx * nz;
  const cw = new Float32Array(NC), ce = new Float32Array(NC), cc = new Float32Array(NC), ca = new Float32Array(NC), cb = new Float32Array(NC), cg = new Float32Array(NC);
  const act = new Uint8Array(NC);
  let lo = 1e9, hi = -1e9;
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const q = k * nx + i, x = x0 + i * s, z = z0 + k * s;
    const w = (cw[q] = F.wall.at(x, z)); ce[q] = F.open.at(x, z); cc[q] = F.crown.at(x, z); ca[q] = F.amp.at(x, z); cb[q] = F.base.at(x, z); cg[q] = F.gnd.at(x, z);
    if (w > -3.2 && w < reach) { act[q] = 1; lo = Math.min(lo, cg[q], cb[q]); hi = Math.max(hi, cb[q] + cc[q]); }
  }
  if (lo > hi) return M.n;
  const sy = s, y0 = lo - 1.5 * sy, ny = Math.ceil((hi + 2 - y0) / sy) + 1;
  // per column storage over [ja, jb]
  const ja = new Int32Array(NC), jn = new Int32Array(NC), off = new Int32Array(NC);
  let tot = 0;
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const q = k * nx + i; if (!act[q]) continue;
    let cmin = cc[q] + cb[q], cmax = cmin, wmin = cw[q], gmin = Math.min(cg[q], cb[q]);
    for (let b = -2; b <= 2; b += 2) for (let a = -2; a <= 2; a += 2) {
      const r = clamp(k + b, 0, nz - 1) * nx + clamp(i + a, 0, nx - 1);
      const t = cc[r] + cb[r]; if (t < cmin) cmin = t; if (t > cmax) cmax = t; if (cw[r] < wmin) wmin = cw[r]; gmin = Math.min(gmin, cg[r]);
    }
    const bottom = wmin > 5 ? cmin - 2.5 : gmin - sy;
    const A = clamp(Math.floor((bottom - y0) / sy), 0, ny - 2), Bq = clamp(Math.ceil((cmax + 1.2 - y0) / sy), A + 1, ny - 1);
    ja[q] = A; jn[q] = Bq - A + 1; off[q] = tot; tot += jn[q];
  }
  const V = new Float32Array(tot), cell = new Int32Array(tot).fill(-1);
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
    const q = k * nx + i; if (!act[q]) continue;
    const x = x0 + i * s, z = z0 + k * s, w = cw[q], e = ce[q], c = cc[q], a = ca[q], b = cb[q];
    for (let j = 0; j < jn[q]; j++) {
      const h = y0 + (ja[q] + j) * sy - b;
      V[off[q] + j] = w > 5 ? c - h : F.sdf(x, h, z, w, e, c, a);
    }
  }
  const val = (q, j) => { const r = j - ja[q]; return r < 0 ? 1 : r >= jn[q] ? -1 : V[off[q] + r]; };
  const v0 = M.n, i0 = M.ni, c8 = new Float32Array(8), white = [1, 1, 1];
  const E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];
  for (let k = 0; k < nz - 1; k++) for (let i = 0; i < nx - 1; i++) {
    const q = k * nx + i; if (!act[q] || !act[q + 1] || !act[q + nx] || !act[q + nx + 1]) continue;
    const A = Math.max(ja[q], ja[q + 1], ja[q + nx], ja[q + nx + 1]), Bq = Math.min(ja[q] + jn[q], ja[q + 1] + jn[q + 1], ja[q + nx] + jn[q + nx], ja[q + nx + 1] + jn[q + nx + 1]) - 1;
    for (let j = A; j < Bq; j++) {
      let mask = 0;
      c8[0] = val(q, j); c8[1] = val(q + 1, j); c8[2] = val(q, j + 1); c8[3] = val(q + 1, j + 1);
      c8[4] = val(q + nx, j); c8[5] = val(q + nx + 1, j); c8[6] = val(q + nx, j + 1); c8[7] = val(q + nx + 1, j + 1);
      for (let m = 0; m < 8; m++) if (c8[m] < 0) mask |= 1 << m;
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy2 = 0, sz = 0, n = 0;
      for (let m = 0; m < 24; m += 2) {
        const e0 = E[m], e1 = E[m + 1];
        if ((c8[e0] < 0) === (c8[e1] < 0)) continue;
        const t = c8[e0] / (c8[e0] - c8[e1]), ax = e0 & 1, ay = (e0 >> 1) & 1, az = e0 >> 2;
        sx += ax + ((e1 & 1) - ax) * t; sy2 += ay + (((e1 >> 1) & 1) - ay) * t; sz += az + ((e1 >> 2) - az) * t; n++;
      }
      const gx = (c8[1] + c8[3] + c8[5] + c8[7]) - (c8[0] + c8[2] + c8[4] + c8[6]), gy = (c8[2] + c8[3] + c8[6] + c8[7]) - (c8[0] + c8[1] + c8[4] + c8[5]), gz = (c8[4] + c8[5] + c8[6] + c8[7]) - (c8[0] + c8[1] + c8[2] + c8[3]);
      const l = Math.hypot(gx, gy, gz) || 1;
      cell[off[q] + j - ja[q]] = M.v(x0 + (i + sx / n) * s, y0 + (j + sy2 / n) * sy, z0 + (k + sz / n) * s, -gx / l, -gy / l, -gz / l, white);
    }
  }
  const C = (q, j) => { const r = j - ja[q]; return r < 0 || r >= jn[q] ? -1 : cell[off[q] + r]; };
  const quad = (a, b, c, d) => { if (a >= 0 && b >= 0 && c >= 0 && d >= 0) M.quad(a, b, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let i = 1; i < nx - 1; i++) {
    const q = k * nx + i; if (!act[q]) continue;
    for (let j = ja[q]; j < ja[q] + jn[q]; j++) {
      const c0 = cell[off[q] + j - ja[q]]; if (c0 < 0) continue;
      const in0 = val(q, j) < 0;
      if (in0 !== (val(q + 1, j) < 0)) quad(c0, C(q, j - 1), C(q - nx, j - 1), C(q - nx, j));
      if (in0 !== (val(q, j + 1) < 0)) quad(c0, C(q - 1, j), C(q - 1 - nx, j), C(q - nx, j));
      if (in0 !== (val(q + nx, j) < 0)) quad(c0, C(q - 1, j), C(q - 1, j - 1), C(q, j - 1));
    }
  }
  const cnt = M.n - v0, acc = new Float32Array(cnt * 4), P = M.P, I = M.I;
  for (let pass = 0; pass < 2; pass++) {
    acc.fill(0);
    for (let t = i0; t < M.ni; t++) {
      const e = (t - i0) % 3, a = I[t], b = I[e === 2 ? t - 2 : t + 1], o = (a - v0) * 4;
      acc[o] += P[b * 3]; acc[o + 1] += P[b * 3 + 1]; acc[o + 2] += P[b * 3 + 2]; acc[o + 3]++;
    }
    for (let i = 0; i < cnt; i++) { const o = i * 4, p = (v0 + i) * 3; if (!acc[o]) continue; for (let a = 0; a < 3; a++) P[p + a] += (acc[o + a] / acc[o + 3] - P[p + a]) * 0.45; }
  }
  M.smooth(v0, i0);
  paintRange(M, v0, paint);
  return v0;
}
