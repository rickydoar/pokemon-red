import * as THREE from 'three';
import { toon } from '../../../shared.js';
import { rng, lerp, smooth } from '../../../../core.js';

// Chunky bevelled boulders for the cave mouth and the Route 4 cascade, merged into one mesh.

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let mat;
function rockMat() {
  return (mat ||= toon({
    vertexColors: true, key: 'cerulean-rock', ramp: 0.05, soft: 0.14, rim: 0.08, shade: 0xd4e0f4, amb: 1.2,
    vhead: 'attribute vec3 aR; varying vec3 vR; varying vec3 vRN;', vert: 'vR = aR; vRN = normal;',
    fhead: 'varying vec3 vR; varying vec3 vRN;',
    frag: `
      vec3 N = normalize(vRN); vec3 q = vHdW;
      vec3 bw = abs(N) + 1e-3; bw *= bw; bw /= (bw.x + bw.y + bw.z);
      vec4 t1 = texture2D(uNoise, q.zy*.22)*bw.x + texture2D(uNoise, q.xz*.22)*bw.y + texture2D(uNoise, q.xy*.22)*bw.z;
      vec4 t2 = texture2D(uNoise, q.xz*.8 + q.y*.31);
      vec3 rc = diffuseColor.rgb*(.9 + .2*t1.r);
      rc *= mix(vec3(.92, .94, 1.04), vec3(1.05, 1.02, .97), smoothstep(-.3, .8, N.y));
      rc *= 1. + vR.x*.16;
      rc *= .96 + .07*smoothstep(.4, .6, texture2D(uNoise, vec2(q.x*.05 + q.z*.05, q.y*.6 + t1.r*.1)).g);
      float moss = smoothstep(0., .08, (vR.z - .5)*2. + (t1.g - .5)*1.1 + (t2.a - .5)*.35)*step(.02, vR.z);
      vec3 mc = mix(vec3(.12, .27, .045), vec3(.30, .46, .07), smoothstep(.3, .8, t1.r*.7 + t2.r*.4));
      diffuseColor.rgb = mix(rc, mc, moss)*vR.y;`,
  }));
}

const cen = (f) => f.reduce((a, p) => a.add(p), V()).multiplyScalar(1 / f.length);
function fnorm(f) { const n = V(); for (let i = 0; i < f.length; i++) { const a = f[i], b = f[(i + 1) % f.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); } return n.normalize(); }
function clip(faces, n, d) {
  const out = [], cap = [];
  for (const f of faces) {
    const r = [];
    for (let i = 0; i < f.length; i++) {
      const a = f[i], b = f[(i + 1) % f.length], da = a.dot(n) - d, db = b.dot(n) - d;
      if (da <= 0) r.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const p = a.clone().lerp(b, da / (da - db)); r.push(p); if (!cap.some((q) => q.distanceToSquared(p) < 1e-10)) cap.push(p); }
    }
    if (r.length >= 3) out.push(r);
  }
  if (cap.length >= 3) {
    const c = cen(cap), x = cap[0].clone().sub(c).normalize(), y = n.clone().cross(x), an = (p) => { const o = p.clone().sub(c); return Math.atan2(o.dot(y), o.dot(x)); };
    cap.sort((p, q) => an(p) - an(q)); out.push(cap);
  }
  return out;
}

const shapes = [];
function shape(i) {
  if (shapes[i]) return shapes[i];
  const R = rng(900 + i * 31), c = (x, y, z) => V(x * 2, y * 2, z * 2);
  let f = [[c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1)], [c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1)], [c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1)], [c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1)], [c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)], [c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1)]];
  const cut = (x, y, z, d) => { f = clip(f, V(x, y, z).normalize(), d); };
  cut((R() - 0.5) * 0.3, 1, (R() - 0.5) * 0.3, 0.85); cut(0, -1, 0, 1);
  const a0 = R() * 6, n = 6;
  for (let k = 0; k < n; k++) { const a = a0 + (k / n) * 6.283 + (R() - 0.5) * 0.5; cut(Math.cos(a), 0.1 + (R() - 0.5) * 0.3, Math.sin(a), 0.9 + R() * 0.15); }
  for (let k = 0; k < 6; k++) { const a = a0 + k * 1.05 + R() * 0.6; cut(Math.cos(a), 0.7 + R() * 0.9, Math.sin(a), 0.92 + R() * 0.12); }
  for (let k = 0; k < 4; k++) { const a = R() * 6.283; cut(Math.cos(a), -0.6, Math.sin(a), 1.05); }
  return (shapes[i] = f);
}

export class Rocks {
  constructor(seed = 5) { this.p = []; this.n = []; this.c = []; this.a = []; this.i = []; this.R = rng(seed); this.frame = new THREE.Matrix4(); }
  setFrame(x, y, z, ry) { this.frame.makeRotationY(ry).setPosition(x, y, z); }
  /** Boulder centered at (x,y,z) with half extents. */
  add(x, y, z, sx, sy, sz, { ry, rx = 0, rz = 0, moss = 0.6, col = 0xa8a092, dark = 1, tilt = 0.1 } = {}) {
    const R = this.R, F = shape(Math.floor(R() * 7));
    const M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx + (R() - 0.5) * tilt, ry ?? R() * 6.28, rz + (R() - 0.5) * tilt, 'YXZ')), V(sx, sy, sz)).premultiply(this.frame);
    const NM = new THREE.Matrix3().getNormalMatrix(M), base = new THREE.Color(col).multiplyScalar(0.94 + R() * 0.12);
    const put = (p, n, e, k) => {
      const w = p.clone().applyMatrix4(M), wn = n.clone().applyMatrix3(NM).normalize();
      const ao = lerp(0.72, 1, smooth(-1, 0.3, p.y)) * dark, m = moss * smooth(0.1, 0.8, p.y) * smooth(0.2, 0.8, wn.y);
      this.p.push(w.x, w.y, w.z); this.n.push(wn.x, wn.y, wn.z); this.c.push(base.r * k, base.g * k, base.b * k); this.a.push(e, ao, m);
      return this.p.length / 3 - 1;
    };
    F.forEach((f, fi) => {
      const n = fnorm(f), c = cen(f), k = 0.93 + ((fi * 0.618) % 1) * 0.14;
      const ci = put(c.clone().addScaledVector(n, 0.03), n, 0, k);
      const inner = f.map((p) => put(p.clone().lerp(c, 0.1), n, 0, k));
      const outer = f.map((p) => put(p.clone().multiplyScalar(0.95), n.clone().lerp(p.clone().normalize(), 0.6).normalize(), 1, k));
      for (let i = 0; i < f.length; i++) { const j = (i + 1) % f.length; this.i.push(ci, inner[i], inner[j], inner[i], outer[i], outer[j], inner[i], outer[j], inner[j]); }
    });
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(this.a, 3));
    g.setIndex(this.i); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, rockMat()); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'cerulean-rock';
    return m;
  }
}
