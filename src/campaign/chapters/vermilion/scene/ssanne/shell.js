import { ROOMS, DOORS } from '../../layout/ssanne.js';
import { F, C, Q, mul, mix, brass, metal, wood, paint, pat, flat } from './kit.js';
import { SEA_Y, BOW, STERN, SHOULDER, halfBeam, outline, walls, walkable, inRect } from './plan.js';

// Hull, floors and cutaway partitions.

export const H = { n: 1.6, side: 1.35, s: 0.85 };
const TH = 0.4;

const cab = (floor, fx, wall, wain, o = {}) => ({ floor, fx, wall, wallFx: F.paper, wain, ...o });
export const STYLE = {
  lobby: { floor: 0xf2e8d6, fx: F.marble, wall: 0xf6ecd8, wallFx: F.paper, wain: C.mahog, trim: C.brass },
  hall: { floor: C.teak, fx: F.parquet, wall: 0xf6ecd8, wallFx: F.paper, wain: C.mahog, trim: C.brass },
  galley: { floor: 0x5a8a9a, fx: F.tile, wall: 0xf4f4ee, wallFx: F.bead, wain: 0x7aa0c0, steel: true },
  hold: { floor: 0x8a6a50, fx: F.planks, wall: 0x8a6a58, wain: 0x6a5044, hold: true },
  cabA: cab(0xb87a48, F.parquet, 0xf3e2c4, 0x8a4a34),
  cabB: cab(0x5a8a8a, F.carpet, 0xe4f0e8, 0xf4efe4),
  cabC: cab(0xc89460, F.planks, 0xf8e8d8, 0x6a8ac0),
  cabD: cab(0xa8704a, F.planks, 0xdce8f4, 0x2c4a80),
  cabE: cab(0x8a5a40, F.parquet, 0xe8dcc0, 0x3f6a50),
  cabF: cab(0xc89a70, F.planks, 0xf8dede, 0xf6f0e6),
  lounge: { floor: 0x34467e, fx: F.carpet, wall: 0xf4e4c4, wallFx: F.paper, wain: C.mahog, trim: C.brass },
  bridge: { floor: 0xa86c40, fx: F.planks, wall: 0xf2e6cc, wallFx: 0, wain: C.mahog, trim: C.brass },
};

/** Height of a wall at a point; taller only where no floor lies just north. */
export function wallH(room, side, x, z) {
  if (side === 'n') {
    if (room === 'bridge') return 3.0;
    if (room === 'galley' && x < -16.6) return 2.5;
    return H.n;
  }
  if (side === 's') return H.s;
  if (room === 'bridge') return z < -69 ? 2.2 : 1.5;
  return H.side;
}

