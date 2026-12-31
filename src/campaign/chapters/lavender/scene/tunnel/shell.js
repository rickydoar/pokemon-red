import { clamp, lerp, smooth, fbm } from '../../../../../core.js';
import { mix } from '../../../../../hd/town/kit.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { n3, f3, heightGrid } from '../../../../../hd/cave/geo.js';
import { paint } from '../../../../../hd/cave/scene.js';

// Cavern shell: blocky granite walls raised along the outline of the floor plan, a rock cap over
// the solid ground between passages, and the floor itself.

const hash = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Closed outlines of a field at value `iso`, as lists of [x, z]. */
function contours(F, iso = 0) {
  const { W, H, a, x0, z0, step } = F, pts = new Map(), next = new Map();
  const val = (i, j) => a[j * W + i] - iso;
  const edge = (i, j, dir) => {
    const key = (j * W + i) * 2 + dir;
    if (!pts.has(key)) {
      const v0 = val(i, j), v1 = dir ? val(i, j + 1) : val(i + 1, j), t = v0 / (v0 - v1);
      pts.set(key, [x0 + (i + (dir ? 0 : t)) * step, z0 + (j + (dir ? t : 0)) * step]);
    }
    return key;
  };
  // directed segments keep the open side on the left
  const link = (p, q) => next.set(p, q);
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const c = (val(i, j) < 0 ? 1 : 0) | (val(i + 1, j) < 0 ? 2 : 0) | (val(i + 1, j + 1) < 0 ? 4 : 0) | (val(i, j + 1) < 0 ? 8 : 0);
    if (c === 0 || c === 15) continue;
    const T = () => edge(i, j, 0), B = () => edge(i, j + 1, 0), L = () => edge(i, j, 1), R = () => edge(i + 1, j, 1);
    switch (c) {
      case 1: link(T(), L()); break; case 2: link(R(), T()); break; case 3: link(R(), L()); break;
      case 4: link(B(), R()); break; case 5: link(T(), R()); link(B(), L()); break; case 6: link(B(), T()); break;
      case 7: link(B(), L()); break; case 8: link(L(), B()); break; case 9: link(T(), B()); break;
      case 10: link(R(), B()); link(L(), T()); break; case 11: link(R(), B()); break; case 12: link(L(), R()); break;
      case 13: link(T(), R()); break; case 14: link(L(), T()); break;
    }
  }
  const loops = [];
  for (const start of next.keys()) {
    if (next.get(start) === undefined) continue;
    const loop = []; let k = start;
    while (next.get(k) !== undefined) { loop.push(pts.get(k)); const n = next.get(k); next.set(k, undefined); k = n; }
    if (loop.length > 8) loops.push(loop);
  }
  return loops;
}

function even(loop, step) {
  const n = loop.length, acc = [0];
  for (let i = 0; i < n; i++) { const p = loop[i], q = loop[(i + 1) % n]; acc.push(acc[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }
  const L = acc[n], m = Math.max(8, Math.round(L / step)), out = [];
  let k = 0;
  for (let i = 0; i < m; i++) {
    const s = (i / m) * L; while (acc[k + 1] < s) k++;
    const p = loop[k], q = loop[(k + 1) % n], t = (s - acc[k]) / (acc[k + 1] - acc[k] || 1);
    out.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]);
  }
  return { pts: out, L };
}

// Jointed granite: blocks on a skewed 3D lattice. Returns [offset, tone, crevice].
const blk = [0, 0, 0];
function blocks(x, y, z) {
  const wx = x + (n3(x * 0.4, y * 0.4, z * 0.4) - 0.5) * 0.9, wz = z + (n3(x * 0.4 + 7, y * 0.4, z * 0.4) - 0.5) * 0.9;
  const u = (wx * 0.8 + wz * 0.6) / 2.3, w = (wz * 0.8 - wx * 0.6) / 2.3, v = (y + wx * 0.22 - wz * 0.12) / 2.6;
  const iu = Math.floor(u), iv = Math.floor(v), iw = Math.floor(w);
  let d1 = 9, d2 = 9, id = 0, oy = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
    const I = iu + a, J = iv + b, K = iw + c, h = hash(I, J, K), h2 = (h * 97.13) % 1, h3 = (h * 571.7) % 1;
    const du = I + 0.15 + h * 0.7 - u, dv = J + 0.15 + h2 * 0.7 - v, dw = K + 0.15 + h3 * 0.7 - w, d = du * du + dv * dv + dw * dw;
    if (d < d1) { d2 = d1; d1 = d; id = h3; oy = -dv; } else if (d < d2) d2 = d;
  }
  const e = Math.sqrt(d2) - Math.sqrt(d1);
  blk[0] = (id - 0.5) * 1.1 + smooth(0, 0.35, e) * 0.45 - oy * 0.25; blk[1] = id; blk[2] = 1 - smooth(0.02, 0.3, e);
  return blk;
}

