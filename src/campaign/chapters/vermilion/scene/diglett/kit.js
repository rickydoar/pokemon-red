import * as THREE from 'three';
import { rng, clamp } from '../../../../../core.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { Kit } from '../../../../../hd/town/kit.js';
import { Mesh3, chunk } from '../../../../../hd/cave/geo.js';
import { LightBake } from '../../../../../hd/cave/light.js';
import { lowShadow } from '../../../../../hd/cave/mats.js';
import { CaveScene } from '../../../../../hd/cave/scene.js';
import * as FX from '../../../../../hd/cave/fx.js';
import { uniforms, earthMat, propMat, gemMat, veiled } from './mat.js';
import { BOX } from './plan.js';

// Collects the geometry, baked light and effects of the burrow. It speaks the same language as
// Mt. Moon's CaveScene, so that cave's props can be placed here too.

export const Q = clamp(QUALITY.k, 0.4, 1.4);
export const many = (n) => Math.max(1, Math.round(n * Q));
export const segs = (n, min = 5) => Math.max(min, Math.round(n * clamp(Q, 0.6, 1.2)));

export class Burrow {
  constructor(A, shell, seed = 50) {
    this.A = { circ() {}, rect() {}, caveD: A.caveD }; // colliders come from plan.js
    this.S = new THREE.Group(); this.S.name = 'diglett'; this.shell = shell;
    this.R = rng(seed); this.rock = 0xa88a70;
    this.earth = new Mesh3(65536); this.forms = new Mesh3(16384); this.decor = new Mesh3(32768); this.small = this.decor; this.gems = new Mesh3(8192);
    this.K = new Kit(seed + 1); this.G = new Kit(seed + 2);
    this.movers = []; this.extra = []; this.ups = [];
    this.bake = new LightBake({ x0: BOX.x0 + 10, y0: -3, z0: BOX.z0 + 14, w: BOX.w - 20, h: 14, d: BOX.d - 24, s: 1 });
    this.haloL = []; this.moteL = []; this.mistL = []; this.beamL = []; this.refl = [];
    this.glintL = []; this.fallL = [];
    this.ground = (x, z) => shell.h(x, z);
    this.U = uniforms();
    this.taken = [];
  }
  r(a = 0, b = 1) { return a + (b - a) * this.R(); }
  pick(l) { return l[Math.floor(this.R() * l.length)]; }
  claim(x, z, r) { this.taken.push([x, z, r]); }
  free(x, z, r) { for (const [a, b, q] of this.taken) if (Math.abs(a - x) < q + r && Math.hypot(a - x, b - z) < q + r) return false; return true; }
  glint(x, y, z, s, col = 0xffe8a0) { this.glintL.push({ x, y, z, s, col }); }
  /** A trickle of falling sand. */
  trickle(x, y, z, len, col = 0xd8a870) { this.fallL.push({ x, y, z, len, col }); }

  /** Runs fn with the prop kit moved into a frame on the ground. */
  at(x, z, ry, fn, y = this.ground(x, z)) { this.K.push(x, y, z, ry); const out = fn(this.K); this.K.pop(); return out; }

  /** Marks everything added to M since vertex v0 as stone or loose soil. */
  static kind(M, v0, loose, stone) { for (let i = v0; i < M.n; i++) { const b = i * 4; M.D[b] = 0; M.D[b + 1] = 0; M.D[b + 2] = loose; M.D[b + 3] = stone; } }

  finish(extraFx) {
    Object.assign(this.U, this.bake.bake());
    const earth = earthMat(this.U, this.shell.zoneTex()), prop = propMat(this.U), gem = gemMat(this.U), depth = lowShadow(3.2);
    this.mats = { earth, prop };
    const add = (M, mat, cast, recv = true, size = 64) => {
      if (!M.n) return;
      for (const g of chunk(M.geometry(), size)) {
        const m = new THREE.Mesh(g, mat); m.castShadow = cast && !QUALITY.low; m.receiveShadow = recv;
        if (m.castShadow) m.customDepthMaterial = depth;
        m.matrixAutoUpdate = false; this.S.add(m);
      }
    };
    add(this.earth, earth, false);
    add(this.forms, earth, true, true, 90);
    add(this.decor, earth, false);
    add(this.K, prop, true);
    add(this.G, prop, false, false);
    add(this.gems, gem, false, false, 200);
    for (const m of this.movers) m.material = prop;
    for (const e of this.extra) this.S.add(e);
    if (this.beamL.length) this.S.add(FX.beams(this.U, this.beamL));
    if (this.haloL.length) this.S.add(veiled(FX.halos(this.U, this.haloL)));
    if (this.moteL.length) this.S.add(veiled(FX.motes(this.U, this.moteL, this.R)));
    if (this.mistL.length) this.S.add(veiled(FX.mist(this.U, this.mistL, this.R)));
    extraFx?.(this);
    this.earth = this.forms = this.decor = this.small = this.gems = this.K = this.G = null;
    return { object: this.S, update: (dt, t, cam) => { for (const u of this.ups) u(dt, t, cam); } };
  }
}
for (const k of ['lightAt', 'halo', 'mote', 'mist', 'mover']) Burrow.prototype[k] = CaveScene.prototype[k];
