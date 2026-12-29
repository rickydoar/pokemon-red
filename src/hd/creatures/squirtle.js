// Hero Squirtle: SDF-sculpted, skinned and procedurally animated.
import * as THREE from 'three';
import { QUALITY } from '../shared.js';
import { loadAsset, getAsset, makeRig } from './squirtle/asset.js';
import { makeMaterial, makeOutline } from './squirtle/material.js';
import { Animator } from './squirtle/animator.js';
import { RIG } from './squirtle/rig.js';

const MOUTH = new THREE.Vector3(RIG.mouth[0], RIG.mouth[1] - 0.01, RIG.mouth[2] + 0.01);

export async function preload() { await loadAsset(); }

export function make(shiny = false) {
  const A = getAsset();
  if (!A) { loadAsset(); return null; }
  const obj = new THREE.Group(), body = new THREE.Group();
  obj.name = 'squirtle'; obj.add(body);
  const rig = makeRig();
  const mat = makeMaterial(shiny);
  const mesh = new THREE.SkinnedMesh(A.geo, mat);
  mesh.add(rig.bones[0]); mesh.bind(rig.skeleton);
  mesh.castShadow = true; mesh.receiveShadow = false;
  const meshes = [mesh];
  let line = null;
  if (!QUALITY.low) {
    line = new THREE.SkinnedMesh(A.geo, makeOutline(shiny));
    line.bind(rig.skeleton, mesh.bindMatrix);
    line.castShadow = false; line.receiveShadow = false;
    meshes.push(line);
  }
  for (const m of meshes) {
    m.boundingBox = A.geo.boundingBox.clone();
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 1.8);
    body.add(m);
  }
  const lineMat = line?.material;
  const head = rig.by.head;
  const mouthLocal = MOUTH.clone().sub(head.userData.bind);

  const c = {
    obj, body, height: 1.0, radius: 0.42, float: false, move: 0, lunge: 0, wobble: 0, scale: 1, center: 0.5, zoff: 0,
    hd: true, battle: false, lookAt: null,
    update(dt) { an.update(dt); },
    play(name, opts) { return an.play(name, opts); },
    mouth(target = new THREE.Vector3()) { head.updateWorldMatrix(true, false); return target.copy(mouthLocal).applyMatrix4(head.matrixWorld); },
    flash(col = 0xffffff, v = 0) {
      if (v > 0) { mat.emissive.set(col); mat.emissiveIntensity = v; } else { mat.emissive.setRGB(0, 0, 0); mat.emissiveIntensity = 1; }
      if (line) line.visible = !(v > 1.5);
    },
    // extras
    stop() { an.stop(); },
    fidget(name) { an.fidget(name); },
    set expression(e) { an.expr = e || null; },
    get expression() { return an.expr; },
    get action() { return an.act ? an.act.name : null; },
    dispose() { mat.dispose(); lineMat?.dispose(); rig.skeleton.dispose(); obj.removeFromParent(); },
  };
  const an = new Animator(c, rig, mat.userData.u);
  Object.defineProperty(c, '_an', { value: an });
  an.update(0);
  return c;
}
