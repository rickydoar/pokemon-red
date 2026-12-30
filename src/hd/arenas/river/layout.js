import * as THREE from 'three';
import { clamp, lerp, smooth, fbm, noise } from '../../../core.js';
import { makeField } from '../../field.js';

// Geography of the Nugget Bridge arena. The scene is composed in a view frame that follows the
// idle camera: `u` runs to screen right and `v` runs away from the camera, behind the foe.

export const WATER_Y = -0.3;
export const PLAZA_R = 16;
const BOUNDS = { x0: -150, z0: -160, w: 260, d: 280 };

export const YAW = 0.3; // rotation of the view frame about Y; local -Z is +v
const CS = Math.cos(YAW), SN = Math.sin(YAW);
export const wx = (u, v) => u * CS - v * SN;
export const wz = (u, v) => -u * SN - v * CS;
export const toU = (x, z) => x * CS - z * SN;
export const toV = (x, z) => -x * SN - z * CS;
export const W3 = (u, y, v) => [wx(u, v), y, wz(u, v)];

// ---------- plaza plan ----------
// A round paved court, a promenade running through it toward the bridge, and curbed lawns on both flanks.
export const COURT = { r: 8.0, walk: 3.6, rim: 14.7, round: 2.2 };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
/** Signed distance to the plaza lawns in the view frame (negative inside). Mirrored in floor.js. */
export function lawnUV(u, v) {
  const r = Math.hypot(u, v), k = COURT.round;
  return smax(smax(COURT.r + 0.7 - r, COURT.walk + 0.7 - Math.abs(u), k), r - COURT.rim, k);
}

// ---------- bridge ----------
// Local +X of the bridge runs along the deck, local +Z faces the plaza.
export const BRIDGE = { u: 2, v: 68, turn: 0.14, hl: 42, hw: 3.8, low: 1.8, high: 7.2 };
BRIDGE.x = wx(BRIDGE.u, BRIDGE.v); BRIDGE.z = wz(BRIDGE.u, BRIDGE.v); BRIDGE.ry = YAW + BRIDGE.turn;
const BC = Math.cos(BRIDGE.turn), BS = Math.sin(BRIDGE.turn);
// bridge-local (a along, c toward plaza) -> view frame
export const bridgeUV = (a, c) => [BRIDGE.u + a * BC + c * BS, BRIDGE.v + a * BS - c * BC];
export const bridgeLocal = (u, v) => { const du = u - BRIDGE.u, dv = v - BRIDGE.v; return [du * BC + dv * BS, du * BS - dv * BC]; };
export const deckY = (a) => { const t = clamp(Math.abs(a) / BRIDGE.hl, 0, 1); return BRIDGE.low + (BRIDGE.high - BRIDGE.low) * (1 - t * t) * (1 - 0.25 * t * t); };

// ---------- falls ----------
const FU = 2.5, FV = 124;
export const FALLS = (() => {
  // face back toward the idle camera
  const du = 1 - FU, dv = -9 - FV, l = Math.hypot(du, dv);
  return { x: wx(FU, FV), z: wz(FU, FV), top: 33, bottom: WATER_Y, width: 20, dx: wx(du / l, dv / l), dz: wz(du / l, dv / l), u: FU, v: FV, du: du / l, dv: dv / l };
})();

// ---------- river ----------
// [u, v, half width] from the plunge pool downstream, bending away around the -X side.
const COURSE = [
  [FU + FALLS.du * 6, FV + FALLS.dv * 6, 22],
  [1.5, 108, 27],
  [...bridgeUV(0, -22), 32],
  [...bridgeUV(0, 0), 32],
  [...bridgeUV(0, 16), 25],
  [-4, 36, 20],
  [-18, 24, 13],
  [-31, 8, 13.5],
  [-33, -16, 12.5],
  [-36, -42, 12],
  [-52, -68, 11],
  [-84, -84, 11],
  [-125, -86, 11],
  [-180, -80, 11],
];
const curve = new THREE.CatmullRomCurve3(COURSE.map(([u, v, w]) => new THREE.Vector3(u, w, v)), false, 'centripetal');
export const RIVER = curve.getSpacedPoints(70).map((p) => ({ u: p.x, v: p.z, w: p.y }));
export const FLOW = COURSE.slice(0, 13).map(([u, v]) => [wx(u, v), wz(u, v)]);

const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

