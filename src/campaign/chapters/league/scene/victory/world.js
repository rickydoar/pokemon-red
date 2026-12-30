import * as THREE from 'three';
import { rng, smooth } from '../../../../../core.js';
import { Kit } from '../../../../../hd/town/kit.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { Mesh3, chunk } from '../../../../../hd/cave/geo.js';
import { LightBake } from '../../../../../hd/cave/light.js';
import { crystalMat, lowShadow } from '../../../../../hd/cave/mats.js';
import { cluster } from '../../../../../hd/cave/forms.js';
import * as CFX from '../../../../../hd/cave/fx.js';
import { sharedUniforms, stoneMat, propMat, floorMat, bannerMat } from './mats.js';
import { flames, halos, sparks, Lava, Banners } from './fx.js';

/** A kit that remembers which piece each vertex belongs to, so pieces lower as one. */
class PieceKit extends Kit {
  constructor(seed, W, mode) { super(seed); this.W = W; this.marks = []; this.mode = mode; }
  mark() {
    const a = this.W.anchor, last = this.marks[this.marks.length - 1];
    if (last && last.a === a) return;
    if (last && last.i === this.n) last.a = a; else this.marks.push({ i: this.n, a });
  }
  geometry() {
    const g = super.geometry(), A = new Float32Array(this.n * 3);
    let m = -1, a = null;
    for (let i = 0; i < this.n; i++) {
      while (m + 1 < this.marks.length && this.marks[m + 1].i <= i) a = this.marks[++m].a;
      if (a) { A[i * 3] = a[0]; A[i * 3 + 1] = a[1]; A[i * 3 + 2] = a[2]; } else { A[i * 3] = this.P[i * 3]; A[i * 3 + 1] = this.P[i * 3 + 2]; A[i * 3 + 2] = this.mode; }
    }
    g.setAttribute('aA', new THREE.BufferAttribute(A, 3));
    return g;
  }
}

/** Collects geometry, light and effects for the cave, then bakes and assembles them. */
export class World {
  constructor(ctx, plan) {
    const { A, D } = ctx;
    Object.assign(this, { ctx, area: A, D, P: plan, S: A.scene });
    this.R = rng(2301); this.GR = rng(77); this.anchor = null; this.mode = 3;
    this.K = new PieceKit(11, this, 2); // stone that casts shadows
    this.Wk = new PieceKit(12, this, 0); // walls
    this.T = new PieceKit(13, this, 2); // props in the town kit's format
    this.floor = new Mesh3(32768); this.gems = new Mesh3(4096);
    this.lava = new Lava(); this.banners = new Banners();
    this.flameL = []; this.haloL = []; this.sparkL = []; this.beamL = []; this.mistL = []; this.moteL = [];
    this.plazas = []; this.grooves = []; this.lines = []; this.extra = []; this.ups = []; this.movers = [];
    const b = plan.box;
    this.bake = new LightBake({ x0: b.x0, y0: -2, z0: b.z0, w: b.w, h: 12, d: b.d, s: QUALITY.low ? 1.5 : 1 });
    this.bake.occlude = (ax, az, bx, bz) => {
      const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 1.5); let deep = 0;
      for (let i = 1; i < n; i++) { const t = i / n, w = plan.open(ax + (bx - ax) * t, az + (bz - az) * t); if (w > 2 && L * (1 - t) > 2.5) deep = Math.max(deep, w); }
      return 1 - smooth(2, 4.5, deep);
    };
    this.U = sharedUniforms();
    this.U.uVrEmber.value.set(plan.ember.x, plan.ember.z, plan.ember.r + 4);
    for (const [x, z, r] of D.keep || []) ctx.take(x, z, r);
    this.keep = [...(D.keep || []), ...D.spots];

