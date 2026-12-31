import * as THREE from 'three';

// The posed outline of a creature, for menus and followers. Bind-pose bounds mislead when the idle
// pose folds wings, lowers arms or lifts the body on its bones.

const _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _v = new THREE.Vector3();
const cache = new Map();
const DIRS = [];
for (let i = 0; i < 26; i++) {
  const y = 1 - (2 * (i + 0.5)) / 26, r = Math.sqrt(1 - y * y), a = i * 2.39996;
  DIRS.push([Math.cos(a) * r, y, Math.sin(a) * r]);
}
for (let i = 0; i < 16; i++) DIRS.push([Math.cos((i / 16) * Math.PI * 2), 0, Math.sin((i / 16) * Math.PI * 2)]);
for (const y of [-0.6, 0.6]) for (let i = 0; i < 8; i++) DIRS.push([Math.cos((i / 8) * Math.PI * 2), y, Math.sin((i / 8) * Math.PI * 2)]);
DIRS.push([0, 1, 0], [0, -1, 0]);

// Lit surfaces count, sheer wings included. Shader effects and outlines do not.
function solid(o) {
  const m = Array.isArray(o.material) ? o.material[0] : o.material;
  return o.isMesh && !o.isInstancedMesh && o.geometry?.attributes.position && m && m.colorWrite !== false && m.side !== THREE.BackSide && !(m.transparent && !m.depthWrite && m.isShaderMaterial) && m.blending !== THREE.AdditiveBlending;
}

function sample(o, list, fx, out, budget) {
  o.updateMatrixWorld(true); _inv.copy(o.matrixWorld).invert();
  for (const m of list) {
    const n = m.geometry.attributes.position.count, step = Math.max(1, Math.floor(n / budget));
    _m.multiplyMatrices(_inv, m.matrixWorld);
    for (let i = 0; i < n; i += step) { m.getVertexPosition(i, _v).applyMatrix4(_m); out.push(_v.x, _v.y, _v.z); }
  }
  for (const m of fx) {
    _m.multiplyMatrices(_inv, m.matrixWorld);
    m.userData.reach((p) => { _v.copy(p).applyMatrix4(_m); out.push(_v.x, _v.y, _v.z); });
  }
}

/**
 * { box, hull } of an HD creature in its own unscaled frame. Hovering bodies are covered over a full
 * beat of their wings, unless `now` asks for the current pose alone. `c` should be freshly built.
 * Returns null when nothing solid can be measured.
 * Effects without geometry of their own keep their room through a mesh's `userData.aura` (a radius
 * around the center) or `userData.reach(add)` (points in the mesh's frame).
 */
export function posedShape(c, id, now = false) {
  if (!c?.hd) return null;
  const key = now ? null : id;
  if (key && cache.has(key)) return cache.get(key);
  const o = c.obj, list = [], fx = [];
  const visit = (m) => { if (solid(m)) list.push(m); if (m.userData.reach) fx.push(m); };
  // The root itself may be hidden while it waits to appear.
  for (const ch of o.children) ch.traverseVisible(visit);
  if (!list.length) return null;
  const pts = [], beat = c.float && !now;
  sample(o, list, fx, pts, beat ? 900 : 1500);
  if (beat) for (let i = 0; i < 9; i++) { c.update(0.1); c.update(0.1); sample(o, list, fx, pts, 900); }
  const box = new THREE.Box3();
  for (let i = 0; i < pts.length; i += 3) box.expandByPoint(_v.set(pts[i], pts[i + 1], pts[i + 2]));
  if (box.isEmpty() || !Number.isFinite(box.min.x + box.max.y + box.max.z)) return null;
  const hull = [], used = new Set();
  for (const [x, y, z] of DIRS) {
    let best = -Infinity, bi = 0;
    for (let i = 0; i < pts.length; i += 3) { const d = pts[i] * x + pts[i + 1] * y + pts[i + 2] * z; if (d > best) { best = d; bi = i; } }
    if (!used.has(bi)) { used.add(bi); hull.push(new THREE.Vector3(pts[bi], pts[bi + 1], pts[bi + 2])); }
  }
  const aura = list.find((m) => m.userData.aura)?.userData.aura;
  if (aura) {
    const ce = box.getCenter(new THREE.Vector3());
    for (const [x, y, z] of DIRS) { const p = new THREE.Vector3(x, y, z).normalize().multiplyScalar(aura).add(ce); hull.push(p); box.expandByPoint(p); }
  }
  const sh = { box, hull };
  if (key) cache.set(key, sh);
  return sh;
}

const clips = new Map();
/** Hull points covering a whole clip, measured on a stand-in from `make()`. Empty when it has no such clip. */
export function clipHull(make, key, name, dur) {
  if (clips.has(key)) return clips.get(key);
  const hull = []; let c = null;
  try {
    c = make();
    if (c?.hd) {
      c.obj.position.set(0, 0, 0); c.obj.rotation.set(0, 0, 0); c.update(0.05);
      const d = c.play?.(name, { dur });
      if (d > 0) for (let i = 0; i < 8; i++) { c.update(d / 18); c.update(d / 18); const sh = posedShape(c, null, true); if (sh) hull.push(...sh.hull); }
    }
  } catch (e) { hull.length = 0; }
  c?.dispose?.();
  clips.set(key, hull);
  return hull;
}
