import * as THREE from 'three';
import { clamp, rand } from './core.js';
import { makeHDCreature } from './hd/creatures/index.js';
export { loadCreatures, creatureReady } from './hd/creatures/index.js';
import { makeHDHuman } from './hd/humans.js';

const SPH = new THREE.SphereGeometry(1, 24, 16);
const HALF = new THREE.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
const CONE = new THREE.ConeGeometry(1, 1, 16); CONE.translate(0, 0.5, 0);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
const TOR = new THREE.TorusGeometry(1, 0.18, 10, 32);
const ROCK = (() => { const g = new THREE.DodecahedronGeometry(1, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const k = 1 + 0.12 * Math.sin(v.x * 5 + v.y * 3) * Math.cos(v.z * 4); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; })();
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function taper(pts, r0, r1, seg = 16, rad = 10) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)));
  const fr = curve.computeFrenetFrames(seg, false);
  const pos = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg, c = curve.getPointAt(t), r = r0 + (r1 - r0) * t;
    for (let j = 0; j < rad; j++) { const a = (j / rad) * Math.PI * 2; const q = c.clone().addScaledVector(fr.normals[i], Math.cos(a) * r).addScaledVector(fr.binormals[i], Math.sin(a) * r); pos.push(q.x, q.y, q.z); }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * rad + j, b = i * rad + ((j + 1) % rad), c = a + rad, d = b + rad; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // ensure outward normals
  const n = V().fromBufferAttribute(g.attributes.normal, 0), out = V().fromBufferAttribute(g.attributes.position, 0).sub(curve.getPointAt(0));
  if (n.dot(out) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
const shapeCache = {};
function flat(key, pts, depth = 0.03, curve = false) {
  if (shapeCache[key]) return shapeCache[key];
  const s = new THREE.Shape();
  if (curve) { s.moveTo(pts[0][0], pts[0][1]); s.splineThru(pts.slice(1).map((p) => new THREE.Vector2(...p))); }
  else { pts.forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 16 });
  g.translate(0, 0, -depth / 2);
  return (shapeCache[key] = g);
}

class Kit {
  constructor(shiny) { this.shiny = shiny; this.cache = {}; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); this.g = this.body; this.anims = []; this.mats = []; this.float = 0; }
  mat(c, o = {}) {
    const key = c + JSON.stringify(o); if (this.cache[key]) return this.cache[key];
    const col = new THREE.Color(c).multiplyScalar(0.85); if (this.shiny && !o.keep && c !== 0x111111 && c !== 0xffffff) col.offsetHSL(0.13, 0.1, 0.03);
    const { glow, ...rest } = o; delete rest.keep;
    const m = glow ? new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: glow, roughness: 0.4, ...rest }) : new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.6, clearcoat: 0.08, clearcoatRoughness: 0.6, sheen: 0.25, sheenColor: col.clone().lerp(new THREE.Color(0xffffff), 0.3), sheenRoughness: 0.6, ...rest });
    m.userData.e = m.emissive.clone(); m.userData.ei = m.emissiveIntensity;
    this.mats.push(m); return (this.cache[key] = m);
  }
  m(c) { return c.isMaterial ? c : this.mat(c); }
  mesh(geo, c, x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx) { const o = new THREE.Mesh(geo, this.m(c)); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.castShadow = true; this.g.add(o); return o; }
  s(c, x, y, z, rx, ry = rx, rz = rx) { return this.mesh(SPH, c, x, y, z, rx, ry, rz); }
  tube(c, pts, r0, r1) { const o = this.mesh(taper(pts, r0, r1), c); if (r1 > 0.03) this.s(c, ...pts[pts.length - 1], r1); return o; }
  spike(c, x, y, z, dx, dy, dz, r) { const o = this.mesh(CONE, c, x, y, z, r, Math.hypot(dx, dy, dz), r); o.quaternion.setFromUnitVectors(V(0, 1, 0), V(dx, dy, dz).normalize()); return o; }
  grp(x, y, z, fn, anim) { const prev = this.g, g = new THREE.Group(); g.position.set(x, y, z); prev.add(g); this.g = g; fn?.(g); this.g = prev; if (anim) this.anims.push((t, mv) => anim(g, t, mv)); return g; }
  both(fn) { fn(1); fn(-1); }
  // place on ellipsoid surface
  on(hd, yaw, pitch, fn, sink = 0) {
    const [cx, cy, cz, rx, ry, rz] = hd; const d = V(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const g = this.grp(cx + d.x * rx, cy + d.y * ry, cz + d.z * rz, fn);
    const n = V(d.x / rx, d.y / ry, d.z / rz).normalize(); g.position.addScaledVector(n, -sink);
    g.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(n, V(), V(0, 1, 0)));
    return g;
  }
  eyes(hd, yaw, pitch, r, iris = 0x3a2218, o = {}) {
    const gl = { roughness: 0.08, clearcoat: 1, keep: 1 };
    this.both((sd) => this.on(hd, yaw * sd, pitch, () => {
      const w = o.w || 0.85, h = o.h || 1.15;
      if (!o.dark) this.s(this.mat(0xffffff, gl), 0, 0, 0, r * w, r * h, r * 0.3);
      this.s(this.mat(iris, gl), -sd * r * 0.1, 0, r * 0.14, r * w * (o.dark ? 1 : 0.68), r * h * (o.dark ? 1 : 0.82), r * 0.3);
      if (!o.dark) this.s(this.mat(0x0a0a0a, gl), -sd * r * 0.1, 0, r * 0.3, r * w * 0.36, r * h * 0.5, r * 0.2);
      this.s(this.mat(0xffffff, { glow: 1.2 }), r * 0.2, r * 0.38, r * 0.46, r * 0.22);
      if (o.angry) { const b = this.s(o.angry, 0, r * h * 0.85, r * 0.3, r * 1.15, r * 0.28, r * 0.4); b.rotation.z = sd * 0.45; }
    }, r * 0.12));
  }
  mouth(hd, pitch = -0.35, r = 0.1) { this.on(hd, 0, pitch, () => { const t = this.mesh(new THREE.TorusGeometry(r, r * 0.16, 6, 16, Math.PI), this.mat(0x3a1414, { keep: 1 }), 0, r * 0.5, 0); t.rotation.z = Math.PI; }); }
  wing(sd, c, x, y, z, len, wid, amp = 0.6, sp = 14, shape) {
    return this.grp(x, y, z, () => {
      if (shape) { const s = this.grp(0, 0, 0, () => { const w = this.mesh(shape, c); w.rotation.x = -Math.PI / 2 + 0.9; }); s.scale.x = sd; }
      else { this.s(c, sd * len * 0.5, 0, 0, len * 0.55, 0.035, wid); for (let i = 0; i < 4; i++) { const f = this.s(c, sd * len * (0.45 + i * 0.17), 0, -wid * 0.8, len * 0.09, 0.025, wid * 0.8); f.rotation.y = -sd * (i * 0.25);} }
    }, (g, t) => { g.rotation.z = sd * Math.sin(t * sp) * amp; });
  }
  flame(x, y, z, s = 1) {
    this.grp(x, y, z, () => {
      const a = this.s(this.mat(0xff5a10, { glow: 5 }), 0, 0.08 * s, 0, 0.07 * s, 0.12 * s, 0.07 * s);
      const b = this.spike(this.mat(0xff5a10, { glow: 5 }), 0, 0.12 * s, 0, 0, 0.18 * s, 0, 0.058 * s);
      const c = this.s(this.mat(0xffd040, { glow: 6 }), 0, 0.07 * s, 0, 0.073 * s, 0.07 * s, 0.073 * s);
      a.castShadow = b.castShadow = c.castShadow = false;
    }, (g, t) => { g.scale.set(1 + Math.sin(t * 23) * 0.08, 1 + Math.sin(t * 17) * 0.15, 1); g.rotation.z = Math.sin(t * 9) * 0.12; });
  }
  legs4(c, x, y, z0, z1, r, foot = 0xf4f0e0) {
    this.both((sd) => [z0, z1].forEach((z, i) => this.grp(sd * x, y, z, () => { this.s(c, 0, -y * 0.45, 0, r, y * 0.62, r); for (let k = -1; k <= 1; k++) this.s(foot, k * r * 0.45, -y * 0.92, r * 0.8, r * 0.22); }, (g, t, mv) => { g.rotation.x = Math.sin(t * 12 + i * 3 + sd) * 0.5 * mv; })));
  }
  biped(c, belly, o = {}) {
    const by = o.by || 0.36;
    this.s(c, 0, by, 0, 0.24, 0.3, 0.22);
    if (belly) this.s(belly, 0, by - 0.03, 0.09, 0.18, 0.24, 0.15);
    this.both((sd) => {
      this.grp(sd * 0.15, by - 0.14, 0, () => { this.s(c, 0, -0.06, 0, 0.11, 0.15, 0.13); this.s(c, 0, -(by - 0.14) + 0.05, 0.06, 0.1, 0.06, 0.14); if (o.claws) for (let k = -1; k <= 1; k++) this.s(0xffffff, k * 0.045, -(by - 0.14) + 0.03, 0.2, 0.02); }, (g, t, mv) => { g.rotation.x = Math.sin(t * 12) * 0.6 * mv * sd; });
      this.grp(sd * 0.2, by + 0.14, 0.02, () => { this.tube(o.arm || c, [[0, 0, 0], [sd * 0.12, -0.08, 0.08], [sd * 0.14, -0.14, 0.18]], 0.065, 0.055); }, (g, t, mv) => { g.rotation.x = Math.sin(t * 3) * 0.1 - Math.sin(t * 12) * 0.5 * mv * sd; });
    });
  }
  head(c, x, y, z, rx, ry = rx, rz = rx) { this.s(c, x, y, z, rx, ry, rz); return [x, y, z, rx, ry, rz]; }
}

