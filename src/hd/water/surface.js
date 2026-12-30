import * as THREE from 'three';
import { QUALITY, LOOK, U } from '../shared.js';
import { clamp } from '../../core.js';
import { bakeWater } from './bake.js';
import { waveTex, strokeTex, foamTex } from './textures.js';
import { waterMaterial, col } from './material.js';
import { createReflection, reflecting, mirrorReach } from './reflect.js';
import { registerField, fallsList, fallsShape } from './falls-shape.js';
import { COMMON, VERT, FHEAD, OUTC, MAX_RIPPLES, MAX_FALLS, STYLE_HEAD, styleOut, outerCommon, outerVert, outerOut } from './surface-glsl.js';
import { waterStyle } from './style.js';

const baked = new WeakMap();

// Camera-centred grid: uniform cells in the middle, growing outward.
function radialGrid(cell, inner, radius) {
  const ax = [0]; let x = 0, s = cell;
  for (let i = 0; i < inner; i++) ax.push((x += s));
  const g = 1.2;
  while (x < radius) { s *= g; ax.push((x += s)); }
  const A = [...ax.slice(1).reverse().map((v) => -v), ...ax], n = A.length;
  const pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), idx = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 3; pos[k] = A[i]; pos[k + 2] = A[j]; nor[k + 1] = 1; }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(idx);
  return geo;
}

// Static mesh holding only the cells that can show water.
function fieldGrid(F, B) {
  const cs = 2, nx = Math.ceil(F.w / cs), nz = Math.ceil(F.d / cs), pos = [], idx = [], map = new Map();
  const v = (i, j) => { const k = j * (nx + 1) + i; if (!map.has(k)) { map.set(k, pos.length / 3); pos.push(Math.min(F.x0 + i * cs, F.x0 + F.w), F.waterY, Math.min(F.z0 + j * cs, F.z0 + F.d)); } return map.get(k); };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = F.x0 + (i + 0.5) * cs, z = F.z0 + (j + 0.5) * cs;
    if (B.at(x, z, 0) < -2.5) continue;
    const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); idx.push(a, c, b, b, c, d);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nor = new Float32Array(pos.length); for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(idx); geo.computeBoundingSphere(); geo.computeBoundingBox();
  return geo;
}

// Draped band along beaches so swash can run up the sand.
function shoreStrip(F, B) {
  const st = Math.max(1, Math.round(1 / F.step)), nx = Math.ceil((F.nx - 1) / st), nz = Math.ceil((F.nz - 1) / st);
  const pos = [], idx = [], map = new Map();
  const X = (i) => Math.min(F.x0 + i * st * F.step, F.x0 + F.w), Z = (j) => Math.min(F.z0 + j * st * F.step, F.z0 + F.d);
  const v = (i, j) => {
    const k = j * (nx + 1) + i; let id = map.get(k);
    if (id === undefined) { id = pos.length / 3; map.set(k, id); const x = X(i), z = Z(j), h = F.height(x, z); pos.push(x, Math.max(F.waterY, Math.min(h, F.waterY + 0.8) + 0.035), z); }
    return id;
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = (X(i) + X(i + 1)) / 2, z = (Z(j) + Z(j + 1)) / 2, sd = B.at(x, z, 0);
    if (sd > 3.2 || sd < -7.5 || B.at(x, z, 1) < 0.01 && B.at(X(i), Z(j), 1) < 0.01 && B.at(X(i + 1), Z(j + 1), 1) < 0.01) continue;
    if (F.height(x, z) > F.waterY + 1.5) continue;
    const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); idx.push(a, c, b, b, c, d);
  }
  if (!idx.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nor = new Float32Array(pos.length); for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(idx); geo.computeBoundingSphere();
  return geo;
}