// ---------------------------------------------------------------- hull
export function hull(B) {
  const K = B.K, O = outline(), n = O.length;
  const nrm = O.map((p, i) => {
    const a = O[(i + n - 1) % n], b = O[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [dz / l, -dx / l];
  });
  // flare: the bow rakes back toward the keel
  const at = (i, y, out = 0) => {
    const [x, z] = O[i], [nx, nz] = nrm[i], d = Math.max(0, -y) / -SEA_Y;
    const fore = Math.max(0, Math.min(1, (SHOULDER - z) / (SHOULDER - BOW))), aft = Math.max(0, (z - 40) / 11);
    const inset = -0.5 * Math.sin(Math.min(1, d) * 3.14) + d * (0.2 + fore * fore * 4.5 + aft * 1.2) - out;
    return [x - nx * inset, y, z - nz * inset];
  };
  const len = [0]; for (let i = 1; i <= n; i++) len.push(len[i - 1] + Math.hypot(O[i % n][0] - O[i - 1][0], O[i % n][1] - O[i - 1][1]));
  const band = (y0, y1, col, k0 = 1, k1 = 1, out = 0) => {
    paint(K, col);
    const A = [], Bv = [];
    for (let j = 0; j <= n; j++) {
      const i = j % n, [nx, nz] = nrm[i];
      A.push(K.v(...at(i, y0, out), nx, -0.1, nz, len[j], y0, k0)); Bv.push(K.v(...at(i, y1, out), nx, -0.1, nz, len[j], y1, k1));
    }
    for (let j = 0; j < n; j++) K.quad(A[j], A[j + 1], Bv[j + 1], Bv[j]);
  };
  band(SEA_Y - 1.5, SEA_Y + 0.55, 0xb8342c, 0.7, 1);
  band(SEA_Y + 0.55, SEA_Y + 0.75, C.white);
  band(SEA_Y + 0.75, -0.75, C.navyD, 0.8, 1.05);
  band(-0.75, -0.62, C.gold, 1, 1, 0.02);
  band(-0.62, 0, C.white, 0.95, 1.05);

  // deck
  K.mat(C.deck, 'plain', F.deck);
  const zs = [...new Set(O.map((p) => p[1]))].sort((a, b) => a - b);
  const row = (z) => { const w = halfBeam(z); return [-1, 1].map((s) => K.rawUV(K.v(s * w, -0.02, z, 0, 1, 0), s * w, z)); };
  let prev = row(zs[0]);
  for (let i = 1; i < zs.length; i++) { const cur = row(zs[i]); K.quad(prev[0], prev[1], cur[1], cur[0]); prev = cur; }

  // gunwale: white bulwark with a teak cap, opened at the stern for the gangway
  const gap = (p) => p[1] >= STERN - 0.01 && Math.abs(p[0]) < 3.1;
  const path = [];
  for (let i = 0; i < n; i++) path.push(O[i]);
  const startI = path.findIndex((p, i) => gap(p) && !gap(path[(i + 1) % n]));
  const run = [[-2.9, STERN]];
  for (let j = 1; j < n; j++) { const p = path[(startI + j) % n]; if (gap(p)) break; run.push(p); }
  run.push([2.9, STERN]);
  // sweep: s points to the right of travel, which is inboard here
  const P3 = run.map(([x, z]) => [x, 0, z]);
  paint(K, C.white); K.sweep(P3, [[-0.06, -0.1, 0.95], [-0.06, 0.5, 1.05], [0.3, 0.5, 1], [0.3, -0.05, 0.8]], { smooth: 0.6 });
  wood(K, C.teakD); K.sweep(P3, [[-0.12, 0.5], [-0.12, 0.6], [0.36, 0.6], [0.36, 0.5]], { smooth: 0.6 });
  // rubbing strake, so the navy hull reads from above
  paint(K, C.navyD); K.sweep(P3, [[-0.75, -0.75], [-0.7, -0.45], [-0.05, -0.15], [0, -0.75]], { smooth: 0.6 });
  paint(K, C.red); K.sweep(P3, [[-0.8, -0.85], [-0.8, -0.68], [-0.6, -0.68], [-0.6, -0.85]], { smooth: 0.6 });
}

// ---------------------------------------------------------------- floors
export function floors(B) {
  const K = B.K;
  for (const id in ROOMS) {
    const [x0, z0, x1, z1] = ROOMS[id].r, S = STYLE[id];
    if (!S) continue;
    K.mat(S.floor, 'plain', S.fx);
    pat(K, x0 - 0.05, z0 - 0.05, x1 + 0.05, z1 + 0.05, 0, (x, z) => [x - (x0 + x1) / 2, z - (z0 + z1) / 2]);
    if (S.fx === F.carpet || S.fx === F.marble) {
      // border
      const b = 0.45, e = 0.25;
      K.mat(S.fx === F.marble ? C.navy : mul(S.floor, 0.6), 'cloth');
      const ring = (i0, i1, y) => {
        flat(K, x0 + i0, z0 + i0, x1 - i0, z0 + i1, y); flat(K, x0 + i0, z1 - i1, x1 - i0, z1 - i0, y);
        flat(K, x0 + i0, z0 + i1, x0 + i1, z1 - i1, y); flat(K, x1 - i1, z0 + i1, x1 - i0, z1 - i1, y);
      };
      ring(0, e + b, 0.006); K.mat(C.gold, 'cloth'); ring(e + b, e + b + 0.06, 0.008);
    }
  }
  // thresholds
  for (const d of DOORS) {
    const [x0, z0, x1, z1] = d, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (Object.values(ROOMS).some((q) => inRect(q.r, cx, cz))) continue;
    const alongX = Object.values(ROOMS).some((q) => inRect(q.r, x0 - 0.5, cz));
    const near = Object.keys(ROOMS).filter((k) => (alongX ? inRect(ROOMS[k].r, x0 - 0.5, cz) || inRect(ROOMS[k].r, x1 + 0.5, cz) : inRect(ROOMS[k].r, cx, z0 - 0.5) || inRect(ROOMS[k].r, cx, z1 + 0.5)));
    if (near.every((k) => ROOMS[k].open)) continue; // open deck runs straight through
    const main = Math.abs(cx) < 0.1;
    const S = STYLE[near.find((k) => k !== 'hall' && k !== 'lobby') || near[0]] || STYLE.hall;
    if (main) { runner(K, -1.9, z0, 1.9, z1, 0.016, false); K.mat(C.teak, 'plain', F.parquet); pat(K, x0, z0, -1.9, z1, 0.004); pat(K, 1.9, z0, x1, z1, 0.004); continue; }
    K.mat(S.floor, 'plain', S.fx); pat(K, x0, z0, x1, z1, 0.004);
    if (near.includes('hall') && alongX) runner(K, x0, cz - 1.1, x1, cz + 1.1, 0.016, true);
    brass(K);
    if (alongX) for (const x of [x0, x1]) K.box(x, 0.015, cz, 0.12, 0.03, z1 - z0, { b: 0.01 });
    else for (const z of [z0, z1]) K.box(cx, 0.015, z, x1 - x0, 0.03, 0.12, { b: 0.01 });
  }
}

/** Red carpet runner along Z, or along X with `alongX`. */
export function runner(K, x0, z0, x1, z1, y = 0.016, alongX = false) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  K.mat(C.carpet, 'plain', F.runner); K.phase = alongX ? (z1 - z0) / 2 : (x1 - x0) / 2;
  pat(K, x0, z0, x1, z1, y, alongX ? (x, z) => [z - cz, x] : (x, z) => [x - cx, z]);
  K.phase = 0;
  K.mat(mul(C.carpet, 0.6), 'cloth'); K.box(cx, y / 2 - 0.002, cz, x1 - x0, y - 0.004, z1 - z0, { b: 0, skip: 'yY' });
}