    // the shape the Mt. Moon prop builders expect
    const self = this;
    this.C = {
      get K() { return self.T; }, get G() { return self.T; }, R: this.R, r: (a, b) => this.r(a, b), refl: [], ground: () => 0,
      gems: this.gems, small: null, decor: null, forms: null,
      lightAt: (...a) => this.light(...a), halo: (x, y, z, r, col, k = 0.3, o = {}) => this.halo(x, y, z, r, col, k, o),
      mote: (x, y, z, col, o = {}) => this.moteL.push({ x, y, z, col, s: o.s ?? this.r(0.035, 0.07), ...o }),
      A: { circ: (x, z, r) => this.solid(x, z, r), rect: (x, z, hw, hd, ry) => this.solidBox(x, z, hw, hd, ry), caveD: plan.walk },
    };
  }
  /** Restarts the random stream, so that placement never depends on quality-scaled work done before. */
  reseed(n) { this.R = rng(n); }
  r(a = 0, b = 1) { return a + (b - a) * this.R(); }
  pick(l) { return l[Math.floor(this.R() * l.length)]; }

  /** Everything built inside fn reacts to the camera as one piece. See LOWER_GLSL for the modes. */
  piece(x, z, fn, mode = this.mode) {
    const prev = this.anchor; this.setAnchor([x, z, mode]); fn(); this.setAnchor(prev);
  }
  setAnchor(a) { this.anchor = a; this.K.mark(); this.Wk.mark(); this.T.mark(); }

  clear(x, z, r) { return !this.keep.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r); }
  free(x, z, r) { return this.ctx.free(x, z, r); }
  take(x, z, r) { this.ctx.take(x, z, r); }
  /** Collider for a piece standing on walkable ground. */
  solid(x, z, r) { this.take(x, z, r); if (this.P.walk(x, z) < r) this.area.circ(x, z, r); }
  solidBox(x, z, hw, hd, ry = 0) { this.take(x, z, Math.max(hw, hd)); if (this.P.walk(x, z) < Math.max(hw, hd)) this.area.rect(x, z, hw, hd, ry); }

  light(x, y, z, col, power, r, o) { return this.bake.add(x, y, z, col, power, r, o); }
  halo(x, y, z, r, col, k = 0.3, o = {}) { this.haloL.push({ x, y, z, r, col, k, a: this.anchor || [x, z, 2], ...o }); }
  flame(x, y, z, s, o = {}) { this.flameL.push({ x, y, z, s, a: this.anchor || [x, z, 2], ...o }); }
  spark(x, y, z, o = {}) { this.sparkL.push({ x, y, z, a: this.anchor || [x, z, 2], ...o }); }
  banner(x, y, z, ry, w, h, col, style = 0) { this.banners.add(x, y, z, ry, w, h, col, style, this.anchor || undefined); }
  mist(x, y, z, r, col, k = 0.08) { this.mistL.push({ x, y, z, r, col, k }); }
  beam(a, b, r0, r1, col, k = 0.2, fade = 0.15) { this.beamL.push({ a, b, r0, r1, col, k, fade }); }

  /** A fire with its light, glow and sparks. */
  fire(x, y, z, s = 0.8, o = {}) {
    const col = o.col || 0xff8a3a;
    this.flame(x, y, z, s, { col: o.col, ch: o.ch, tall: o.tall });
    this.halo(x, y + s * 0.8, z, s * 3, col, o.glow ?? 0.24, { flicker: 1, ch: o.ch });
    this.spark(x, y + s * 0.5, z, { n: o.n ?? 7, spread: s * 0.5, rise: 2.5 + s * 2, size: 0.05 + s * 0.03, col: o.col || 0xff8a30, ch: o.ch });
    if (o.ch === undefined || o.ch > 10) this.light(x, y + 0.8, z, o.col || 0xffa060, (o.power ?? 1.9 * Math.sqrt(s)) * 0.6, o.reach ?? 6 + s * 4);
  }
  gem(x, y, z, size, col, dir = [0, 1, 0], o = {}) {
    const d = new THREE.Vector3(...dir).normalize(), b = new THREE.Vector3(x, y, z);
    const c = cluster(this.gems, this.GR, b, d, size, col, o.n ?? 7, o.alt);
    const lp = b.clone().addScaledVector(d, size * 0.7 + 0.5);
    this.light(lp.x, lp.y, lp.z, col, o.power ?? 1.2 + size * 0.35, o.reach ?? 4.5 + size * 2.4);
    this.halo(c.x, c.y, c.z, size * 1.3 + 0.4, col, o.glow ?? 0.16);
    this.spark(c.x, c.y - size * 0.3, c.z, { n: 2 + size * 3, spread: size * 0.8, rise: 1.5 + size * 0.6, speed: 0.12, size: 0.06, col, k: 2.5 });
    return c;
  }

  /** A separate mesh of stone, placed by the caller. */
  mover(fn, seed = 5) {
    const K = new Kit(seed); fn(K);
    const m = new THREE.Mesh(K.geometry()); m.castShadow = true; m.receiveShadow = true;
    this.movers.push(m); return m;
  }

  finish() {
    Object.assign(this.U, this.bake.bake());
    const stone = stoneMat(this.U), moving = stoneMat(this.U, true), depth = lowShadow(4.5);
    const parts = [];
    const add = (g, mat, cast, recv = true, size = 56) => {
      for (const part of chunk(g, size)) {
        const m = new THREE.Mesh(part, mat); m.castShadow = cast; m.receiveShadow = recv; if (cast) m.customDepthMaterial = depth;
        m.matrixAutoUpdate = false; this.S.add(m); parts.push([m, 45 + part.boundingSphere.radius]);
      }
    };
    add(this.floor.geometry(), floorMat(this.U, this), false);
    if (this.Wk.n) add(this.Wk.geometry(), stone, false);
    if (this.K.n) add(this.K.geometry(), stone, !QUALITY.low);
    if (this.T.n) add(this.T.geometry(), propMat(this.U), !QUALITY.low);
    if (this.gems.n) add(this.gems.geometry(), crystalMat(this.U), false, false);
    if (this.lava.M.n) this.S.add(this.lava.build(this.U));
    if (this.banners.I.length) this.S.add(this.banners.build(bannerMat(this.U)));
    for (const m of this.movers) m.material = moving;
    for (const e of this.extra) this.S.add(e);
    if (this.flameL.length) this.S.add(flames(this.U, this.flameL));
    if (this.haloL.length) this.S.add(halos(this.U, this.haloL));
    if (this.sparkL.length) this.S.add(sparks(this.U, this.sparkL));
    if (this.beamL.length) this.S.add(CFX.beams(this.U, this.beamL));
    if (this.mistL.length) this.S.add(CFX.mist(this.U, this.mistL, this.R));
    if (this.moteL.length) this.S.add(CFX.motes(this.U, this.moteL, this.R));
    this.area.updaters.push((dt, t, cam) => {
      if (cam) for (const [m, far] of parts) m.visible = m.geometry.boundingSphere.center.distanceToSquared(cam.position) < far * far;
      for (const u of this.ups) u(dt, t, cam);
    });
    this.K = this.Wk = this.T = this.floor = this.gems = null;
  }
}
