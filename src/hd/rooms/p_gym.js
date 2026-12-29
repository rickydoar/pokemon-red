// p_gym interior. See ./index.js for the contract. Return true once built.
import { buildHall } from '../arenas/rock/hall.js';

export function build(A) {
  const half = A.hd;
  buildHall(A);
  // buildRoom() overwrites A.hd with true, but nav.js still reads it as the half depth.
  // A boxed number is truthy for flag checks and numeric for pathfinding.
  if (typeof half === 'number') {
    const both = new Number(half);
    Object.defineProperty(A, 'hd', { configurable: true, enumerable: true, get: () => both, set: () => {} });
  }
  return true;
}
