import * as THREE from 'three';
import { toon } from '../../../shared.js';
import { rng, lerp, smooth } from '../../../../core.js';

// Chunky bevelled boulders for the cave mouth and the Route 4 cascade, merged into one mesh.

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
let mat;
function rockMat() {
  return (mat ||= toon({
    vertexColors: true, key: 'cerulean-rock', ramp: 0.05, soft: 0.16, rim: 0.08, shade: 0xe4e4f0, amb: 1.3,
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
      rc *= .93 + .12*smoothstep(.4, .6, texture2D(uNoise, vec2(q.x*.04 + q.z*.04, q.y*.35 + t1.r*.15)).g);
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
function shape(i, column) {
  const key = i + (column ? 100 : 0);
  if (shapes[key]) return shapes[key];
  const R = rng(900 + key * 31), c = (x, y, z) => V(x * 2, y * 2, z * 2);
  let f = [[c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1)], [c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1)], [c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1)], [c(-1, -1, -1), c(1, -1, -1), c(1, -1, 1), c(-1, -1, 1)], [c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)], [c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1)]];
  const cut = (x, y, z, d) => { f = clip(f, V(x, y, z).normalize(), d); };
  const a0 = R() * 6;
  if (column) {
    cut((R() - 0.5) * 0.5, 1, (R() - 0.5) * 0.5, 0.92); cut(0, -1, 0, 1);
    for (let k = 0; k < 7; k++) { const a = a0 + (k / 7) * 6.283 + (R() - 0.5) * 0.5; cut(Math.cos(a), 0.15 + (R() - 0.5) * 0.25, Math.sin(a), 0.88 + R() * 0.18); }
    for (let k = 0; k < 6; k++) { const a = a0 + k * 1.05 + R() * 0.6; cut(Math.cos(a), 0.9 + R() * 1.4, Math.sin(a), 0.98 + R() * 0.1); }
    for (let k = 0; k < 3; k++) { const a = R() * 6.283; cut(Math.cos(a), -0.8, Math.sin(a), 1.15); }
  } else {
    cut((R() - 0.5) * 0.3, 1, (R() - 0.5) * 0.3, 0.85); cut(0, -1, 0, 1);
    for (let k = 0; k < 6; k++) { const a = a0 + (k / 6) * 6.283 + (R() - 0.5) * 0.5; cut(Math.cos(a), 0.1 + (R() - 0.5) * 0.3, Math.sin(a), 0.9 + R() * 0.15); }
    for (let k = 0; k < 6; k++) { const a = a0 + k * 1.05 + R() * 0.6; cut(Math.cos(a), 0.7 + R() * 0.9, Math.sin(a), 0.92 + R() * 0.12); }
    for (let k = 0; k < 4; k++) { const a = R() * 6.283; cut(Math.cos(a), -0.6, Math.sin(a), 1.05); }
  }
  return (shapes[key] = f.map((q) => ({ q, n: fnorm(q), c: cen(q) })));
}

const _w = V(), _n = V();
export class Rocks {
  constructor(seed = 5) { this.p = []; this.n = []; this.c = []; this.a = []; this.i = []; this.R = rng(seed); this.frame = new THREE.Matrix4(); }
  setFrame(x, y, z, ry) { this.frame.makeRotationY(ry).setPosition(x, y, z); }
  /** Boulder centered at (x,y,z) with half extents. */
  add(x, y, z, sx, sy, sz, { ry, rx = 0, rz = 0, moss = 0.6, col = 0xa8a092, dark = 1, tilt = 0.1, column = false, floor = null } = {}) {
    const R = this.R, F = shape(Math.floor(R() * 7), column);
    const M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx + (R() - 0.5) * tilt, ry ?? R() * 6.28, rz + (R() - 0.5) * tilt, 'YXZ')), V(sx, sy, sz)).premultiply(this.frame);
    const NM = new THREE.Matrix3().getNormalMatrix(M), base = new THREE.Color(col).multiplyScalar(0.93 + R() * 0.14);
    const bev = Math.min(sx, sy, sz) * 0.14 + 0.03;
    const put = (p, n, e, k) => {
      _w.copy(p).applyMatrix4(M); _n.copy(n).applyMatrix3(NM).normalize();
      const ao = (floor === null ? lerp(0.75, 1, smooth(-1, 0.3, p.y)) : lerp(0.7, 1, smooth(floor, floor + 2.5, _w.y))) * dark;
      const m = moss * smooth(0.2, 0.8, p.y) * smooth(0.25, 0.8, _n.y);
      this.p.push(_w.x, _w.y, _w.z); this.n.push(_n.x, _n.y, _n.z); this.c.push(base.r * k, base.g * k, base.b * k); this.a.push(e, ao, m);
      return this.p.length / 3 - 1;
    };
    const t = V(), tn = V();
    F.forEach(({ q, n, c }, fi) => {
      const k = 0.93 + ((fi * 0.618) % 1) * 0.14;
      const ci = put(t.copy(c).addScaledVector(n, 0.02), n, 0, k);
      const inner = q.map((p) => { const d = Math.hypot((p.x - c.x) * sx, (p.y - c.y) * sy, (p.z - c.z) * sz) || 1; return put(t.copy(p).lerp(c, Math.min(0.3, bev / d)), n, 0, k); });
      const outer = q.map((p) => put(t.set(p.x * (1 - bev / sx * 0.5), p.y * (1 - bev / sy * 0.5), p.z * (1 - bev / sz * 0.5)), tn.copy(p).normalize().lerp(n, 0.4), 1, k));
      for (let i = 0; i < q.length; i++) { const j = (i + 1) % q.length; this.i.push(ci, inner[i], inner[j], inner[i], outer[i], outer[j], inner[i], outer[j], inner[j]); }
    });
  }
  /** Stacked cliff column standing from y0 to y1. */
  column(x, z, y0, y1, r, o = {}) {
    const R = this.R, n = Math.max(1, Math.round((y1 - y0) / (o.bed || 4.5)));
    let y = y0;
    for (let i = 0; i < n; i++) {
      const h = i === n - 1 ? y1 - y : ((y1 - y0) / n) * (0.8 + R() * 0.4), rr = r * (1 - (i / n) * 0.18);
      this.add(x + (R() - 0.5) * r * 0.25, y + h / 2, z + (R() - 0.5) * r * 0.25, rr, h / 2 + 0.35, rr * (o.deep || 1), { column: true, tilt: 0.06, floor: y0, ...o, moss: i === n - 1 ? o.moss ?? 0.7 : 0.15 });
      y += h;
    }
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