// Signed distance to water in the view frame (negative inside).
export function waterUV(u, v) {
  let d = 1e9;
  for (let i = 0; i < RIVER.length - 1; i++) {
    const A = RIVER[i], B = RIVER[i + 1];
    const ex = B.u - A.u, ey = B.v - A.v, ox = u - A.u, oy = v - A.v;
    const t = clamp((ox * ex + oy * ey) / (ex * ex + ey * ey), 0, 1);
    const qx = ox - ex * t, qy = oy - ey * t;
    const s = Math.sqrt(qx * qx + qy * qy) - (A.w + (B.w - A.w) * t);
    if (s < d) d = s;
  }
  // a sheltered cove opening the right-hand side of the view
  const cove = (Math.hypot((u - 20) / 22, (v - 37) / 13) - 1) * 13;
  d = smin(d, cove, 8);
  const r = Math.hypot(u, v);
  if (Math.abs(d) < 12) d += (noise(u * 0.07 + 3, v * 0.07) - 0.5) * 4 * smooth(19, 28, r);
  // hug the quay around the whole river side, then hold the water back at its wall
  const hug = Math.max(r - 27, (u * 0.45 - 2 - v) * 0.9);
  d = smin(d, hug, 6);
  d = Math.max(d, 9 - Math.hypot(u - ELDER.u, v - ELDER.v)); // promontory under the ancient cherry
  return Math.max(d, PLAZA_R - 0.2 - r);
}
export const waterDist = (x, z) => waterUV(toU(x, z), toV(x, z));

// ---------- land ----------
// Approach road leaving the plaza behind the camera side.
export const ROAD = [[0, -14], [7, -28], [12, -44], [12, -64], [18, -110]];
// Landmarks placed on shaped ground.
export const ELDER = { u: -40, v: 38 }; // ancient cherry on the far bank
export const PAGODA = { u: -84, v: -44, y: 7 };
export const PAVILION = { u: 36, v: 14 };
export function roadDist(u, v) {
  let d = 1e9;
  for (let i = 0; i < ROAD.length - 1; i++) {
    const [a, b] = ROAD[i], [c, e] = ROAD[i + 1], ex = c - a, ey = e - b;
    const t = clamp(((u - a) * ex + (v - b) * ey) / (ex * ex + ey * ey), 0, 1);
    d = Math.min(d, Math.hypot(u - a - ex * t, v - b - ey * t));
  }
  return d - 2.4;
}

export function fallsLocal(u, v) { const ou = u - FU, ov = v - FV; return [ou * FALLS.du + ov * FALLS.dv, -ou * FALLS.dv + ov * FALLS.du]; }
export function inFeeder(u, v) { const [a, c] = fallsLocal(u, v); return a < 4 && a > -40 && Math.abs(c) < FALLS.width * 0.8; }

function cliff(u, v, n, h) {
  const [along, across] = fallsLocal(u, v), ac = Math.abs(across);
  if (ac > 95 || along > 60) return h;
  const side = smooth(13, 24, ac);
  const jag = (noise(across * 0.09, 8) - 0.5) * 14 + (noise(across * 0.3, 4) - 0.5) * 5;
  const face = along + jag * side + Math.max(0, ac - 22) * 0.55;
  // buttresses of differing height break the skyline
  const crag = noise(across * 0.06 + 11, 1.5), crag2 = noise(across * 0.17, 6.5);
  const main = smooth(1.6, -1.6, face) * smooth(92, 55, ac);
  let top = FALLS.top + 0.6 + smooth(14, 26, ac) * ((crag - 0.45) * 26 + (crag2 - 0.5) * 8) - smooth(40, 90, ac) * 16 + smooth(-16, -50, along) * 16;
  top -= smooth(FALLS.width * 0.75, FALLS.width * 0.45, ac) * 0.9;
  const shelfOut = 8 + noise(across * 0.08, 2) * 12;
  const shelf = smooth(2, -2, face - shelfOut) * smooth(16, 24, ac) * smooth(95, 60, ac);
  h = Math.max(h, lerp(h, 7 + crag2 * 9 + n * 4, shelf));
  return Math.max(h, lerp(h, top, main));
}

