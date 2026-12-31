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

// Hovering legends spend part of their height on the air beneath them.
const LEGENDS = new Set(['articuno', 'zapdos', 'moltres']);

// Fit any creature to a readable battle size.
export function fitScale(c, id, boost = 1.8, maxH = 3.4) {
  const giant = id === 'onix' || id === 'gyarados' || LEGENDS.has(id);
  // The smallest bodies get a little extra so they stay readable across the field.
  const tiny = clamp((1.3 - Math.max(c.height, c.radius * 1.35) * boost) / 0.4, 0, 1);
  const k = Math.min(boost * (1 + tiny * 0.18), (maxH / c.height) * (giant ? 1.15 : 1), (maxH * (giant ? 1.1 : 0.8)) / c.radius);
  return { s: c.scale * k, h: c.height * k, r: Math.max(0.7, c.radius * k), cy: c.center * k };
}

const _box = new THREE.Box3(), _b = new THREE.Box3(), _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _v = V();
const cache = new WeakMap(), shapes = new Map();
let factory = null;
// Lets measurements come from a settled stand-in, since a freshly spawned model may not be in its battle pose yet.
export const setShapeSource = (make) => { factory = make; };
export const standIn = (id) => factory?.(id, false) || null;
const DIRS = [];
for (let i = 0; i < 8; i++) for (const y of [-0.8, 0, 0.8]) DIRS.push([Math.cos((i / 8) * Math.PI * 2), y, Math.sin((i / 8) * Math.PI * 2)]);
DIRS.push([0, 1, 0], [0, -1, 0]);
const headBone = (o) => { let h = null; o.traverse((m) => { if (!h && m.isSkinnedMesh) h = m.skeleton?.bones.find((b) => b.name === 'head' || b.name === 'skull') || null; }); return h; };

// Sample a creature as posed, in its own unscaled frame. Bind-pose bounds mislead for spread wings and coiled bodies.
function sample(c, pts = []) {
  const o = c.obj;
  o.updateWorldMatrix(true, false); o.updateMatrixWorld(true); _inv.copy(o.matrixWorld).invert();
  o.traverse((m) => {
    if (!m.isMesh || !m.geometry?.attributes.position || m.isInstancedMesh) return;
    const mat = Array.isArray(m.material) ? m.material[0] : m.material;
    if (!mat || mat.transparent || mat.side === THREE.BackSide || mat.visible === false) return;
    _m.multiplyMatrices(_inv, m.matrixWorld);
    const g = m.geometry;
    if (m.isSkinnedMesh && g.attributes.skinIndex && g.attributes.skinWeight) {
      const n = g.attributes.position.count, step = Math.max(1, Math.floor(n / 900));
      for (let i = 0; i < n; i += step) { m.getVertexPosition(i, _v).applyMatrix4(_m); pts.push(_v.x, _v.y, _v.z); }
    } else {
      if (!g.boundingBox) g.computeBoundingBox();
      if (!g.boundingBox || g.boundingBox.isEmpty()) return;
      _b.copy(g.boundingBox).applyMatrix4(_m); _b.getCenter(_v);
      pts.push(_v.x, _b.max.y, _v.z, _v.x, _b.min.y, _v.z, _b.min.x, _v.y, _v.z, _b.max.x, _v.y, _v.z, _v.x, _v.y, _b.min.z, _v.x, _v.y, _b.max.z);
    }
  });
  return pts;
}
function describe(c, pts) {
  const o = c.obj; if (!pts.length) return null;
  o.updateWorldMatrix(true, false); o.updateMatrixWorld(true); _inv.copy(o.matrixWorld).invert();
  _box.makeEmpty(); for (let i = 0; i < pts.length; i += 3) _box.expandByPoint(_v.set(pts[i], pts[i + 1], pts[i + 2]));
  const hull = [], used = new Set();
  for (const [x, y, z] of DIRS) {
    let best = -Infinity, bi = 0;
    for (let i = 0; i < pts.length; i += 3) { const d = pts[i] * x + pts[i + 1] * y + pts[i + 2] * z; if (d > best) { best = d; bi = i; } }
    if (!used.has(bi)) { used.add(bi); hull.push([pts[bi], pts[bi + 1], pts[bi + 2]]); }
  }
  const out = { min: _box.min.clone(), max: _box.max.clone(), hull, head: null, face: null };
  const hb = headBone(o);
  if (hb) {
    const hd = hb.getWorldPosition(V()).applyMatrix4(_inv), bh = _box.max.y - _box.min.y, near = bh * 0.2;
    let crown = hd.y, reach = 0;
    for (let i = 0; i < pts.length; i += 3) {
      const dx = pts[i] - hd.x, dy = pts[i + 1] - hd.y, dz = pts[i + 2] - hd.z;
      if (Math.hypot(dx, dz) < near * 1.5) crown = Math.max(crown, pts[i + 1]);
      if (Math.abs(dx) < near && Math.abs(dy) < near) reach = Math.max(reach, dz);
    }
    out.head = V(hd.x, crown, hd.z);
    // Some models emit attacks from a stinger or a cannon. Voices come from the face.
    if (c.mouth) {
      const mo = c.mouth(V()).clone().applyMatrix4(_inv);
      if (hd.y - mo.y > bh * 0.45 || Math.abs(mo.x - hd.x) > bh * 0.28) out.face = V(hd.x, hd.y - near * 0.3, hd.z + clamp(reach, near * 0.5, near * 2.5));
    }
  }
  return out;
}