// ---------------------------------------------------------------- partitions
function split(run, room) {
  // break a run where its height changes
  const out = []; let a = 0, h = null;
  const n = Math.ceil(run.len / 0.25);
  for (let i = 0; i <= n; i++) {
    const t = ((i + 0.5) / n) * run.len, hh = i < n ? wallH(room, run.side, run.x + run.dx * t, run.z + run.dz * t) : null;
    if (hh !== h) { if (h !== null) out.push([a, (i / n) * run.len, h]); a = (i / n) * run.len; h = hh; }
  }
  return out;
}

function partition(K, S, a, b, h, side) {
  const L = b - a, c = (a + b) / 2, low = side === 's';
  // body
  paint(K, S.hold ? 0x7a6458 : C.white); K.box(c, h / 2, -TH / 2 - 0.02, L, h, TH - 0.04, { b: 0, skip: 'y', ao: 0.2 });
  if (S.hold) {
    K.mat(S.wall, 'plain'); K.face([[a, 0, 0], [b, 0, 0], [b, h, 0], [a, h, 0]], [0, 0, 1], [0.7, 0.7, 1, 1]);
    metal(K, 0x5e4a44); const n = Math.max(1, Math.round(L / 1.5));
    for (let i = 0; i <= n; i++) K.box(a + 0.1 + ((L - 0.2) * i) / n, h / 2, 0.08, 0.16, h, 0.16, { b: 0.02, skip: 'zy' });
    K.mat(0xa04030, 'plain'); K.box(c, 0.25, 0.02, L, 0.5, 0.04, { b: 0, skip: 'zy' });
    metal(K, 0x4e4448); K.box(c, h + 0.04, -TH / 2, L, 0.1, TH + 0.12, { b: 0.02 });
    return;
  }
  K.mat(S.wall, S.wallFx ? 'plain' : 'plaster', S.wallFx); K.face([[a, 0, 0], [b, 0, 0], [b, h, 0], [a, h, 0]], [0, 0, 1], [0.85, 0.85, 1.02, 1.02]);
  const wh = low ? h : Math.min(0.75, h * 0.45);
  if (S.steel) {
    K.mat(S.wain, 'plain', F.enamel); K.box(c, wh / 2, 0.02, L, wh, 0.04, { b: 0, skip: 'zy', ao: 0.2 });
    metal(K); K.box(c, h + 0.04, -TH / 2 + 0.02, L, 0.1, TH + 0.1, { b: 0.02 });
    return;
  }
  K.mat(S.wain, 'wood'); K.box(c, wh / 2, 0.025, L, wh, 0.05, { b: 0, skip: 'zy', ao: 0.2, grain: 1 });
  if (!low && Q > 0.5) {
    const n = Math.max(1, Math.round(L / 1.1)), pw = L / n;
    for (let i = 0; i < n; i++) { K.col(mix(S.wain, 0xffffff, 0.07)); K.box(a + (i + 0.5) * pw, wh / 2 + 0.05, 0.06, pw - 0.22, wh - 0.3, 0.025, { b: 0.012, skip: 'z', grain: 1 }); }
  }
  K.mat(mul(S.wain, 0.7), 'wood'); K.box(c, 0.07, 0.06, L, 0.14, 0.04, { b: 0, skip: 'zy' });
  if (!low) {
    if (S.trim) brass(K); else wood(K, mix(S.wain, 0xffffff, 0.15));
    K.box(c, wh, 0.06, L, 0.06, 0.1, { b: 0.015, skip: 'z' });
  }
  // cap
  wood(K, C.teakD); K.box(c, h + 0.05, -TH / 2 + 0.03, L + 0.02, 0.12, TH + 0.14, { b: 0.03 });
  if (S.trim) { brass(K); K.box(c, h - 0.06, 0.02, L, 0.04, 0.04, { b: 0, skip: 'z' }); }
}

