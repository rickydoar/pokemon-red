import * as THREE from 'three';
import { rng } from '../../core.js';
import { createIndoorLight } from '../light.js';
import { Kit } from '../town/kit.js';
import { U as GU, QUALITY } from '../shared.js';
import { Mesh3, chunk } from './geo.js';
import { LightBake } from './light.js';
import { rockMat, propMat, crystalMat, lowShadow, CFX } from './mats.js';
import { cluster, boulder, glowcap } from './forms.js';
import * as FX from './fx.js';

export const MOON = { cyan: 0x38c8ff, azure: 0x4a8cff, violet: 0xa868ff, pink: 0xff78c8, teal: 0x30f0c0, silver: 0xa8c8ff };
export const WARM = 0xffa04a;

/** Collects geometry, lights and effects for one cave scene, then bakes and assembles it. */
export class CaveScene {
  constructor(A, { seed = 1, box, waterY = -0.35, env = {}, key = 0.42, rock = 0x8a86a8, lightStep = 1 }) {
    this.A = A; this.S = A.scene; this.R = rng(seed); this.box = box; this.waterY = waterY; this.rock = rock;
    this.shell = new Mesh3(32768); this.forms = new Mesh3(16384); this.decor = new Mesh3(32768); this.gems = new Mesh3(8192);
    this.K = new Kit(seed + 1); this.movers = []; this.extra = []; this.ups = [];
    this.bake = new LightBake({ ...box, s: lightStep });
    this.haloL = []; this.moteL = []; this.mistL = []; this.beamL = []; this.refl = []; this.pools = []; this.waters = [];
    this.ground = () => 0;
    this.light = A.light = createIndoorLight(this.S, {
      sunDir: [0.35, 0.9, 0.3], sunColor: 0xc8d4ff, sunPower: 1.3, ambSky: [0.26, 0.28, 0.5], ambGround: [0.16, 0.14, 0.26],
      zenith: 0x1a2050, horizon: 0x3a4488, background: 0x0c1030, fog: 0x141a44, fogDensity: 0.016,
      charFill: [0.5, 0.5, 0.62], bloom: 1.1, vignette: 0.12, grade: 0.8, far: 50, ...env,
    });
    this.U = { uCvCut: { value: new THREE.Vector4(0, 0, 0, -1) }, uCvCutR: { value: 1 }, uCvFollow: { value: new THREE.Vector4(0, 0, 0, 1) }, uCvFollowC: { value: new THREE.Color(0, 0, 0) }, uCvKey: { value: key }, uCvWater: { value: waterY } };
  }
  r(a = 0, b = 1) { return a + (b - a) * this.R(); }

  lightAt(x, y, z, col, power, r, o) { return this.bake.add(x, y, z, col, power, r, o); }
  halo(x, y, z, r, col, k = 0.3, o = {}) { this.haloL.push({ x, y, z, r, col, k, ...o }); }
  mote(x, y, z, col, o = {}) { this.moteL.push({ x, y, z, col, s: o.s ?? this.r(0.035, 0.07), ...o }); }

