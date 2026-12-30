import * as THREE from 'three';
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js';
import { loadCreature, makeHDCreature } from '../../../creatures/index.js';
import { ctx } from '../../../shared.js';
import { isolated } from '../../../sky/util.js';
import { clamp, smooth } from '../../../../core.js';
import { Kit, K_, rgb, mix, Q, leagueMat } from './mat.js';

// Statues carved from the game's own creature models: each model is posed once, frozen into a
// static mesh and shaded as stone, keeping a faint trace of its markings.

const cache = new Map();

/** Evaluate the creature's skin colour at every vertex by drawing the vertices as points. */
function sampleAlbedo(mesh) {
  const r = ctx.renderer, src = mesh.material, g = mesh.geometry;
  if (!r || !src?.isMeshLambertMaterial) return null;
  const n = g.attributes.position.count, W = 128, H = Math.ceil(n / W);
  const geo = new THREE.BufferGeometry();
  for (const k in g.attributes) if (k !== 'skinIndex' && k !== 'skinWeight') geo.setAttribute(k, g.attributes[k]);
  const mat = new THREE.MeshLambertMaterial({ depthTest: false, depthWrite: false, blending: THREE.NoBlending, fog: false });
  const key = src.customProgramCacheKey();
  mat.customProgramCacheKey = () => 'lg-bake|' + key;
  mat.onBeforeCompile = (s, rr) => {
    src.onBeforeCompile.call(src, s, rr);
    s.vertexShader = s.vertexShader.replace(/}\s*$/, `gl_Position = vec4((float(gl_VertexID % ${W})+.5)/${W}. *2.-1., (float(gl_VertexID / ${W})+.5)/${H}. *2.-1., 0., 1.); gl_PointSize = 1.; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = diffuseColor.rgb;\n#include <opaque_fragment>');
  };
  const rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  const sc = new THREE.Scene(); sc.add(pts);
  const out = new Uint8Array(W * H * 4);
  try {
    isolated(r, () => { r.setRenderTarget(rt); r.clear(); r.render(sc, new THREE.Camera()); r.readRenderTargetPixels(rt, 0, 0, W, H, out); });
  } catch (e) { console.warn('statue bake', e); return null; } finally { rt.dispose(); mat.dispose(); }
  return out;
}

function freeze(c) {
  let mesh = null;
  c.obj.traverse((o) => { if (!mesh && o.isSkinnedMesh && o.material.side !== THREE.BackSide) mesh = o; });
  if (!mesh) return null;
  c.obj.updateMatrixWorld(true);
  const g = mesh.geometry, A = g.attributes, n = A.position.count, sk = mesh.skeleton;
  sk.update();
  const M = sk.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, sk.boneInverses[i]).multiply(mesh.bindMatrix).elements);
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n);
  const morph = g.morphAttributes.position?.[0], mw = morph ? mesh.morphTargetInfluences?.[0] || 0 : 0;
  const mn = g.morphAttributes.normal?.[0];
  const si = A.skinIndex, sw = A.skinWeight;
  for (let i = 0; i < n; i++) {
    let x = A.position.getX(i), y = A.position.getY(i), z = A.position.getZ(i), nx = A.normal.getX(i), ny = A.normal.getY(i), nz = A.normal.getZ(i);
    if (mw) { x += morph.getX(i) * mw; y += morph.getY(i) * mw; z += morph.getZ(i) * mw; if (mn) { nx += mn.getX(i) * mw; ny += mn.getY(i) * mw; nz += mn.getZ(i) * mw; } }
    let px = 0, py = 0, pz = 0, qx = 0, qy = 0, qz = 0;
    for (let j = 0; j < 4; j++) {
      const w = sw.getComponent(i, j); if (!w) continue;
      const e = M[si.getComponent(i, j)];
      px += w * (e[0] * x + e[4] * y + e[8] * z + e[12]); py += w * (e[1] * x + e[5] * y + e[9] * z + e[13]); pz += w * (e[2] * x + e[6] * y + e[10] * z + e[14]);
      qx += w * (e[0] * nx + e[4] * ny + e[8] * nz); qy += w * (e[1] * nx + e[5] * ny + e[9] * nz); qz += w * (e[2] * nx + e[6] * ny + e[10] * nz);
    }
    const l = Math.hypot(qx, qy, qz) || 1;
    P[i * 3] = px; P[i * 3 + 1] = py; P[i * 3 + 2] = pz; N[i * 3] = qx / l; N[i * 3 + 1] = qy / l; N[i * 3 + 2] = qz / l;
  }
  const alb = sampleAlbedo(mesh), aux = A.aAux;
  const lum = new Float32Array(n);
  if (alb) for (let i = 0; i < n; i++) lum[i] = Math.sqrt((alb[i * 4] * 0.3 + alb[i * 4 + 1] * 0.59 + alb[i * 4 + 2] * 0.11) / 255);
  const sorted = Float32Array.from(lum).sort(), mid = sorted[n >> 1] || 0.5;
  for (let i = 0; i < n; i++) {
    const ao = aux ? lerpAO(aux.getX(i)) : 1;
    const tone = alb && alb[i * 4 + 3] ? clamp(1 + (lum[i] - mid) * 1.0, 0.55, 1.15) : 1;
    T[i] = ao * tone;
  }
  let I = Uint32Array.from(g.index.array);
  if (g.drawRange.count < I.length) I = I.slice(g.drawRange.start, g.drawRange.start + g.drawRange.count);
  // normalise: feet on y=0, centred over the footprint, height 1
  const box = new THREE.Box3().setFromArray(P), size = box.getSize(new THREE.Vector3());
  let cx = 0, cz = 0, cn = 0;
  for (let i = 0; i < n; i++) if (P[i * 3 + 1] < box.min.y + size.y * 0.15) { cx += P[i * 3]; cz += P[i * 3 + 2]; cn++; }
  cx = cn ? cx / cn : 0; cz = cn ? cz / cn : 0;
  const bc = box.getCenter(new THREE.Vector3()); cx = (cx + bc.x) / 2; cz = (cz + bc.z) / 2;
  const k = 1 / size.y;
  for (let i = 0; i < n; i++) { P[i * 3] = (P[i * 3] - cx) * k; P[i * 3 + 1] = (P[i * 3 + 1] - box.min.y) * k; P[i * 3 + 2] = (P[i * 3 + 2] - cz) * k; }
  return { P, N, T, I, w: size.x * k, d: size.z * k };
}
const lerpAO = (a) => 0.45 + 0.55 * smooth(0.1, 0.95, a);

function simplify(S, tris) {
  if (S.I.length / 3 <= tris || !MeshoptSimplifier.supported) return S.I;
  try {
    const [out] = MeshoptSimplifier.simplify(S.I, S.P, 3, tris * 3, 0.02);
    return out.length > 300 ? out : S.I;
  } catch { return S.I; }
}

function load(id) {
  if (!cache.has(id)) cache.set(id, (async () => {
    await Promise.all([loadCreature(id), MeshoptSimplifier.ready?.catch?.(() => {})]);
    const c = makeHDCreature(id, false);
    if (!c) return null;
    try {
      c.battle = true;
      for (let i = 0; i < 20; i++) c.update(0.05);
      return freeze(c);
    } finally { c.dispose?.(); }
  })().catch((e) => { console.warn('statue', id, e); return null; }));
  return cache.get(id);
}

/**
 * Collect statue placements, then fill them in once their models have loaded.
 * add(id, { x, y, z, ry, h, maxW, col, col2, kind, tris, lift })
 */
export class Statues {
  constructor() { this.list = []; this.group = new THREE.Group(); this.group.name = 'statues'; }
  add(id, o) { this.list.push({ id, ...o }); return this; }
  build(F, matOpts = {}) {
    const mat = leagueMat(F, { side: THREE.DoubleSide, ...matOpts });
    this.ready = Promise.all(this.list.map((s) => load(s.id))).then((models) => {
      const K = new Kit(5);
      this.list.forEach((s, i) => {
        const M = models[i]; if (!M) return;
        let h = s.h; if (s.maxW && M.w * h > s.maxW) h = s.maxW / M.w;
        const I = (M.lod ||= {})[s.tris || 9000] ||= simplify(M, Math.round((s.tris || 9000) * clamp(Q, 0.5, 1.3)));
        const map = new Int32Array(M.T.length).fill(-1);
        const c0 = rgb(s.col ?? 0xdcd8e4), c1 = rgb(s.col2 ?? mix(c0, 0x4a4888, 0.7));
        K.push(s.x, s.y - (s.sink ?? 0.01) * h, s.z, s.ry || 0, 0, 0, h);
        K.layer = s.kind ?? K_.statue; K.sway = s.lift ?? 0.6; K.fx = 0; K.phase = (i * 0.37) % 1; K.k = 1;
        const vid = (v) => {
          if (map[v] >= 0) return map[v];
          const t = M.T[v], y = M.P[v * 3 + 1];
          K.c = mix(c1, c0, clamp((t - 0.5) / 0.5, 0, 1));
          return (map[v] = K.v(M.P[v * 3], y, M.P[v * 3 + 2], M.N[v * 3], M.N[v * 3 + 1], M.N[v * 3 + 2], 0, 0, (t > 1 ? t : 1) * (0.82 + 0.18 * smooth(0, 0.3, y))));
        };
        for (let j = 0; j < I.length; j += 3) K.tri(vid(I[j]), vid(I[j + 1]), vid(I[j + 2]));
        K.pop();
      });
      if (K.n) {
        const m = new THREE.Mesh(K.geometry(), mat); m.name = 'statues'; m.matrixAutoUpdate = false;
        m.castShadow = !!matOpts.cast; this.group.add(m);
      }
      K.release();
    });
    return this.group;
  }
}
