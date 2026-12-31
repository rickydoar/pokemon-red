import { clamp, lerp, smooth } from '../../../../../core.js';
import { rgb, mix, mul } from '../../../../../hd/town/kit.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { heightGrid, n3, f3 } from '../../../../../hd/cave/geo.js';
import { paint } from '../../../../../hd/cave/scene.js';
import { surf } from '../../../../../hd/arenas/rock/geo.js';
import { contours, segD } from './plan.js';
import { K2 } from './mats.js';
import { PAL, boulder, column, wallSeg, pillar, niche, crest, hang, basalt, glyphs } from './kit.js';

// Floor and walls of the cavern.

export const LAVA_Y = -0.55;

export function rockCol(P, x, z) {
  if (P.rockCol) return P.rockCol(x, z);
  const d = P.depth(z), n = n3(x * 0.08, 3.3, z * 0.08);
  let c = mix(mix(PAL.rock, PAL.rockW, n), mix(PAL.rockD, 0x8e86a0, n), smooth(0.25, 0.85, d));
  const e = P.T.echo.raw[2], echo = 1 - smooth(6, 14, Math.hypot(x - e[0], z - e[1]));
  if (echo > 0) c = mix(c, 0x7a8e9c, echo * 0.6);
  return mix(c, PAL.basalt, P.heat(x, z));
}

/** How built-up the walls are around a point: 1 dressed masonry, 0.5 ruins, 0 bare rock. */
function masonry(P, x, z) {
  if (P.masonry) return P.masonry(x, z);
  const near = (c, m) => Math.hypot(x - c.x, z - c.z) < c.r + m;
  for (const p of P.puzzles) {
    if (Math.hypot((x - p.hall.x) / (p.hall.rx + 2.5), (z - p.hall.z) / (p.hall.rz + 2.5)) < 1) return 1;
    if (Math.abs(x - p.gate[0]) < 5 && Math.abs(z - p.gate[1]) < 6.5) return 1;
  }
  if (near(P.north, 3) || near(P.names, 2.5)) return 1;
  if (segD(x, z, P.north.x, P.north.z, ...P.T.names.raw[0].slice(0, 2)) < 7) return 1;
  if (near(P.south, 2.5) && z < P.south.z + 3) return 0.5;
  for (const r of P.rooms) if (r !== P.south && r !== P.north && near(r, 2) && n3(x * 0.15, 7, z * 0.15) > 0.45) return 0.5;
  return 0;
}

export function buildFloor(W) {
  const P = W.P, b = P.box, E = P.ember;
  const inMoat = P.inMoat || ((x, z) => Math.hypot(x - E.x, z - E.z) < E.r + 12);
  const h = (x, z) => {
    const w = P.walk(x, z);
    if (w <= 0) return 0;
    if (P.pit) { const d = P.pit(x, z); if (d) return d; }
    if (inMoat(x, z)) return -1.6 * smooth(0.1, 1.3, w);
    return 0;
  };
  const s = QUALITY.low ? 1 : 0.6;
  const v0 = heightGrid(W.floor, { ...b, s }, h, (x, z) => P.open(x, z) < 2.2, [1, 1, 1]);
  const warm = rgb(0x9c8672), cool = rgb(0x847e92), echo = rgb(0x7c8a92), ash = rgb(0x6a5c6c), e = P.T.echo?.raw[2] || [1e5, 1e5];
  paint(W.floor, v0, (x, y, z, nx, ny, nz, o) => {
    const w = P.walk(x, z), op = P.open(x, z), heat = P.heat(x, z);
    let c = P.floorCol ? P.floorCol(x, z) : mix(warm, cool, smooth(0.25, 0.85, P.depth(z)));
    c = mix(c, echo, (1 - smooth(5, 13, Math.hypot(x - e[0], z - e[1]))) * 0.7);
    c = mix(c, ash, heat);
    const ao = lerp(1, 0.62, smooth(-2.5, 0.8, op));
    o[0] = c[0] * ao; o[1] = c[1] * ao; o[2] = c[2] * ao;
    o[3] = clamp(w, -8, 4); o[4] = clamp(P.road.d(x, z, 4), -2, 4); o[5] = heat; o[6] = clamp(P.lanes.d(x, z, 4) + 1.1, 0, 5);
  });
}

