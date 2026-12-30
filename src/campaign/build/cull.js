import * as THREE from 'three';
import { createCulling } from '../../hd/world/cull/index.js';

// The heaviest interiors draw their merged scenery through the world culler: each pass, shadows
// included, draws only the cells that can reach the view. Nothing is simplified.
// Only materials whose vertices stay put, sway with aS.y or sink are listed.
const STILL = new Set(['hd|ssanne-surf', 'hd|manor-surf', 'hd|fuch-dojo', 'hd|celgym-surf', 'hd|diglett-earth', 'hd|diglett-prop']);
const M = THREE.Mesh.prototype;
const HOOKS = ['onBeforeRender', 'onAfterRender', 'onBeforeShadow', 'onAfterShadow', 'intersectsFrustum'];

export function cullInterior(A) {
  const list = [], box = new THREE.Box3();
  let floor = 0;
  A.scene.updateMatrixWorld(true);
  A.scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.geometry?.attributes.position) return;
    const g = o.geometry;
    if (!g.boundingBox) g.computeBoundingBox();
    if (o.receiveShadow && !g.boundingBox.isEmpty()) floor = Math.min(floor, box.copy(g.boundingBox).applyMatrix4(o.matrixWorld).min.y);
    if (o.matrixAutoUpdate || o.isInstancedMesh || Array.isArray(o.material) || !g.index || HOOKS.some((k) => o[k] !== M[k])) return;
    if (STILL.has(o.material.customProgramCacheKey?.())) list.push(o);
  });
  if (!list.length) return;
  const cull = (A.cull = createCulling(A, { floor: Math.max(floor, -30) }));
  for (const o of list) cull.add(o, { cell: 8 });
}
