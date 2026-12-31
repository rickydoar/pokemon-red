import * as THREE from 'three';
import { G } from '../../state.js';
import { QUALITY } from '../shared.js';
import { KNOBS } from '../gfx/knobs.js';
import { outdoorScenes } from '../post/registry.js';

// Cheaper characters in the game's own scenes (the current area and battles):
//  - coarser index lists, built in a worker and cached per geometry, for shadows, the water
//    mirror, outline hulls and distant views. They are swapped in for a single draw only, so
//    everything else keeps seeing the original geometry.
//  - shadow draws that no visible pixel can sample are skipped.
//  - hidden characters, and every character during the nested mirror pass, skip matrix updates.
//  - distant and off-screen townsfolk and roaming creatures animate at a lower rate.
// The menu viewer, evolution and any other scene draw characters untouched.

const O3 = THREE.Object3D.prototype;
const QK = Math.min(1.4, Math.max(0.5, QUALITY.k));
// Allowed simplification error: in pixels of a 1080-line view, and in shadow texels.
// The water mirror renders at under half resolution.
const VIEW_PX = 0.5, MIRROR_PX = 1.25, SHADE_TEXELS = 0.3;
const reach = () => (KNOBS.dist === 1 ? 1 : Math.min(1.3, Math.max(0.5, KNOBS.dist)));

// ---------- level cache and workers ----------
const cache = new WeakMap(); // original index attribute -> entry
const queue = [], workers = [];
const MAX_WORKERS = (globalThis.navigator?.hardwareConcurrency || 4) > 4 ? 2 : 1;
let idle = [], off = typeof Worker === 'undefined' || typeof WebAssembly !== 'object', pumping = false;

const plain = (a) => !!a?.isBufferAttribute && a.usage === THREE.StaticDrawUsage && a.gpuType === THREE.FloatType;

function usable(g) {
  if (!g?.isBufferGeometry || g.isInstancedBufferGeometry || !g.index?.isBufferAttribute || g.groups.length || g.drawRange.start !== 0 || g.drawRange.count < g.index.count) return false;
  const A = g.attributes;
  if (g.index.count < 9000 || !(A.position?.array instanceof Float32Array) || !(A.normal?.array instanceof Float32Array) || A.skinIndex?.itemSize !== 4 || A.skinWeight?.itemSize !== 4) return false;
  for (const k in A) if (!plain(A[k]) || A[k].count !== A.position.count) return false;
  const M = g.morphAttributes.position;
  if (M?.length && (M.length > 1 || !g.morphTargetsRelative || !(M[0].array instanceof Float32Array))) return false;
  return true;
}

function inputOf(e) {
  const g = e.geo, A = g.attributes, o = e.opts;
  if (!g.boundingBox) g.computeBoundingBox();
  const b = g.boundingBox.getSize(new THREE.Vector3()).toArray().sort((x, y) => x - y);
  // Long bodies (snakes, tails) are judged by their girth more than their length.
  const size = o.size || Math.max(0.2, Math.min(b[2], b[1] * 1.5));
  const attrs = [];
  for (const k in A) if (k !== 'position' && k !== 'normal' && k !== 'skinIndex' && k !== 'skinWeight') attrs.push({ name: k, array: A[k].array, itemSize: A[k].itemSize, normalized: A[k].normalized });
  return { pos: A.position.array, nor: A.normal.array, skinIndex: A.skinIndex.array, skinWeight: { array: A.skinWeight.array, normalized: A.skinWeight.normalized },
    index: e.index.array, attrs, morph: g.morphAttributes.position?.[0]?.array || null, size, split: e.split, bare: o.bare ? o.bare(g) : null, channels: o.channels };
}

function install(e, r) {
  if (!r || (!r.view.length && !r.shade.length)) return;
  let n = 0; for (const l of [...r.view, ...r.shade]) n += l.index.length;
  const all = new e.index.array.constructor(n); n = 0;
  const put = (l) => { all.set(l.index, n); const o = { start: n, count: l.index.length, head: l.head, err: l.err }; n += l.index.length; return o; };
  e.view = r.view.map(put); e.shade = r.shade.map(put);
  e.packed = new THREE.BufferAttribute(all, 1);
}

