import { smooth } from '../../../../../core.js';
import { shapeSet, curve, face } from '../../../../geo.js';
import layout, { TOWN } from '../../layout/town.js';

// Shared plan of the town's dressing. Pure data: look/town.js imports it in Node.

export const WATER_Y = -0.9;
const R = TOWN.roads, [SX, SZ] = TOWN.square, TW = TOWN.tower;

export const SQUARE_R = 12.6;
export const APPROACH_W = 3.1;
export const COURT = [TW.x, TW.z + TW.d / 2 + 4.2, 8.5, 5]; // x, z, hw, hd

const door = (id, out = 0) => {
  const b = layout.buildings.find((q) => q.id === id), d = (b.d ?? (b.kind === 'center' ? 8 : 7)) / 2 + out;
  return [b.x + Math.sin(b.ry || 0) * d, b.z + Math.cos(b.ry || 0) * d];
};

/** Paved walks: [points, half width]. */
export const WALKS = [
  [R.tower, APPROACH_W],
  [[[-10, 6.5], door('lav_center_b', 0.2)], 1.7],
  [[[9, -1], [17, -3.6], door('lav_mart_b', 0.2)], 1.7],
];

export const paved = shapeSet([
  { disc: [SX, SZ, SQUARE_R] },
  { rect: [...COURT, 0, 2] },
  ...WALKS.map(([path, w]) => ({ path, w })),
], 8);
/** Roads without the square's own disc. */
export const lanes = shapeSet(Object.values(R).map((path) => ({ path, w: 2 })), 10);
export const pondPath = shapeSet([{ path: R.pond, w: 2 }], 4);
export const approach = curve(R.tower, APPROACH_W);

// The first view of the tower from the tunnel mouth.
const EYE = [TOWN.mouth[0] - 2, TOWN.mouth[1]];
/** 1 inside the wedge between the arrival point and the tower, fading to 0 outside. */
export function sight(x, z, pad = 0) {
  const dx = TW.x - EYE[0], dz = TW.z - EYE[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
  const px = x - EYE[0], pz = z - EYE[1], t = px * ux + pz * uz;
  if (t < -4 || t > L + 6) return 0;
  const s = Math.abs(px * -uz + pz * ux), w = 5 + (Math.max(0, t) / L) * 11 + pad;
  return smooth(w + 8, w, s);
}

/** Distance from a point to a gate's axis: [along (positive into town), across]. */
export function gateFrame(link) {
  const e = layout.exits[link], fx = Math.sin(e.yaw), fz = Math.cos(e.yaw), ox = e.at[0] - fx * 1.5, oz = e.at[1] - fz * 1.5;
  return { x: ox, z: oz, yaw: e.yaw, local: (x, z) => [(x - ox) * fz - (z - oz) * fx, (x - ox) * fx + (z - oz) * fz] };
}
export const GATES = { tunnel_s: gateFrame('tunnel_s'), saffron_e: gateFrame('saffron_e'), route12: gateFrame('route12') };

// Jetty: leaves the shore a little east of the fisher and runs toward the middle of the pond.
const [PX, PZ, PRX, PRZ] = TOWN.pond;
export const pondAt = (a, k = 1) => [PX + Math.cos(a) * PRX * k, PZ + Math.sin(a) * PRZ * k];
const JA = Math.atan2((TOWN.spots.fisher[1] - PZ) / PRZ, (TOWN.spots.fisher[0] - PX) / PRX) - 0.42;
const j0 = pondAt(JA, 1.18), j1 = pondAt(JA, 0.42);
export const JETTY = { x: j0[0], z: j0[1], yaw: face(j0[0], j0[1], j1[0], j1[1]), len: Math.hypot(j1[0] - j0[0], j1[1] - j0[1]), hw: 0.95, y: -0.45, a: JA };
export const jettyAt = (s, o = 0) => [JETTY.x + Math.sin(JETTY.yaw) * s + Math.cos(JETTY.yaw) * o, JETTY.z + Math.cos(JETTY.yaw) * s - Math.sin(JETTY.yaw) * o];

/** Yaw each memorial lantern faces: back down the path that leads to it. */
export const LAMP_YAW = [R.east, R.lane, R.pond].map((r, i) => {
  const [x, z] = TOWN.lanterns[i], p = r[r.length - 2];
  return face(x, z, p[0], p[1]);
});
