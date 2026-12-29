// Onix's boulder segments: faceted stones with softened edges and the odd chipped notch.
import * as THREE from 'three';
import { rng } from '../../src/core.js';
import { spread } from '../../src/hd/creatures/families/onix.js';
import { A3, plane, poly, group, add, sub, cut, ell } from './onix-csg.mjs';

/** One boulder around the origin; local +Y runs along the spine. */
export function boulder(r, seed, { n = 16, tris = 900, notches = 1 } = {}) {
  const R = rng(seed * 31 + 7);
  const rad = [r * (1.0 + R() * 0.1), r * (0.95 + R() * 0.08), r * (0.98 + R() * 0.1)];
  const face = (d, k) => plane([d.x * rad[0] * k, d.y * rad[1] * k, d.z * rad[2] * k], [d.x / rad[0], d.y / rad[1], d.z / rad[2]]);
  const faces = spread(n, seed, 0.3).map((d) => face(d, 0.96 + (R() - 0.5) * 0.14));
  // trim the poles so neighbours nest without spearing each other
  faces.push(face(new THREE.Vector3(0.2, 1, 0).normalize(), 0.95), face(new THREE.Vector3(-0.15, -1, 0.12).normalize(), 0.95));
  const round = r * 0.15;
  const kids = [add(poly(faces, round))];
  const side = (a0) => { const a = a0 + R() * 1.5; return new THREE.Vector3(Math.cos(a), (R() - 0.5) * 0.8, Math.sin(a)).normalize(); };
  const a0 = R() * 6.283;
  kids.push(cut(poly([face(side(a0), 0.84)], 0), round * 0.5));
  // weathered flakes: broad, shallow scoops with a crisp rim
  for (let i = 0; i < notches; i++) {
    const d = side(a0 + 2.2 + i * 2.2), s = r * (0.75 + R() * 0.3), depth = r * (0.12 + R() * 0.05);
    const c = new THREE.Vector3(d.x * rad[0], d.y * rad[1], d.z * rad[2]).multiplyScalar(0.97).addScaledVector(d, s - depth);
    kids.push(sub(ell(A3(c), s), r * 0.04));
  }
  const e = r * 1.4;
  return { root: group(...kids), h: r / 26, reach: r * 0.6, lo: [-e, -e, -e], hi: [e, e, e], tris, pull: r * 0.06, split: 22, nw: 0.3 };
}