const bird = (k, c, belly, wingc, crest, beak = 0xe8b090, fierce = false) => {
  k.s(c, 0, 0.34, 0, 0.22, 0.24, 0.28); k.s(belly, 0, 0.32, 0.1, 0.19, 0.21, 0.21);
  const h = k.head(c, 0, 0.62, 0.1, 0.19);
  k.s(belly, 0, 0.58, 0.17, 0.15, 0.13, 0.13);
  k.eyes(h, 0.75, 0.05, 0.06, 0x151515, { dark: !fierce, angry: fierce ? c : 0 });
  if (!fierce) k.both((sd) => k.on(h, 0.95 * sd, 0.05, () => { k.s(0x1a1410, sd * 0.04, 0, -0.02, 0.09, 0.035, 0.05); }));
  k.spike(beak, 0, 0.6, 0.26, 0, -0.04, 0.16, 0.045);
  for (let i = 0; i < crest.length; i++) { const f = k.s(crest[i], (i - (crest.length - 1) / 2) * 0.04, 0.8, 0.0 - i * 0.01, 0.035, 0.05, 0.16 + (fierce ? 0.12 : 0)); f.rotation.x = -0.3; }
  k.both((sd) => { k.wing(sd, wingc, sd * 0.18, 0.44, 0, 0.42, 0.16, 0.35, 5); k.s(0xd09070, sd * 0.09, 0.04, 0.05, 0.05, 0.04, 0.09); k.mesh(CYL, 0xd09070, sd * 0.09, 0.1, 0.03, 0.02, 0.12, 0.02); });
  for (let i = -1; i <= 1; i++) { const f = k.s(crest[0] || wingc, i * 0.06, 0.3, -0.36, 0.05, 0.02, 0.22); f.rotation.set(0.3, -i * 0.3, 0); }
};
const rat = (k, c, belly, tooth = 0.07) => {
  k.s(c, 0, 0.25, -0.05, 0.22, 0.2, 0.3); k.s(belly, 0, 0.2, 0.0, 0.19, 0.17, 0.28);
  k.legs4(c, 0.15, 0.16, 0.14, -0.2, 0.07, belly);
  const h = k.head(c, 0, 0.36, 0.25, 0.19, 0.17, 0.19);
  k.s(belly, 0, 0.31, 0.37, 0.13, 0.09, 0.13); k.s(0xe08080, 0, 0.35, 0.5, 0.03);
  k.eyes(h, 0.55, 0.32, 0.055, 0xc01818);
  k.both((sd) => { k.s(c, sd * 0.15, 0.5, 0.18, 0.09, 0.1, 0.03).rotation.y = sd * 0.4; k.s(0xd8a0a0, sd * 0.152, 0.5, 0.2, 0.055, 0.065, 0.02).rotation.y = sd * 0.4; k.s(0xfffff0, sd * 0.025, 0.23, 0.46, 0.024, tooth * 0.6, 0.015);
    for (let i = -1; i <= 1; i++) k.tube(0x6a5050, [[sd * 0.08, 0.31, 0.43], [sd * 0.2, 0.32 + i * 0.03, 0.44], [sd * 0.32, 0.3 + i * 0.07, 0.4]], 0.006, 0.003); });
  k.grp(0, 0.25, -0.3, () => { k.tube(c, [[0, 0, 0], [0, 0.1, -0.25], [0, 0.35, -0.35], [0, 0.45, -0.2], [0, 0.38, -0.15]], 0.05, 0.02); }, (g, t) => { g.rotation.y = Math.sin(t * 4) * 0.3; });
};
const bulba = (k, c, st) => {
  k.legs4(c, 0.2, 0.24, 0.14, -0.22, 0.11);
  k.s(c, 0, 0.36, -0.05, 0.28, 0.24, 0.34);
  for (const [x, y, z] of [[0.22, 0.46, 0.05], [-0.24, 0.42, -0.15], [0.25, 0.36, -0.25]]) k.s(0x1f7a5a, x, y, z, 0.05, 0.06, 0.07);
  const h = k.head(c, 0, 0.46, 0.3, 0.32, 0.23, 0.26);
  k.eyes(h, 0.62, 0.12, 0.075, 0xd02a30, { w: 0.8, h: 1.2 });
  k.mouth(h, -0.38, 0.13);
  k.on(h, 0, 0.65, () => k.s(0x1f7a5a, 0, 0, 0, 0.06, 0.05, 0.02));
  k.both((sd) => k.spike(c, sd * 0.17, 0.62, 0.28, sd * 0.08, 0.12, 0, 0.07));
  const leaf = (n, r, y, z, tilt) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; k.grp(0, y, z, () => { k.s(0x2f8a35, 0, 0, r * 0.6, r * 0.4, 0.025, r * 0.65).rotation.x = tilt; }).rotation.y = a; } };
  if (st === 0) { k.s(0x3a9a48, 0, 0.66, -0.16, 0.22, 0.2, 0.22); k.spike(0x3a9a48, 0, 0.74, -0.16, 0, 0.2, -0.03, 0.15); for (let i = 0; i < 6; i++) k.grp(0, 0.66, -0.16, () => k.s(0x2c7d3a, 0, 0, 0.2, 0.015, 0.17, 0.03)).rotation.y = i; }
  if (st === 1) { leaf(4, 0.36, 0.6, -0.14, 0.2); k.s(0xe86a9a, 0, 0.78, -0.14, 0.15, 0.2, 0.15); k.spike(0xe86a9a, 0, 0.86, -0.14, 0, 0.2, 0, 0.12); }
  if (st === 2) { k.mesh(CYL, 0x7a5a3a, 0, 0.68, -0.12, 0.08, 0.3, 0.08); leaf(6, 0.42, 0.62, -0.12, 0.25); for (let i = 0; i < 6; i++) k.grp(0, 0.86, -0.12, () => { k.s(0xf2607a, 0, 0, 0.24, 0.14, 0.03, 0.24).rotation.x = -0.15; k.s(0xffffff, 0.04, 0.035, 0.28, 0.03, 0.01, 0.03); }).rotation.y = i * 1.047; k.s(0xf0b030, 0, 0.9, -0.12, 0.12, 0.07, 0.12); }
};
const char = (k, c, st) => {
  k.biped(c, 0xf5dca0, { claws: 1 });
  if (st) k.tube(c, [[0, 0.5, 0], [0, 0.7, 0.02], [0, 0.85, 0.06]], 0.13, 0.11);
  const y = st ? 0.92 : 0.74;
  const h = k.head(c, 0, y, 0.04, 0.22, 0.21, 0.22);
  k.s(c, 0, y - 0.07, 0.2, 0.14, 0.1, 0.13);
  k.eyes(h, 0.55, 0.18, 0.06, 0x2a6ac0, { w: 0.7, h: 1.3, angry: st ? c : 0 });
  k.mouth([0, y - 0.07, 0.2, 0.14, 0.1, 0.13], -0.3, 0.08);
  if (st === 1) k.spike(c, 0, y + 0.1, -0.1, 0, 0.1, -0.25, 0.09);
  if (st === 2) k.both((sd) => { k.spike(c, sd * 0.1, y + 0.12, -0.1, sd * 0.06, 0.14, -0.25, 0.05); k.wing(sd, k.mat(0x2a8a90, { side: THREE.DoubleSide }), sd * 0.12, 0.58, -0.16, 0.9, 0.5, 0.3, 3, flat('cw', [[0, 0], [0.4, 0.5], [1.0, 0.55], [1.1, 0.2], [0.85, 0.15], [0.7, -0.1], [0.5, 0.0], [0.3, -0.2]])); });
  k.grp(0, 0.22, -0.15, () => { k.tube(c, [[0, 0, 0], [0, -0.08, -0.25], [0.08, 0.0, -0.48], [0.15, 0.14, -0.58]], 0.12, 0.04); k.flame(0.15, 0.13, -0.58, 1.2 + st * 0.3); }, (g, t) => { g.rotation.y = Math.sin(t * 2.5) * 0.25; });
};
const squirt = (k, c, st) => {
  k.biped(c, 0xf0dc90);
  k.s(0x9a5a32, 0, 0.38, -0.12, 0.27, 0.31, 0.2);
  k.mesh(TOR, 0xfaf4e4, 0, 0.38, -0.02, 0.26, 0.3, 0.3);
  k.mesh(TOR, 0x7a4428, 0, 0.38, -0.3, 0.1, 0.12, 0.12);
  const h = k.head(c, 0, 0.78, 0.05, 0.25, 0.23, 0.24);
  k.eyes(h, 0.5, 0.05, 0.068, 0x7a2030, { angry: st === 2 ? c : 0 }); k.mouth(h, -0.4, 0.11);
  if (st === 0) k.grp(0, 0.18, -0.25, () => k.tube(c, [[0, 0, 0], [0, -0.02, -0.2], [0, 0.12, -0.34], [0, 0.25, -0.28], [0, 0.2, -0.18]], 0.08, 0.05));
  if (st === 1) { k.both((sd) => k.s(0xcfe4ff, sd * 0.25, 0.92, -0.04, 0.04, 0.14, 0.09).rotation.z = -sd * 0.6); k.s(0xeef4ff, 0, 0.3, -0.45, 0.1, 0.22, 0.2); }
  if (st === 2) k.both((sd) => { const g = k.grp(sd * 0.22, 0.68, -0.12, () => { k.mesh(CYL, k.mat(0x8a8f98, { metalness: 0.6, roughness: 0.3 }), 0, 0, 0.08, 0.08, 0.4, 0.08).rotation.x = 1.4; k.mesh(CYL, 0x111111, 0, 0.035, 0.28, 0.055, 0.01, 0.055).rotation.x = 1.4; }); g.rotation.y = sd * 0.15; });
};
const cater = (k, c, belly, o) => {
  for (let i = 4; i >= 0; i--) { const z = -i * 0.17, y = i === 0 ? 0.42 : i === 1 ? 0.24 : 0.15, r = i ? 0.15 - i * 0.01 : 0.2; k.grp(0, y, z, () => { k.s(c, 0, 0, 0, r); if (i) { k.both((sd) => { k.s(0xf0d040, sd * r * 0.92, 0, 0, 0.02, 0.06, 0.06); k.s(belly, sd * 0.08, -r * 0.85, 0, 0.05); }); } }, (g, t, mv) => { g.position.y = y + Math.max(0, Math.sin(t * 8 - i)) * 0.04 * (0.3 + mv); }); }
  const h = [0, 0.42, 0, 0.2, 0.2, 0.2];
  k.eyes(h, 0.6, 0.1, 0.07, 0x111111, { dark: o.nose, w: 0.8 });
  if (o.nose) { k.s(0xe88a98, 0, 0.38, 0.19, 0.06); k.spike(0xf0f0e8, 0, 0.58, 0, 0, 0.2, 0, 0.07); k.spike(0xf0f0e8, 0, 0.22, -0.7, 0, 0.14, -0.08, 0.05); }
  else k.both((sd) => k.tube(0xe03a30, [[0, 0.58, 0.05], [sd * 0.04, 0.68, 0.06], [sd * 0.12, 0.74, 0.06]], 0.03, 0.025));
};
const star = (k, c, gem, two) => {
  k.float = 0.5;
  const pts = []; for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + 1.5708, r = i % 2 ? 0.2 : 0.52; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  const sh = flat('star', pts, 0.08);
  k.grp(0, 0, 0, () => { k.mesh(sh, c); k.mesh(TOR, k.mat(0xe0b030, { metalness: 0.8, roughness: 0.25 }), 0, 0, 0.07, 0.13, 0.13, 0.15); k.mesh(ROCK, k.mat(gem, { glow: 2.5, side: THREE.DoubleSide, flatShading: true }), 0, 0, 0.09, 0.12, 0.12, 0.08); }, (g, t, mv) => { g.rotation.y = Math.sin(t) * 0.3; if (mv > 0.2) g.rotation.z -= 0.15; else g.rotation.z *= 0.9; });
  if (two) k.grp(0, 0, -0.12, () => { k.mesh(sh, c).rotation.z = 0.6; }, (g, t) => { g.rotation.z = t * 0.8; });
};

