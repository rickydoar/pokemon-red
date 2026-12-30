import * as THREE from 'three';
import { QUALITY } from '../shared.js';
import { outdoorScenes } from '../post/registry.js';
import { Builder, K } from './geo.js';
import { BONES, B, mapP, isHeadBone } from './rig.js';
import { buildBody } from './body.js';
import { buildHead } from './head.js';
import { buildHair } from './hair.js';
import * as G from './gear.js';
import { buildHat } from './hats.js';
import { buildKit } from './kit.js';
import { resolveLook } from './looks.js';
import { castLook } from './cast.js';
import { makeMaterial, outlineMaterial } from './material.js';
import { makeAnimator } from './anim.js';
import { makeReactor } from './react.js';
import { KNOBS } from '../gfx/knobs.js';
import { economize } from '../creatures/lod.js';

const cache = new Map();
let inverses = null;

export function buildGeometry(L, q) {
  const b = new Builder(q);
  const O = L.outfit;
  const body = buildBody(b, L);
  buildHead(b, L);
  buildHair(b, L);
  if (L.hatStyle === 'redcap' || L.hatStyle === 'cap') G.buildCap(b, L);
  if (L.cast) buildHat(b, L);
  else if (L.hatStyle === 'straw') G.buildStraw(b, L);
  else if (L.hatStyle === 'nurse') G.buildNurseHat(b, L);
  if (O.vest) G.buildVest(b, body, L);
  if (O.coat) G.buildCoat(b, body, L);
  if (O.skirt) G.buildSkirt(b, body, L);
  if (O.belt) G.buildBelt(b, body, O.belt, O.buckle);
  if (O.crew) G.buildCollar(b, body, O.crew);
  if (L.pack) G.buildPack(b, body, L);
  G.buildExtras(b, body, L);
  if (L.cast) buildKit(b, body, L);
  L.heroKit?.(b, body, L);
  b.warp((p, i) => { let hk = 0; for (let k = 0; k < 4; k++) if (isHeadBone(b.I[i * 4 + k])) hk += b.W[i * 4 + k]; return mapP(p, hk); });
  return b.build();
}

const detail = (L) => (L.hero ? 1 : L.cast ? 0.75 : 0.7) * (QUALITY.low ? 0.7 : QUALITY.k < 1 && L.cast ? 0.85 : 1);

function entryFor(name, def) {
  const key = name && castLook(name) ? name : name + JSON.stringify(def);
  let entry = cache.get(key);
  if (!entry) {
    let L = resolveLook(name, def), geo;
    try { geo = buildGeometry(L, detail(L)); }
    catch (e) {
      if (def || !L.cast) throw e;
      // Names outside LOOKS have no legacy fallback, so stand in a plain design.
      console.error('human build failed', name, e);
      L = resolveLook('', {}); geo = buildGeometry(L, 0.7);
    }
    entry = { L, geo };
    cache.set(key, entry);
  }
  return entry;
}

// Beyond this distance characters animate at a reduced rate.
const FAR2 = (40 * Math.min(1.3, Math.max(0.7, QUALITY.k))) ** 2;

// Parts the outline hull hides entirely can be left out of its coarser levels.
function unlined(geo) {
  const S = geo.attributes.aSurf.array, E = geo.attributes.aExt.array, n = S.length / 4, out = new Uint8Array(n);
  let any = false;
  for (let i = 0; i < n; i++) if (S[i * 4 + 2] > K.net - 0.5 || E[i * 4] <= 0) { out[i] = 1; any = true; }
  return any ? out : null;
}
// aSurf.z is the surface kind; aSurf.xy and aExt.zw carry the coordinates patterns are painted in.
const LOD = { size: 1.6, human: true, bare: unlined, channels: { 'aSurf.2': 'edge' } };

export function warmHuman(name) { if (typeof name === 'string' && castLook(name)) entryFor(name, null); }

export function createHuman(look, def) {
  const name = typeof look === 'string' ? look : '';
  if (!def && !(name && castLook(name))) return null;
  const { L, geo } = entryFor(name, def);
  const obj = new THREE.Group(); obj.name = 'human:' + name;
  const inner = new THREE.Group(); inner.scale.setScalar(L.scale); obj.add(inner);
  const bones = BONES.map((d) => { const bn = new THREE.Bone(); bn.name = d.n; return bn; });
  BONES.forEach((d, i) => {
    if (d.p) { const pd = BONES[B[d.p]]; bones[i].position.set(d.pos[0] - pd.pos[0], d.pos[1] - pd.pos[1], d.pos[2] - pd.pos[2]); bones[B[d.p]].add(bones[i]); }
    else bones[i].position.set(...d.pos);
  });
  inverses ||= BONES.map((d) => new THREE.Matrix4().makeTranslation(-d.pos[0], -d.pos[1], -d.pos[2]));
  const skel = new THREE.Skeleton(bones, inverses);
  const mat = makeMaterial(L);
  L.heroPaint?.(mat, L);
  const mesh = new THREE.SkinnedMesh(geo, mat);
  mesh.add(bones[0]);
  mesh.bind(skel, new THREE.Matrix4());
  mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.85, 0), L.prop ? 1.6 : 1.3);
  mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-0.3, 0, -0.3), new THREE.Vector3(0.3, 1.62, 0.3));
  inner.add(mesh);
  let line = null;
  if (!QUALITY.low) {
    line = new THREE.SkinnedMesh(geo, outlineMaterial());
    line.bind(skel, new THREE.Matrix4());
    line.boundingSphere = mesh.boundingSphere; line.boundingBox = mesh.boundingBox;
    inner.add(line);
  }
  const wp = new THREE.Vector3();
  let acc = 0, d2 = 0;
  const before = (r, s, cam) => {
    // The water mirror's camera would give a different distance.
    if (!cam.userData.waterReflection) {
      wp.setFromMatrixPosition(mesh.matrixWorld);
      d2 = wp.distanceToSquared(cam.position);
      if (line) line.visible = d2 < (KNOBS.dist === 1 ? 900 : 900 * Math.min(1.3, Math.max(0.5, KNOBS.dist)) ** 2);
    }
    // Scenes lit by createSky carry a mist hook; anything else is an enclosed or legacy scene.
    mat.userData.u.uIndoor.value = outdoorScenes.get(s)?.mist ? 0 : 1;
  };
  const h = { obj, speed: 0, reach: 0, cheer: 0, jump: null, talking: false, auto: true, hd: true, lookAt: null, bones: Object.fromEntries(bones.map((bn) => [bn.name, bn])), mesh, look: L, height: 1.62 * L.scale };
  const A = makeAnimator(h, L, bones, mat.userData.u);
  const react = makeReactor(h, A);
  const pace = economize(h, { ...LOD, before, early: name === 'red' });
  h.update = (dt) => {
    dt = dt > 0 ? Math.min(dt, 0.1) : 0;
    if (L.cast && d2 > FAR2 && dt > 0) { acc += dt; if (acc < 0.06) return; dt = Math.min(acc, 0.1); }
    else if (pace && dt > 0 && !(dt = pace(dt))) return;
    acc = 0;
    react(dt); A.update(dt);
  };
  h.play = (n, o) => A.play(n, o || {});
  h.stop = () => A.play('stop', {});
  Object.defineProperty(h, 'playing', { get: () => A.current });
  h.hand = (t = new THREE.Vector3()) => { obj.updateMatrixWorld(true); return h.bones.handR.getWorldPosition(t); };
  h.dispose = () => { obj.removeFromParent(); skel.dispose(); mat.dispose(); };
  h.update(0);
  return h;
}