export function createSurface(F, opts = {}) {
  opts = opts || {};
  registerField(F);
  const extent = opts.extent || 3000;
  const open = extent > Math.max(F.w, F.d) * 1.5;
  const key = JSON.stringify([open, opts.flow || null, opts.flows || null, !!opts.fresh, typeof opts.sea === 'function' ? String(opts.sea) : opts.sea ?? null]);
  let perF = baked.get(F); if (!perF) baked.set(F, (perF = {}));
  const B = (perF[key] ||= bakeWater(F, { flow: opts.flow, flows: opts.flows, open, fresh: opts.fresh, sea: opts.sea }));
  const sty = waterStyle(opts), outer = open && opts.outer ? opts.outer : null;

  const cx = F.x0 + F.w / 2, cz = F.z0 + F.d / 2, half = extent / 2;
  const cell = QUALITY.low ? 2.5 : 2;
  const geo = open ? radialGrid(cell, Math.round(clamp(18 * QUALITY.k, 10, 24)), extent) : fieldGrid(F, B);

  const rip = Array.from({ length: MAX_RIPPLES }, () => new THREE.Vector4());
  const falls = fallsList(opts.falls).slice(0, MAX_FALLS).map((s) => fallsShape(s, F));
  const fA = [], fB = [];
  for (let i = 0; i < MAX_FALLS; i++) {
    const s = falls[i];
    fA.push(s ? new THREE.Vector4(s.wx(s.land, 0), s.wz(s.land, 0), s.dx, s.dz) : new THREE.Vector4());
    fB.push(s ? new THREE.Vector4(s.width * 0.5, s.scale, 1, 0) : new THREE.Vector4());
  }

  const wantRefl = opts.reflections ?? QUALITY.k >= 1;
  const refl = wantRefl || opts.reflections == null ? createReflection(F.waterY, (fr, pos) => {
    if (root.userData.sees) return root.userData.sees(fr, pos);
    if (open && !outer && (pos.z < F.z0 || pos.x < F.x0 - 20 || pos.x > F.x0 + F.w + 20)) return false;
    const reach = (QUALITY.k > 1 ? 160 : 110) * mirrorReach();
    for (const t of B.tiles) if (t.distanceToPoint(pos) < reach && fr.intersectsBox(t)) return true;
    return false;
  }, !!wantRefl) : null;

  const u = {
    ...F.uniforms,
    uT: { value: U.uTime.value },
    uWData: { value: B.tex }, uWTexel: { value: B.texel },
    uWaveTex: { value: waveTex() }, uStrokeTex: { value: strokeTex() }, uFoamTex: { value: foamTex() },
    uBounds: { value: new THREE.Vector4(cx - half, cz - half, cx + half, cz + half) },
    uSeaward: { value: new THREE.Vector3(B.seaward[0], B.seaward[1], B.seaStart) },
    uFlowTex: { value: B.flowTex || B.tex }, uFlowTexel: { value: B.river ? B.river.texel : B.texel },
    uRip: { value: rip }, uRipN: { value: 0 },
    uFallsA: { value: fA }, uFallsB: { value: fB },
    uCClear: { value: col(0x5fdcd8) }, uCShallow: { value: col(LOOK.waterShallow) }, uCMid: { value: col(0x1aa3c4) },
    uCDeep: { value: col(LOOK.waterDeep) }, uCAbyss: { value: col(0x0c4c9c) },
    ...(refl ? refl.uniforms : { uRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uReflOn: { value: 0 } }),
  };
  if (sty) {
    u.uCClear.value = sty.clear; u.uCShallow.value = sty.shallow; u.uCMid.value = sty.mid; u.uCDeep.value = sty.deep; u.uCAbyss.value = sty.abyss;
    Object.assign(u, {
      uStyA: { value: new THREE.Vector4(sty.clarity, sty.depth, sty.waves, Math.max(0.1, sty.scale)) },
      uStyB: { value: new THREE.Vector4(sty.speed, sty.flowSpeed, sty.shoreFoam, sty.caustics) },
      uStyC: { value: new THREE.Vector4(sty.sparkle, sty.reflectivity, sty.glow, sty.opacity) },
      uCFoam: { value: sty.foam },
    });
  }
  if (outer) Object.assign(u, { uOuter: { value: outer.tex }, uOuterRect: { value: outer.rect }, uCutRect: { value: outer.cut || new THREE.Vector4() } });
  if (opts.bounds) u.uBounds.value.set(...opts.bounds);
  const stripGeo = open && B.hasSea ? shoreStrip(F, B) : null;
  const defs = [open && '#define W_OPEN', stripGeo && '#define W_SPLIT', B.river && '#define W_FLOW', QUALITY.low && '#define W_LOW'].filter(Boolean).join('\n');
  const makeMat = (d) => {
    let common = COMMON(d), fhead = FHEAD, vert = VERT, outc = OUTC, key = 'water-surface' + d;
    if (sty) { fhead += STYLE_HEAD; outc = styleOut(outc); key += '|env-style'; }
    if (outer) { common = outerCommon(common); vert = outerVert(vert); outc = outerOut(outc); key += '|env-outer'; }
    return waterMaterial({ premult: true, depthWrite: true, key, uniforms: u, vhead: common, fhead: common + fhead, vert, outc });
  };
  const mat = makeMat(defs);
  const mesh = new THREE.Mesh(geo, mat);
  const root = new THREE.Group(); root.name = 'water'; root.userData.noReflect = true; root.add(mesh);
  mesh.name = 'water-surface'; mesh.receiveShadow = true; mesh.castShadow = false; mesh.renderOrder = -1;
  if (open) { mesh.frustumCulled = false; mesh.position.set(cx, F.waterY, cz); }
  let strip = null;
  if (stripGeo) {
    strip = new THREE.Mesh(stripGeo, makeMat(defs + '\n#define W_STRIP'));
    strip.name = 'water-shore'; strip.receiveShadow = true; strip.renderOrder = -1; root.add(strip);
  }

  const tmp = new THREE.Vector3();
  const follow = (p) => {
    if (!open) return;
    const snap = cell * 4;
    const b = u.uBounds.value;
    mesh.position.x = Math.round(clamp(p.x, b.x, b.z) / snap) * snap;
    mesh.position.z = Math.round(clamp(p.z, b.y, b.w) / snap) * snap;
  };
  mesh.onBeforeRender = (renderer, scene, camera) => {
    if (reflecting()) return;
    if (open) {
      follow(tmp.setFromMatrixPosition(camera.matrixWorld));
      mesh.updateMatrixWorld(); mesh.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
    }
    if (refl) refl.attach(root);
  };

  const live = [];
  function ripple(x, z, strength = 1) {
    if (x && typeof x === 'object') { strength = z ?? 1; z = x.z; x = x.x; }
    if (!Number.isFinite(x) || !Number.isFinite(z)) return;
    strength = clamp(Number.isFinite(strength) ? strength : 1, 0.1, 4);
    if (live.length >= MAX_RIPPLES) live.shift();
    live.push({ x, z, age: 0, s: strength });
    sync();
  }
  function sync() {
    for (let i = 0; i < live.length; i++) rip[i].set(live[i].x, live[i].z, live[i].age, live[i].s);
    u.uRipN.value = live.length;
  }
  function update(dt = 0, t, camera) {
    dt = dt > 0 ? dt : 0;
    u.uT.value = Number.isFinite(t) ? t : u.uT.value + dt;
    for (let i = live.length - 1; i >= 0; i--) { live[i].age += dt; if (live[i].age > 1.6 + live[i].s * 0.9) live.splice(i, 1); }
    sync();
    if (camera?.position) follow(camera.position);
    if (refl) refl.attach(root);
  }
  return {
    object: root, update, ripple,
    setReflections(on) { if (refl) refl.enabled = !!on; },
    /** Let another surface reuse this one's mirror pass instead of drawing its own. */
    shareMirror(other) { if (refl && other?.refl) { refl.share = other.refl.uniforms; other.refl.enabled = false; other.refl.follower = true; } },
    refl,
    dispose() { root.removeFromParent(); for (const m of root.children) { m.geometry.dispose(); m.material.dispose(); } refl?.dispose(); },
  };
}