const puff = (k, c) => k.head(c, 0, 0.42, 0, 0.42, 0.4, 0.4);

const B = {
  bulbasaur: (k) => bulba(k, 0x5fc4a8, 0), ivysaur: (k) => bulba(k, 0x4aa8a0, 1), venusaur: (k) => bulba(k, 0x3c9a90, 2),
  charmander: (k) => char(k, 0xf07a30, 0), charmeleon: (k) => char(k, 0xd8482c, 1), charizard: (k) => char(k, 0xec8028, 2),
  squirtle: (k) => squirt(k, 0x6ab4e0, 0), wartortle: (k) => squirt(k, 0x6a90e0, 1), blastoise: (k) => squirt(k, 0x3a70c0, 2),
  caterpie: (k) => cater(k, 0x7cc040, 0xe8e090, {}), weedle: (k) => cater(k, 0xc09050, 0xe88a98, { nose: 1 }),
  metapod: (k) => { const m = k.mat(0x6aa83a, { flatShading: true }); k.tube(m, [[0, 0.05, 0.15], [0, 0.35, -0.08], [0, 0.65, -0.05], [0, 0.95, 0.12]], 0.08, 0.1); const h = k.head(m, 0, 0.55, 0.0, 0.24, 0.3, 0.22); k.eyes(h, 0.55, 0.1, 0.06, 0x111111, { h: 0.6 }); },
  kakuna: (k) => { const h = k.head(0xe0b030, 0, 0.62, 0, 0.25, 0.27, 0.23); k.spike(0xe0b030, 0, 0.55, 0, 0, -0.55, 0, 0.23); k.eyes(h, 0.5, 0, 0.06, 0x111111, { dark: 1, w: 1.2, h: 0.7 }); k.both((sd) => k.s(0xc89a28, sd * 0.1, 0.35, 0.14, 0.08, 0.14, 0.05).rotation.z = sd * 0.4); },
  butterfree: (k) => {
    k.float = 0.5; const c = 0x5a4a90; k.s(c, 0, 0, 0, 0.14, 0.2, 0.14);
    const h = k.head(c, 0, 0.28, 0.03, 0.19); k.eyes(h, 0.65, 0.1, 0.085, 0xd02030, { dark: 1 }); k.s(0x90c8f0, 0, 0.22, 0.2, 0.05);
    const sh = flat('bf', [[0, 0], [0.3, 0.5], [0.7, 0.55], [0.65, 0.1], [0.5, -0.35], [0.2, -0.35], [0, -0.05]], 0.02, true);
    k.both((sd) => { k.tube(0x222222, [[sd * 0.05, 0.42, 0.05], [sd * 0.1, 0.6, 0.1], [sd * 0.2, 0.65, 0.15]], 0.012, 0.012); k.s(0x90c8f0, sd * 0.1, -0.15, 0.08, 0.05);
      k.grp(sd * 0.1, 0.05, -0.08, () => { k.grp(0, 0, 0, () => { k.mesh(sh, 0x222233, 0, 0, -0.02, 1.1, 1.1, 1); k.mesh(sh, 0xf4f4ff, 0.03, 0.02, 0, 0.95, 0.95, 1); k.s(0x333344, 0.4, 0.22, 0.02, 0.25, 0.012, 0.01).rotation.z = 0.5; k.s(0x333344, 0.3, -0.08, 0.02, 0.2, 0.012, 0.01).rotation.z = -0.4; }).scale.x = sd; }, (g, t) => { g.rotation.y = sd * (0.4 + Math.sin(t * 10) * 0.5); }); });
  },
  beedrill: (k) => {
    k.float = 0.5; const y = 0xf0c020, kk = 0x222222; k.s(y, 0, 0, 0, 0.14, 0.16, 0.14);
    k.grp(0, -0.08, -0.08, () => { for (let i = 0; i < 5; i++) { const r = [0.13, 0.18, 0.18, 0.14, 0.09][i]; k.s(i % 2 ? kk : y, 0, -i * 0.08, -i * 0.04, r, 0.08, r); } k.spike(0xeeeeee, 0, -0.36, -0.18, 0, -0.18, -0.08, 0.05); });
    const h = k.head(y, 0, 0.26, 0.05, 0.17); k.eyes(h, 0.6, 0.05, 0.08, 0xd01828, { dark: 1, angry: y });
    k.both((sd) => { k.tube(kk, [[sd * 0.1, 0.05, 0.05], [sd * 0.22, -0.02, 0.12]], 0.025, 0.025); k.spike(0xf0f0f0, sd * 0.22, 0, 0.1, sd * 0.05, -0.05, 0.35, 0.07); k.wing(sd, k.mat(0xdff4ff, { transparent: true, opacity: 0.6 }), sd * 0.1, 0.1, -0.1, 0.4, 0.1, 0.4, 30); k.tube(kk, [[sd * 0.05, 0.4, 0.08], [sd * 0.1, 0.55, 0.15], [sd * 0.18, 0.55, 0.25]], 0.012, 0.012); });
  },
  pidgey: (k) => bird(k, 0x9a6438, 0xf0d8a8, 0x8a5830, [0xf0d8a8, 0x9a6438]),
  pidgeotto: (k) => bird(k, 0x8a5430, 0xf0d8a8, 0x7a4a2a, [0xd84040, 0xe86050, 0xd84040], 0xe8b090, true),
  spearow: (k) => bird(k, 0x7a4a30, 0xd8c0a0, 0xb8453a, [0x6a3a28, 0x5a3020, 0x6a3a28], 0xe89888, true),
  rattata: (k) => rat(k, 0x8a64b0, 0xf0e4c8), raticate: (k) => rat(k, 0xb08040, 0xf4e8c8, 0.14),
  ekans: (k) => { const c = 0x9a5ab8; for (let i = 0; i <= 16; i++) { const t = i / 16, x = Math.sin(t * 7) * 0.22 * Math.min(1, t * 3), z = 0.05 - t * 1.1, y = t < 0.25 ? 0.12 + (1 - t / 0.25) ** 2 * 0.45 : 0.1; k.grp(x, y, z, () => { k.s(i > 14 ? 0xe8c040 : c, 0, 0, 0, (0.12 - t * 0.07), (0.12 - t * 0.07), 0.14 - t * 0.07); if (i === 1) k.mesh(TOR, 0xe8c040, 0, 0, 0, 0.11, 0.11, 0.15); }, (g, tt) => { g.position.x = x + Math.sin(tt * 3 + i * 0.5) * 0.04 * t; }); }
    const h = k.head(c, 0, 0.66, 0.1, 0.17, 0.13, 0.22); k.eyes(h, 0.7, 0.35, 0.05, 0xe8c020, { angry: c }); k.on(h, 0, -0.3, () => k.s(0xe04070, 0, -0.02, 0.04, 0.02, 0.01, 0.08)); },
  pikachu: (k) => {
    const c = 0xf8cc28; k.biped(c, 0); const h = k.head(c, 0, 0.74, 0.03, 0.28, 0.23, 0.24);
    k.eyes(h, 0.45, 0.12, 0.045, 0x151010, { dark: 1 }); k.mouth(h, -0.25, 0.05); k.on(h, 0, -0.02, () => k.s(0x111111, 0, 0, 0, 0.015, 0.01, 0.01));
    k.both((sd) => { k.on(h, 0.85 * sd, -0.25, () => k.s(0xe83a28, 0, 0, 0, 0.065, 0.065, 0.02)); k.grp(sd * 0.14, 0.88, 0, () => { k.s(c, 0, 0.14, 0, 0.065, 0.18, 0.04); k.s(0x1a1a1a, 0, 0.3, 0, 0.045, 0.08, 0.035); }, (g, t) => { g.rotation.z = -sd * (0.5 + Math.sin(t * 2) * 0.08); }); });
    k.s(0x8a5020, 0, 0.42, -0.2, 0.15, 0.03, 0.04); k.s(0x8a5020, 0, 0.32, -0.21, 0.15, 0.03, 0.04);
    k.grp(0, 0.25, -0.18, () => { k.mesh(flat('bolt', [[0, 0], [0.08, -0.02], [0.2, 0.25], [0.12, 0.25], [0.3, 0.45], [0.22, 0.47], [0.5, 0.8], [0.65, 0.6], [0.38, 0.35], [0.45, 0.33], [0.28, 0.12], [0.32, 0.1], [0.12, -0.08]]), c).rotation.y = Math.PI / 2; }, (g, t) => { g.rotation.y = Math.sin(t * 3) * 0.3; });
  },
  sandshrew: (k) => { const c = 0xe0c070; k.biped(c, 0xf8f0d8, { claws: 1 }); const m = k.mat(0xd8b060, { flatShading: true }); for (let i = 0; i < 14; i++) { const a = (i % 5) - 2, row = Math.floor(i / 5); const o = k.mesh(new THREE.BoxGeometry(0.12, 0.1, 0.06), m, Math.sin(a * 0.6) * 0.22, 0.24 + row * 0.13, -Math.cos(a * 0.6) * 0.2); o.rotation.y = -a * 0.6; }
    const h = k.head(c, 0, 0.72, 0.06, 0.21, 0.19, 0.21); k.s(c, 0, 0.68, 0.24, 0.1, 0.08, 0.12); k.eyes(h, 0.55, 0.2, 0.045, 0x203060); k.both((sd) => k.spike(c, sd * 0.13, 0.85, 0, sd * 0.06, 0.12, 0, 0.06)); k.spike(c, 0, 0.15, -0.15, 0, -0.05, -0.4, 0.12); },
  nidoran: (k) => { const c = 0x9ab8e8; k.legs4(c, 0.17, 0.18, 0.12, -0.2, 0.09); k.s(c, 0, 0.3, -0.05, 0.24, 0.22, 0.3); const h = k.head(c, 0, 0.46, 0.24, 0.22, 0.2, 0.22); k.eyes(h, 0.55, 0.15, 0.065, 0xc02030, { w: 1, h: 0.8 }); k.s(0xffffff, 0, 0.36, 0.44, 0.04, 0.04, 0.02);
    k.both((sd) => { k.grp(sd * 0.15, 0.58, 0.2, () => { k.s(c, 0, 0.15, 0, 0.1, 0.2, 0.03); k.s(0x3a7a80, 0, 0.15, 0.02, 0.06, 0.14, 0.02); }).rotation.z = -sd * 0.6; k.s(0x4a68b0, sd * 0.2, 0.38, -0.1, 0.05, 0.08, 0.08); k.s(0x4a68b0, sd * 0.17, 0.3, 0.05, 0.07, 0.05, 0.05); }); for (let i = 0; i < 3; i++) k.spike(0x7a98d8, 0, 0.48 - i * 0.03, -i * 0.1, 0, 0.12, -0.06, 0.04); },
  clefairy: (k) => { const c = 0xf8b8c0; const h = puff(k, c); k.eyes(h, 0.4, 0.1, 0.06, 0x151010, { dark: 1, w: 0.6, h: 1.3 }); k.mouth(h, -0.2, 0.07); k.mesh(TOR, c, 0, 0.8, 0.18, 0.08, 0.08, 0.2);
    k.both((sd) => { k.spike(c, sd * 0.22, 0.68, 0, sd * 0.15, 0.25, 0, 0.12); k.spike(0x7a5040, sd * 0.31, 0.83, 0, sd * 0.07, 0.12, 0, 0.06); k.s(c, sd * 0.4, 0.42, 0.05, 0.12, 0.07, 0.07); k.s(c, sd * 0.2, 0.06, 0.08, 0.12, 0.07, 0.15); k.wing(sd, 0xffd0d8, sd * 0.25, 0.55, -0.25, 0.2, 0.1, 0.3, 6); k.on(h, 0.7 * sd, -0.15, () => k.s(0xf08898, 0, 0, 0, 0.06, 0.04, 0.015)); });
    k.tube(c, [[0, 0.25, -0.35], [0, 0.3, -0.55], [0, 0.5, -0.55], [0, 0.5, -0.42]], 0.1, 0.08); },
  jigglypuff: (k) => { const c = 0xf8b0d0; const h = puff(k, c); k.eyes(h, 0.45, 0.12, 0.11, 0x30a0c0, { w: 1, h: 1.05 }); k.mouth(h, -0.35, 0.07); k.mesh(TOR, c, 0, 0.78, 0.26, 0.1, 0.1, 0.3).rotation.x = 1.0;
    k.both((sd) => { k.spike(c, sd * 0.22, 0.7, 0, sd * 0.12, 0.2, 0, 0.11); k.spike(0x222222, sd * 0.25, 0.76, 0.07, sd * 0.06, 0.1, 0.02, 0.05); k.s(c, sd * 0.42, 0.35, 0.05, 0.1, 0.06, 0.06); k.s(c, sd * 0.18, 0.05, 0.1, 0.12, 0.06, 0.16); }); },
  zubat: (k) => { k.float = 0.7; const c = 0x5a78d0; k.s(c, 0, 0.1, 0, 0.17, 0.2, 0.15); k.s(0x3a1030, 0, 0.08, 0.11, 0.11, 0.1, 0.06); const sh = flat('zw', [[0, 0.05], [0.25, 0.3], [0.6, 0.25], [0.7, -0.05], [0.52, -0.05], [0.42, -0.22], [0.25, -0.12], [0.05, -0.15]]);
    k.both((sd) => { k.spike(c, sd * 0.08, 0.24, 0, sd * 0.1, 0.25, 0, 0.07); k.spike(0x904a90, sd * 0.1, 0.28, 0.03, sd * 0.07, 0.17, 0.02, 0.04); k.both((u) => k.spike(0xffffff, sd * 0.05, 0.08 + u * 0.08, 0.16, 0, -u * 0.05, 0, 0.018)); k.tube(c, [[sd * 0.05, -0.05, 0], [sd * 0.08, -0.25, -0.02], [sd * 0.13, -0.4, 0.03]], 0.025, 0.015); k.wing(sd, 0x8a5ab0, sd * 0.12, 0.12, 0, 0.6, 0.3, 0.6, 14, sh); }); },
  oddish: (k) => { const h = k.head(0x4a5aa8, 0, 0.36, 0, 0.3, 0.28, 0.28); k.eyes(h, 0.35, 0.05, 0.035, 0xe02020, { dark: 1, w: 0.7, h: 1.5 }); k.mouth(h, -0.3, 0.06); k.both((sd) => k.grp(sd * 0.13, 0.12, 0, () => k.s(0x4a5aa8, 0, -0.06, 0.03, 0.08, 0.07, 0.11), (g, t, mv) => { g.rotation.x = Math.sin(t * 14) * mv * sd * 0.6; }));
    for (let i = 0; i < 5; i++) k.grp(0, 0.58, 0, (g) => { g.rotation.y = i * 1.257; k.grp(0, 0, 0, () => k.s(0x3aa040, 0, 0.22, 0, 0.09, 0.26, 0.02), (l, t) => { l.rotation.x = 0.45 + (i % 2) * 0.3 + Math.sin(t * 3 + i) * 0.08; }); }); },
  paras: (k) => { const c = 0xe8702a; k.s(c, 0, 0.22, 0, 0.28, 0.16, 0.32); const h = k.head(c, 0, 0.24, 0.25, 0.2, 0.15, 0.15); k.eyes(h, 0.5, 0.2, 0.055, 0x111111);
    k.both((sd) => { for (let i = 0; i < 3; i++) k.tube(c, [[sd * 0.2, 0.2, 0.05 - i * 0.12], [sd * 0.38, 0.15, 0.05 - i * 0.14], [sd * 0.42, 0, 0.05 - i * 0.16]], 0.04, 0.01); k.spike(c, sd * 0.15, 0.18, 0.32, sd * 0.1, -0.08, 0.25, 0.07);
      k.mesh(CYL, 0xf0e0c0, sd * 0.13, 0.42, -0.08, 0.04, 0.12, 0.04); k.mesh(HALF, 0xd8383a, sd * 0.13, 0.45, -0.08, 0.17, 0.15, 0.17); for (let i = 0; i < 5; i++) k.s(0xf8d860, sd * 0.13 + Math.cos(i * 1.3) * 0.11, 0.56, -0.08 + Math.sin(i * 1.3) * 0.11, 0.035, 0.025, 0.035); }); },
  mankey: (k) => { const c = 0xf0e6d0, b = 0x9a6448; const h = k.head(c, 0, 0.55, 0, 0.34); for (let i = 0; i < 40; i++) { const y = 1 - (i / 39) * 2, r = Math.sqrt(1 - y * y), a = i * 2.4, d = V(Math.cos(a) * r, y, Math.sin(a) * r); if (d.z > 0.5) continue; k.spike(c, d.x * 0.3, 0.55 + d.y * 0.3, d.z * 0.3, d.x * 0.1, d.y * 0.1, d.z * 0.1, 0.06); }
    k.eyes(h, 0.38, 0.18, 0.06, 0x301010, { angry: c }); k.s(0xf0a090, 0, 0.49, 0.33, 0.08, 0.06, 0.05); k.both((sd) => { k.s(0x602020, sd * 0.025, 0.49, 0.378, 0.012, 0.02, 0.01); k.spike(c, sd * 0.1, 0.85, 0, sd * 0.08, 0.18, 0, 0.06); k.grp(sd * 0.14, 0.3, 0, () => { k.tube(b, [[0, 0, 0], [0, -0.24, 0]], 0.05, 0.05); k.s(b, 0, -0.25, 0.05, 0.08, 0.05, 0.11); }, (g, t, mv) => { g.rotation.x = Math.sin(t * 12) * mv * sd * 0.6; }); k.grp(sd * 0.3, 0.55, 0, () => { k.tube(b, [[0, 0, 0], [sd * 0.15, 0, 0.1], [sd * 0.15, 0.12, 0.22]], 0.05, 0.05); k.s(b, sd * 0.15, 0.14, 0.24, 0.09); }, (g, t) => { g.rotation.x = Math.sin(t * 8 + sd) * 0.25; }); }); k.tube(b, [[0, 0.4, -0.3], [0, 0.3, -0.5], [0.1, 0.5, -0.6]], 0.04, 0.04); },
  psyduck: (k) => { const c = 0xf0c838, b = 0xf8e8b0; k.s(c, 0, 0.34, 0, 0.27, 0.3, 0.25); const h = k.head(c, 0, 0.8, 0.02, 0.27, 0.26, 0.25); k.s(b, 0, 0.72, 0.28, 0.16, 0.05, 0.14); k.both((sd) => k.on(h, 0.42 * sd, 0.18, () => { k.s(0xffffff, 0, 0, 0, 0.07, 0.07, 0.02); k.s(0x111111, 0, 0, 0.02, 0.015); k.s(c, sd * 0.2, -0.15, 0.02, 0.07, 0.18, 0.08); }));
    for (let i = -1; i <= 1; i++) k.tube(0x111111, [[i * 0.02, 1.04, 0], [i * 0.06, 1.2, 0]], 0.01, 0.01); k.both((sd) => { k.tube(c, [[sd * 0.2, 0.48, 0], [sd * 0.34, 0.6, 0.05], [sd * 0.28, 0.75, 0.08]], 0.07, 0.07); k.s(b, sd * 0.14, 0.04, 0.1, 0.11, 0.04, 0.15); }); },
  abra: (k) => { k.float = 0.3; const c = 0xe0b040, b = 0x7a5030; k.s(c, 0, 0.1, 0, 0.17, 0.22, 0.15); k.s(b, 0, 0.26, 0, 0.24, 0.1, 0.17); const h = k.head(c, 0, 0.5, 0.03, 0.18, 0.15, 0.17); k.s(c, 0, 0.45, 0.17, 0.1, 0.07, 0.12);
    k.both((sd) => { k.on(h, 0.5 * sd, 0.2, () => k.s(0x201008, 0, 0, 0, 0.05, 0.008, 0.01).rotation.z = sd * 0.4); k.spike(c, sd * 0.1, 0.58, 0, sd * 0.1, 0.18, 0, 0.07); k.spike(c, sd * 0.14, 0.48, 0, sd * 0.12, -0.03, 0, 0.05); k.s(c, sd * 0.14, -0.1, 0.12, 0.2, 0.08, 0.1).rotation.y = sd * 0.5; k.tube(c, [[sd * 0.22, 0.25, 0], [sd * 0.3, 0.08, 0.05], [sd * 0.2, 0, 0.2]], 0.05, 0.05); }); k.tube(c, [[0, -0.05, -0.12], [0.1, -0.1, -0.35], [0.2, 0.1, -0.5]], 0.11, 0.04); },
  geodude: (k) => { k.float = 0.35; const m = k.mat(0x8c8278, { flatShading: true, roughness: 0.95, clearcoat: 0, sheen: 0 }); k.mesh(ROCK, m, 0, 0.1, 0, 0.32, 0.28, 0.3); const h = [0, 0.1, 0, 0.33, 0.29, 0.32]; k.eyes(h, 0.4, 0.15, 0.06, 0x111111, { angry: m }); k.mouth(h, -0.35, 0.12);
    k.both((sd) => k.grp(sd * 0.28, 0.08, 0, () => { k.tube(m, [[0, 0, 0], [sd * 0.25, -0.02, 0.05], [sd * 0.3, 0.2, 0.12]], 0.07, 0.08); k.mesh(ROCK, m, sd * 0.3, 0.28, 0.14, 0.13); }, (g, t) => { g.rotation.z = sd * Math.sin(t * 4) * 0.15; })); },
  onix: (k) => { const m = k.mat(0x8e9096, { flatShading: true, roughness: 0.95, clearcoat: 0, sheen: 0 }); for (let i = 0; i < 14; i++) { const t = i / 13, s = 0.24 - t * 0.15; const up = 1 - clamp(t / 0.4, 0, 1); const x = Math.sin(t * 9) * 0.3 * clamp(t * 2, 0, 1), y = s * 0.9 + up * 1.1, z = 0.1 - t * 2.2; k.grp(x, y, z, () => k.mesh(ROCK, m, 0, 0, 0, s, s * 0.9, s).rotation.set(i, i * 2, 0), (g, tt) => { g.position.x = x + Math.sin(tt * 1.5 - i * 0.5) * 0.05; }); }
    const h = [0, 1.5, 0.2, 0.26, 0.2, 0.36]; k.mesh(ROCK, m, ...h); k.mesh(ROCK, m, 0, 1.34, 0.3, 0.18, 0.08, 0.26); k.eyes(h, 0.65, 0.3, 0.07, 0x111111, { angry: m }); k.spike(m, 0, 1.62, 0.1, 0, 0.35, -0.1, 0.08); },
  staryu: (k) => star(k, 0xb08048, 0xff2030, false), starmie: (k) => star(k, 0x7050b0, 0xff2060, true),
  magikarp: (k) => { k.float = 0.45; const c = 0xf05a28, f = 0xf8d050; const h = k.head(c, 0, 0, 0, 0.2, 0.3, 0.36); k.eyes(h, 0.9, 0.25, 0.1, 0x111111, { w: 1, h: 1 }); k.mesh(TOR, 0xf8a0a0, 0, -0.1, 0.35, 0.08, 0.08, 0.15); k.s(0x301010, 0, -0.1, 0.35, 0.07, 0.07, 0.02);
    for (let i = 0; i < 3; i++) k.spike(f, 0, 0.25, 0.12 - i * 0.12, 0, 0.22 - i * 0.03, -0.08, 0.07); k.spike(f, 0, -0.26, 0, 0, -0.15, -0.08, 0.07); k.both((sd) => { k.s(0xffffff, sd * 0.3, -0.1, 0, 0.18, 0.02, 0.1).rotation.z = -sd * 0.4; k.tube(f, [[sd * 0.08, -0.1, 0.3], [sd * 0.25, -0.15, 0.4], [sd * 0.35, -0.35, 0.4]], 0.02, 0.01); }); k.grp(0, 0, -0.32, () => k.both((u) => k.s(0xffffff, 0, u * 0.12, -0.2, 0.02, 0.1, 0.22).rotation.x = u * 0.6), (g, t) => { g.rotation.y = Math.sin(t * 8) * 0.5; }); },
  gyarados: (k) => { const c = 0x3a7ad0; for (let i = 0; i < 24; i++) { const t = i / 23, s = 0.22 - t * 0.15, up = 1 - clamp(t / 0.4, 0, 1), x = Math.sin(t * 9) * 0.3 * clamp(t * 2, 0, 1), y = s + up * 1.2 + Math.abs(Math.sin(t * 8)) * 0.12, z = 0.1 - t * 2.4; k.grp(x, y, z, () => { k.s(c, 0, 0, 0, s); k.s(0xe8dca0, 0, -s * 0.2, s * 0.3, s * 0.8, s * 0.85, s * 0.8); if (i % 2) k.spike(0xffffff, 0, s * 0.8, -s * 0.4, 0, s, -s * 0.6, 0.05); }, (g, tt) => { g.position.x = x + Math.sin(tt * 2 - i * 0.4) * 0.05; }); }
    const h = k.head(c, 0, 1.6, 0.25, 0.28, 0.25, 0.34); k.s(0x401010, 0, 1.48, 0.45, 0.2, 0.14, 0.15); k.s(c, 0, 1.38, 0.42, 0.2, 0.07, 0.2); for (let i = -2; i <= 2; i++) k.spike(0xffffff, i * 0.07, 1.58 - Math.abs(i) * 0.02, 0.6 - Math.abs(i) * 0.04, 0, -0.09, 0, 0.025); k.eyes(h, 0.7, 0.45, 0.07, 0xd01010, { angry: c }); for (let i = -1; i <= 1; i++) k.spike(0x2a5aa8, i * 0.08, 1.78, 0.2, i * 0.1, 0.3, -0.08, 0.08); k.both((sd) => { k.s(0xffffff, sd * 0.32, 1.65, 0.1, 0.12, 0.15, 0.02); k.tube(0xa8d0f0, [[sd * 0.2, 1.5, 0.45], [sd * 0.45, 1.4, 0.55], [sd * 0.6, 1.15, 0.5]], 0.02, 0.01); }); },
  omanyte: (k) => { const c = 0x78c0e8; k.float = 0.1; k.s(0xf0e4c8, 0, 0.55, -0.1, 0.18, 0.36, 0.36); k.both((sd) => { k.mesh(TOR, 0xb8a480, sd * 0.16, 0.55, -0.1, 0.2, 0.2, 0.1).rotation.y = Math.PI / 2; k.mesh(TOR, 0xb8a480, sd * 0.18, 0.55, -0.1, 0.09, 0.09, 0.1).rotation.y = Math.PI / 2; }); const h = k.head(c, 0, 0.38, 0.2, 0.2, 0.18, 0.16); k.eyes(h, 0.5, 0.25, 0.07, 0x111111, { w: 0.6, h: 1.4 }); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.28; k.grp(0, 0.3, 0.15, () => k.tube(c, [[Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1], [Math.cos(a) * 0.25, -0.2, Math.sin(a) * 0.25], [Math.cos(a) * 0.4, -0.25, Math.sin(a) * 0.4]], 0.04, 0.02), (g, t) => { g.rotation.z = Math.sin(t * 4 + i) * 0.12; }); } },
  kabuto: (k) => { k.mesh(HALF, k.mat(0x9a6a40, { side: THREE.DoubleSide, clearcoat: 0.8 }), 0, 0.12, 0, 0.45, 0.32, 0.5); k.s(0x111111, 0, 0.14, 0.05, 0.4, 0.12, 0.42); k.both((sd) => { k.s(k.mat(0xff3060, { glow: 2 }), sd * 0.12, 0.1, 0.47, 0.06, 0.02, 0.02); k.s(0x111111, sd * 0.15, 0.36, 0.28, 0.03); for (let i = 0; i < 2; i++) k.spike(0xe0c050, sd * 0.2, 0.12, 0.1 + i * 0.15, sd * 0.1, -0.12, 0.1, 0.04); }); },
};
const SIZE = { ivysaur: 1.35, venusaur: 1.9, charmeleon: 1.3, charizard: 1.9, wartortle: 1.3, blastoise: 1.9, caterpie: 0.75, weedle: 0.75, pidgey: 0.85, rattata: 0.85, spearow: 0.9, pidgeotto: 1.3, raticate: 1.4, onix: 1.8, gyarados: 1.8, pikachu: 0.85, geodude: 1.1, staryu: 1, starmie: 1.4, beedrill: 1.3, butterfree: 1.2, zubat: 1.1 };