/** Lines every edge of the cavern with rock or masonry. `skip(x,z)` leaves room for set pieces. */
export function buildWalls(W, skip) {
  const P = W.P, K = W.Wk, R = W.R, r = (a, b) => W.r(a, b);
  const loops = contours(P.openF, 0.15, 1);
  W.loops = loops;
  const low = QUALITY.k < 0.6;
  W.mode = 0;
  for (const L of loops) {
    const n = L.length, at = (i) => L[((i % n) + n) % n];
    let i = 0, bay = 0;
    while (i < n) {
      const p = at(i), kind = masonry(P, p.x, p.z);
      if (skip(p.x, p.z)) { i += 1; continue; }
      if (kind > 0) {
        // a straight run of masonry
        const span = 4; let j = i + span;
        while (j > i + 2 && (skip(at(j).x, at(j).z) || Math.hypot(at(j).x - p.x, at(j).z - p.z) < (j - i) * 0.85)) j--;
        const q = at(j), len = Math.hypot(q.x - p.x, q.z - p.z);
        if (len < 1.2 || skip(q.x, q.z)) { i += 1; continue; }
        const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
        let nx = -(q.z - p.z) / len, nz = (q.x - p.x) / len; // facing the floor
        if (nx * p.nx + nz * p.nz > 0) { nx = -nx; nz = -nz; }
        const ry = Math.atan2(nx, nz), fx = mx - nx * 0.35, fz = mz - nz * 0.35;
        const tall = kind === 1, h = tall ? 4.2 : r(1.6, 3.2);
        W.piece(fx, fz, () => {
          K.push(fx, 0, fz, ry);
          wallSeg(K, len, h, { ruin: !tall, col: tall ? PAL.stone : mul(PAL.stone, 0.88) });
          if (tall && len > 3) {
            const names = Math.hypot(mx - P.names.x, mz - P.names.z) < P.names.r + 3;
            if (names) { niche(K, 2.3, 3.3, { back: PAL.slateD }); glyphs(K, 0, 1.9, 0.06, 1.8, 2.0, PAL.stoneL, 0.5); }
            else if (bay % 3 === 0) { niche(K, 2.0, 3.2); crest(K, 0, 2.1, 0.1, 0.55, { rim: PAL.bronze, rays: 8 }); }
            else if (bay % 3 === 2) { niche(K, 2.0, 3.2); glyphs(K, 0, 1.85, 0.06, 1.5, 1.7, PAL.stoneD, 0.15); }
            else hang(W, fx + nx * 0.4, h - 0.5, fz + nz * 0.4, ry, 1.5, 2.9, bay % 2 ? PAL.red : PAL.indigo, bay % 4 === 1 ? 0 : 1, K);
          }
          K.pop();
          if (tall) pillar(K, p.x + p.nx * 0.3, p.z + p.nz * 0.3, 0.42, h + 0.5, { ry, finial: bay % 2 === 0 });
        });
        for (let k = 0; k < 2; k++) { const t = (k + r(0.2, 0.8)) / 2, o = r(3.0, 3.8), x = lerp(p.x, q.x, t) + p.nx * o, z = lerp(p.z, q.z, t) + p.nz * o; if (P.open(x, z) > 2.4) W.piece(x, z, () => column(K, x, -0.3, z, r(1.6, 2.2), h + r(0.5, 2.2), mul(rockCol(P, x, z), 0.85))); }
        bay++; i = j; continue;
      }
      // bare rock
      const heat = P.heat(p.x, p.z), col = rockCol(P, p.x, p.z);
      const mass = f3(p.x * 0.09, 1.7, p.z * 0.09);
      const rad = r(1.2, 1.9) * (low ? 1.25 : 1), back = rad * 0.9;
      const x = p.x + p.nx * back, z = p.z + p.nz * back;
      const room = P.open(x, z); // thin ridges between passages stay narrow
      const rr = Math.min(rad, Math.max(0.6, room + 0.25));
      const H = lerp(2.4, 4.6, smooth(0.3, 0.7, mass)) * r(0.75, 1.15) * clamp(0.5 + room * 0.4, 0.6, 1);
      W.piece(x, z, () => {
        if (heat > 0.55) {
          for (let k = 0; k < 4; k++) { const t = (k - 1.5) * 0.8, o = r(-0.3, 0.9); basalt(K, x - p.nz * t + p.nx * o, -1.2, z + p.nx * t + p.nz * o, r(0.55, 0.8), H * r(0.5, 1.1) + 1.2, PAL.basalt, 0.6); }
        } else if (R() < 0.85) {
          column(K, x, -0.4, z, rr, H + 0.4, col, { rx: r(-0.06, 0.06), rz: r(-0.06, 0.06) });
          if (R() < 0.7) { const t = r(-1.2, 1.2); boulder(K, p.x + p.nx * 0.5 - p.nz * t, -0.1, p.z + p.nz * 0.5 + p.nx * t, r(0.6, 1.1), r(0.7, 1.5), mul(col, 1.05)); }
        } else {
          boulder(K, x + p.nx * 0.3, -0.3, z + p.nz * 0.3, rr * 1.2, H * 0.7, col, { tilt: 0.1 });
        }
      });
      // a second, taller rank behind
      if (!low || R() < 0.5) {
        const bx = p.x + p.nx * 3.6, bz = p.z + p.nz * 3.6;
        if (P.open(bx, bz) > 3) W.piece(bx, bz, () => column(K, bx, 0.5, bz, r(2, 2.7), H + r(0, 1.5), mul(col, 0.72), heat > 0.55 ? { detail: 1.3 } : {}));
      }
      i += Math.max(1, Math.round(rr * 1.4));
    }
  }
  W.mode = 3;
  buildCap(W);
}