export function heightUV(u, v, wd = waterUV(u, v)) {
  const r = Math.hypot(u, v);
  const n = fbm(u * 0.03 + 21, v * 0.03 + 5, 3);
  let h = smooth(28, 100, r) * (3 + n * 16) + (noise(u * 0.09, v * 0.09) - 0.4) * 1.6 * smooth(24, 34, r);
  // keep the valley behind the bridge low so the falls read
  h *= lerp(1, 0.35, smooth(50, 20, Math.abs(u - 2)) * smooth(40, 70, v));
  // a wooded spur hides the river's exit downstream
  h += smooth(36, 8, Math.hypot(u + 8, v + 92)) * 12;
  h += smooth(95, 150, r) * 10;
  h = Math.max(0, h) * smooth(0, 16, wd);
  const pg = Math.hypot(u - PAGODA.u, v - PAGODA.v);
  if (pg < 45) h = lerp(h, PAGODA.y, smooth(40, 11, pg) * smooth(1, 10, wd));
  if (pg < 14) h = lerp(h, PAGODA.y, smooth(14, 11, pg));
  const el = Math.hypot(u - ELDER.u, v - ELDER.v);
  if (el < 24) h = lerp(h, 1.2, smooth(24, 8, el));
  const pv = Math.hypot(u - PAVILION.u, v - PAVILION.v);
  if (pv < 18) h = lerp(h, 0.3, smooth(18, 7, pv));
  // terraces that receive both ends of the bridge
  const [ba, bc] = bridgeLocal(u, v);
  const land = smooth(16, 0, Math.max(Math.abs(Math.abs(ba) - BRIDGE.hl - 4) - 6, 0) + Math.max(Math.abs(bc) - 5, 0));
  if (land > 0) h = lerp(h, BRIDGE.low - 0.15, land * smooth(-1, 5, wd));
  if (v < 0 && u > -20 && u < 50) h *= lerp(0.1, 1, smooth(0, 24, roadDist(u, v)));
  if (wd < 5) {
    const quay = smooth(24, 19, r);
    const depth = 1.1 + smooth(0, -12, wd) * 2.6;
    const bank = WATER_Y - depth * smooth(0.5, -5, wd) + 0.22 * smooth(0, 1.5, wd);
    const soft = lerp(h, bank, smooth(5, 0.5, wd));
    const hard = lerp(h, WATER_Y - 1.3 - smooth(0, -10, wd) * 2, smooth(0.6, -0.4, wd));
    h = lerp(soft, hard, quay);
  }
  if (r < PLAZA_R - 0.6) h = Math.min(h, -0.02); // hidden under the paving
  return cliff(u, v, n, h);
}

let field;
export function getField() {
  if (field) return field;
  const { x0, z0, w, d } = BOUNDS, step = 1, nx = w / step + 1, nz = d / step + 1, n = nx * nz;
  const H = new Float32Array(n), A = new Uint8Array(n * 4), B = new Uint8Array(n * 4), D = new Float32Array(n);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * step, z = z0 + j * step, u = toU(x, z), v = toV(x, z), k = j * nx + i;
    D[k] = waterUV(u, v); H[k] = heightUV(u, v, D[k]);
  }
  const b8 = (q) => (q <= 0 ? 0 : q >= 1 ? 255 : (q * 255 + 0.5) | 0);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = x0 + i * step, z = z0 + j * step, u = toU(x, z), v = toV(x, z), h = H[k], wd = D[k], r = Math.hypot(u, v);
    const l = H[i > 0 ? k - 1 : k], rr = H[i < nx - 1 ? k + 1 : k], t = H[j > 0 ? k - nx : k], b = H[j < nz - 1 ? k + nx : k];
    const sl = Math.hypot(rr - l, b - t) / (2 * step);
    const rock = r < 24 ? 0 : inFeeder(u, v) ? 0.8 : smooth(0.8, 1.4, sl);
    const sand = h < 1.5 && r > 21 ? smooth(3, 0.8, wd + (noise(u * 0.2, v * 0.2) - 0.5) * 3) : 0;
    const [ba, bc] = bridgeLocal(u, v);
    let path = 0;
    if (v < -10 && u > -5 && u < 30) path = smooth(0.8, -0.8, roadDist(u, v));
    if (Math.abs(ba) > BRIDGE.hl - 8 && Math.abs(ba) < BRIDGE.hl + 40) path = Math.max(path, smooth(3.4, 2, Math.abs(bc)));
    path *= 1 - rock;
    const under = Math.abs(ba) < BRIDGE.hl + 1 && Math.abs(bc) < BRIDGE.hw + 1;
    const grass = r < PLAZA_R + 0.3 ? smooth(0.1, -0.9, lawnUV(u, v)) : under || h < WATER_Y + 0.25 ? 0 : 1 - smooth(0.15, 0.6, Math.max(path, sand, rock));
    A[k * 4] = b8(path); A[k * 4 + 1] = b8(sand); A[k * 4 + 2] = b8(rock); A[k * 4 + 3] = 255;
    B[k * 4] = b8(grass); B[k * 4 + 3] = 255;
  }
  field = makeField({ ...BOUNDS, step, waterY: WATER_Y, data: { H, A, B, C: null } });
  return field;
}