export function makeCreature(id, shiny = false) {
  const hd = makeHDCreature(id, shiny); if (hd) return hd;
  const k = new Kit(shiny); B[id](k);
  const s = SIZE[id] || 1; k.g = k.body;
  const box = new THREE.Box3().setFromObject(k.body);
  if (k.float) k.body.position.y = k.float - Math.min(box.min.y, 0) - 0.1;
  const baseY = k.body.position.y;
  k.root.scale.setScalar(s);
  const height = (box.max.y + baseY) * s, radius = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 0.5 * s;
  let t = rand(0, 10), act = 0;
  const c = {
    obj: k.root, body: k.body, height, radius, float: !!k.float, move: 0, lunge: 0, wobble: 0,
    update(dt) {
      t += dt; for (const a of k.anims) a(t, c.move);
      act = c.wobble = Math.max(0, c.wobble - dt * 2);
      const br = Math.sin(t * 3) * 0.025;
      k.body.scale.set(1 - br * 0.5, 1 + br, 1 - br * 0.5);
      k.body.position.y = baseY + (k.float ? Math.sin(t * 2.4) * 0.07 : Math.abs(Math.sin(t * 10)) * 0.08 * c.move + Math.max(0, Math.sin(t * 3)) * 0.015);
      k.body.rotation.z = Math.sin(t * 40) * 0.2 * act; k.body.rotation.x = c.lunge * 0.3;
    },
    flash(col = 0xffffff, v = 0) { for (const m of k.mats) { if (v > 0) { m.emissive.set(col); m.emissiveIntensity = v; } else { m.emissive.copy(m.userData.e); m.emissiveIntensity = m.userData.ei; } } },
    dispose() { k.mats.forEach((m) => m.dispose()); k.root.removeFromParent(); },
  };
  c.scale = s; c.center = (box.min.y + box.max.y) / 2 * s + baseY * s; c.zoff = (box.min.z + box.max.z) / 2 * s;
  return c;
}
export const CREATURE_IDS = Object.keys(B);

