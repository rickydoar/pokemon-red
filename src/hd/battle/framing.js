import * as THREE from 'three';
import { clamp } from '../../core.js';

// Body extents of a fighter and the arena's camera limits, shared by the director and the set pieces.

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RAD = Math.PI / 180;
const num = (v, d) => (Number.isFinite(v) ? v : d);

export const toVec = (v) => {
  if (!v) return null;
  const p = Array.isArray(v) ? V(+v[0], +v[1], +v[2]) : typeof v.x === 'number' ? V(v.x, num(v.y, 0), v.z) : null;
  return p && Number.isFinite(p.x + p.y + p.z) ? p : null;
};

const _box = new THREE.Box3(), _b = new THREE.Box3(), _m = new THREE.Matrix4(), _inv = new THREE.Matrix4();
const cache = new WeakMap();

// Extents in meters in the fighter's own frame: w half width, front/back reach, lo/hi vertical span.
export function extents(s) {
  let e = cache.get(s);
  if (e && e.h === s.h && e.r === s.r) return e;
  const h = Math.max(0.3, num(s.h, 1.6)), r = Math.max(0.3, num(s.r, 0.8)), cy = num(s.cy, h * 0.5);
  const c = s.c, k = c && c.scale > 0 && s.s > 0 ? s.s / c.scale : 1, zo = num(c?.zoff, 0) * k;
  e = { h, r, cy, w: r * 0.8, front: Math.max(0.3, r + zo), back: Math.max(0.3, r - zo), lo: Math.max(0, cy * 2 - h), hi: h };
  const o = c?.obj;
  if (o && s.s > 0) {
    try {
      o.updateWorldMatrix(true, true); _inv.copy(o.matrixWorld).invert(); _box.makeEmpty();
      o.traverse((m) => {
        if (!m.isMesh || !m.geometry || m.isInstancedMesh) return;
        const mat = Array.isArray(m.material) ? m.material[0] : m.material;
        if (!mat || (mat.transparent && !mat.depthWrite) || mat.side === THREE.BackSide) return;
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        if (!m.geometry.boundingBox || m.geometry.boundingBox.isEmpty()) return;
        _b.copy(m.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(_inv, m.matrixWorld)); _box.union(_b);
      });
      if (!_box.isEmpty()) {
        const q = s.s, w = Math.max(-_box.min.x, _box.max.x) * q, fr = _box.max.z * q, bk = -_box.min.z * q, lo = _box.min.y * q, hi = _box.max.y * q;
        // Trust the measurement only when it roughly agrees with what the model reports.
        if (Number.isFinite(w + fr + bk + lo + hi) && hi > h * 0.6 && hi < h * 1.5 && w < r * 2 + 0.5 && fr + bk < r * 4 + 1) {
          e.w = clamp(w, 0.25, 5); e.front = clamp(fr, 0.2, 5); e.back = clamp(bk, 0.2, 6); e.lo = clamp(lo, 0, h * 0.8); e.hi = Math.max(h, Math.min(hi, h * 1.1));
        }
      }
    } catch (err) { /* keep the estimate */ }
  }
  e.body = Math.max(0.4, e.hi - e.lo); e.mid = (e.lo + e.hi) / 2; e.zc = (e.front - e.back) / 2; e.len = e.front + e.back;
  cache.set(s, e); return e;
}

// World-space sample points on a fighter standing at home.
export function hull(s, out = []) {
  const e = extents(s), f = s.home.z > 0 ? -1 : 1, x = s.home.x, z = s.home.z;
  const zf = z + f * e.front, zb = z - f * e.back, zm = z + f * e.zc;
  out.length = 0;
  out.push(V(x, e.hi, zm), V(x, e.lo, zm), V(x - e.w, e.mid, zm), V(x + e.w, e.mid, zm), V(x, e.lo + e.body * 0.25, zf), V(x, e.lo + e.body * 0.2, zb), V(x, e.lo + e.body * 0.8, z + f * e.front * 0.6));
  return out;
}

// ---------- arena limits ----------
export const camLimit = (A) => {
  if (!A) return 0;
  if (A.camLimit > 0 && Number.isFinite(+A.camLimit)) return Math.max(6, +A.camLimit);
  // Classic arenas ring the field with scenery from about r=20.
  return !A.hd && A.biome ? 18 : 0;
};
export function floorAt(A, x, z) {
  if (!A || typeof A.floorAt !== 'function' || Math.hypot(x, z) < 15) return 0;
  const y = +A.floorAt(x, z); return Number.isFinite(y) ? y : 0;
}

// Bring a camera position inside the arena. When it has to move closer to `look`, widen the lens to keep the framing.
export function contain(A, pos, look, fov, clear = 0.6) {
  const lim = camLimit(A);
  if (lim) {
    const r = Math.hypot(pos.x, pos.z);
    if (r > lim) {
      const d0 = pos.distanceTo(look);
      // slide along the view ray so the composition holds
      const dx = pos.x - look.x, dz = pos.z - look.z, a = dx * dx + dz * dz, b = 2 * (look.x * dx + look.z * dz), c = look.x * look.x + look.z * look.z - lim * lim;
      let t = a > 1e-6 && c < 0 ? (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a) : -1;
      if (t > 0.35 && t < 1) pos.lerpVectors(look, pos, t);
      else { pos.x *= lim / r; pos.z *= lim / r; }
      const d1 = Math.max(0.5, pos.distanceTo(look));
      if (d1 < d0) fov = Math.min(Math.max(fov, 68), (2 * Math.atan(Math.tan(fov * 0.5 * RAD) * (d0 / d1))) / RAD);
    }
  }
  if (A && typeof A.floorAt === 'function' && Math.hypot(pos.x, pos.z) >= 15) pos.y = Math.max(pos.y, floorAt(A, pos.x, pos.z) + clear);
  return fov;
}
