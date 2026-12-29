import * as THREE from 'three';

// Procedural shapes for the nature effects. Every prop grows along +Y from its base at the
// origin to a tip near y = 1, with its face toward +Z. uv.x runs across, uv.y along.
const TAU = Math.PI * 2;
const cache = {};
const once = (k, f) => (cache[k] ||= f());

function grid(nu, nv, fn, wrap = false) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; pos.push(...fn(u, v)); uv.push(u, v); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  if (wrap) {
    const n = g.attributes.normal;
    for (let j = 0; j <= nv; j++) {
      const a = j * (nu + 1), b = a + nu, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1;
      n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l);
    }
  }
  return g;
}
// Solid of revolution along Y. rad(v) profile, bend(v) shifts the axis in X, flat squashes Z.
const lathe = (nu, nv, rad, bend = () => 0, flat = 1, rib = 0, ribs = 5) => grid(nu, nv, (u, v) => {
  const a = u * TAU, r = Math.max(0, rad(v)) * (1 + rib * Math.cos(a * ribs));
  return [Math.cos(a) * r + bend(v), v, -Math.sin(a) * r * flat];
}, true);

export const NG = {
  // Broad leaf with a folded midrib and a gentle arch.
  leaf: () => once('leaf', () => grid(6, 12, (u, v) => {
    const x = u * 2 - 1, w = 0.27 * Math.sin(Math.PI * Math.pow(v, 0.8)) ** 0.85;
    return [x * w, v, Math.abs(x) * w * 0.35 - 0.16 * Math.sin(Math.PI * v) * 0.6 - v * v * 0.12];
  })),
  // Long, swept blade leaf for Razor Leaf.
  blade: () => once('blade', () => grid(4, 12, (u, v) => {
    const x = u * 2 - 1, w = 0.17 * Math.sin(Math.PI * Math.pow(v, 0.75)) ** 1.0;
    return [x * w + 0.1 * Math.sin(Math.PI * v), v - 0.5, Math.abs(x) * w * 0.3];
  })),
  // Cupped petal, widest near the rounded tip.
  petal: () => once('petal', () => grid(8, 10, (u, v) => {
    const x = u * 2 - 1, w = 0.36 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + Math.pow(v, 1.25) * 0.96)), 0.6);
    return [x * w, v, x * x * w * 0.7 + 0.22 * v * v - 0.1 * Math.sin(Math.PI * v)];
  })),
  // Ribbed seed pod, centered.
  seed: () => once('seed', () => lathe(36, 20, (v) => 0.38 * Math.sqrt(Math.max(0, 1 - (2 * v - 1) ** 2)) * (1.1 - 0.45 * v), () => 0, 1, 0.07, 6).translate(0, -0.5, 0)),
  ball: () => once('ball', () => grid(20, 14, (u, v) => { const a = u * TAU, b = v * Math.PI; return [Math.cos(a) * Math.sin(b) * 0.5, -Math.cos(b) * 0.5, -Math.sin(a) * Math.sin(b) * 0.5]; }, true)),
    thorn: () => once('thorn', () => lathe(8, 6, (v) => 0.22 * (1 - v) ** 1.3, (v) => 0.35 * v * v)),
  // Stinger: long needle with a swollen venom sac at the base. Tip at +Y.
  needle: () => once('needle', () => lathe(12, 18, (v) => {
    const sac = 0.075 * Math.sin(Math.PI * Math.min(1, v / 0.36)) ** 0.8;
    return Math.max(sac, 0.032 * (1 - v) ** 0.8 * Math.min(1, v * 12));
  }).translate(0, -0.7, 0)),
  // Curved insect mandible: hinged at the origin, hooking toward +X.
  mandible: () => once('mandible', () => {
    const bend = (v) => -0.3 * Math.sin(Math.PI * v) + 0.55 * v * v;
    const parts = [lathe(16, 24, (v) => 0.2 * (1 - v) ** 0.7 * Math.sqrt(Math.min(1, 0.05 + v * 8)) + 0.002, bend, 0.6)];
    for (const [v, s] of [[0.32, 0.24], [0.5, 0.2], [0.66, 0.15]]) {
      const x = bend(v);
      parts.push(lathe(8, 5, (t) => 0.3 * (1 - t), (t) => 0.3 * t * t, 0.7).scale(s, s, s).rotateZ(-Math.PI / 2 + 0.35).translate(x + 0.04, v, 0));
    }
    return merge(parts);
  }),
  // Curved fang.
  fang: () => once('fang', () => lathe(14, 14, (v) => 0.2 * (1 - v) ** 0.85 * Math.sqrt(Math.min(1, 0.1 + v * 8)), (v) => 0.22 * v * v, 0.75)),
  // Mushroom cap, sitting on the origin.
  cap: () => once('cap', () => grid(28, 12, (u, v) => {
    const a = u * TAU, t = v * Math.PI * 0.62 - 0.12 * Math.PI;
    const r = 0.5 * Math.cos(t) * (v < 0.15 ? 0.6 + (v / 0.15) * 0.4 : 1);
    return [Math.cos(a) * r, 0.42 * Math.sin(t) + 0.12, -Math.sin(a) * r];
  }, true)),
  stem: () => once('stem', () => lathe(10, 6, (v) => 0.16 - 0.05 * Math.sin(Math.PI * v))),
  // Mass for sludge with its poles on Y, radius 1.
  blob: () => once('blob', () => grid(36, 24, (u, v) => { const a = u * TAU, b = v * Math.PI; return [Math.cos(a) * Math.sin(b), -Math.cos(b), -Math.sin(a) * Math.sin(b)]; }, true)),
};

function merge(list) {
  const pos = [], nor = [], uv = [], idx = []; let n = 0;
  for (const g of list) {
    pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
    for (const i of g.index.array) idx.push(i + n);
    n += g.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}
