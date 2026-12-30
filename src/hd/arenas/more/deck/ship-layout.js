import * as THREE from 'three';
import { frame, f3 } from './kit.js';

// Plan of the S.S. Anne. `f` runs forward toward the funnels, `s` to starboard.
// The hull is built in a kit frame where x = s and z = -f.

export const SHIP = frame(0.27);
export const MID = 0;        // centerline
export const BEAM = 20;    // half beam amidships
export const SEA = -2.2;
export const STERN = -46, BOW = 135;
export const HOUSE = 33;     // front of the deckhouse

/** Half beam at station f. */
export function halfBeam(f) {
  if (f < -8) { const t = Math.min(1, (-8 - f) / (-8 - STERN)); return BEAM * Math.sqrt(Math.max(0, 1 - t ** 2.6)); }
  if (f > 6) { const t = Math.min(1, (f - 6) / (BOW - 6)), k = Math.min(1, (f - 6) / 40); return BEAM * (1 - 0.2 * k * k * (3 - 2 * k)) * Math.pow(Math.max(0, 1 - t ** 3), 0.7); }
  return BEAM;
}
export const BEAM_GLSL = `float halfBeam(float f){
  if (f < -8.) { float t = min(1., (-8.-f)/${f3(-8 - STERN)}); return ${f3(BEAM)}*sqrt(max(0., 1.-pow(t,2.6))); }
  if (f > 6.) { float t = min(1., (f-6.)/${f3(BOW - 6)}); return ${f3(BEAM)}*(1.-.2*smoothstep(6.,46.,f))*pow(max(0., 1.-t*t*t), .7); }
  return ${f3(BEAM)}; }`;

/** Outline of the deck as [s, f], running from the stern up the starboard side. */
export function outline(n = 90, inset = 0) {
  const fs = [];
  for (let i = 0; i <= n; i++) { const t = i / n; const u = t < 0.35 ? 0.25 * (1 - (1 - t / 0.35) ** 1.5) : 0.25 + 0.75 * ((t - 0.35) / 0.65); fs.push(STERN + inset + (BOW - STERN - inset * 2) * u); }
  const right = fs.map((f) => [MID + Math.max(0, halfBeam(f) - inset), f]);
  const left = fs.slice(1, -1).reverse().map((f) => [MID - Math.max(0, halfBeam(f) - inset), f]);
  return [...right, ...left];
}

export function deckGeometry() {
  const sh = new THREE.Shape(outline(90).map(([s, f]) => new THREE.Vector2(SHIP.x(s, f), -SHIP.z(s, f))));
  return new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2);
}
