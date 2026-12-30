import * as THREE from 'three';
import { Kit, FX } from '../../../../hd/town/kit.js';
import { mesh } from '../../../../hd/town/mat.js';

// Small helpers shared by the Saffron scenes.

/** Every named spot of a layout's AT table as [x, z]. Keep props off these. */
export const spotsOf = (AT) => Object.values(AT).flatMap((v) => (typeof v[0] === 'number' ? [v] : v)).map((v) => [v[0], v[1]]);

/** Reserves the spots of an AT table, plus pads and their landings, in ctx's occupancy. */
export function reserve(ctx, AT, r = 2) {
  for (const [x, z] of spotsOf(AT)) ctx.take(x, z, r);
  for (const p of ctx.D.pads || []) { ctx.take(p.at[0], p.at[1], r); ctx.take(p.to[0], p.to[1], r); }
}

/** Plain stand-in warp pads. */
export function plainPads(ctx, col = 0x60e0ff) {
  const K = new Kit(3);
  for (const p of ctx.D.pads || []) { K.mat(0x404858); K.cyl(p.at[0], 0, p.at[1], 1.2, 1.2, 0.06, 16); K.mat(col, 'plain', FX.glow); K.cyl(p.at[0], 0.06, p.at[1], 0.9, 0.9, 0.03, 16); }
  ctx.part({ object: K.n ? mesh(K) : new THREE.Group() });
}