function shapeOf(c, id) {
  if (!id || !c.hd) return describe(c, sample(c));
  if (shapes.has(id)) return shapes.get(id);
  let sh = null;
  if (factory) {
    const t = factory(id, false);
    if (t?.hd) {
      // Union a few moments of the settled battle idle so beating wings are covered. Hovering bodies
      // need a whole beat, which can last close to two seconds.
      t.battle = true; t.obj.position.set(0, 0, 0); t.obj.rotation.set(0, 0, 0);
      const pts = []; for (let i = 0; i < 12; i++) t.update(0.05);
      const n = t.float ? 12 : 3;
      for (let i = 0; i < n; i++) { sample(t, pts); for (let j = 0; j < 3; j++) t.update(0.05); }
      sh = describe(t, pts);
      // Models that angle their stance by side are measured again as the near fighter.
      let mirrored = false; t.obj.traverse((m) => { if (m.userData.mirrored) mirrored = true; });
      if (sh && mirrored) {
        const n = factory(id, false); n.battle = true; n.obj.position.set(0, 0, 0); n.obj.rotation.set(0, Math.PI, 0);
        const np = []; for (let i = 0; i < 12; i++) n.update(0.05);
        sample(n, np); sh.near = describe(n, np); n.dispose?.();
      }
    }
    t?.dispose?.();
  } else sh = describe(c, sample(c));
  if (sh) shapes.set(id, sh);
  return sh;
}

// Extents in meters in the fighter's own frame: w half width, front/back reach, lo/hi vertical span.
export function extents(s) {
  let e = cache.get(s);
  if (e && e.h === s.h && e.r === s.r) return e;
  const h = Math.max(0.3, num(s.h, 1.6)), r = Math.max(0.3, num(s.r, 0.8)), cy = num(s.cy, h * 0.5);
  const c = s.c, k = c && c.scale > 0 && s.s > 0 ? s.s / c.scale : 1, zo = num(c?.zoff, 0) * k;
  e = { h, r, cy, w: r * 0.8, front: Math.max(0.3, r + zo), back: Math.max(0.3, r - zo), lo: Math.max(0, cy * 2 - h), hi: h, pts: null, head: null, face: null };
  const o = c?.obj;
  if (o && s.s > 0) {
    try {
      let sh = shapeOf(c, s.id || s.b?.m?.id);
      if (sh?.near && s.home?.z > 0) sh = sh.near;
      if (sh) {
        const q = s.s, w = Math.max(-sh.min.x, sh.max.x) * q, fr = sh.max.z * q, bk = -sh.min.z * q, lo = sh.min.y * q, hi = sh.max.y * q;
        // Trust the measurement only when it roughly agrees with what the model reports.
        if (Number.isFinite(w + fr + bk + lo + hi) && hi > h * 0.6 && hi < h * 1.6 && w < r * 3 + 1 && fr + bk < r * 5 + 1.5) {
          e.w = clamp(w, 0.25, 5); e.front = clamp(fr, 0.2, 5); e.back = clamp(bk, 0.2, 6); e.lo = clamp(lo, 0, h * 0.8); e.hi = Math.max(h, Math.min(hi, h * 1.25));
          e.pts = sh.hull.map(([x, y, z]) => V(x * q, Math.max(0, y * q), z * q));
          if (sh.head) e.head = sh.head.clone().multiplyScalar(q);
          if (sh.face) e.face = sh.face.clone().multiplyScalar(q);
        }
      }
    } catch (err) { /* keep the estimate */ }
  }
  e.body = Math.max(0.4, e.hi - e.lo); e.mid = (e.lo + e.hi) / 2; e.zc = (e.front - e.back) / 2; e.len = e.front + e.back;
  e.winged = e.w > 1.4 && e.w > r * 1.3;
  cache.set(s, e); return e;
}

// A point in the fighter's frame to world space, for a fighter standing at home.
const toWorld = (s, p, out = V()) => { const f = s.home.z > 0 ? -1 : 1; return out.set(s.home.x + p.x * f, p.y, s.home.z + p.z * f); };

// World-space sample points on a fighter standing at home.
export function hull(s, out = []) {
  const e = extents(s), f = s.home.z > 0 ? -1 : 1, x = s.home.x, z = s.home.z;
  out.length = 0;
  if (e.pts) { for (const p of e.pts) out.push(toWorld(s, p)); return out; }
  const zf = z + f * e.front, zb = z - f * e.back, zm = z + f * e.zc;
  out.push(V(x, e.hi, zm), V(x, e.lo, zm), V(x - e.w, e.mid, zm), V(x + e.w, e.mid, zm), V(x, e.lo + e.body * 0.25, zf), V(x, e.lo + e.body * 0.2, zb), V(x, e.lo + e.body * 0.8, z + f * e.front * 0.6));
  return out;
}
// Crown of the head when it leads well ahead of the body's center, else null.
export function headAt(s) {
  const e = extents(s);
  return e.head && e.h > 2.8 && Math.abs(e.head.z) > 0.8 ? toWorld(s, e.head) : null;
}
// Live world position of the face for models whose attack origin is elsewhere, else null.
export function faceAt(s, out = V()) {
  const e = extents(s); if (!e.face) return null;
  const o = s.c.obj, yaw = o.rotation.y, cs = Math.cos(yaw), sn = Math.sin(yaw), p = e.face;
  return out.set(o.position.x + p.x * cs + p.z * sn, o.position.y + p.y, o.position.z - p.x * sn + p.z * cs);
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