/** Dark rock filling the space behind the walls. */
function buildCap(W) {
  const P = W.P, K = W.Wk, b = P.box, s = QUALITY.low ? 2 : 1.5;
  const nx = Math.ceil(b.w / s), nz = Math.ceil(b.d / s), Wd = nx + 1, map = new Int32Array(Wd * (nz + 1)).fill(-1);
  const H = (x, z) => { const d = P.open(x, z); return d < 0.6 ? -0.8 : lerp(0, 3.4 + f3(x * 0.12, 5, z * 0.12) * 2.5, smooth(0.8, 3.2, d)); };
  surf(K, PAL.rock, K2.rock, 0.8);
  const vid = (i, j) => {
    const k = j * Wd + i;
    if (map[k] < 0) {
      const x = b.x0 + i * s, z = b.z0 + j * s, y = H(x, z), d = P.open(x, z);
      const gx = H(x + 0.7, z) - H(x - 0.7, z), gz = H(x, z + 0.7) - H(x, z - 0.7);
      K.c = mul(rockCol(P, x, z), lerp(0.5, 0.08, smooth(2, 10, d)));
      map[k] = K.v(x, y, z, -gx, 1.4, -gz);
    }
    return map[k];
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = b.x0 + (i + 0.5) * s, z = b.z0 + (j + 0.5) * s, d = P.open(x, z);
    if (d < -0.5 || d > 14) continue;
    const a = vid(i, j), c = vid(i + 1, j), e = vid(i + 1, j + 1), f = vid(i, j + 1);
    K.tri(a, e, c); K.tri(a, f, e);
  }
}