function jamb(K, S, x, h) {
  const hh = Math.max(h, 1.25) + 0.15;
  if (S.hold || S.steel) { metal(K, S.hold ? 0x4e4448 : C.steel); K.box(x, hh / 2, -TH / 2, 0.3, hh, TH + 0.16, { b: 0.03 }); return; }
  wood(K, C.teakD); K.box(x, hh / 2, -TH / 2, 0.28, hh, TH + 0.16, { b: 0.03, ao: 0.2 });
  wood(K, C.teak); K.box(x, hh + 0.04, -TH / 2, 0.36, 0.08, TH + 0.24, { b: 0.02 });
  brass(K); K.ball(x, hh + 0.18, -TH / 2, 0.11, 0.11, 0.11, 10, 7);
}

export function partitions(B, id) {
  const K = B.K, S = STYLE[id], r = ROOMS[id].r;
  for (const run of walls(r)) {
    K.push(run.x, 0, run.z, run.ry);
    const parts = split(run, id);
    for (const [a, b, h] of parts) {
      // carry the north and south walls around the corners
      const ext = run.side === 'n' || run.side === 's' ? TH : 0;
      partition(K, S, a === 0 && !run.door0 ? -ext : a, b >= run.len - 1e-6 && !run.door1 ? b + ext : b, h, run.side);
    }
    if (run.door0) jamb(K, S, 0.05, parts[0][2]);
    if (run.door1) jamb(K, S, run.len - 0.05, parts[parts.length - 1][2]);
    K.pop();
    // contact shade along the foot of the wall
    const cx = run.x + (run.dx * run.len) / 2 - run.nx * 0.2, cz = run.z + (run.dz * run.len) / 2 - run.nz * 0.2;
    B.blobs.add(cx, cz, run.len / 2, 0.25, run.ry, 0.22, 0.04);
  }
}

/** Solid infill between neighbouring rooms, so the gaps read as one superstructure. */
export function infill(B) {
  const K = B.K, st = 0.5, X0 = -21, Z0 = -73, NX = 76, NZ = 244;
  const ids = Object.keys(STYLE);
  const near = (x, z, dx, dz, max) => { for (let d = 0.25; d <= max; d += 0.5) for (const id of ids) if (inRect(ROOMS[id].r, x + dx * d, z + dz * d)) return true; return false; };
  const grid = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = X0 + (i + 0.5) * st, z = Z0 + (j + 0.5) * st;
    if (walkable(x, z) || z < -30) continue;
    const ns = near(x, z, 0, -1, 3.5) && near(x, z, 0, 1, 3.5), ew = near(x, z, -1, 0, 2.5) && near(x, z, 1, 0, 2.5);
    if (ns) grid[j * NX + i] = H.s - 0.05;
    else if (ew) grid[j * NX + i] = H.side - 0.05;
  }
  // greedy rectangles
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const h = grid[j * NX + i]; if (!h) continue;
    let w = 1; while (i + w < NX && grid[j * NX + i + w] === h) w++;
    let d = 1; outer: while (j + d < NZ) { for (let k = 0; k < w; k++) if (grid[(j + d) * NX + i + k] !== h) break outer; d++; }
    for (let b = 0; b < d; b++) for (let a = 0; a < w; a++) grid[(j + b) * NX + i + a] = 0;
    const cx = X0 + (i + w / 2) * st, cz = Z0 + (j + d / 2) * st;
    paint(K, 0xe8e4da); K.box(cx, h / 2, cz, w * st, h, d * st, { b: 0, skip: 'yY', ao: 0.2 });
    K.mat(0x7f9a94, 'plain'); flat(K, cx - (w * st) / 2, cz - (d * st) / 2, cx + (w * st) / 2, cz + (d * st) / 2, h);
  }
}