export function rockColor(P, look, x, y, z) {
  const R = look.rock, n = fbm(x * 0.05 + 5, z * 0.05 + y * 0.1, 2);
  let c = mix(R.a, R.b, smooth(0.35, 0.65, n));
  c = mix(c, R.warm, smooth(10, 40, z) * 0.6);
  c = mix(c, R.deep, P.deepK(x, z) * 0.7);
  c = mix(c, 0x6f7472, P.nookK(x, z) * 0.6);
  c = mix(c, 0x7d6f78, P.groveK(x, z) * 0.6);
  c = mix(c, 0x8a847c, P.denK(x, z) * 0.7);
  return c;
}

/** Lichen grows in drifts along the foot of the walls. */
export const lichenAt = (P, x, z) => smooth(0.5, 0.62, fbm(x * 0.16 + 40, z * 0.16, 3)) * (1 - P.exitK(x, z)) * (1 - P.denK(x, z) * 0.8);

export function buildShell(M, P, look) {
  const q = clamp(Math.sqrt(QUALITY.k), 0.7, 1.15);
  const { box, wall, walk, floor, top, pool } = P;
  const capY = (x, z) => { const e = wall(x, z); return top(x, z) + smooth(1, 9, e) * 1.6 + (fbm(x * 0.2, z * 0.2, 2) - 0.5) * 1.6 * smooth(1.5, 5, e); };
  const rows = Math.round(11 * q), loops = contours(P.W, 0).map((l) => even(l, 0.5 / q));
  const rim = [];

  for (const { pts } of loops) {
    const n = pts.length, v0 = M.n, i0 = M.ni, stride = rows + 4;
    // outward normals, smoothed
    let N = pts.map(([x, z]) => P.W.grad(x, z, 0.8));
    for (let it = 0; it < 3; it++) N = N.map((_, i) => { let sx = 0, sz = 0; for (let k = -2; k <= 2; k++) { const m = N[(i + k + n) % n]; sx += m[0]; sz += m[1]; } const l = Math.hypot(sx, sz) || 1; return [sx / l, sz / l]; });
    // how far the lip may run back before meeting another passage
    let room = pts.map(([x, z], i) => { let d = 0.5, prev = 0; while (d < 4) { const e = wall(x + N[i][0] * d, z + N[i][1] * d); if (e < prev) break; prev = e; d += 0.5; } return d; });
    room = room.map((_, i) => { let m = 9; for (let k = -3; k <= 3; k++) m = Math.min(m, room[(i + k + n) % n]); return m; });

    for (let i = 0; i < n; i++) {
      const [x, z] = pts[i], [nx, nz] = N[i], H = top(x, z), y0 = Math.min(floor(x - nx, z - nz), 0.2), lim = Math.max(0.6, room[i]);
      const sc = Math.min(1, lim / 3.2), lich = lichenAt(P, x, z), wet = 1 - smooth(0, 5, pool(x, z)), den = P.denK(x, z);
      const lean = 0.5 + n3(x * 0.15, 3, z * 0.15) * 0.9;
      rim.push({ x, z, nx, nz, H });
      const put = (off, y, k, tone, crev, cap = 0) => {
        const px = x + nx * off, pz = z + nz * off;
        let c = rockColor(P, look, px, y, pz);
        c = mix(c, tone > 0.5 ? look.rock.warm : look.rock.b, Math.abs(tone - 0.5) * 0.7);
        const ao = k * (0.9 + tone * 0.22) * (1 - crev * 0.38);
        const l = lich * (1 - smooth(0.4, 3.2, y)) * (0.5 + crev * 0.8);
        M.v(px, y, pz, -nx, 0.2, -nz, c, ao, cap, 0, Math.min(1, l), wet * (1 - smooth(0.5, 4, y)));
      };
      put(-0.7, y0 - 0.8, 0.6, 0.5, 0);
      for (let j = 0; j <= rows; j++) {
        const t = j / rows, y = lerp(y0 - 0.15, H - 0.35, t);
        const [o, tone, crev] = blocks(x, y, z);
        const big = f3(x * 0.12, y * 0.16, z * 0.12) - 0.5;
        let off = -0.25 + t * lean + big * 1.6 - o * 0.75 * (1 - den * 0.6) + 0.25;
        off += smooth(0.75, 1, t) * 0.5;
        // keep rock out of the walkable floor below head height
        const free = walk(x, z);
        if (y < 3) off = Math.max(off, Math.min(0, 0.05 - free));
        off = Math.min(off, lim * 0.8);
        put(off * (off > 0 ? lerp(0.6, 1, sc) : 1), y + (j === rows ? (tone - 0.5) * 0.3 : 0), lerp(0.62, 1.05, smooth(0, 0.45, t)) + smooth(0.8, 1, t) * 0.12, tone, crev);
      }
      const o1 = 1.6 * sc + 0.6 * sc, o2 = 3.4 * sc;
      put(Math.max(o1, 0.5), capY(x + nx * o1, z + nz * o1) + 0.12, 1.12, 0.5, 0, 0.3);
      put(Math.max(o2, 0.9), capY(x + nx * o2, z + nz * o2) - 0.25, 1, 0.5, 0, 0.6);
    }
    // one winding for the whole loop, facing the open side
    let turn = 0;
    for (let i = 0; i < n; i++) { const [x, z] = pts[i], [x2, z2] = pts[(i + 1) % n]; turn += (z2 - z) * N[i][0] - (x2 - x) * N[i][1]; }
    for (let i = 0; i < n; i++) {
      let a = v0 + i * stride, b = v0 + ((i + 1) % n) * stride;
      if (turn < 0) [a, b] = [b, a];
      for (let j = 0; j < stride - 1; j++) { M.tri(a + j, b + j, b + j + 1); M.tri(a + j, b + j + 1, a + j + 1); }
    }
    M.smooth(v0, i0);
  }

  // cap over the solid rock
  const v1 = heightGrid(M, { ...box, s: 1.25 / q }, (x, z) => capY(x, z) - (1 - smooth(0.8, 2.2, wall(x, z))) * 1.5, (x, z) => wall(x, z) > 0.6, [1, 1, 1]);
  paint(M, v1, (x, y, z, nx, ny, nz, o) => {
    const e = wall(x, z), c = rockColor(P, look, x, y, z);
    o[0] = c[0]; o[1] = c[1]; o[2] = c[2]; o[3] = 0.5 + smooth(1, 5, e) * 0.5; o[4] = 0; o[5] = 0; o[6] = 0;
  });

  // floor
  const v2 = heightGrid(M, { ...box, s: 0.75 / Math.max(0.85, q) }, floor, (x, z) => wall(x, z) < 3.5, [1, 1, 1]);
  paint(M, v2, (x, y, z, nx, ny, nz, o) => {
    const e = wall(x, z), n = fbm(x * 0.08, z * 0.08, 2);
    let c = mix(look.floor.a, look.floor.b, smooth(0.35, 0.65, n));
    c = mix(c, 0x6a6a68, P.nookK(x, z) * 0.6); c = mix(c, 0x6e6266, P.groveK(x, z) * 0.7); c = mix(c, 0x8e867a, P.denK(x, z) * 0.7);
    let ao = lerp(1, 0.62, smooth(-3, 0.8, e)) * lerp(1, 0.5, smooth(0.8, 3, e));
    ao *= 1 - 0.4 * P.hush(x, z);
    for (const [px, pz, r] of P.pillars) ao *= lerp(0.6, 1, smooth(r - 0.2, r + 2, Math.hypot(x - px, z - pz)));
    o[0] = c[0] * ao; o[1] = c[1] * ao; o[2] = c[2] * ao;
    o[3] = Math.max(1 - smooth(1, 2.8, P.trail(x, z)), 0.6 * (1 - smooth(0.5, 1.8, P.side(x, z))));
    o[4] = 1; o[5] = lichenAt(P, x, z) * smooth(-2.5, 0, e) * 0.8; o[6] = 1 - smooth(0, 3.5, pool(x, z));
  });
  return { rim, capY };
}
