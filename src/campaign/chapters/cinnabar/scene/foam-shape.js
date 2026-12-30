import { clamp, lerp, smooth, noise, fbm } from '../../../../core.js';
import { Field2, n3, f3, smin, smax } from '../../../../hd/cave/geo.js';
import { FOAM } from '../layout/seafoam.js';

// Plan and volume of the Seafoam cavern, carved around the walkable floor.

export const BOX = { x0: -54, z0: -92, w: 108, d: 162, y0: -4, h: 30 };
export const WATER_Y = -0.3;
export const MOUTH_Z = 63;
export const PIT_R = 1.75;
const T = FOAM.torrent;
export const FALL_X = T.x0 - 5; // where the torrent pours in
export const OUT_X = T.x1 + 9;  // where it drains away

export const ell = (x, z, [cx, cz, rx, rz]) => (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz);
export const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const rectD = (x, z, cx, cz, hw, hd, r = 0) => { const qx = Math.abs(x - cx) - hw + r, qz = Math.abs(z - cz) - hd + r; return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r; };

// Halls and bays opened beyond the floor: [x, z, rx, rz]
const HALLS = [
  [0, 41, 11, 8.5], [11.5, 41.5, 5.5, 5.5], [-14, 42, 6.5, 6],
  [0, 22, 23, 18.5], [-24, 17, 7, 9], [16, 7, 6.5, 5.5],
  [31, 26, 10, 9],
  [0, -19, 30, 13], [0, -8, 12, 8], [-22, -21, 13, 8], [20, -22, 11, 6],
  [-33, -9, 10.5, 10], [33, -11, 10.5, 10], [-41, -8, 6, 5.5], [41, -10, 6, 5.5],
  [-6, -41, 8, 8], [-18, -44, 7.5, 6.5], [9, -43, 5, 4.5],
  [0, -61, 23, 21],
];
const ROOFS = [[0, 60, 8], [0, 50, 9], [0, 41, 12], [-14, 42, 11], [12, 41, 10], [0, 22, 21], [-14, 22, 18], [14, 22, 18], [-24, 17, 16], [0, 10, 15], [16, 7, 13], [21, 27, 10], [31, 26, 13],
  [0, 2, 8.5], [0, -4, 11], [0, -12, 15], [0, -22, 17], [-22, -21, 15], [20, -22, 13], [-33, -9, 12], [33, -11, 12], [-42, -8, 12], [42, -10, 12], [-22, -4, 10],
  [0, -32, 14], [-6, -42, 12], [-18, -44, 13], [9, -43, 11], [0, -60, 24], [-14, -60, 20], [14, -60, 20], [0, -74, 22]];

// Frozen pools beside the path: [x, z, rx, rz]
export const POOLS = [[-14.5, 42, 4.2, 4], [-25, 17, 4.5, 6.5], [16.5, 6.5, 4.2, 3.6], [37, 26, 3.5, 5], [-18.5, -44, 5.2, 4.4], [10, -43, 3.2, 2.8]];
// Clear ice worn through the snow on the path: [x, z, rx, rz]
const PANS = [[-12, 29, 4, 3], [-14, 17, 4.5, 5], [12, 22, 3, 5], [7, 11, 4, 2.5], [-8, -11, 5, 3], [9, -13, 4, 2.5], [-31, -7, 4, 4], [31, -11, 4, 4], [-4, -32, 5, 3], [-5, -42, 3, 4], [0, -58, 12.5, 11.5], [0, -49, 4, 6], [-1, 37, 4, 3], [29, 26, 3.5, 3.5], [0, 22, 11, 11]];
const FLATS = [[11.5, 41.5, 4.5], [0, 22, 9]];

export const PITS = [FOAM.pitW, FOAM.pitE];
// Runnels carrying the pits' water to the torrent.
export const RUNNELS = [[FOAM.pitW, [-36, -12], [-31, -15.5], [-27, -19.5]], [FOAM.pitE, [37, -14.5], [32, -18], [27, -20.5]]];
export const runnelD = (x, z, i) => { const r = RUNNELS[i]; let d = 1e9; for (let k = 0; k < r.length - 1; k++) d = Math.min(d, segD(x, z, r[k], r[k + 1])); return d; };

