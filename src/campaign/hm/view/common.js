import * as THREE from 'three';
import { G } from '../../../state.js';

// Small helpers shared by the HM challenge views.

export const FAR = 120;

/** Where the viewer's attention is in area A. */
export function viewer(A, cam) {
  if (G.area === A && G.player && !G.trailer) return G.player;
  const c = cam || G.camera;
  return c ? c.position : null;
}

/** Whether scenery should be skipped altogether for this build. */
export const headless = () => !!G.noRender || typeof document === 'undefined';

export function seedOf(id) {
  let h = 7;
  for (const ch of String(id ?? '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (h % 100000) + 1;
}

export function dropUpdater(A, fn) {
  const i = A.updaters.indexOf(fn);
  if (i >= 0) A.updaters.splice(i, 1);
}

/** A mesh for effects: never reflected and drawn after the water. */
export function fxMesh(geo, mat, name, order = 4) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name; m.renderOrder = order; m.userData.noReflect = true;
  m.castShadow = m.receiveShadow = false;
  return m;
}
