import * as THREE from 'three';
import { makeField } from '../field.js';
import { groundData } from './ground.js';

// Joins a finer inner terrain (the Pallet slice) to the coarser terrain around it along one
// shared edge, so neither geometry nor shading shows a seam.

const live = new WeakMap();
/** Remember what was built for a field so a later neighbour can join it. */
export function track(F, kind, obj) { let r = live.get(F); if (!r) live.set(F, (r = {})); (r[kind] ||= []).push(obj); }

const bilerp = (F, arr, c, x, z) => {
  const fx = Math.max(0, Math.min(F.nx - 1.001, (x - F.x0) / F.step)), fz = Math.max(0, Math.min(F.nz - 1.001, (z - F.z0) / F.step));
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = (j * F.nx + i) * 4 + c, k2 = k + F.nx * 4;
  return (arr[k] * (1 - u) + arr[k + 4] * u) * (1 - v) + (arr[k2] * (1 - u) + arr[k2 + 4] * u) * v;
};

/**
 * rect: [x0, z0, x1] region kept by the inner field (open toward +z).
 */
export function stitch(outer, inner, rect) {
  const [rx0, rz0, rx1] = rect, GO = groundData(outer), GI = groundData(inner);
  const inside = (x, z) => x >= rx0 && x <= rx1 && z >= rz0;
  // signed distance into the inner region
  const depth = (x, z) => Math.min(x - rx0, rx1 - x, z - rz0);
  const BAND = 10, pad = 16;
  const P = makeField({
    x0: rx0 - pad, z0: rz0 - pad, w: rx1 - rx0 + 2 * pad, d: outer.z0 + outer.d - rz0 + pad + 8, step: 1, waterY: outer.waterY,
    sample(x, z, o) {
      const F = inside(x, z) || z > outer.z0 + outer.d ? inner : outer;
      o.h = F.height(x, z); o.path = F.mask('path', x, z); o.sand = F.mask('sand', x, z); o.rock = F.mask('rock', x, z);
      o.ao = F.mask('ao', x, z); o.grass = F.mask('grass', x, z); o.tall = F.mask('tall', x, z);
    },
  });
  const GP = groundData(P);
  const chans = [['uGroundC', [0, 3]], ['uGroundD', [0, 1, 2]], ['uGroundM', [0, 1, 2, 3]]];
  for (const [F, G] of [[outer, GO], [inner, GI]]) {
    const i0 = Math.max(0, Math.floor((P.x0 - F.x0) / F.step)), i1 = Math.min(F.nx - 1, Math.ceil((P.x0 + P.w - F.x0) / F.step));
    const j0 = Math.max(0, Math.floor((P.z0 - F.z0) / F.step)), j1 = Math.min(F.nz - 1, Math.ceil((P.z0 + P.d - F.z0) / F.step));
    for (const [name, cs] of chans) {
      const dst = G.uniforms[name].value.image.data, src = GP.uniforms[name].value.image.data;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = F.x0 + i * F.step, z = F.z0 + j * F.step, d = depth(x, z);
        // each side adopts the shared data on its own edge and beyond it
        const own = F === inner ? d : -d;
        let t = Math.min(1, Math.max(0, 1 - (own - 1.5) / BAND)); t = t * t * (3 - 2 * t);
        t *= Math.min(1, Math.max(0, (P.z0 + P.d - z) / 8));
        if (t <= 0) continue;
        const k = (j * F.nx + i) * 4;
        for (const c of cs) dst[k + c] = Math.round(dst[k + c] + (bilerp(P, src, c, x, z) - dst[k + c]) * t);
      }
      G.uniforms[name].value.needsUpdate = true;
    }
  }

  // Trim the inner mesh and make its edge follow the outer grid exactly.
  const clip = new THREE.Vector4(rx0, rz0, rx1, 1e5);
  const edgeH = (x, z) => outer.height(x, z);
  const r = live.get(inner) || {};
  for (const grp of r.terrain || []) for (const m of [...grp.children]) {
    const g = m.geometry, bb = g.boundingBox;
    if (bb.min.x >= rx0 && bb.max.x <= rx1 && bb.min.z >= rz0) continue;
    const pos = g.attributes.position, nor = g.attributes.normal, idx = g.index.array, keep = [];
    for (let q = 0; q < idx.length; q += 3) {
      const a = idx[q], b = idx[q + 1], c = idx[q + 2];
      if (inside((pos.getX(a) + pos.getX(b) + pos.getX(c)) / 3, (pos.getZ(a) + pos.getZ(b) + pos.getZ(c)) / 3)) keep.push(a, b, c);
    }
    if (!keep.length) { grp.remove(m); g.dispose(); continue; }
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v), z = pos.getZ(v), d = depth(x, z);
      if (d < -1e-3 || d > BAND) continue;
      if (d < 1e-3) pos.setY(v, edgeH(x, z));
      const nx = (bilerp(inner, GI.D, 0, x, z) / 255) * 2 - 1, nz = (bilerp(inner, GI.D, 1, x, z) / 255) * 2 - 1;
      nor.setXYZ(v, nx, Math.sqrt(Math.max(0.02, 1 - nx * nx - nz * nz)), nz);
    }
    pos.needsUpdate = nor.needsUpdate = true;
    g.setIndex(keep); g.computeBoundingBox(); g.computeBoundingSphere();
  }
  const setClip = (G, s) => { G.clip = true; G.uniforms.uGClip = { value: clip }; G.uniforms.uGClipIn = { value: s }; };
  setClip(GO, -1); setClip(GI, 1);
  for (const re of r.grass || []) re(clip);
  return [rx0, rz0, rx1, 1e5];
}