function settle() { if (!queue.length && !workers.some((w) => w.job)) { for (const f of idle) f(); idle = []; } }

function fail() { off = true; queue.length = 0; for (const w of workers) { w.job = null; w.t.terminate(); } settle(); }

function spawn() {
  const w = { job: null };
  try { w.t = new Worker(new URL('./lodworker.js', import.meta.url), { type: 'module' }); } catch { fail(); return null; }
  w.t.onerror = (ev) => { ev.preventDefault?.(); fail(); };
  w.t.onmessage = ({ data }) => { if (data.off) return fail(); if (w.job) install(w.job, data.r); w.job = null; pump(); };
  workers.push(w); return w;
}

function pump() {
  pumping = false;
  while (queue.length && !off) {
    const w = workers.find((x) => !x.job) || (workers.length < MAX_WORKERS ? spawn() : null);
    if (!w) break;
    // nearest first
    const P = G.player; let best = 0, bd = Infinity;
    for (let i = 0; i < queue.length; i++) { const p = queue[i].at?.position, d = p && P ? Math.hypot(p.x - P.x, p.z - P.z) : 0; if (d < bd) { bd = d; best = i; } }
    const e = queue.splice(best, 1)[0]; e.at = null;
    try { w.job = e; w.t.postMessage({ input: inputOf(e) }); } catch { w.job = null; }
  }
  settle();
}

function request(e, at) {
  if (e.asked || off) return;
  e.asked = true; e.at = at; queue.push(e);
  if (!pumping) { pumping = true; setTimeout(pump, 0); }
}

/** Resolves once every requested level of detail has been built. */
export function levelsReady() {
  return new Promise((r) => { idle.push(r); settle(); });
}

// ---------- drawing ----------
let swapped = null, keepIndex = null, keepStart = 0, keepCount = 0;
function keep(g) { swapped = g; keepIndex = g.index; keepStart = g.drawRange.start; keepCount = g.drawRange.count; }
// three.js reads the index and draw range after the before-draw hooks, but not the geometry.
function use(g, e, l, count) { keep(g); g.index = e.packed; g.drawRange.start = l.start; g.drawRange.count = count; }
function skip(g) { keep(g); g.drawRange.count = -1; } // three.js drops draws with a negative count
function restore() {
  if (!swapped) return;
  swapped.index = keepIndex; swapped.drawRange.start = keepStart; swapped.drawRange.count = keepCount;
  swapped = keepIndex = null;
}

/** Index of the coarsest level within `err`, or -1 for the original. */
function pick(L, err, was = -1) {
  let i = -1;
  while (i + 1 < L.length && L[i + 1].err <= err * (i + 1 <= was ? 1.1 : 0.92)) i++;
  return i;
}

