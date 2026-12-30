import * as THREE from 'three';
import { rng } from '../../../../core.js';
import { QUALITY } from '../../../../hd/shared.js';
import { Kit } from '../../../../hd/town/kit.js';
import { Mesh3, chunk } from '../../../../hd/cave/geo.js';
import { LightBake } from '../../../../hd/cave/light.js';
import { propMat, lowShadow } from '../../../../hd/cave/mats.js';
import { cluster, crystal, shard } from '../../../../hd/cave/forms.js';
import * as FX from '../../../../hd/cave/fx.js';
import { createReflection } from '../../../../hd/water/reflect.js';
import { iceMat, gemMat, reflUniforms } from './foam-mat.js';
import * as F from './foam-fx.js';
import { drift, lump, icicle, V, ICE } from './foam-forms.js';

export const SHAFT_DIR = V(0.22, 1, -0.18).normalize();

/** Collects geometry, baked light and effects. Offers the calls the Mt. Moon prop kit expects. */
export class FoamScene {
  constructor(A, S, box, waterY) {
    this.A = A; this.S = S; this.R = rng(144); this.ground = S.floor; this.rock = ICE.blue;
    this.shell = new Mesh3(32768); this.floor = new Mesh3(16384); this.ice = new Mesh3(32768); this.solid = new Mesh3(8192); this.small = new Mesh3(8192); this.gems = new Mesh3(8192);
    this.K = new Kit(145);
    this.bake = new LightBake({ ...box, s: QUALITY.low ? 2 : 1.5 }); this.bake.occlude = S.occlude;
    this.haloL = []; this.moteL = []; this.mistL = []; this.beamL = []; this.refl = []; this.flurryL = []; this.skyL = []; this.glowL = []; this.blockers = [];
    this.taken = [];
    this.U = {
      uCvCut: { value: new THREE.Vector4(0, 0, 0, -1) }, uCvCutR: { value: 1 }, uCvFollow: { value: new THREE.Vector4(0, 0, 0, 1) },
      uCvFollowC: { value: new THREE.Color(0, 0, 0) }, uCvKey: { value: 0.5 }, uCvGem: { value: 1 }, uWaterY: { value: waterY },
      uDais: { value: new THREE.Vector4() }, uGrotto: { value: new THREE.Vector4() }, uFlare: { value: new THREE.Vector4() },
      uSnow: { value: new THREE.Vector4(0.5, 0, 0, 0) }, uGate: { value: new THREE.Vector4(1, 1, 1, 1) }, uAurora: { value: 1 },
      uBurst: { value: new THREE.Vector4(0, 0, 0, -1) }, uBurstK: { value: new THREE.Vector4(6, 0, 3, 0) },
    };
  }
  r(a = 0, b = 1) { return a + (b - a) * this.R(); }
  lightAt(x, y, z, col, power, r, o) { return this.bake.add(x, y, z, col, power, r, o); }
  halo(x, y, z, r, col, k = 0.3, o = {}) { this.haloL.push({ x, y, z, r, col, k, ...o }); }
  mote(x, y, z, col, o = {}) { this.moteL.push({ x, y, z, col, s: o.s ?? this.r(0.035, 0.07), ...o }); }
  mist(x, y, z, r, col, k = 0.08) { this.mistL.push({ x, y, z, r, col, k }); }
  flake(x, y, z, h, col, o = {}) { this.flurryL.push({ x, y, z, h, col, ...o }); }
  glow(x, y, z, r, col, k, gate, flat) { this.glowL.push({ x, y, z, r, col, k, gate, flat }); }
  claim(x, z, r) { this.taken.push([x, z, r]); }
  free(x, z, r) { return !this.taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r); }
  /** Tall mass the camera keeps out of. */
  block(x, z, r) { this.blockers.push([x, z, r]); }
  /** Collider only where the mass reaches the walkable floor. */
  collide(x, z, r) { if (this.S.walkD(x, z) < r) this.A.circ(x, z, r); }

  /** Crystal cluster rooted in a snowy mound. */
  gemsAt(x, y, z, size, col, dir = [0, 1, 0], o = {}) {
    const d = V(...dir).normalize(), b = V(x, y, z);
    const c = cluster(this.gems, this.R, b, d, size, col, o.n ?? 7, o.alt);
    if (o.base !== false) {
      lump(size > 3 ? this.solid : this.ice, this.R, x, y - size * 0.05, z, size * 0.45, size * 0.2, size * 0.42, o.rock || ICE.deep, { glow: 0.3, snow: 0.8 });
      this.claim(x, z, size * 0.5);
    }
    const lp = b.clone().addScaledVector(d, size * 0.7 + 0.5);
    if (o.power !== 0) this.lightAt(lp.x, lp.y, lp.z, col, o.power ?? 1.1 + size * 0.28, o.reach ?? 4.5 + size * 2.4);
    this.halo(c.x, c.y, c.z, size * 1.3 + 0.4, col, o.glow ?? 0.14);
    if (size > 3) this.refl.push({ x: c.x, y: c.y, z: c.z, col, size: size * 0.8, k: 1 });
    for (let i = 0, n = F.count(2 + size * 2.5); i < n; i++) this.mote(c.x + this.r(-1, 1) * size * 0.7, c.y + this.r(-0.3, 1) * size * 0.6, c.z + this.r(-1, 1) * size * 0.7, col, { rise: 1 + size * 0.4, drift: 0.4 });
    return c;
  }
  shards(x, y, z, spread, n, size, col) {
    for (let i = 0; i < F.count(n); i++) {
      const a = this.r(0, 6.28), d = this.r(0.4, 1) * spread, p = V(x + Math.cos(a) * d, y + this.r(-0.4, 0.4) * spread, z + Math.sin(a) * d), s = size * this.r(0.5, 1.2);
      shard(this.gems, this.R, p, s, Array.isArray(col) ? col[i % col.length] : col); this.halo(p.x, p.y, p.z, s * 1.4, Array.isArray(col) ? col[i % col.length] : col, 0.16);
    }
  }
  gem(x, y, z, dx, dy, dz, len, rad, col, seed) { crystal(this.gems, this.R, V(x, y, z), V(dx, dy, dz), len, rad, col, seed); }

  /** Cold light falling through a breach in the roof. */
  shaft(x, z, r, col = 0xa8d4ff, o = {}) {
    const D = SHAFT_DIR, y = o.y ?? 0;
    const top = this.S.ceil(x + D.x * 10, z + D.z * 10), len = (top - y) / D.y + 0.5;
    this.bake.shaft(x, y, z, r, D, col, o.power ?? 1.5);
    const T = V(x, y, z).addScaledVector(D, len);
    this.beamL.push({ a: T.toArray(), b: [x, y - 0.3, z], r0: r * 0.65, r1: r * 1.05, col, k: o.k ?? 0.17, fade: 0.1 });
    // companion rays
    for (let i = 0; i < 2; i++) {
      const a = this.r(0, 6.28), ox = Math.cos(a) * r * 1.3, oz = Math.sin(a) * r * 1.3;
      this.beamL.push({ a: [T.x + ox, T.y, T.z + oz], b: [x + ox * 1.2, y, z + oz * 1.2], r0: r * 0.15, r1: r * 0.3, col, k: (o.k ?? 0.17) * 0.7, fade: 0.3 });
    }
    this.lightAt(x, y + 1.5, z, col, 0.6, r * 4);
    this.refl.push({ x: T.x, y: T.y, z: T.z, col, size: 2.5, k: 1.1 });
    for (let i = 0, n = F.count(50 + r * 30); i < n; i++) {
      const a = this.r(0, 6.28), q = Math.sqrt(this.R()) * r * 1.1, h = this.r(4, Math.min(12, len - 1));
      this.flake(x + Math.cos(a) * q + D.x * h * 0.5, y, z + Math.sin(a) * q + D.z * h * 0.5, h, 0xd8ecff, { s: this.r(0.03, 0.065), k: 2.2, speed: 0.8, star: i % 6 === 0 });
    }
    this.mist(x, y + 0.6, z, r * 1.8, col, 0.1);
    const sky = T.clone().addScaledVector(D, -1.6);
    this.skyL.push({ p: sky, look: V(x, y, z), r: r * 1.3, col });
    this.halo(sky.x, sky.y - 0.5, sky.z, r * 3.2, col, 0.3);
    for (let i = 0, n = F.count(14); i < n; i++) {
      const a = (i / n) * 6.283, px = T.x + Math.cos(a) * r * 1.25, pz = T.z + Math.sin(a) * r * 1.25, l = this.r(0.8, 2.6);
      icicle(this.ice, px, this.S.ceil(px, pz), pz, l, 0.1 + l * 0.08, { glow: 0.6 });
    }
    this.skyAt = (this.skyAt || []).concat([[T.x, T.z, r + 2]]);
    if (o.drift) drift(this.ice, x, y, z, r * 1.2, 0.5, r, this.r(0, 3));
  }

  finish(extra = []) {
    const A = this.A, U = this.U, root = new THREE.Group(); root.name = 'seafoam';
    Object.assign(U, this.bake.bake(), reflUniforms([...this.refl].sort((a, b) => b.size - a.size)));
    const mirror = createReflection(0, () => true, QUALITY.k >= 1);
    Object.assign(U, mirror.uniforms);
    this.mirror = mirror;
    const ice = (this.iceMat = iceMat(U)), gem = (this.gemMat = gemMat(U)), prop = propMat(U), depth = lowShadow(4);
    const parts = [];
    const add = (M, mat, { cast = false, recv = true, mirror: mir = true, far = 70, size = 60 } = {}) => {
      if (!M.n) return;
      for (const g of chunk(M.geometry(), size)) {
        const m = new THREE.Mesh(g, mat); m.castShadow = cast && !QUALITY.low; m.receiveShadow = recv; if (m.castShadow) m.customDepthMaterial = depth;
        m.matrixAutoUpdate = false; if (!mir) m.userData.noReflect = true; root.add(m);
        parts.push([m, far + g.boundingSphere.radius]);
      }
    };
    add(this.shell, ice, { recv: false, size: 80 });
    add(this.floor, ice, { mirror: false, size: 80 });
    add(this.solid, ice, { cast: true });
    add(this.ice, ice, { recv: false });
    add(this.small, ice, { mirror: false, far: 30, size: 40 });
    add(this.K, prop, { cast: true, size: 200 });
    add(this.gems, gem, { recv: false });
    for (const e of extra) root.add(e);
    if (this.skyL.length) root.add(F.skylights(U, this.skyL));
    root.add(FX.beams(U, this.beamL), FX.halos(U, this.haloL), FX.motes(U, this.moteL, this.R));
    const mist = FX.mist(U, this.mistL, this.R); mist.userData.noReflect = true; root.add(mist);
    root.add(F.flurry(U, this.flurryL, this.R), F.glows(U, this.glowL), F.snowfall(U, this.R, F.count(1400)));
    this.burst = new THREE.Group(); this.burst.add(F.burst(U, this.R, F.count(500)), F.shockRing(U)); this.burst.visible = false; root.add(this.burst);
    A.scene.add(root);
    // The mirror shows the cavern and the player; everything else stays out to keep it cheap.
    const hidden = [], cut = U.uCvCut.value; let keep = -1;
    A.scene.userData.mirror = {
      begin: () => {
        keep = cut.w; cut.w = -1;
        for (const o of A.scene.children) if (o !== root && o.visible && !o.isLight && o !== this.reflectAlso?.()) { o.visible = false; hidden.push(o); }
      },
      end: () => { cut.w = keep; for (const o of hidden) o.visible = true; hidden.length = 0; },
    };
    mirror.attach(root);
    A.updaters.push((dt, t, cam) => { if (cam) for (const [m, far] of parts) m.visible = m.geometry.boundingSphere.center.distanceToSquared(cam.position) < far * far; });
    this.shell = this.floor = this.ice = this.solid = this.small = this.gems = this.K = null;
    this.root = root;
    return root;
  }
}
