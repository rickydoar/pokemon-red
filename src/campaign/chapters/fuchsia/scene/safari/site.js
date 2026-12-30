import { createSite } from '../../../../../hd/town.js';
import { Kit } from '../../../../../hd/town/kit.js';
import { mesh } from '../../../../../hd/town/mat.js';
import { label } from '../../../../../hd/town/parts.js';
import { civicMat, RigidKit, waveMesh, Atlas } from '../../../../../hd/world/civic/mat.js';
import { clothGrid } from '../../../../../hd/world/civic/common.js';

// Batches props into a few merged meshes drawn with the civic material, plus one mesh each for
// lettering, moving parts and flags.

export function createYard(A, F) {
  const site = createSite({ area: A, F, layout: {}, name: 'safari-props', seed: 300 });
  const cells = new Map(), atlas = new Atlas(), T = new Kit(5), rigid = new RigidKit(), cloth = new Kit(9);
  const CELL = 70;

  const extend = (C) => {
    const K = C.K;
    C.spin = (x, y, z, axis, speed, fn, swing = 0, ry = 0) => rigid.part(K, x, y, z, axis, speed, fn, swing, ry);
    C.text = (s, x, y, z, w, h, o, px) => { T.M.copy(K.M); T.NM.copy(K.NM); label(T, atlas.get(s, w / h, o, px), x, y, z, w, h); };
    C.disc = (x, y, z, r, o) => {
      T.M.copy(K.M); T.NM.copy(K.NM);
      const [u0, v0, u1, v1] = atlas.get(o.id, 1, o, 256), n = 24;
      const c = T.rawUV(T.v(x, y, z, 0, 0, 1), (u0 + u1) / 2, (v0 + v1) / 2), b = T.n;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a); T.rawUV(T.v(x + cx * r, y + cy * r, z, 0, 0, 1), u0 + (u1 - u0) * (0.5 + cx * 0.5), v0 + (v1 - v0) * (0.5 + cy * 0.5)); }
      for (let i = 0; i < n; i++) T.otri(c, b + i, b + ((i + 1) % n));
    };
    C.flag = (x, y, z, w, h, cols, o = {}) => {
      const p = K.world(x, y, z);
      cloth.push(p.x, p.y, p.z, -0.64); cloth.mat(cols[0], 'cloth'); cloth.phase = cloth.R();
      cols.forEach((c, k) => {
        cloth.col(c); const v0 = k / cols.length, v1 = (k + 1) / cols.length;
        clothGrid(cloth, 8, 2, (u, v) => { const t = v0 + (v1 - v0) * v, s = o.pennant ? 1 - u * 0.92 : 1; return [u * w, -h / 2 + (0.5 - t) * h * s - u * u * 0.12, 0, 1 - t * 0.1]; }, (u) => w * 0.13 * u, (u) => u * w);
      });
      cloth.pop();
    };
    return C;
  };
  const cell = (x, z) => { const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL); let l = cells.get(k); if (!l) cells.set(k, (l = [])); return l; };

  return {
    /** Queue a prop at (x, z). fn(S) builds in the prop's frame. */
    put(x, z, ry, fn, y) { cell(x, z).push((C) => C.put(x, z, ry, (P) => fn(extend(P)), y)); },
    /** Queue world-space geometry near (x, z). */
    world(x, z, fn) { cell(x, z).push((C) => fn(extend(C))); },
    finish() {
      for (const l of cells.values()) site.chunk(0, 0, 0, 0, (C) => { for (const f of l) f(C); }, 260);
      const built = site.finish();
      for (const m of built.object.children) if (m.isMesh) m.material = civicMat();
      const add = (m) => { if (m) { m.matrixAutoUpdate = false; built.object.add(m); } };
      if (T.n) add(mesh(T, atlas.material(), { cast: false }));
      add(rigid.build()); add(waveMesh(cloth));
      T.release(); rigid.release(); cloth.release();
      return built;
    },
  };
}
