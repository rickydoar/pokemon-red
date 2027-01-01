import * as THREE from 'three';
import { chunk } from '../../../../../../hd/cave/geo.js';
import { QUALITY } from '../../../../../../hd/shared.js';
import { Kit } from '../../../scene/plant/kit.js';

// Collects the geometry of the interior with a cutaway anchor per piece.

class Anchored {
  constructor(seed) { this.K = new Kit(seed); this.runs = []; this.cur = [0, 0, 0, 0]; this.n0 = 0; }
  flush() { if (this.K.n > this.n0 && this.cur[2]) this.runs.push([this.n0, this.K.n, ...this.cur]); this.n0 = this.K.n; }
  set(a) { this.flush(); this.cur = a; }
  geometry() {
    this.flush();
    const g = this.K.geometry(), A4 = new Float32Array(this.K.n * 4);
    for (const [n0, n1, x, z, m, r] of this.runs) for (let i = n0; i < n1; i++) { A4[i * 4] = x; A4[i * 4 + 1] = z; A4[i * 4 + 2] = m; A4[i * 4 + 3] = r; }
    g.setAttribute('aA', new THREE.BufferAttribute(A4, 4));
    this.K.release();
    return g;
  }
}

export function makeContext(A, D, signs, o) {
  const main = new Anchored(21), floorK = new Anchored(22), S = new Anchored(23);
  const P = {
    A, D, K: main.K, F: floorK.K, floor: () => 0, ...o,
    anchors: {}, arcs: [], glows: [], lamps: [], sparks: [], steam: [], lights: [], masts: [], ups: [],
    /** Geometry built in fn() lowers with the wall at (x, z). */
    wall(x, z, fn) { return P.group([x, z, 1, 0], fn); },
    /** Geometry built in fn() dissolves when it hides the player. */
    prop(x, z, r, fn) { return P.group([x, z, 2, r], fn); },
    over(x, z, r, fn) { return P.group([x, z, 3, r], fn); },
    group(a, fn) {
      const prev = main.cur; main.set(a); S.set(a);
      const out = fn(P.K); main.set(prev); S.set(prev); return out;
    },
    light(x, z, col, power, r, live = false) { P.lights.push({ x, z, col, power, r, live }); },
    sign(key, x, y, z, w, h) {
      key = P.alias?.[key] || key;
      const [u0, v0, u1, v1] = signs.uv[key], K = S.K;
      K.M.copy(P.K.M); K.NM.copy(P.K.NM); K.mat(0xffffff);
      const v = (a, b, u, w_) => K.rawUV(K.v(x + a * w / 2, y + b * h / 2, z, 0, 0, 1), u, w_);
      K.quad(v(-1, -1, u0, v0), v(1, -1, u1, v0), v(1, 1, u1, v1), v(-1, 1, u0, v1));
    },
    finish(mat, smat) {
      const parts = [];
      const add = (G, m, cast, size) => {
        if (!G.K.n) return;
        for (const part of chunk(G.geometry(), size)) {
          const me = new THREE.Mesh(part, m); me.castShadow = cast; me.receiveShadow = true; me.matrixAutoUpdate = false;
          A.scene.add(me); parts.push([me, (60 + part.boundingSphere.radius) ** 2]);
        }
      };
      add(main, mat, !QUALITY.low, 32); add(floorK, mat, false, 48); add(S, smat, false, 200);
      A.updaters.push((dt, t, cam) => { if (cam) for (const [m, far] of parts) m.visible = m.geometry.boundingSphere.center.distanceToSquared(cam.position) < far; });
    },
  };
  return P;
}
