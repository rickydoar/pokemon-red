import * as THREE from 'three';
import { rng } from '../../core.js';
import { createIndoorLight } from '../light.js';
import { Kit } from '../town/kit.js';
import { U as GU, QUALITY } from '../shared.js';
import { reflecting } from '../water/reflect.js';
import { Mesh3, chunk } from './geo.js';
import { LightBake } from './light.js';
import { rockMat, propMat, crystalMat, lowShadow, CFX } from './mats.js';
import { cluster, boulder, glowcap, glowgrass, shard } from './forms.js';
import * as FX from './fx.js';

export const MOON = { cyan: 0x30c0ff, azure: 0x4878ff, violet: 0xa060ff, pink: 0xff6cc0, teal: 0x28e8c0, silver: 0x98b8ff };
export const WARM = 0xff9a48;

/** Collects geometry, lights and effects for one cave scene, then bakes and assembles it. */
export class CaveScene {
  constructor(A, { seed = 1, box, waterY = -0.35, env = {}, key = 0.38, rock = 0x8a86a8, lightStep = 1 }) {
    this.A = A; this.S = A.scene; this.R = rng(seed); this.waterY = waterY; this.rock = rock;
    this.shell = new Mesh3(32768); this.forms = new Mesh3(16384); this.decor = new Mesh3(32768); this.small = new Mesh3(8192); this.gems = new Mesh3(8192);
    this.K = new Kit(seed + 1); this.G = new Kit(seed + 2); this.movers = []; this.extra = []; this.ups = [];
    this.bake = new LightBake({ ...box, s: lightStep });
    this.haloL = []; this.moteL = []; this.mistL = []; this.beamL = []; this.refl = []; this.threadL = []; this.water = null; this.pools = null;
    this.ground = () => 0;
    this.light = A.light = createIndoorLight(this.S, {
      sunDir: [0.35, 0.9, 0.3], sunColor: 0xc8d4ff, sunPower: 1.3, ambSky: [0.22, 0.25, 0.48], ambGround: [0.13, 0.12, 0.24],
      zenith: 0x1a2050, horizon: 0x3a4488, background: 0x0c1030, fog: 0x141a44, fogDensity: 0.016,
      charFill: [0.5, 0.5, 0.62], bloom: 1.15, vignette: 0.12, grade: 0.8, far: 50, ...env,
    });
    // toon() ignores this fill; it only keeps standard-material props (pickups, fossils) from going black
    this.S.add(new THREE.HemisphereLight(0xc8d0ff, 0x605880, 1.6));
    this.U = {
      uCvCut: { value: new THREE.Vector4(0, 0, 0, -1) }, uCvCutR: { value: 1 }, uCvFollow: { value: new THREE.Vector4(0, 0, 0, 1) },
      uCvFollowC: { value: new THREE.Color(0, 0, 0) }, uCvKey: { value: key }, uCvWater: { value: waterY }, uCvRing: { value: new THREE.Vector4() }, uCvRing2: { value: new THREE.Vector4() }, uCvScale: { value: 1 }, uCvArena: { value: 0 }, uCvGem: { value: 1 },
    };
  }
  r(a = 0, b = 1) { return a + (b - a) * this.R(); }

  lightAt(x, y, z, col, power, r, o) { return this.bake.add(x, y, z, col, power, r, o); }
  halo(x, y, z, r, col, k = 0.3, o = {}) { this.haloL.push({ x, y, z, r, col, k, ...o }); }
  mote(x, y, z, col, o = {}) { this.moteL.push({ x, y, z, col, s: o.s ?? this.r(0.035, 0.07), ...o }); }
  mist(x, y, z, r, col, k = 0.08) { this.mistL.push({ x, y, z, r, col, k }); }

