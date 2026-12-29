import * as THREE from 'three';

const cache = {};
const once = (k, f) => (cache[k] ||= f());

// Grid surface. fn(u,v) -> [x,y,z]. uv.x across, uv.y along the flow.
function grid(nu, nv, fn, wrap = false) {
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; pos.push(...fn(u, v)); uv.push(u, v); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  if (wrap) {
    const n = g.attributes.normal;
    for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; n.setXYZ(a, x / l, y / l, z / l); n.setXYZ(b, x / l, y / l, z / l); }
  }
  return g;
}
const TAU = Math.PI * 2;
const flat = (u, v) => [u, v, 0];

export const GEO = {
  tube: () => once('tube', () => grid(28, 64, flat)),
  tubeLo: () => once('tubelo', () => grid(14, 40, flat)),
  band: () => once('band', () => grid(4, 64, flat)),
  wave: () => once('wave', () => {
    const A = grid(80, 56, (u, v) => [u, v, 0]), B = grid(80, 40, (u, v) => [u, v, 1]), g = new THREE.BufferGeometry(), n = A.attributes.position.count;
    for (const k of ['position', 'normal', 'uv']) { const a = A.attributes[k], b = B.attributes[k], arr = new Float32Array(a.array.length + b.array.length); arr.set(a.array); arr.set(b.array, a.array.length); g.setAttribute(k, new THREE.BufferAttribute(arr, a.itemSize)); }
    g.setIndex([...A.index.array, ...Array.from(B.index.array, (i) => i + n)]); return g;
  }),
  quad: () => once('quad', () => new THREE.PlaneGeometry(2, 2)),
  sphere: () => once('sphere', () => { const g = new THREE.SphereGeometry(1, 32, 20); return g; }),
  // Splash crown: flares up and out, rim pulled into fingers. uv.y = 0 at the base.
  crown: (v = 0) => once('crown' + v, () => grid(72, 16, (u, v2) => {
    const a = u * TAU;
    const f = 0.5 + 0.3 * Math.sin(a * 3 + v * 2) + 0.2 * Math.sin(a * 7 + v);
    const r = 0.4 + (0.5 + f * 0.3) * Math.pow(v2, 1.7);
    return [Math.cos(a) * r, (0.8 + f * 0.4) * v2 * (1.15 - 0.15 * v2), Math.sin(a) * r];
  }, true)),
  // Crescent blade in the XY plane. uv.y runs along the swing, uv.x = 1 on the outer cutting edge.
  arc: (span = 2.6, w = 0.35) => once(`arc${span}_${w}`, () => grid(6, 64, (u, v) => {
    const a = (v - 0.5) * span, prof = Math.pow(Math.sin(Math.PI * Math.min(1, v)), 0.8) * (0.5 + 0.7 * v);
    const r = 1 - (1 - u) * w * prof;
    return [Math.cos(a) * r - 0.8, Math.sin(a) * r, (1 - u) * 0.05];
  })),
  // Claw gash along Y, slightly bowed. uv.x across.
  claw: () => once('claw', () => grid(4, 32, (u, v) => {
    const t = v * 2 - 1, w = 0.11 * Math.pow(Math.max(0, 1 - t * t), 0.9);
    return [(u * 2 - 1) * w + 0.18 * (1 - t * t), -t, 0];
  })),
  // Open cylinder along Y, base at 0.
  cyl: (top = 1) => once('cyl' + top, () => grid(48, 16, (u, v) => { const a = u * TAU, r = 1 + (top - 1) * v; return [Math.cos(a) * r, v, -Math.sin(a) * r]; }, true)),
  // Dome
  dome: () => once('dome', () => grid(48, 20, (u, v) => { const a = u * TAU, b = v * Math.PI * 0.5; return [Math.cos(a) * Math.cos(b), Math.sin(b), -Math.sin(a) * Math.cos(b)]; }, true)),
  // Torus in XY plane; flow runs around the ring.
  torus: (th = 0.12) => once('torus' + th, () => grid(12, 72, (u, v) => { const a = v * TAU, b = u * TAU, r = 1 + Math.cos(b) * th; return [Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * th]; }, true)),
  // Liquid orb: sphere whose flow runs pole to pole along Z.
  orb: () => once('orb', () => grid(40, 28, (u, v) => { const a = u * TAU, b = v * Math.PI; return [Math.cos(a) * Math.sin(b), Math.sin(a) * Math.sin(b), -Math.cos(b)]; }, true)),
};