// ---------- per-scene state ----------
const scenes = new WeakMap();
const _m = new THREE.Matrix4(), _s = new THREE.Sphere(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _box = new THREE.Box3(), _l = new THREE.Vector3();
let walking = null; // scene whose own matrix update is running

const inArea = (scene) => !!scene && scene === G.area?.scene && scene !== G.battle?.scene;
const live = (scene) => !!scene && (scene === G.area?.scene || scene === G.battle?.scene);
const rootOf = (o) => { while (o.parent) o = o.parent; return o; };

function sceneState(scene) {
  let S = scenes.get(scene);
  if (S) return S;
  S = { scene, fresh: false, again: false, frame: 0, cam: null, fr: new THREE.Frustum(), eye: new THREE.Vector3(), px: 0.001, sun: null, area: false };
  const reset = () => { S.fresh = false; restore(); };
  scenes.set(scene, S);
  const umw = scene.updateMatrixWorld, before = scene.onBeforeRender, after = scene.onAfterRender;
  scene.updateMatrixWorld = function (force) {
    // The mirror pass renders the scene again from inside the main render, with shadow
    // updates paused. Nothing has moved since the update just before it.
    const r = G.renderer;
    S.again = S.fresh && !!r && r.shadowMap.autoUpdate === false && r.getRenderTarget() !== null;
    if (!S.fresh) { S.fresh = true; queueMicrotask(reset); }
    walking = S;
    try { umw.call(this, force); } finally { walking = null; S.again = false; }
  };
  scene.onBeforeRender = function (r, sc, cam, ...rest) {
    if (!cam.userData.waterReflection) {
      S.frame++; S.cam = cam; S.area = inArea(scene);
      S.eye.setFromMatrixPosition(cam.matrixWorld);
      S.fr.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
      const h = Math.max(1080, rest[0]?.height || r.domElement.height || 0);
      S.px = (2 / (Math.abs(cam.projectionMatrix.elements[5]) || 1.9)) / h;
      S.sun = outdoorScenes.get(scene)?.sun || null;
    }
    return before.call(this, r, sc, cam, ...rest);
  };
  scene.onAfterRender = function (r, sc, cam, ...rest) { if (!cam?.userData.waterReflection) S.fresh = false; return after.call(this, r, sc, cam, ...rest); };
  return S;
}

// A depth material of their own spares three.js from re-picking the program between
// skinned and plain casters.
const depths = [new THREE.MeshDepthMaterial(), new THREE.MeshDepthMaterial()];

function plainMaterial(m) {
  return m && !Array.isArray(m) && !m.transparent && !(m.alphaTest > 0) && !m.alphaMap && !m.alphaToCoverage && !m.displacementMap && !m.wireframe && !m.isShaderMaterial;
}
const hooked = (o) => o.onBeforeRender !== O3.onBeforeRender || o.onAfterRender !== O3.onAfterRender || o.onBeforeShadow !== O3.onBeforeShadow || o.onAfterShadow !== O3.onAfterShadow;

/**
 * Attach the savings above to a character. `c` is a human or creature ({ obj, update, play }).
 * o.size: model size the error steps scale with. o.channels, o.bare: see lodbuild.js.
 * o.before(r, scene, cam): runs before each draw of the body. o.early: build levels right away.
 * o.human: the caller paces animation itself through the returned `pace`.
 */
export function economize(c, o = {}) {
  const obj = c?.obj; if (!obj?.isObject3D) return null;
  let body = null, line = null;
  obj.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    if (m.material?.side === THREE.BackSide) line ||= m; else body ||= m;
  });

  // Direct calls (h.hand, c.mouth, framing) and getWorldPosition always update.
  obj.updateMatrixWorld = function (force) {
    const S = walking;
    if (S !== null && this.parent === S.scene && (S.again || (!this.visible && inArea(S.scene)))) return;
    O3.updateMatrixWorld.call(this, force);
  };

  const pace = o.human ? pacer(c, true) : null;
  let wrapped = false, e = null;
  obj.addEventListener('added', () => {
    const root = rootOf(obj);
    if (!live(root)) return;
    sceneState(root);
    if (e) request(e, obj);
    if (!o.human && !wrapped && inArea(root)) { wrapped = true; wrapUpdate(c, pacer(c, false)); }
  });

  if (o.before && body) body.onBeforeRender = o.before;
  if (!body || !usable(body.geometry) || !plainMaterial(body.material) || body.customDepthMaterial !== undefined || (!o.before && hooked(body))) return pace;
  body.customDepthMaterial = depths[body.geometry.morphAttributes.position?.length ? 1 : 0];

  const geo = body.geometry, mat = body.material;
  const lg = line?.geometry, lm = line?.material;
  if (line && (hooked(line) || !plainMaterial(lm) || lg.index !== geo.index || lg.attributes.position !== geo.attributes.position || lg.groups.length || lg.drawRange.start !== 0)) line = null;

  const split = line && lg.drawRange.count < geo.index.count ? lg.drawRange.count : 0;
  e = cache.get(geo.index);
  if (!e) cache.set(geo.index, (e = { geo, index: geo.index, opts: { size: o.size, bare: o.bare, channels: o.channels }, split, asked: false, packed: null, view: null, shade: null, at: null }));
  if (split !== e.split) line = null;
  const lineRange = line ? lg.drawRange.count : 0;
  if (o.early) request(e, null);

  let S = null, was = -1, seen = -1, seenIn = null;
  obj.addEventListener('removed', () => { S = seenIn = null; });
  const state = (scene) => (live(scene) ? (S && S.scene === scene ? S : (S = sceneState(scene))) : null);
  const ready = () => { if (e.packed) return true; if (!e.asked) request(e, obj); return false; };

  // World-space bounds of the posed body, and its distance from _w.
  const bounds = (m) => {
    const b = m.boundingSphere || geo.boundingSphere;
    if (b) _s.copy(b).applyMatrix4(m.matrixWorld); else _s.set(_v.setFromMatrixPosition(m.matrixWorld), 1.5);
    return Math.max(0, _s.center.distanceTo(_w) - _s.radius * 0.5);
  };
  // Body and hull share one level per frame so the hull keeps hugging the surface.
  const level = (st, m, d, mirror) => {
    if (!mirror && seen === st.frame && seenIn === st) return was;
    const err = (d * st.px * (mirror ? MIRROR_PX : VIEW_PX)) / (QK * reach() * (m.matrixWorld.getMaxScaleOnAxis() || 1));
    if (mirror) return pick(e.view, err);
    seen = st.frame; seenIn = st;
    return (was = pick(e.view, err, was));
  };

  body.onBeforeRender = function (r, scene, cam, g, m) {
    if (o.before) o.before(r, scene, cam);
    if (g !== geo || m !== mat || g.index !== e.index || g.drawRange.count < e.index.count) return;
    const st = state(scene); if (!st || !cam.isPerspectiveCamera || !ready()) return;
    _w.setFromMatrixPosition(cam.matrixWorld);
    const i = level(st, this, bounds(this), !!cam.userData.waterReflection);
    if (i >= 0) use(g, e, e.view[i], e.view[i].count);
  };
  body.onAfterRender = restore;

  if (line) {
    line.onBeforeRender = function (r, scene, cam, g, m) {
      if (g !== lg || m !== lm || g.index !== e.index || g.drawRange.count !== lineRange) return;
      const st = state(scene); if (!st || !cam.isPerspectiveCamera) return;
      _w.setFromMatrixPosition(cam.matrixWorld);
      const d = bounds(this);
      // Creature hulls stop widening at 12 mm; past this they are a fifth of a pixel.
      if (!o.human && st.area && d * st.px * 0.2 > 0.012 * QK * reach()) return skip(g);
      if (!ready()) return;
      const i = level(st, this, d, !!cam.userData.waterReflection);
      if (i >= 0 && e.view[i].head > 0) use(g, e, e.view[i], e.view[i].head);
    };
    line.onAfterRender = restore;
  }

  body.onBeforeShadow = function (r, self, cam, sc, g) {
    if (g !== geo || this.material !== mat || g.index !== e.index || g.drawRange.count < e.index.count) return;
    const st = state(rootOf(this)); if (!st || st.cam !== cam || !cam.isPerspectiveCamera) return;
    _w.copy(st.eye);
    const d = bounds(this);
    const sh = st.sun?.shadow;
    const ci = sh?.isSunLightShadow ? (sc === sh.getCamera(0) ? 0 : sc === sh.getCamera(1) ? 1 : -1) : -1;
    if (ci >= 0) {
      // Everything this body can shade lies along the light, down to well below its feet.
      _l.set(0, 0, -1).transformDirection(sc.matrixWorld);
      const R = _s.radius + 1.5, len = Math.min(60, (R + 6) / Math.max(0.15, -_l.y));
      _v.copy(_s.center).addScaledVector(_l, len);
      if (ci === 1) {
        // The far cascade is only read past the point where the near one starts to fade.
        const inv = cam.matrixWorldInverse.elements, z = (p) => -(inv[2] * p.x + inv[6] * p.y + inv[10] * p.z + inv[14]);
        if (Math.max(z(_s.center), z(_v)) + R < sh._cascadeData[1].x) return skip(g);
      }
      if (st.area) {
        _box.makeEmpty(); _box.expandByPoint(_s.center); _box.expandByPoint(_v); _box.expandByScalar(R);
        if (!st.fr.intersectsBox(_box)) return skip(g);
      }
    }
    if (!ready()) return;
    const texel = ci >= 0 ? (sc.right - sc.left) / sh.mapSize.x : sc.isOrthographicCamera ? (sc.right - sc.left) / 2048 : 0;
    const i = pick(e.shade, (texel * SHADE_TEXELS) / ((this.matrixWorld.getMaxScaleOnAxis() || 1) * QK));
    if (i >= 0) use(g, e, e.shade[i], e.shade[i].count);
  };
  body.onAfterShadow = restore;
  return pace;
}