  /** Crystal cluster with its light, halo and motes. */
  gemsAt(x, y, z, size, col, dir = [0, 1, 0], o = {}) {
    const d = new THREE.Vector3(...dir).normalize(), b = new THREE.Vector3(x, y, z);
    const c = cluster(this.gems, this.R, b, d, size, col, o.n ?? 7, o.alt);
    if (o.base !== false) boulder(size > 3 ? this.forms : this.decor, this.R, x - d.x * size * 0.08, y - d.y * size * 0.1, z - d.z * size * 0.08, size * 0.42, size * 0.22, size * 0.4, this.rock, { vein: 0.8 });
    const lp = b.clone().addScaledVector(d, size * 0.7 + 0.5);
    if (o.power !== 0) this.lightAt(lp.x, lp.y, lp.z, col, o.power ?? 1.4 + size * 0.35, o.reach ?? 4.5 + size * 2.6);
    this.halo(c.x, c.y, c.z, size * 1.3 + 0.4, col, o.glow ?? 0.16);
    if (size > 2) this.refl.push({ x: c.x, y: c.y, z: c.z, col, size: size * 0.8, k: 1.1 });
    for (let i = 0, n = FX.count(2 + size * 3); i < n; i++) this.mote(c.x + this.r(-1, 1) * size * 0.7, c.y + this.r(-0.3, 1) * size * 0.6, c.z + this.r(-1, 1) * size * 0.7, col, { rise: 1 + size * 0.4, drift: 0.4 });
    return c;
  }
  shards(x, y, z, spread, n, size, col) {
    for (let i = 0; i < FX.count(n); i++) {
      const a = this.r(0, 6.28), d = this.r(0.4, 1) * spread, p = new THREE.Vector3(x + Math.cos(a) * d, y + this.r(-0.5, 0.5) * spread, z + Math.sin(a) * d), s = size * this.r(0.5, 1.2);
      shard(this.gems, this.R, p, s, col); this.halo(p.x, p.y, p.z, s * 1.4, col, 0.18);
    }
  }
  caps(x, z, col = MOON.teal, n = 5, s = 0.3) {
    for (let i = 0; i < n; i++) { const a = this.r(0, 6.28), d = this.r(0.3, 1) * s * 2.6 * (i ? 1 : 0), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; glowcap(this.G, px, this.ground(px, pz), pz, s * (i ? this.r(0.4, 0.9) : 1.25), col, CFX.soft); }
    this.lightAt(x, this.ground(x, z) + 0.5 + s, z, col, 0.8, 2.5 + s * 3);
    this.halo(x, this.ground(x, z) + s * 1.5, z, s * 4, col, 0.15);
  }
  grass(x, z, col, s = 0.5) { glowgrass(this.G, x, this.ground(x, z) - 0.02, z, s, col, CFX.soft); }
  threads(x, y, z, spread, n, len, col) {
    for (let i = 0; i < FX.count(n); i++) { const a = this.r(0, 6.28), d = Math.sqrt(this.R()) * spread; this.threadL.push({ x: x + Math.cos(a) * d, y: y + 0.5, z: z + Math.sin(a) * d, len: len * this.r(0.4, 1.2) + 0.5, col }); }
  }
  /** Moonlight falling on (x,y,z) from `len` meters up along dir. */
  moonShaft(x, y, z, r, dir, len, col = 0x9cc0ff, o = {}) {
    const D = new THREE.Vector3(...dir).normalize();
    this.bake.shaft(x, y, z, r, D, col, o.power ?? 1.8);
    const top = new THREE.Vector3(x, y, z).addScaledVector(D, len);
    this.beamL.push({ a: top.toArray(), b: [x, y - 0.3, z], r0: r * 0.65, r1: r * 1.05, col, k: o.k ?? 0.2, fade: 0.1 });
    this.lightAt(x, y + 1.2, z, col, 0.6, r * 3.4);
    this.refl.push({ x: top.x, y: top.y, z: top.z, col, size: 2, k: 1.2 });
    for (let i = 0, n = FX.count(40 + r * 20); i < n; i++) {
      const t = this.r(0.03, 0.85), a = this.r(0, 6.28), q = Math.sqrt(this.R()) * r * 0.9;
      this.mote(x + D.x * len * t + Math.cos(a) * q, y + D.y * len * t, z + D.z * len * t + Math.sin(a) * q, 0xd8e8ff, { rise: 1.2, drift: 0.5, k: 3, s: this.r(0.03, 0.06) * (o.moteK ?? 1) });
    }
    this.mist(x, y + 0.6, z, r * 1.6, col, 0.1);
    if (o.sky !== false) {
      const disc = FX.opening(this.U, new THREE.CircleGeometry(r * 1.2, 32), 0, col);
      disc.position.copy(top).addScaledVector(D, -(o.inset ?? 1.5)); disc.lookAt(x, y, z); this.extra.push(disc);
      this.halo(disc.position.x, disc.position.y - 0.5, disc.position.z, r * 3.2, col, 0.35);
    }
    return top;
  }
  falls(x, top, z, width, dx, dz, col = 0x60c8ff, reach = 1.4) {
    const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    this.extra.push(FX.waterfall(this.U, x, top, z, this.waterY, width, dx, dz, col, reach));
    const fx = x + dx * reach * 1.2, fz = z + dz * reach * 1.2;
    this.lightAt(fx + dx, 2.5, fz + dz, col, 1.3, 6 + width * 2);
    this.halo(fx, this.waterY + 0.5, fz, width * 1.3, col, 0.25);
    for (let i = 0; i < 4; i++) this.mist(fx + this.r(-1, 1) * width * 0.5, this.waterY + 0.6 + i * 0.3, fz + this.r(-1, 1) * width * 0.5, width * 1.1 + 1, col, 0.12);
    for (let i = 0; i < FX.count(20); i++) this.mote(fx + this.r(-0.6, 0.6) * width, this.waterY + this.r(0.3, 1.5), fz + this.r(-0.6, 0.6) * width, 0xc0e8ff, { rise: 0.8, drift: 0.5 });
  }
  /** A separately transformed prop group, e.g. a spinning drill. */
  mover(x, y, z, build, update, parent) {
    const K = new Kit(this.movers.length + 50); build(K);
    const m = new THREE.Mesh(K.geometry()); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    (parent || this.S).add(m); this.movers.push(m); if (update) this.ups.push((dt, t) => update(m, dt, t));
    return m;
  }
  pool(rects, depth, tintAt) { this.pools = { rects, depth, tintAt }; }