export function makeBall(kind = 'pokeball', r = 0.12) {
  const g = new THREE.Group();
  const M = (c, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.2, clearcoat: 1, ...o });
  const top = new THREE.Group(); g.add(top);
  const tm = new THREE.Mesh(HALF, M(kind === 'greatball' ? 0x2266dd : 0xe02020)); tm.scale.setScalar(r); top.add(tm);
  if (kind === 'greatball') for (const s of [-1, 1]) { const st = new THREE.Mesh(SPH, M(0xe02020)); st.scale.set(r * 0.2, r * 0.5, r * 0.6); st.position.set(s * r * 0.6, r * 0.5, 0); st.rotation.z = -s * 0.8; top.add(st); }
  const bm = new THREE.Mesh(HALF, M(0xf4f4f4)); bm.scale.setScalar(r); bm.rotation.x = Math.PI; g.add(bm);
  const band = new THREE.Mesh(CYL, M(0x151515)); band.scale.set(r * 1.02, r * 0.14, r * 1.02); g.add(band);
  const btnM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.3 });
  const b1 = new THREE.Mesh(CYL, M(0x151515)); b1.scale.set(r * 0.3, r * 0.2, r * 0.3); b1.rotation.x = Math.PI / 2; b1.position.z = r * 0.95;
  const b2 = new THREE.Mesh(CYL, btnM); b2.scale.set(r * 0.18, r * 0.24, r * 0.18); b2.rotation.x = Math.PI / 2; b2.position.z = r * 0.98; g.add(b1, b2);
  g.traverse((o) => (o.castShadow = true)); g.userData = { top, btn: btnM };
  return g;
}