// ---------- animation pacing ----------
let stagger = 0;
const _af = new THREE.Frustum(), _ae = new THREE.Vector3(), _as = new THREE.Sphere();
const FAR = 40 * Math.min(1.3, Math.max(0.7, QUALITY.k));

/**
 * Returns a function (dt) -> seconds to animate now, or 0 to hold them for a later frame.
 * Held time is paid back in steps of at most 0.1 s, the limit every animator applies.
 */
function pacer(c, human) {
  const obj = c.obj, phase = 0.8 + 0.2 * (stagger = (stagger + 0.37) % 1);
  let acc = 0, hold = 0, mine = false;
  const f = (dt) => {
    if (!(dt > 0)) return dt;
    acc += Math.min(dt, 0.1);
    if (hold > 0) hold -= dt;
    else if (acc + dt <= 0.1 && acc < interval() * phase) return 0;
    const out = Math.min(acc, 0.1); acc = 0; return out;
  };
  f.wake = (t) => { hold = Math.max(hold, t); };
  f.flush = () => { const a = Math.min(acc, 0.1); acc = 0; return a; };

  function interval() {
    const cam = G.camera, P = G.player, p = obj.position;
    if (!cam || !P || !inArea(obj.parent) || G.battle || G.trailer || G.showcase || G.mode !== 'play' || c.battle) return 0;
    if (Math.hypot(p.x - P.x, p.z - P.z) < 12) return 0;
    if (human ? c.playing || c.talking || c.lookAt || c.patT > 0 : c.wobble > 0 || c.lunge || c.lookAt) return 0;
    if (!mine && !(mine = human ? !!G.npcs?.some((n) => n.h === c) : !!G.wilds?.some((w) => w.c === c))) return 0;
    _ae.setFromMatrixPosition(cam.matrixWorld);
    _af.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const d = _ae.distanceTo(p);
    // A wide margin covers the camera's motion this frame and shadows reaching into view.
    _as.center.set(p.x, p.y + 1, p.z); _as.radius = 4 + d * 0.15;
    if (!_af.intersectsSphere(_as)) return 0.08;
    if (d > FAR) return human ? 0.06 : 0.04;
    return human && d > FAR * 0.6 && !(c.speed > 0.1) ? 0.03 : 0;
  }
  return f;
}

function wrapUpdate(c, pace) {
  const up = c.update; if (typeof up !== 'function') return;
  c.update = function (dt) { const t = pace(dt); if (t > 0 || !(dt > 0)) return up.call(this, t); };
  const catchUp = () => { const t = pace.flush(); if (t > 0) up.call(c, t); };
  const play = c.play, mouth = c.mouth;
  if (typeof play === 'function') c.play = function (...a) { catchUp(); const d = play.apply(this, a); pace.wake((+d || 0) + 0.2); return d; };
  if (typeof mouth === 'function') c.mouth = function (...a) { catchUp(); return mouth.apply(this, a); };
}
