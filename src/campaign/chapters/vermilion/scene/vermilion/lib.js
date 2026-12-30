// Shared building blocks from the rest of the game, gathered in one place.
import { QUALITY } from '../../../../../hd/shared.js';

export { Kit, FX, rgb, mix, mul, chamferRect, roundRect, archPts, circlePts, sag, curve } from '../../../../../hd/town/kit.js';
export * as parts from '../../../../../hd/town/parts.js';
export * as tp from '../../../../../hd/town/props.js';
export * as c from '../../../../../hd/world/civic/common.js';
export { CFX } from '../../../../../hd/world/civic/mat.js';
export * as vp from '../../../../../hd/world/regions/viridian/props.js';
export * as cp from '../../../../../hd/world/trails/cerulean/props.js';
export * as pp from '../../../../../hd/world/trails/pallet/props.js';
export * as qp from '../../../../../hd/world/trails/pewter/props.js';
export * as np from '../../../../../hd/rooms/cozy/nautical.js';
export { dummy, target, gearRack } from '../../../../../hd/world/trails/viridian/props.js';
export { lobsterPot, tent as campTent, logSeat, campfire, pinwheel } from '../../../../../hd/world/trails/cape/props.js';
export { rowboat, trawler, sailboat, buoy, piling, makeFleet } from '../../../../../hd/world/regions/cape/boats.js';

export const HP = Math.PI / 2, TAU = Math.PI * 2;
export const Q = QUALITY.k;
/** Decorative count scaled by quality. Never use it to decide colliders. */
export const qn = (n, floor = 0.4) => Math.max(1, Math.round(n * Math.min(1.3, Math.max(floor, Q))));
export const seg = (n, min = 5) => Math.max(min, Math.round(n * Math.min(1.15, 0.5 + 0.5 * Q)));
export const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);

/** Vermilion's palette. */
export const V = {
  red: 0xe04a2c, redDeep: 0xb5362a, redLight: 0xf0704a,
  terra: 0xc8643c, terraLight: 0xdc8250, brick: 0xb8543a, brickDark: 0x9a4432,
  cream: 0xf8e8c8, white: 0xfff6e6, sand: 0xe8d0a4, ochre: 0xe8a84a,
  navy: 0x243e70, navyLight: 0x34548c, navyDeep: 0x1a2c52, iron: 0x2c3a58,
  gold: 0xf0b440, brass: 0xe0a440, copper: 0xc87840,
  stone: 0xd2bea0, stoneLight: 0xe6d6ba, stoneDark: 0xa89480,
  wood: 0xa06a42, woodDark: 0x74482e, woodLight: 0xc8925c, deck: 0xc49464,
  rope: 0xdcc08a, leaf: 0x4c9440, leafLight: 0x8cba48, leafDark: 0x2e6c3c,
  olive: 0x6c7a48, oliveDark: 0x4e5a38, steel: 0x6a7484, steelDark: 0x454c5a, volt: 0xffc820,
};
export const BRICKS = [0xb8543a, 0xc4603e, 0xa84a34, 0xcc6c48, 0xb05a40];
export const STONES = [0xd2bea0, 0xc8b294, 0xdccaae, 0xbfae98];
export const BLOOM = [
  [0xff4a32, 0xff8a3a, 0xfff0d8], [0xffc02a, 0xff7a2a, 0xfff4dc], [0xff6a5a, 0xfff4e4, 0xffb040],
  [0xffffff, 0xffe070, 0xff8a50], [0xe83a4a, 0xff9a7a, 0xffd040],
];
export const BUNTING = [0xe04a2c, 0xfff4e0, 0x2a4a88, 0xf4b43a];
