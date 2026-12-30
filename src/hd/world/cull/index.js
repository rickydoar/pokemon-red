import * as THREE from 'three';
import { QUALITY, U } from '../../shared.js';
import { KNOBS } from '../../gfx/knobs.js';
import { parts, coarsen, reduce, weld } from './simplify.js';
import { reach, maxReach, buildCells } from './cells.js';
import { planes, hits, sweeps, dist, slice, groundFloor } from './shade.js';

// Frame budget for the dressed overworld. Works on whatever the region builders produced:
//  - static meshes switch to coarser index lists with distance
//  - wide meshes draw only the cells each pass can see
//  - shadow casters whose shadow cannot reach the view (or a cascade's slice of it) are skipped,
//    and the rest cast a coarser shape
//  - the water mirror pass draws coarser shapes and leaves out small and distant things
// Visibility set by the regions themselves is respected: this only narrows it through layers.

const QK = Math.min(1.2, 0.6 + 0.4 * QUALITY.k);
const IDENT = new THREE.Matrix4();
const MID = { min: 0.45, cell: 0.3 }, FAR = { min: 1.1, cell: 0.7 }, SHADE = { min: 0.35, cell: 0.4, shade: true };
const ROUGH = { min: 0.8, cell: 0.8, div: 5, shade: true }, DISTANT = { min: 1.5, cell: 1.1, div: 5 };
// level slots
const L_SHADE = 3, L_ROUGH = 4, L_DISTANT = 5;
const VIEW = [0, 1, 2, L_DISTANT]; // view level -> slot
const CELL = 16, SPLIT = 28; // cell size and the least span worth splitting
// A cell of a wide mesh switches later than a whole mesh would, since the mesh as a whole used to keep its detail.
const CELL_LOD = 1.4, CELL_FINE = 2;
const SLACK = 2.5; // receivers sample shadows up to a couple of meters off their surface
// Only plain solid geometry is simplified; cloth, water and foliage depend on their exact layout.
const solid = (g, key) => (!g.attributes.aB || g.attributes.aY) && (g.attributes.aS || g.attributes.aR || g.attributes.aF || (g.attributes.aW && key === 'hd|natrock'));

const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
const flat = (b, out = new Float32Array(6)) => { out[0] = b.min.x; out[1] = b.min.y; out[2] = b.min.z; out[3] = b.max.x; out[4] = b.max.y; out[5] = b.max.z; return out; };

/** Packs several index lists into one geometry; ranges select between them. */
function pack(g, lists) {
  let n = 0; for (const l of new Set(lists)) n += l.length;
  const all = new g.index.array.constructor(n), seen = new Map(); let o = 0;
  const ranges = lists.map((l) => {
    if (!seen.has(l)) { all.set(l, o); seen.set(l, [o, l.length]); o += l.length; }
    return seen.get(l);
  });
  const c = new THREE.BufferGeometry();
  for (const k in g.attributes) c.setAttribute(k, g.attributes[k]);
  c.setIndex(new THREE.BufferAttribute(all, 1));
  c.boundingSphere = g.boundingSphere; c.boundingBox = g.boundingBox;
  return { c, ranges };
}

/** Offset of a merged mesh wrapped in a single-instance InstancedMesh, or null. */
function single(m) {
  if (m.count !== 1 || m.instanceMatrix.count !== 1 || m.matrixAutoUpdate || m.instanceMatrix.usage === THREE.DynamicDrawUsage) return null;
  const a = m.geometry.attributes.aI; if (a && a.array[2] !== 0) return null;
  const e = m.instanceMatrix.array, I = IDENT.elements;
  for (let i = 0; i < 16; i++) if ((i < 12 || i > 14) && e[i] !== I[i]) return null;
  return [e[12], e[13], e[14]];
}

/** opts.ground: height fields under the scenery, used to bound shadow lengths. 
 * opts.floor: one height instead, for interiors; there nothing is dropped for distance alone. */
