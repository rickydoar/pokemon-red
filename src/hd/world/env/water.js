import * as THREE from 'three';
import { smooth } from '../../../core.js';

// Water setup for the overworld: the eastern bay is sea and continues past the field edge.

const seaAt = (x, z) => smooth(345, 385, x) * (z < -100 ? 1 : 0);

export function worldWaterOpts(area, F, G) {
  const S = area.slice?.F, outer = area.backdrop?.outer();
  if (outer && S) outer.cut = new THREE.Vector4(S.x0, F.z0 + F.d - 1, S.x0 + S.w, S.z0 + S.d);
  return {
    extent: 3600, falls: Object.values(G.FALLS), sea: seaAt, outer,
    bounds: [-1700, -2200, 2000, 1800],
    flows: [
      { pts: [[226, -272], ...G.RIVER.slice(1)], width: 14, strength: 0.75, basin: true },
      { pts: [[-50, -200], [-48, -196], [-44, -180], [-40, -160], [-36, -150]] },
      { pts: [[348, -166], [372, -190], [396, -214]], width: 4 },
      { pts: [[-68, -18], [-60, -16], [-46, -13]], strength: 0.7 },
    ],
  };
}

/** Keeps the slice's water inside its own field; the world surface draws the sea around it. */
export function splitWater(area) {
  const slice = area.slice?.water?.object;
  if (!slice) return;
  const S = area.slice.F;
  slice.traverse((o) => { const b = o.material?.userData?.u?.uBounds; if (b) b.value.set(S.x0, S.z0, S.x0 + S.w, S.z0 + S.d); });
}

/** One mirror pass serves both surfaces, and only while water is actually in sight. */
export function shareMirror(area, F, water, sight) {
  const S = area.slice?.water;
  water.object.userData.sees = sight([...(S ? [area.slice.F] : []), F], F.waterY);
  water.shareMirror(S);
  if (S) {
    const set = water.setReflections;
    water.setReflections = (on) => { set(on); if (!on && water.refl?.share) water.refl.share.uReflOn.value = 0; };
    S.setReflections = () => {};
  }
}
