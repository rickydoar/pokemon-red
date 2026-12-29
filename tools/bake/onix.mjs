// Bakes Onix's sculpted head and boulders into the kit's .bin layout: node tools/bake/onix.mjs [--draft]
import * as THREE from 'three';
import onix from '../../src/hd/creatures/species/onix.js';
import { spread } from '../../src/hd/creatures/families/onix.js';
import { meshShells } from './onix-csg.mjs';
import { headShells, gusset } from './onix-head.mjs';
import { boulder } from './onix-body.mjs';
import { Pack } from './onix-bin.mjs';

const t0 = Date.now(), S = onix.rig(), { head: K, spine: SP } = onix.def.bake;
const head = await meshShells(headShells(K), { draft: process.argv.includes('--draft') });

// Spheres standing in for each piece when shading the contact between neighbours.
const occ = SP.rad.map((r, i) => ({ c: SP.p[i], r: r * 0.98 }));
const headOcc = { c: new THREE.Vector3(0, 0.01 * K.HK, -0.03 * K.HK).add(new THREE.Vector3(...K.HC)), r: 0.15 * K.HK };
const dirs = spread(48, 3, 0);
function contact(p, n, list, reach) {
  let vis = 0, tot = 0;
  for (const d of dirs) {
    const w = d.dot(n); if (w < 0.15) continue;
    tot += w; let hit = reach;
    for (const o of list) {
      const ox = o.c.x - p.x, oy = o.c.y - p.y, oz = o.c.z - p.z, t = ox * d.x + oy * d.y + oz * d.z, d2 = ox * ox + oy * oy + oz * oz - t * t;
      if (d2 > o.r * o.r) continue;
      const t0 = Math.max(0, t - Math.sqrt(o.r * o.r - d2));
      if (t > -o.r && t0 < hit) hit = t0;
    }
    vis += w * Math.min(1, 0.25 + (0.75 * hit) / reach);
  }
  return tot ? vis / tot : 1;
}

const out = new Pack(), p = new THREE.Vector3(), n = new THREE.Vector3();
const emit = (m, M, bone, fn) => {
  const base = out.n, w = [[S.idx(bone), 1]];
  for (let i = 0; i < m.n; i++) {
    p.fromArray(m.pos, i * 3).applyMatrix4(M); n.fromArray(m.nor, i * 3).transformDirection(M);
    out.vert(p.toArray(), n.toArray(), ...fn(i, w));
  }
  for (const v of m.idx) out.idx.push(base + v);
};
const HM = new THREE.Matrix4().makeScale(K.HK, K.HK, K.HK).setPosition(...K.HC);
head.forEach((m, j) => emit(m, HM, j ? 'maw' : 'skull', (i, w) => [
  [Math.min(1 - (1 - m.ao[i]) * 1.5, j ? 1 : 0.45 + 0.55 * contact(p, n, [occ[0]], 0.06)), j ? 0 : 1, 0.5 + (m.curv[i] - 0.1) * 0.45, 0.55], w,
  [0.5 + m.paint[0][i] / 0.02, j ? 0.5 + m.paint[1][i] / 0.02 : 1],
]));
{
  const g = gusset(K), base = out.n, sk = S.idx('skull'), mw = S.idx('maw');
  for (let i = 0; i < g.n; i++) { p.fromArray(g.pos, i * 3).applyMatrix4(HM); out.vert(p.toArray(), g.nor.slice(i * 3, i * 3 + 3), [0.5, 0, 0.5, 0.55], [[sk, 1 - g.w[i]], [mw, g.w[i]]], [0, 1]); }
  for (const v of g.idx) out.idx.push(base + v);
}
SP.rad.forEach((r, i) => {
  const big = r > 0.085, mid = r > 0.055;
  const m = boulder(r, 11 + i * 5, { n: big ? 17 : mid ? 14 : 12, chips: big ? 2 : mid ? 1 : 0, detail: big ? 2 : mid ? 1 : 0 });
  // widen each stone across the spine so the body reads as one heavy mass
  const M = new THREE.Matrix4().compose(SP.p[i], SP.q[i], new THREE.Vector3(SP.bulk, 1.06, SP.bulk));
  const near = [i ? occ[i - 1] : headOcc, occ[i + 1]].filter(Boolean), tint = 0.15 + ((i * 5) % 7) / 8;
  emit(m, M, 'seg' + i, (k, w) => [[contact(p, n, near, r * 0.75), 0, 0.5 + m.edge[k] * 0.14, tint], w]);
});
out.write('onix', S, t0);