export function createCulling(area, opts = {}) {
  const scene = area.scene, items = [], pending = [];
  const sun = area.light?.sun, shadow = sun?.shadow, shadowFar = shadow?.camera.far || 140;
  const nearCam = shadow?.getCamera?.(0);
  const cascades = shadow?.isSunLightShadow && shadow._cascadeData?.length === 2 ? [shadow.getFrustum(0), shadow.getFrustum(1)] : null;
  let floor = null, floorMade = false;
  const indoor = opts.floor !== undefined;
  const ground = () => { if (!floorMade) { floorMade = true; floor = indoor ? () => opts.floor : groundFloor(opts.ground || []); } return floor; };

  /**
   * root: a subtree of scenery. o.lod: build coarser levels. o.far: draw distance for low scenery.
   * o.near: distance at which the middle level takes over.
   * o.group(geometry): optional function mapping a vertex to its own cell; o.each is the height of one such cell.
   * o.cell: size of the cells a wide mesh is split into.
   */
  function add(root, o = {}) {
    root.updateMatrixWorld(true);
    root.traverse((m) => {
      if (!m.isMesh || m.isSkinnedMesh || Array.isArray(m.material) || !m.geometry?.attributes.position) return;
      const g = m.geometry, mat = m.material;
      if (!m.frustumCulled || g.isInstancedBufferGeometry || m.userData.keep) return;
      if (!g.boundingBox) g.computeBoundingBox();
      if (!g.boundingSphere) g.computeBoundingSphere();
      const off = m.isInstancedMesh ? single(m) : null;
      const box = m.isInstancedMesh ? (off && m.matrixWorld.equals(IDENT) ? g.boundingBox.clone().translate(new THREE.Vector3(...off)) : null) : g.boundingBox.clone().applyMatrix4(m.matrixWorld);
      if (!box || box.isEmpty()) return;
      const size = box.getSize(new THREE.Vector3()), h = o.each ?? size.y, span = Math.max(size.x, size.z);
      const fixed = !m.matrixAutoUpdate && m.matrixWorld.equals(IDENT);
      const key = mat.customProgramCacheKey?.() || '';
      const it = { m, box, h, span, fixed, mask: m.layers.mask, cast: m.castShadow, lvl: 0, ranges: null, o, key, off: off || [0, 0, 0],
        fx: mat.transparent, far: o.far ? (h > 14 ? Math.max(o.far, 420) : h > 7 ? o.far * 1.3 : o.far) * QK : 0,
        // limit for scenery that has none, used only when the draw distance knob is lowered
        low: !indoor && !o.far && h <= 14 ? (h > 7 ? 400 : 300) * QK : 0,
        refl: !m.userData.noReflect && h > (o.reflMin ?? 1.2),
        B: flat(box), pad: null, cells: null, lod: false, floor: null, fdir: null };
      const plain = fixed && g.index && !mat.transparent && !g.groups.length && !Object.keys(g.morphAttributes).length && g.drawRange.start === 0 && g.drawRange.count === Infinity;
      const depthOk = !m.customDepthMaterial || key === 'hd|cape-solid';
      it.lod = !!(o.lod && fixed && g.index && g.attributes.normal && g.attributes.color && solid(g, key) && !mat.transparent && depthOk && tris(g) > 1500 && !g.groups.length);
      it.split = !!(plain && (o.group || (span >= (o.cell ? o.cell * 1.75 : SPLIT) && tris(g) > 2000)));
      if (it.lod || it.split) pending.push(it);
      if (fixed) m.intersectsFrustum = (f) => test(it, f);
      items.push(it);
    });
  }

  function* prepare(it) {
    const m = it.m, g = m.geometry, known = m.userData.lod;
    const hi = known ? known.hi : g, full = hi.index.array;
    const pick = (l, ref) => (l.length && l.length < ref.length * 0.85 ? l : ref);
    let lists = [full, full, full, full, full, full], A = null;
    if (it.lod) {
      A = parts(hi, known ? known.lo.index.array : full);
      let R = A, rock = false;
      if (!hi.attributes.aS && !hi.attributes.aF) {
        const joined = weld(hi, full); yield;
        const W = parts(hi, joined);
        if (W.np < A.np * 0.5) { R = W; rock = true; }
      }
      yield;
      const mid = known ? known.lo.index.array : coarsen(A, MID);
      yield;
      const far = coarsen(R, FAR);
      yield;
      const shade = it.cast ? coarsen(R, SHADE) : far;
      yield;
      const L1 = pick(mid, full), L2 = pick(far, L1), L3 = pick(shade, L1);
      let L4 = L3, L5 = L2;
      if (it.cast && cascades && L3.length > 3000) { L4 = pick(reduce(R, ROUGH), L3); yield; }
      // only landmarks that stay drawn that far away need the coarsest level
      if (L2.length > 6000 && (!it.far || it.far > (it.o.near ?? 45) * QK * 5.5)) { L5 = pick(reduce(R, DISTANT), L2); yield; }
      lists = [full, L1, L2, L3, L4, L5];
      if (rock) A = R;
    }
    let c = null, ranges = null;
    if (it.split) {
      const R = reach(hi, it.key);
      if (R) {
        yield;
        const C = buildCells(hi, lists, R, { size: it.o.cell || CELL, off: it.off, parts: A, group: it.o.group?.(hi) || groupOf(hi) },
          [VIEW, it.cast ? [0, L_SHADE] : null, it.cast && cascades ? [L_SHADE, L_ROUGH] : null, it.refl ? [1, 2, L_DISTANT] : null]);
        if (C) { it.cells = C; c = C.geometry; ranges = C.ranges; it.floor = it.fdir = null; }
      }
    }
    if (!c) {
      if (lists.every((l) => l === full)) return;
      ({ c, ranges } = pack(hi, lists));
    }
    it.ranges = ranges; m.geometry = c; c.setDrawRange(...ranges[VIEW[it.lvl]]);
    const C = it.cells;
    m.onBeforeShadow = (r, o, cam, sc) => {
      if (C && mode === MAIN && cascades) { const p = C.passes[sc === nearCam ? 1 : 2]; c.setDrawRange(p.start, p.count); return; }
      const q = ranges[sc === nearCam && it.lvl === 0 && it.d < 12 * sk ? 0 : sc !== nearCam && cascades ? L_ROUGH : L_SHADE]; c.setDrawRange(q[0], q[1]);
    };
    m.onAfterShadow = () => {
      if (C && mode === MAIN) { const p = C.passes[0]; c.setDrawRange(p.start, p.count); return; }
      const q = ranges[VIEW[it.lvl]]; c.setDrawRange(q[0], q[1]);
    };
    m.onBeforeRender = (r, s, cam) => {
      if (C) {
        const p = C.passes[mode === MIRROR ? 3 : 0], q = ranges[VIEW[it.lvl]];
        if (mode !== OTHER) c.setDrawRange(p.start, p.count); else c.setDrawRange(q[0], q[1]);
        return;
      }
      if (cam.userData.waterReflection) { const q = ranges[it.lvl > 1 ? L_DISTANT : it.lvl ? 2 : 1]; c.setDrawRange(q[0], q[1]); }
    };
    m.onAfterRender = (r, s, cam) => { if (cam.userData.waterReflection) { const q = ranges[VIEW[it.lvl]]; c.setDrawRange(q[0], q[1]); } };
  }

  // boats that sail in circles each get a cell of their own
  function groupOf(g) {
    const B = g.attributes.aB?.array;
    return B && g.attributes.aY ? (v) => B[v * 4 + 3] : null;
  }

  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), cam = new THREE.Vector3(), swept = new THREE.Box3(), off = new THREE.Vector3();
  const hidden = [];
  let debt = 0, job = null;

  const OTHER = 0, MAIN = 1, MIRROR = 2;
  let mode = OTHER, zoom = 1, dk = 1, sk = 1, frame = 0, mirrorAt = -100, mirrorCam = null;
  const mirrorPos = new THREE.Vector3();
  const view = new Float64Array(24), mview = new Float64Array(24), mfr = new THREE.Frustum();
  const cut = [new Float64Array(24), new Float64Array(24)], mcut = [new Float64Array(24), new Float64Array(24)], lcut = [new Float64Array(24), new Float64Array(24)];
  let sliced = -1, withMirror = false;
  const ray = new THREE.Vector3();

  const limit = (it) => (it.far ? it.far * dk : dk < 1 && it.low ? it.low * dk : 0);
  const nearOf = (it) => (it.o.near ?? 45) * QK * dk;
  const reachOf = (it) => (it.h < 2.5 ? 60 * QK : shadowFar) * sk;
  const level = (d, near, l) => {
    const k = l ? 0.92 : 1.05;
    if (d > near * 4.6 * Math.max(1, 0.75 / dk) * (l > 2 ? 0.92 : 1.05)) return 3;
    return d > near * 2.6 * (l > 1 ? 0.92 : 1.05) ? 2 : d > near * k ? 1 : 0;
  };

  function slices() {
    if (sliced === frame) return;
    sliced = frame;
    shadow.updateMatrices(sun, mainCam);
    ray.setFromMatrixPosition(sun.matrixWorld).negate().normalize();
    withMirror = mirrorCam && frame - mirrorAt < 30;
    for (let i = 0; i < 2; i++) {
      const cd = shadow._cascadeData[i];
      slice(mainCam, cd.x, cd.y, cut[i]);
      if (withMirror) slice(mirrorCam, cd.x, cd.y, mcut[i]);
      planes(cascades[i], lcut[i]);
    }
  }
  // How far along the light a shadow from this box can travel.
  function floors(it) {
    const G = ground();
    if (it.fdir && it.fdir.dot(ray) > 0.97) return it.floor;
    (it.fdir ||= new THREE.Vector3()).copy(ray);
    const C = it.cells, n = C ? C.n : 1, B = C ? C.box : it.B;
    it.floor ||= new Float32Array(n);
    for (let i = 0; i < n; i++) it.floor[i] = G ? G(B, i * 6, ray.x, ray.y, ray.z) - 2 : -1e9;
    return it.floor;
  }
  function casts(i, B, o, f, m) {
    const len = Math.min(400, Math.max(0, B[o + 4] - f) / Math.max(0.1, -ray.y));
    const x = ray.x * len, y = ray.y * len, z = ray.z * len;
    return sweeps(cut[i], B, o, x, y, z, m) || (withMirror && sweeps(mcut[i], B, o, x, y, z, m));
  }

  const padOf = (it) => (it.pad ??= maxReach(it.m.geometry, it.key));

  function test(it, f) {
    const m = it.m;
    if (mode === OTHER) return f.intersectsObject(m);
    const C = it.cells;
    if (mode === MIRROR && C && !C.passes[3].cap) return false;
    if (cascades && (f === cascades[0] || f === cascades[1])) {
      if (!f.intersectsObject(m)) return false;
      if (mode !== MAIN) return true;
      const i = f === cascades[0] ? 0 : 1;
      slices();
      if (C) return castCells(it, C, i);
      const r = padOf(it);
      return casts(i, it.B, 0, floors(it)[0], SLACK + (r < 0 ? 6 : r));
    }
    if (!f.intersectsObject(m)) return false;
    if (C) return mode === MAIN ? viewCells(it, C) : mirrorCells(it, C);
    const r = padOf(it);
    return r < 0 || hits(mode === MAIN ? view : mview, it.B, 0, r);
  }

  function viewCells(it, C) {
    const B = C.box, p = C.passes[0], sel = p.sel, near = nearOf(it) * (it.o.group ? 1 : CELL_LOD), base = it.lvl;
    const lim = dk < 1 || it.o.group ? limit(it) : 0;
    for (let i = 0, o = 0; i < C.n; i++, o += 6) {
      if (!hits(view, B, o)) { sel[i] = -1; continue; }
      const d = dist(B, o, cam.x, cam.y, cam.z) * zoom;
      if (lim && d >= lim) { sel[i] = -1; continue; }
      let l = 0;
      if (it.lod) { l = C.lvl[i] = level(d, near, C.lvl[i]); if (l < base) l = base; }
      sel[i] = VIEW[l];
    }
    return C.commit(p) > 0;
  }

  function mirrorCells(it, C) {
    const B = C.box, p = C.passes[3], sel = p.sel, near = nearOf(it) * (it.o.group ? 1 : CELL_LOD), base = it.lvl;
    const lim = (it.h > 10 ? 260 : 110) * dk;
    for (let i = 0, o = 0; i < C.n; i++, o += 6) {
      if (!hits(mview, B, o)) { sel[i] = -1; continue; }
      const d = dist(B, o, mirrorPos.x, mirrorPos.y, mirrorPos.z);
      if (d > lim) { sel[i] = -1; continue; }
      let l = 0;
      if (it.lod) { l = Math.max(base, level(d * zoom, near, C.lvl[i])); l = l > 1 ? L_DISTANT : l ? 2 : 1; }
      sel[i] = l;
    }
    return C.commit(p) > 0;
  }

  function castCells(it, C, i) {
    const B = C.box, p = C.passes[i + 1], sel = p.sel, F = floors(it);
    const fine = i === 0 && it.lvl === 0 && it.d < 12 * sk, reachFine = 12 * sk * (it.o.group ? 1 : CELL_FINE), lim = !indoor && (sk < 1 || it.o.group) ? reachOf(it) : 0;
    for (let c = 0, o = 0; c < C.n; c++, o += 6) {
      if (!hits(lcut[i], B, o) || !casts(i, B, o, F[c], SLACK)) { sel[c] = -1; continue; }
      let l = i ? L_ROUGH : L_SHADE;
      if (fine || lim) {
        const d = dist(B, o, cam.x, cam.y, cam.z) * zoom;
        if (lim && d >= lim) { sel[c] = -1; continue; }
        if (fine && d < reachFine) l = 0;
      }
      sel[c] = l;
    }
    return C.commit(p) > 0;
  }

  function step() {
    if (!job) {
      if (!pending.length || (debt -= 15000) > 0) return;
      let best = 0, bd = 1e9;
      for (let i = 0; i < pending.length; i++) { const d = pending[i].box.distanceToPoint(cam); if (d < bd) { bd = d; best = i; } }
      const it = pending[best]; pending[best] = pending[pending.length - 1]; pending.pop();
      debt = Math.max(0, debt) + tris(it.m.geometry) * (it.lod ? 1 : 0.3); job = prepare(it);
    } else debt -= 15000;
    // spread one mesh over a few frames
    const t = performance.now();
    while (!job.next().done) if (performance.now() - t > 1.5) return;
    job = null;
  }

  let mainCam = null;
  function update(camera) {
    camera.updateMatrixWorld();
    cam.setFromMatrixPosition(camera.matrixWorld);
    fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    planes(fr, view); mainCam = camera; frame++;
    dk = KNOBS.dist > 0 ? KNOBS.dist : 1;
    sk = KNOBS.shadow > 0 ? KNOBS.shadow : 0;
    // build coarser levels one mesh at a time, nearest first, within a small share of each frame
    step();
    const sd = U.uSunDir.value, sy = Math.max(sd.y, 0.2);
    zoom = Math.min(1.3, Math.max(0.5, (camera.fov || 55) / 55));
    for (const it of items) {
      const m = it.m;
      if (!it.fixed) {
        if (!m.visible) continue;
        m.updateWorldMatrix(true, false); it.box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
      }
      const d = (it.d = it.box.distanceToPoint(cam) * zoom);
      const far = limit(it), show = !far || d < far;
      m.layers.mask = show ? it.mask : 0;
      if (!show) continue;
      if (it.ranges && it.lod) {
        const l = level(d, nearOf(it), it.lvl);
        if (l !== it.lvl) { it.lvl = l; const q = it.ranges[VIEW[l]]; m.geometry.setDrawRange(q[0], q[1]); }
      }
      if (it.cast && !indoor) {
        let on = d < reachOf(it);
        if (on) {
          const len = (it.h + 3) / sy;
          off.set(-sd.x * len, -sd.y * len, -sd.z * len);
          swept.copy(it.box).expandByScalar(1.5);
          swept.min.x += Math.min(0, off.x); swept.max.x += Math.max(0, off.x);
          swept.min.z += Math.min(0, off.z); swept.max.z += Math.max(0, off.z);
          swept.min.y += off.y;
          on = fr.intersectsBox(swept);
        }
        m.castShadow = on;
      }
    }
  }

  // Hooks for the mirror pass, registered on the scene.
  scene.userData.mirror = {
    begin(pos) {
      mirrorPos.copy(pos);
      for (const it of items) {
        const m = it.m; if (!m.visible || !m.layers.mask) continue;
        const d = it.box.distanceToPoint(pos);
        if (!it.refl || (it.fx && d > 60 * dk) || d > (it.h > 10 ? 260 : 110) * dk) { m.layers.mask = 0; hidden.push(it); }
      }
      for (const f of mirrors) f(true, pos);
    },
    end() { for (const it of hidden) it.m.layers.mask = it.mask; hidden.length = 0; for (const f of mirrors) f(false); },
  };
  const mirrors = [];

  const prev = scene.onBeforeRender;
  scene.onBeforeRender = function (r, sc, camera, ...rest) {
    mode = OTHER;
    if (camera?.isPerspectiveCamera && !sc.overrideMaterial) {
      if (!camera.userData.waterReflection) { update(camera); mode = MAIN; }
      else {
        mode = MIRROR; mirrorCam = camera; mirrorAt = frame;
        planes(mfr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)), mview);
      }
    }
    prev.call(this, r, sc, camera, ...rest);
  };
  return { add, update, onMirror: (f) => mirrors.push(f), items, flush() {
    if (job) { while (!job.next().done); job = null; }
    while (pending.length) { const j = prepare(pending.pop()); while (!j.next().done); }
  } };
}