  finish({ chunkSize = 0, shadowTop = 3.4, shadows = true } = {}) {
    Object.assign(this.U, this.bake.bake());
    const rock = rockMat(this.U), prop = propMat(this.U), gem = crystalMat(this.U), depth = lowShadow(shadowTop);
    const parts = [];
    const add = (g, mat, cast, recv = true, mirror = true, far = 60) => {
      cast = cast && shadows;
      for (const part of chunkSize ? chunk(g, chunkSize) : [g]) {
        const m = new THREE.Mesh(part, mat); m.castShadow = cast; m.receiveShadow = recv; if (cast) m.customDepthMaterial = depth;
        m.matrixAutoUpdate = false; if (!mirror) m.userData.noReflect = true; this.S.add(m);
        if (chunkSize) parts.push([m, far + part.boundingSphere.radius]);
      }
    };
    if (this.shell.n) add(this.shell.geometry(), rock, false);
    if (this.forms.n) add(this.forms.geometry(), rock, !QUALITY.low);
    if (this.decor.n) add(this.decor.geometry(), rock, false);
    if (this.small.n) add(this.small.geometry(), rock, false, true, false, 35);
    if (this.K.n) add(this.K.geometry(), prop, true, true, false);
    if (this.G.n) add(this.G.geometry(), prop, false, false, false, 45);
    if (this.gems.n) add(this.gems.geometry(), gem, false, false);
    for (const m of this.movers) m.material = prop;
    if (this.pools) {
      const near = [...this.refl].sort((a, b) => b.size - a.size).slice(0, 10);
      this.water = FX.water(this.U, this.pools.rects, this.waterY, this.pools.depth, near, this.pools.tintAt);
      this.S.add(this.water.mesh);
      // the mirrored pass must not dissolve anything
      const cut = this.U.uCvCut.value, prev = this.S.onBeforeRender;
      this.S.onBeforeRender = function (...a) { if (reflecting()) { const w = cut.w; cut.w = -1; prev.apply(this, a); this.userData.cvCut = w; } else prev.apply(this, a); };
      const after = this.S.onAfterRender;
      this.S.onAfterRender = function (...a) { if (reflecting() && this.userData.cvCut !== undefined) { cut.w = this.userData.cvCut; delete this.userData.cvCut; } after.apply(this, a); };
      this.water.attach();
    }
    for (const e of this.extra) this.S.add(e);
    if (this.beamL.length) this.S.add(FX.beams(this.U, this.beamL));
    if (this.haloL.length) this.S.add(FX.halos(this.U, this.haloL));
    if (this.moteL.length) this.S.add(FX.motes(this.U, this.moteL, this.R));
    if (this.mistL.length) { const m = FX.mist(this.U, this.mistL, this.R); m.userData.noReflect = true; this.S.add(m); }
    if (this.threadL.length) this.S.add(FX.threads(this.U, this.threadL, this.R));
    this.A.updaters.push((dt, t, cam) => {
      if (cam) for (const [m, far] of parts) m.visible = m.geometry.boundingSphere.center.distanceToSquared(cam.position) < far * far;
      for (const u of this.ups) u(dt, t, cam);
    });
    this.shell = this.forms = this.decor = this.small = this.gems = this.K = this.G = null;
  }
  ripple(x, z, s) { this.water?.ripple(x, z, s, GU.uTime.value); }
}

/** Paint vertex colors and masks on a Mesh3 range. fn(x,y,z,nx,ny,nz,out) fills out = [r,g,b,d0,d1,d2,d3]. */
export function paint(M, v0, fn) {
  const o = [0, 0, 0, 0, 0, 0, 0];
  for (let i = v0; i < M.n; i++) {
    const a = i * 3; fn(M.P[a], M.P[a + 1], M.P[a + 2], M.N[a], M.N[a + 1], M.N[a + 2], o);
    M.C[a] = o[0]; M.C[a + 1] = o[1]; M.C[a + 2] = o[2];
    M.D[i * 4] = o[3]; M.D[i * 4 + 1] = o[4]; M.D[i * 4 + 2] = o[5]; M.D[i * 4 + 3] = o[6];
  }
}