// ---------- humans ----------
export const LOOKS = {
  red: { skin: 0xf0c09a, top: 0xc8202a, top2: 0xf4f4f4, legs: 0x2c4a80, hair: 0x1c1410, hat: 0xc8202a, pack: 0xe0a020, shoe: 0x8a1a20 },
  blue: { skin: 0xf0c09a, top: 0x5a3a80, legs: 0x6a5040, hair: 0x9a5a2a, spiky: 1, shoe: 0x302020 },
  oak: { skin: 0xecb894, top: 0xeeeeea, top2: 0x8a2020, legs: 0x8a7a60, hair: 0xa8a098, coat: 1, shoe: 0x3a2a20 },
  mom: { skin: 0xf0c09a, top: 0x4a8ac0, legs: 0xf4f4f4, hair: 0x6a3a20, long: 1, shoe: 0xa04a4a, skirt: 0x3a6aa0 },
  nurse: { skin: 0xf4c4a4, top: 0xf07090, top2: 0xffffff, legs: 0xf4c4a4, hair: 0xf088a8, long: 1, skirt: 0xf07090, hat: 0xffffff, nurse: 1, shoe: 0xffffff },
  clerk: { skin: 0xe8b490, top: 0x3a6ab0, top2: 0x2a4a80, legs: 0x333344, hair: 0x3a2a20, shoe: 0x222222 },
  bug: { skin: 0xf0c09a, top: 0xf4f4f0, legs: 0x3a5a3a, hair: 0x2a1a10, straw: 1, shoe: 0x504030, short: 1 },
  kid: { skin: 0xf0c09a, top: 0xe8b020, legs: 0x2a4a8a, hair: 0x2a1a10, cap: 0x2a6ad0, shoe: 0xdddddd, short: 1 },
  lass: { skin: 0xf4c4a4, top: 0xf0f0f0, legs: 0xf4c4a4, hair: 0x5a3018, long: 1, skirt: 0x2a4a90, shoe: 0xa03030 },
  brock: { skin: 0xb88058, top: 0x6a7a3a, top2: 0xe08030, legs: 0x6a5040, hair: 0x3a2414, spiky: 1, shoe: 0x444444, squat: 1 },
  hiker: { skin: 0xd09a70, top: 0x9a6a3a, legs: 0x5a4a3a, hair: 0x2a1a10, pack: 0x6a5a30, shoe: 0x3a2a1a, squat: 1, beard: 1 },
  rocket: { skin: 0xe8b490, top: 0x1c1c24, top2: 0xd01020, legs: 0x1c1c24, hair: 0x1a1a1a, cap: 0x15151c, shoe: 0x888888, R: 1 },
  nerd: { skin: 0xf0c8a8, top: 0xf4f4f4, top2: 0xa02020, legs: 0x404050, hair: 0x302820, glasses: 1, shoe: 0x222222 },
  misty: { skin: 0xf4c4a4, top: 0xf0d040, legs: 0xf4c4a4, hair: 0xf07a20, pony: 1, skirt: 0x3a6ac0, shorts: 0x3a6ac0, shoe: 0xd03030 },
  swimmer: { skin: 0xe0a880, top: 0x2a8ad0, legs: 0xe0a880, hair: 0x202020, shorts: 0x2a8ad0, shoe: 0xffffff },
  oldman: { skin: 0xe0b090, top: 0x7a6a50, legs: 0x4a4038, hair: 0xdddddd, shoe: 0x2a2018, beard: 1 },
  bill: { skin: 0xf0c09a, top: 0x3a9a6a, top2: 0xf0f0f0, legs: 0x5a5a70, hair: 0x4a3020, spiky: 1, shoe: 0x333333 },
};