/** Signed distance to the torrent channel (negative inside). */
export function channelD(x, z) {
  const ax = Math.abs(x);
  const k = smooth(5, 14, ax);
  const wob = k * (-0.6 + Math.sin(x * 0.21 + 1) * 0.4 + Math.sin(x * 0.47) * 0.2);
  const hd = T.hd - 0.3 + k * (0.3 + Math.sin(x * 0.3 + 2) * 0.3);
  return rectD(x, z - wob, (FALL_X + OUT_X) / 2, T.z, (OUT_X - FALL_X) / 2 + 2, hd, 2);
}

export function makeShape(D) {
  const F = (step, fn) => new Field2(BOX.x0, BOX.z0, BOX.w, BOX.d, step, fn);
  const MF = F(0.5, (x, z) => D.main.d(x, z, 24)), SF = F(0.5, (x, z) => (x > 0 && z < -20 && z > -60 ? D.trailSet.d(x, z, 12) : 12));
  const mainD = (x, z) => MF.at(x, z), sideD = (x, z) => SF.at(x, z), walkD = (x, z) => Math.min(MF.at(x, z), SF.at(x, z));
  const [gx, gz] = FOAM.grotto;

  const mainWall = (x, z) => {
    // the passage north of the first hall stays tight around its boulder
    const tight = (1 - smooth(3, 7, Math.abs(x))) * smooth(-3, 0, z) * (1 - smooth(2.5, 5, z));
    let d = mainD(x, z) - lerp(2.2, 0.5, tight);
    for (const h of HALLS) d = smin(d, ell(x, z, h), 3.5);
    d = smin(d, segD(x, z, [0, 44], [0, 70]) - 4.6, 2);
    d = smin(d, channelD(x, z) - 1.5, 2.5);
    return d;
  };
  const sideWall = (x, z) => {
    const s = sideD(x, z); if (s > 11) return s;
    const g = Math.hypot(x - gx, z - gz);
    let d = s - lerp(0.15, 1.2, smooth(8, 4, g));
    d = smin(d, ell(x, z, [gx + 1.5, gz - 1.5, 11, 10.5]), 3);
    return smin(d, ell(x, z, [gx + 7, gz - 5, 5, 5]), 3);
  };
  const MW = F(1, mainWall), SW = F(1, sideWall);
  const W = F(0.5, (x, z) => smin(MW.at(x, z), SW.at(x, z), 1));
  const mouth = [12.5, -32.4];
  const SEAM = F(1, (x, z) => {
    const a = MW.at(x, z), b = SW.at(x, z);
    if (a < -1 || b < -1 || a > 8 || b > 8) return 0;
    return smooth(4, 8, Math.hypot(x - mouth[0], z - mouth[1])) * smooth(-1, 0.3, Math.min(a, b)) * (1 - smooth(1, 5, Math.abs(a - b)));
  });
  const grottoK = (x, z) => (x < 14 ? 0 : 1 - smooth(9, 15, Math.hypot(x - gx - 1, z - gz)));

  const H = F(1, (x, z) => {
    let s = 0, w = 0;
    for (const [a, b, h] of ROOFS) { const q = (x - a) ** 2 + (z - b) ** 2, c = 1 / (q * q + 300); s += h * c; w += c; }
    let h = s / w;
    // vaulted: lower toward the walls
    h *= lerp(0.72, 1, smooth(0, -10, W.at(x, z)));
    h = Math.max(h, 7.5);
    const k = smooth(-2, 5, MW.at(x, z) - SW.at(x, z));
    if (k > 0) h = lerp(h, lerp(4.4, 13, smooth(14, 7, Math.hypot(x - gx, z - gz))), k);
    return h;
  }).blur(2, 2);

  const flatK = (x, z) => { let f = 0; for (const [a, b, r] of FLATS) f = Math.max(f, 1 - smooth(r, r + 3, Math.hypot(x - a, z - b))); return Math.max(f, z > 46 ? 1 - smooth(4, 7, Math.abs(x)) : 0); };
  const PF = F(0.5, (x, z) => {
    let d = 1e9; for (const p of POOLS) d = Math.min(d, ell(x, z, p));
    if (d > 6) return 6;
    return smax(d + (noise(x * 0.25, z * 0.25) - 0.5) * 1.6, 0.6 - walkD(x, z), 1);
  });
  const poolD = (x, z) => PF.at(x, z);
  const pitD = (x, z) => Math.min(Math.hypot(x - PITS[0][0], z - PITS[0][1]), Math.hypot(x - PITS[1][0], z - PITS[1][1])) - PIT_R;

  const floorRaw = (x, z) => {
    const cd = walkD(x, z);
    let h = 0;
    if (cd > 0.2) {
      const n = fbm(x * 0.16 + 3, z * 0.16, 2);
      h = smooth(0.2, 6, cd) * (0.25 + n * 1.5) * (1 - flatK(x, z));
      // drifts banked against the walls
      h += smooth(-4, 1, W.at(x, z)) * smooth(0.2, 2.5, cd) * 0.9 * (1 - flatK(x, z) * 0.7);
      const pd = poolD(x, z);
      if (pd < 2) h = lerp(-0.06, h, smooth(0, 2, pd));
    }
    if (Math.abs(z - T.z) < 9) {
      const c = channelD(x, z);
      if (c < 3) h = c > 0 ? Math.min(h, c * 0.5) : c > -0.6 ? WATER_Y * smooth(0, -0.6, c) : WATER_Y - 1.8 * smooth(-0.6, -2.8, c);
    }
    const p = pitD(x, z);
    if (p < 0.6) h = Math.min(h, -3.2 * (1 - smooth(-0.5, 0.4, p)));
    return h;
  };
  const FL = F(0.5, floorRaw);
  const floor = (x, z) => FL.at(x, z);

  /** 1 = snow, 0 = clear ice. */
  const snow = (x, z) => {
    let d = poolD(x, z);
    for (const p of PANS) d = Math.min(d, ell(x, z, p));
    d = Math.min(d, Math.hypot(x - gx - 1, z - gz) - 7.5);
    d = Math.min(d, pitD(x, z) - 0.8);
    let s = smooth(-1, 1.2, d);
    s = Math.max(s, smooth(0.5, 2.5, walkD(x, z)) * smooth(0, 1.5, poolD(x, z)) * (1 - grottoK(x, z)));
    if (Math.abs(z - T.z) < 9) s *= smooth(0.3, 2.2, channelD(x, z));
    return s;
  };

  const sdf = (x, y, z) => {
    const w = W.at(x, z), h = H.at(x, z);
    if (w > 6) return w;
    if (w < -10 && y < h - 6) return Math.max(w, y - h);
    const big = f3(x * 0.08, y * 0.09, z * 0.08) - 0.5;
    // melted flutes running down the walls, and broad scallops
    const fl = 1 - Math.abs(n3(x * 0.32 + 9, y * 0.07, z * 0.32) * 2 - 1);
    const sc = Math.abs(n3(x * 0.2 + 4, y * 0.28, z * 0.2) * 2 - 1);
    let disp = big * 4.2 + (fl - 0.55) * 1.5 + (0.4 - sc) * 1.6;
    // an overhanging brow partway up
    const ly = y / 6 + big * 1.2, f = ly - Math.floor(ly);
    disp += smooth(0.55, 0.8, f) * (1 - smooth(0.85, 1, f)) * 1.1 * smooth(0.35, 0.6, n3(x * 0.1 + 3, ly * 0.5, z * 0.1));
    if (disp > 0) disp *= 0.7;
    const lean = smooth(h * 0.35, h, y) * 3.5;
    let d = smax(w + disp + lean, y - h + big * 3.5 + (fl - 0.5) * 1.2, 4);
    const s = SEAM.at(x, z);
    if (s > 0.01) d += s * 3;
    if (y < 8) {
      const cd = walkD(x, z);
      if (cd < 1.5) d = Math.min(d, Math.max(cd - 0.15, (y - (sideD(x, z) < mainD(x, z) && x > 13 ? 3.1 : 5)) * 1.6 + Math.min(cd, 0) * 0.6));
    }
    return d;
  };
  const cast = (x, y, z, dx, dz, max = 60) => {
    let t = 0;
    for (let i = 0; i < 90 && t < max; i++) { const d = sdf(x + dx * t, y, z + dz * t); if (d > -0.05) break; t += Math.max(0.15, -d * 0.6); }
    return [x + dx * t, z + dz * t];
  };
  const ceil = (x, z) => { let y = 2; for (let i = 0; i < 70; i++) { const d = sdf(x, y, z); if (d > -0.05) break; y += Math.max(0.2, -d * 0.7); } return y; };
  const occlude = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 1.5); let deep = 0;
    for (let i = 1; i < n; i++) { const t = i / n, w = W.at(ax + (bx - ax) * t, az + (bz - az) * t); if (w > 2 && L * (1 - t) > 2.5) deep = Math.max(deep, w); }
    return 1 - smooth(2, 4.5, deep);
  };
  return { W, H, mainD, sideD, walkD, poolD, pitD, floor, floorRaw, snow, sdf, cast, ceil, occlude, grottoK, flatK };
}