  /** Crystal cluster with its light, halo and motes. */
  gemsAt(x, y, z, size, col, dir = [0, 1, 0], o = {}) {
    const d = new THREE.Vector3(...dir).normalize(), b = new THREE.Vector3(x, y, z);
    const c = cluster(this.gems, this.R, b, d, size, col, o.n ?? 7);
    if (o.base !== false) boulder(this.forms, this.R, x - d.x * size * 0.08, y - d.y * size * 0.08, z - d.z * size * 0.08, size * 0.42, size * 0.24, size * 0.4, this.rock, { vein: 0.8 });
    const lp = b.clone().addScaledVector(d, size * 0.75 + 0.4);
    if (o.power !== 0) this.lightAt(lp.x, lp.y, lp.z, col, o.power ?? 1.3 + size * 0.35, o.reach ?? 4 + size * 2.6);
    this.halo(c.x, c.y, c.z, size * 1.25 + 0.4, col, o.glow ?? 0.16);
    if (size > 1.2) this.refl.push({ x: c.x, y: c.y, z: c.z, col, size: size * 0.8, k: 1.1 });
    for (let i = 0, n = FX.count(2 + size * 3); i < n; i++) this.mote(c.x + this.r(-1, 1) * size * 0.7, c.y + this.r(-0.3, 1) * size * 0.6, c.z + this.r(-1, 1) * size * 0.7, col, { rise: 1 + size * 0.4, drift: 0.4 });
    return c;
  }
  caps(x, z, col = MOON.teal, n = 5, s = 0.3) {
    for (let i = 0; i < n; i++) { const a = this.r(0, 6.28), d = this.r(0, 0.7) * (i ? 1 : 0), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; glowcap(this.K, px, this.ground(px, pz), pz, s * (i ? this.r(0.45, 0.9) : 1.2), col, CFX.soft); }
    this.lightAt(x, this.ground(x, z) + 0.6, z, col, 0.7, 3);
  }
  /** Moonlight falling on (x,y,z) from `len` meters up along dir. */
  moonShaft(x, y, z, r, dir, len, col = 0x9cc0ff, o = {}) {
    const D = new THREE.Vector3(...dir).normalize();
    this.bake.shaft(x, y, z, r, D, col, o.power ?? 1.6);
    const top = new THREE.Vector3(x, y, z).addScaledVector(D, len);
    this.beamL.push({ a: top.toArray(), b: [x, y - 0.3, z], r0: r * 0.6, r1: r * 1.05, col, k: o.k ?? 0.16, fade: 0.12 });
    this.lightAt(x, y + 1.2, z, col, 0.55, r * 3.2);
    this.refl.push({ x: top.x, y: top.y, z: top.z, col, size: 2, k: 1.2 });
    for (let i = 0, n = FX.count(40 + r * 20); i < n; i++) {
      const t = this.r(0.03, 0.8), a = this.r(0, 6.28), q = Math.sqrt(this.R()) * r * 0.9;
      this.mote(x + D.x * len * t + Math.cos(a) * q, y + D.y * len * t, z + D.z * len * t + Math.sin(a) * q, 0xd8e8ff, { rise: 1.2, drift: 0.5, k: 3 });
    }
    if (o.sky !== false) {
      const disc = FX.opening(this.U, new THREE.CircleGeometry(r * 1.25, 32), 0, col);
      disc.position.copy(top).addScaledVector(D, -(o.inset ?? 1.2)); disc.lookAt(x, y, z); this.extra.push(disc);
      this.halo(disc.position.x, disc.position.y - 0.5, disc.position.z, r * 3, col, 0.35);
    }
    return top;
  }
  /** A separately transformed prop group, e.g. a spinning drill. */
  mover(x, y, z, build, update, parent) {
    const K = new Kit(this.movers.length + 50); build(K);
    const m = new THREE.Mesh(K.geometry()); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    (parent || this.S).add(m); this.movers.push(m); if (update) this.ups.push((dt, t) => update(m, dt, t));
    return m;
  }
  pool(rect, depth, tint) { this.pools.push({ rect, depth, tint }); }

  finish({ chunkSize = 0, castShell = false, shadowTop = 3.4 } = {}) {
    Object.assign(this.U, this.bake.bake());
    const rock = rockMat(this.U), prop = propMat(this.U), gem = crystalMat(this.U);
    this.mats = { rock, prop, gem };
    const depth = lowShadow(shadowTop);
    const add = (g, mat, cast, recv = true) => {
      for (const part of chunkSize ? chunk(g, chunkSize) : [g]) { const m = new THREE.Mesh(part, mat); m.castShadow = cast; m.receiveShadow = recv; if (cast) m.customDepthMaterial = depth; m.matrixAutoUpdate = false; this.S.add(m); }
    };
    if (this.shell.n) add(this.shell.geometry(), rock, castShell);
    if (this.forms.n) add(this.forms.geometry(), rock, !QUALITY.low);
    if (this.decor.n) add(this.decor.geometry(), rock, false);
    if (this.K.n) add(this.K.geometry(), prop, true);
    if (this.gems.n) add(this.gems.geometry(), gem, false, false);
    for (const m of this.movers) m.material = prop;
    for (const p of this.pools) {
      const cx = p.rect.x0 + p.rect.w / 2, cz = p.rect.z0 + p.rect.d / 2;
      const near = this.refl.map((l) => [Math.hypot(l.x - cx, l.z - cz) / (l.size + 0.5), l]).sort((a, b) => a[0] - b[0]).slice(0, 8).map((q) => q[1]);
      const w = FX.water(this.U, { ...p.rect, y: this.waterY }, p.depth, near, p.tint);
      this.S.add(w.mesh); this.waters.push(w);
    }
    for (const e of this.extra) this.S.add(e);
    if (this.beamL.length) this.S.add(FX.beams(this.U, this.beamL));
    if (this.haloL.length) this.S.add(FX.halos(this.U, this.haloL));
    if (this.moteL.length) this.S.add(FX.motes(this.U, this.moteL, this.R));
    if (this.mistL.length) this.S.add(FX.mist(this.U, this.mistL, this.R));
    this.A.updaters.push((dt, t, cam) => { for (const u of this.ups) u(dt, t, cam); });
    this.shell = this.forms = this.decor = this.gems = this.K = null;
  }
  ripple(x, z, s) { for (const w of this.waters) w.ripple(x, z, s, GU.uTime.value); }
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