const humanGeo = {};
const HG = (key, f) => humanGeo[key] || (humanGeo[key] = f());
const hmat = {};
export function makeHuman(look) {
  const L = typeof look === 'string' ? LOOKS[look] : look;
  const hd = makeHDHuman(look, L); if (hd) return hd;
  const mat = (c, r = 0.7) => (hmat[c + '_' + r] ||= new THREE.MeshStandardMaterial({ color: c, roughness: r }));
  const root = new THREE.Group(), rig = new THREE.Group(); root.add(rig);
  const M = (p, geo, c, x, y, z, sx, sy, sz, r) => { const o = new THREE.Mesh(geo, mat(c, r)); o.position.set(x, y, z); o.scale.set(sx, sy ?? sx, sz ?? sx); o.castShadow = true; p.add(o); return o; };
  const grp = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };
  const limb = HG('limb', () => new THREE.CapsuleGeometry(1, 3, 4, 10).translate(0, -1.5, 0));
  const Lb = (p, c, r, len, y = 0) => M(p, limb, c, 0, y, 0, r, len / 3, r);
  const torso = HG('torso', () => new THREE.LatheGeometry([[0, -0.05], [0.15, -0.04], [0.16, 0.05], [0.145, 0.18], [0.18, 0.34], [0.17, 0.42], [0.1, 0.48], [0, 0.49]].map((p) => new THREE.Vector2(...p)), 18));
  const chest = grp(rig, 0, 0.78, 0);
  M(chest, torso, L.top, 0, 0, 0, L.squat ? 1.3 : 1, 1, L.squat ? 0.95 : 0.72);
  if (L.top2) M(chest, SPH, L.top2, 0, 0.26, L.squat ? 0.12 : 0.085, 0.07, 0.2, 0.05);
  if (L.R) { const c = hmat.R ||= (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#ff2030'; g.font = '900 56px Arial'; g.textAlign = 'center'; g.fillText('R', 32, 52); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, transparent: true }); })(); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), c); p.position.set(0, 0.3, 0.14); chest.add(p); }
  if (L.coat) M(chest, CYL, L.top, 0, -0.08, -0.01, 0.19, 0.5, 0.14);
  if (L.skirt && !L.shorts) M(chest, HG('skirt', () => new THREE.CylinderGeometry(0.15, 0.27, 0.3, 16)), L.skirt, 0, -0.08, 0, 1, 1, 0.85);
  M(chest, SPH, L.shorts || (L.skirt || L.legs), 0, -0.02, 0, 0.165, 0.11, 0.12);
  if (L.pack) { M(chest, SPH, L.pack, 0, 0.25, -0.18, 0.17, 0.2, 0.11); M(chest, SPH, L.pack, 0, 0.16, -0.27, 0.11, 0.08, 0.05); for (const s of [-1, 1]) M(chest, TOR, 0x5a3a10, s * 0.12, 0.33, -0.02, 0.11, 0.14, 0.1).rotation.y = Math.PI / 2; }
  M(chest, CYL, L.skin, 0, 0.5, 0, 0.05, 0.1, 0.05);
  const head = grp(chest, 0, 0.68, 0.01);
  M(head, SPH, L.skin, 0, 0, 0, 0.19, 0.2, 0.185, 0.6);
  M(head, SPH, L.skin, 0, -0.03, 0.185, 0.018, 0.02, 0.02, 0.6);
  for (const s of [-1, 1]) {
    M(head, SPH, L.skin, s * 0.185, -0.01, 0, 0.03, 0.045, 0.03, 0.6);
    if (L.squat && !L.beard) M(head, SPH, 0x1a100c, s * 0.07, 0, 0.172, 0.028, 0.007, 0.01);
    else { M(head, SPH, 0x1a100c, s * 0.07, 0, 0.168, 0.024, 0.036, 0.015, 0.1); M(head, SPH, 0xffffff, s * 0.07 + 0.008, 0.014, 0.183, 0.008, 0.008, 0.005, 0.1); }
    M(head, SPH, L.hair, s * 0.072, 0.055, 0.168, 0.03, 0.008, 0.01).rotation.z = -s * 0.15;
    M(head, SPH, L.hair, s * 0.17, 0.03, 0.06, 0.035, 0.08, 0.06);
    if (L.glasses) M(head, TOR, 0x222222, s * 0.072, 0, 0.19, 0.045, 0.045, 0.03);
  }
  M(head, HG('smile', () => new THREE.TorusGeometry(0.03, 0.007, 4, 10, Math.PI).rotateZ(Math.PI)), 0x7a3028, 0, -0.08, 0.172, 1);
  if (L.beard) M(head, SPH, L.hair, 0, -0.14, 0.1, 0.13, 0.09, 0.1);
  M(head, SPH, L.hair, 0, 0.06, -0.04, 0.205, 0.18, 0.19, 0.6);
  for (let i = -2; i <= 2; i++) { const f = M(head, HG('fr', () => new THREE.ConeGeometry(0.05, 0.14, 8).rotateX(Math.PI)), L.hair, i * 0.058, 0.11 + Math.abs(i) * -0.005 + 0.0, 0.165 - Math.abs(i) * 0.018, 1, 1, 0.6, 0.6); f.rotation.z = 0.2; }
  if (L.long) M(head, SPH, L.hair, 0, -0.1, -0.09, 0.21, 0.26, 0.14, 0.6);
  if (L.pony) M(head, SPH, L.hair, 0.2, 0.16, -0.04, 0.07, 0.14, 0.07, 0.6).rotation.z = -0.8;
  if (L.spiky) for (let i = 0; i < 11; i++) { const a = i * 2.4, y = 0.1 + (i / 11) * 0.9; const d = V(Math.cos(a) * Math.sqrt(1 - y * y), y, Math.sin(a) * Math.sqrt(1 - y * y) - 0.3).normalize(); const sp = M(head, CONE, L.hair, d.x * 0.14, d.y * 0.14 + 0.03, d.z * 0.14 - 0.02, 0.09, 0.17, 0.09, 0.6); sp.quaternion.setFromUnitVectors(V(0, 1, 0), d); }
  if (L.hat && !L.nurse || L.cap) { const hc = L.hat || L.cap; M(head, HALF, hc, 0, 0.08, -0.01, 0.215, 0.19, 0.215); M(head, SPH, hc, 0, 0.1, 0.2, 0.16, 0.02, 0.14); if (L.hat) { M(head, SPH, 0xffffff, 0, 0.16, 0.12, 0.14, 0.09, 0.09); M(head, SPH, 0x3aa060, 0, 0.18, 0.205, 0.03, 0.025, 0.01); } }
  if (L.nurse) { M(head, CYL, 0xffffff, 0, 0.24, 0.04, 0.12, 0.07, 0.08); M(head, SPH, 0xe03050, 0, 0.24, 0.122, 0.03, 0.03, 0.01); }
  if (L.straw) { M(head, CYL, 0xe0c070, 0, 0.14, 0, 0.38, 0.02, 0.38); M(head, HALF, 0xe0c070, 0, 0.14, 0, 0.2); M(head, CYL, 0x3060a0, 0, 0.17, 0, 0.205, 0.05, 0.205); }
  const arms = [], legs = [], knees = [], elbows = [];
  for (const s of [-1, 1]) {
    const wx = L.squat ? 0.25 : 0.2;
    const a = grp(chest, s * wx, 0.4, 0); arms.push(a);
    M(a, SPH, L.top, 0, 0, 0, 0.07); Lb(a, L.top, 0.058, 0.2);
    const e = grp(a, 0, -0.24, 0); elbows.push(e); Lb(e, L.coat ? L.top : L.skin, 0.048, 0.18); M(e, SPH, L.skin, 0, -0.24, 0, 0.055, 0.06, 0.055);
    const l = grp(rig, s * 0.09, 0.74, 0); legs.push(l);
    Lb(l, L.shorts || L.legs, 0.078, 0.3);
    const kn = grp(l, 0, -0.35, 0); knees.push(kn);
    Lb(kn, L.short || L.shorts ? L.skin : L.legs, 0.065, 0.28);
    M(kn, SPH, L.shoe, 0, -0.33, 0.04, 0.08, 0.06, 0.13, 0.4); M(kn, SPH, 0xeeeeee, 0, -0.365, 0.04, 0.082, 0.025, 0.132);
    a.rotation.z = s * 0.12;
  }
  if (L.short) root.scale.setScalar(0.88);
  let ph = 0, t = Math.random() * 9, amt = 0;
  const h = {
    obj: root, speed: 0, reach: 0, cheer: 0,
    update(dt) {
      t += dt; amt += (clamp(h.speed / 4, 0, 1.4) - amt) * Math.min(1, dt * 12); ph += dt * (4 + h.speed * 1.5);
      const sw = Math.sin(ph) * 0.7 * amt;
      for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, w = sw * s; legs[i].rotation.x = -w; knees[i].rotation.x = Math.max(0, Math.cos(ph) * s) * 0.9 * amt + 0.05; arms[i].rotation.x = w * 0.9; elbows[i].rotation.x = -0.15 - amt * 0.6; arms[i].rotation.z = s * (0.12 + h.cheer * 2.4); }
      if (h.reach) arms[0].rotation.x = -1.6 * h.reach;
      rig.position.y = Math.abs(Math.cos(ph)) * 0.05 * amt + Math.max(0, Math.sin(t * 8)) * 0.15 * h.cheer;
      chest.rotation.x = amt * 0.1; chest.scale.y = 1 + Math.sin(t * 2.5) * 0.008; head.rotation.y = amt < 0.1 ? Math.sin(t * 0.6) * 0.25 : 0;
    },
  };
  return h;
}
