import { clamp, lerp, smooth, fbm, noise, rng } from '../../../../../core.js';
import { Field2, smin, smax, heightGrid, n3 } from '../../../../../hd/cave/geo.js';
import { paint } from '../../../../../hd/cave/scene.js';
import { rgb, mix } from '../../../../../hd/town/kit.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { CERULEAN } from '../../layout/cerulean.js';

// Shape of Cerulean Cave: an open-topped labyrinth of rock with pools sunk between the tunnels
// and a lake around the sanctum.

export const WATER_Y = -0.45;
export const HUE = { cyan: 0x38b8ff, azure: 0x4a6cff, indigo: 0x6a5cff, violet: 0xa05cff, orchid: 0xd070ff, ice: 0x9cc4ff, teal: 0x30d8e0 };

const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1e-9), 0, 1); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const near = (a, b, r = 3.5) => Math.hypot(a[0] - b[0], a[1] - b[1]) < r;

/** The true route, snapped to the centre lines of the tunnels it follows. */
export function trueWay(D) {
  const paths = D.walk.shapes.filter((s) => s.pts && !s.src.trail).map((s) => s.pts);
  const out = [];
  const W = CERULEAN.way;
  for (let i = 0; i < W.length - 1; i++) {
    let seg = [[...W[i]], [...W[i + 1]]];
    for (const p of paths) {
      if (near(p[0], W[i]) && near(p[p.length - 1], W[i + 1])) { seg = p.map((q) => [q[0], q[1]]); break; }
      if (near(p[0], W[i + 1]) && near(p[p.length - 1], W[i])) { seg = p.map((q) => [q[0], q[1]]).reverse(); break; }
    }
    out.push(...(out.length ? seg.slice(1) : seg));
  }
  const [sx, sz, sr] = CERULEAN.sanctum, end = out[out.length - 1], l = Math.hypot(sx - end[0], sz - end[1]) || 1;
  out.push([sx + ((end[0] - sx) / l) * (sr - 3), sz + ((end[1] - sz) / l) * (sr - 3)]);
  return out;
}

export function makeTerrain(D) {
  const [bx0, bz0, bx1, bz1] = D.box, M = 22;
  const box = { x0: Math.floor(bx0 - M), z0: Math.floor(bz0 - M), w: Math.ceil(bx1 - bx0 + 2 * M), d: Math.ceil(bz1 - bz0 + 2 * M) };
  const [sx, sz, sr] = CERULEAN.sanctum, [ex, ez] = CERULEAN.entry;
  const R = rng(150);

  // distance to the walkable floor; coarse first, refined near the edge
  const coarse = new Field2(box.x0, box.z0, box.w, box.d, 2, (x, z) => D.walk.d(x, z, 30));
  const E = new Field2(box.x0, box.z0, box.w, box.d, 0.5, (x, z) => { const c = coarse.at(x, z); return c > 8 ? c : D.walk.d(x, z, 12); });
  const edge = (x, z) => E.at(x, z);

  // the way out continues south of the entrance
  const exitD = (x, z) => segD(x, z, [ex, ez], [ex, ez + 16]) - 2.6;
  const sanctD = (x, z) => Math.hypot(x - sx, z - sz) - sr;
  const secret = D.places.find((p) => p.kind === 'hidden');
  const grotto = secret ? [secret.at[0], secret.at[1], 6.5] : null;

  // ---- pools: the roomiest hollows between tunnels, then basins around the rim
  const cand = [];
  for (let z = bz0 - 8; z <= bz1 + 4; z += 1.5) for (let x = bx0 - 8; x <= bx1 + 8; x += 1.5) {
    const e = edge(x, z);
    if (e < 4.2 || e > 11 || sanctD(x, z) < 16 || exitD(x, z) < 6) continue;
    let peak = true;
    for (let k = 0; k < 8 && peak; k++) if (edge(x + Math.cos(k * 0.785) * 2, z + Math.sin(k * 0.785) * 2) > e + 0.01) peak = false;
    const inner = x > bx0 + 4 && x < bx1 - 10 && z > sz + sr + 12 && z < ez - 4;
    if (peak || (!inner && e > 6 && e < 8)) cand.push({ x, z, e, inner, score: (inner ? 10 : 0) + Math.min(e, 8) + R() * 3 });
  }
  cand.sort((a, b) => b.score - a.score);
  const pools = [];
  for (const c of cand) {
    if (pools.length >= 11) break;
    if (pools.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < (c.inner ? 17 : 24))) continue;
    if (grotto && Math.hypot(grotto[0] - c.x, grotto[1] - c.z) < 14) continue;
    const r = c.inner ? clamp(c.e + 1.5, 5, 8) : 8 + R() * 3;
    pools.push({ x: c.x, z: c.z, r, inner: c.inner });
  }
  const depthK = (z) => smooth(ez - 10, sz + 20, z); // 0 at the entrance, 1 in the deep
  for (const p of pools) p.col = mix(HUE.cyan, HUE.violet, clamp(depthK(p.z) * 0.9 + (R() - 0.5) * 0.3, 0, 1));
  const LAKE = 10; // width of the lake around the sanctum

  // level ground for the researcher's camp, just off the floor behind them
  const [rx, rz, ryaw = 0] = CERULEAN.spots.researcher, ca = Math.atan2(-Math.cos(ryaw), -Math.sin(ryaw));
  let ct = 0; while (ct < 20 && edge(rx + Math.cos(ca) * ct, rz + Math.sin(ca) * ct) < 1.4) ct += 0.25;
  const camp = [rx + Math.cos(ca) * ct, rz + Math.sin(ca) * ct];
  const campD = (x, z) => Math.hypot(x - camp[0], z - camp[1]) - 3;

  const rawPool = (x, z) => {
    let d = 30;
    for (const p of pools) { const q = Math.hypot(x - p.x, z - p.z) - p.r; if (q < 12) d = smin(d, q, 3); }
    const sd = sanctD(x, z);
    if (sd < 30) d = smin(d, sd - LAKE - (noise(x * 0.08, z * 0.08) - 0.5) * 6, 4);
    if (grotto) d = smin(d, Math.hypot(x - grotto[0], z - grotto[1]) - grotto[2] - 4.5, 3);
    if (d > 10) return d;
    d += (fbm(x * 0.16 + 3, z * 0.16, 2) - 0.5) * 3;
    // a lip of shore always separates water from the path
    return smax(smax(smax(d, 1.0 - edge(x, z), 1.0), 3 - exitD(x, z), 2), 2 - campD(x, z), 2);
  };
  const PF = new Field2(box.x0, box.z0, box.w, box.d, 0.5, rawPool);
  const poolD = (x, z) => PF.at(x, z);

  // ---- height
  const rawH = (x, z) => {
    const e = edge(x, z);
    if (e < 0) return 0;
    const xd = exitD(x, z);
    const ee = Math.min(e, Math.max(xd, 0), Math.max(campD(x, z), 0));
    const n = fbm(x * 0.09, z * 0.09, 3), n2 = n3(x * 0.35, 1.7, z * 0.35);
    // low shoulders between tunnels, taller cliffs around the rim
    const shoulder = smooth(0.6, 2.6, ee) * (0.5 + n * 0.8);
    const rim = smooth(5, 16, ee) * (5 + n * 7);
    let h = shoulder + rim + (n2 - 0.5) * 0.8 * smooth(0.5, 2, ee);
    // terraces
    const t = h / 1.3, f = Math.floor(t);
    h = lerp(h, (f + smooth(0.5, 0.95, t - f)) * 1.3, 0.55 * smooth(0.5, 1.5, h));
    if (xd < 0) h = 0;
    const pd = poolD(x, z);
    if (pd < 4) {
      const bed = pd > 0 ? lerp(WATER_Y, 0.05, smooth(0, 1.0, pd)) : WATER_Y - 0.03 - 2.6 * smooth(0, -2.6, pd);
      h = lerp(bed, Math.max(h, bed), smooth(1.2, 4, pd));
    }
    return h;
  };
  const HF = new Field2(box.x0, box.z0, box.w, box.d, 0.5, rawH);
  const height = (x, z) => HF.at(x, z);

  // ---- true route field
  const way = trueWay(D);
  const WF = new Field2(box.x0, box.z0, box.w, box.d, 1, (x, z) => { let d = 12; for (let i = 0; i < way.length - 1; i++) { const a = way[i]; if (Math.abs(a[0] - x) < 26 && Math.abs(a[1] - z) < 26) d = Math.min(d, segD(x, z, a, way[i + 1])); } return d; });
  const wayD = (x, z) => WF.at(x, z);

  const waterCol = (x, z) => {
    let c = mix(HUE.cyan, HUE.violet, depthK(z) * 0.85);
    for (const p of pools) { const k = 1 - smooth(p.r * 0.6, p.r + 6, Math.hypot(x - p.x, z - p.z)); if (k > 0) c = mix(c, p.col, k); }
    c = mix(c, mix(HUE.violet, HUE.azure, 0.55), 1 - smooth(LAKE, LAKE + 10, sanctD(x, z)));
    if (grotto) { const k = 1 - smooth(10, 16, Math.hypot(x - grotto[0], z - grotto[1])); if (k > 0) c = mix(c, prism(Math.atan2(z - grotto[1], x - grotto[0])), k * 0.6); }
    return c;
  };

  return { box, E, camp, campD, edge, poolD, height, pools, way, wayD, depthK, waterCol, sanctD, exitD, grotto, LAKE };
}

export const PRISM = [0xff8ad0, 0xffc890, 0x80f0d0, 0x60c0ff, 0xa890ff, 0xff8ad0];
export function prism(a) { const t = (((a / 6.2832) % 1) + 1) % 1 * 5, i = Math.floor(t); return mix(PRISM[i], PRISM[i + 1], t - i); }

/** Emit the ground and rock into the cave shell. veins: [[x,z,r]] */
export function buildShell(C, T, veins) {
  const { box, edge, poolD, height, wayD, depthK, sanctD, exitD } = T;
  const s = QUALITY.k < 0.6 ? 1.0 : QUALITY.k < 0.9 ? 0.8 : 0.7;
  const M = C.shell;
  const v0 = heightGrid(M, { x0: box.x0, z0: box.z0, w: box.w, d: box.d, s }, height, (x, z) => edge(x, z) < 24 || poolD(x, z) < 6, [1, 1, 1]);
  // bucket the veins
  const cells = new Map(), key = (i, j) => i * 1000 + j;
  for (const v of veins) for (let i = Math.floor((v[0] - v[2]) / 8); i <= Math.floor((v[0] + v[2]) / 8); i++) for (let j = Math.floor((v[1] - v[2]) / 8); j <= Math.floor((v[1] + v[2]) / 8); j++) { const k = key(i, j); (cells.get(k) || cells.set(k, []).get(k)).push(v); }
  const floorA = rgb(0x9c9cb4), floorB = rgb(0x9a90b4), rockA = rgb(0x4c4e78), rockB = rgb(0x54487c), top = rgb(0x2c2c54);
  paint(M, v0, (x, y, z, nx, ny, nz, o) => {
    const e = edge(x, z), pd = poolD(x, z), dk = depthK(z), n = fbm(x * 0.07 + 9, z * 0.07, 2);
    const fl = Math.max(1 - smooth(0.0, 0.7, e), (1 - smooth(0.8, 2.2, pd)) * smooth(0.7, 0.9, ny), 1 - smooth(-0.5, 0.5, Math.min(exitD(x, z), T.campD(x, z))));
    const fc = mix(floorA, floorB, clamp(dk + (n - 0.5), 0, 1));
    const rc = mix(mix(rockA, rockB, dk), top, clamp(smooth(1.5, 9, y) * 0.8 + (n - 0.5) * 0.4, 0, 1));
    const fao = lerp(1.08, 0.62, smooth(-2.4, 0.3, e)) * (0.9 + n * 0.2);
    const rao = lerp(0.7, 1.1, smooth(0, 2.5, y)) * lerp(1, 0.45, smooth(8, 22, e));
    const k = lerp(rao, fao, fl);
    o[0] = lerp(rc[0], fc[0], fl) * k; o[1] = lerp(rc[1], fc[1], fl) * k; o[2] = lerp(rc[2], fc[2], fl) * k;
    let v = 0; const l = cells.get(key(Math.floor(x / 8), Math.floor(z / 8)));
    if (l) for (const [a, b, q] of l) { const d = Math.hypot(a - x, b - z); if (d < q) v = Math.max(v, 1 - d / q); }
    // the true way is a little more worn than the rest
    const worn = (1 - smooth(0.4, 2.2, wayD(x, z))) * 0.48 * smooth(2, 8, sanctD(x, z));
    o[3] = fl > 0.5 ? worn : 0.3;
    o[4] = fl; o[5] = v; o[6] = (1 - smooth(0, 3, pd)) * (1 - smooth(0.5, 3, y)) * (1 - fl) * 0.6;
  });
}

/**
 * Faceted rock pillar with a bevelled, tilted top. Flat sides catch the light crisply from above.
 */
export function pillar(M, R, x, y, z, r, h, col, { sides = 6, taper = 0.86, tilt = 0.25, vein = 0, caus = 0, topK = 1.25 } = {}) {
  const c = rgb(col), rot = R() * 6.283, ta = R() * 6.283, tx = Math.cos(ta) * tilt, tz = Math.sin(ta) * tilt;
  const ring = [];
  for (let i = 0; i < sides; i++) { const a = rot + ((i + (R() - 0.5) * 0.4) / sides) * 6.283, q = r * (0.82 + R() * 0.3); ring.push([Math.cos(a) * q, Math.sin(a) * q]); }
  const bev = Math.min(0.22, r * 0.25);
  const P = (i, k, t) => { const [px, pz] = ring[i % sides]; return [x + px * k, y + t * h + (px * tx + pz * tz) * k * t, z + pz * k]; };
  const face = (pts, ks) => {
    const [a, b, d] = pts, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    if (nx * (a[0] + b[0] - 2 * x) + nz * (a[2] + b[2] - 2 * z) < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const id = pts.map((p, i) => M.v(p[0], p[1], p[2], nx, ny, nz, c, ks[i], 0.7, 0, vein, caus));
    for (let i = 1; i < id.length - 1; i++) M.otri(id[0], id[i], id[i + 1]);
  };
  const tb = 1 - bev / h, kt = taper * (1 - bev / r);
  for (let i = 0; i < sides; i++) {
    const f = 0.85 + R() * 0.25;
    face([P(i, 1.08, 0), P(i + 1, 1.08, 0), P(i + 1, taper, tb), P(i, taper, tb)], [0.45 * f, 0.45 * f, f, f]);
    face([P(i, taper, tb), P(i + 1, taper, tb), P(i + 1, kt, 1), P(i, kt, 1)], [topK * 1.25, topK * 1.25, topK * 1.3, topK * 1.3]);
  }
  const ctr = [x, y + h + 0.02, z], n = [-tx, 1, -tz], l = Math.hypot(...n);
  const ci = M.v(ctr[0], ctr[1], ctr[2], n[0] / l, n[1] / l, n[2] / l, c, topK * 0.92, 0.7, 0, vein, caus);
  const ids = ring.map((_, i) => { const p = P(i, kt, 1); return M.v(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, c, topK, 0.7, 0, vein, caus); });
  for (let i = 0; i < sides; i++) M.otri(ci, ids[i], ids[(i + 1) % sides]);
}

/**
 * Pack the rock between tunnels with faceted columns, low at the edge and stepping up inward.
 * skip(x, z) keeps spots clear. Returns the height of the columns at a point.
 */
export function buildColumns(C, T, skip, veins) {
  const { box, edge, poolD, height, depthK, exitD, campD } = T, R = rng(77);
  const s = QUALITY.k < 0.6 ? 2.1 : QUALITY.k < 0.9 ? 1.8 : 1.55, reach = QUALITY.k < 0.6 ? 8 : 11;
  const A = rgb(0x565a80), B = rgb(0x5e5486);
  const topAt = (x, z) => {
    const e = Math.min(edge(x, z), exitD(x, z), campD(x, z)), pd = poolD(x, z);
    const n = fbm(x * 0.11 + 4, z * 0.11, 2);
    let h = 0.6 + smooth(0.8, 4.5, e) * (0.6 + n * 2.4) + smooth(6, 16, e) * (3 + n * 6);
    h *= lerp(0.35, 1, smooth(0.5, 4, pd));
    return Math.max(h, height(x, z) + 0.5);
  };
  for (let j = 0, z0 = box.z0; z0 < box.z0 + box.d; j++, z0 += s * 0.87) for (let x0 = box.x0 + (j % 2) * s * 0.5; x0 < box.x0 + box.w; x0 += s) {
    let x = x0 + (R() - 0.5) * s * 0.4, z = z0 + (R() - 0.5) * s * 0.4;
    const r = s * (0.56 + R() * 0.24), jit = R(), tone = R();
    let e = Math.min(edge(x, z), exitD(x, z), campD(x, z));
    if (e < 0.2 || e > reach || poolD(x, z) < 0.9 || skip(x, z)) continue;
    // nudge edge columns clear of the floor
    if (e < r + 0.1) { const [gx, gz] = T.E.grad(x, z), m = r + 0.1 - e; x += gx * m; z += gz * m; e = Math.min(edge(x, z), exitD(x, z), campD(x, z)); if (e < r * 0.8) continue; }
    const spire = jit > 0.9 && e > 2.2, top = Math.round((topAt(x, z) + (jit - 0.4) * 1.1 + (spire ? 1.2 + tone : 0)) / 0.35) * 0.35, base = Math.min(height(x, z), 0.3) - 0.6;
    let v = 0; for (const [a, b, q] of veins) if (Math.abs(a - x) < q && Math.abs(b - z) < q) v = Math.max(v, 1 - Math.hypot(a - x, b - z) / q);
    const fade = lerp(1, 0.55, smooth(6, reach + 2, e)) * (0.78 + tone * 0.4);
    const c = mix(A, B, depthK(z)).map((q) => q * fade);
    pillar(e < 4 ? C.forms : C.decor, R, x, base, z, r, Math.max(top, 0.5) - base, c, { sides: tone < 0.3 ? 5 : 6, taper: spire ? 0.55 : 0.8 + tone * 0.14, tilt: 0.08 + jit * 0.25, vein: v * 0.8, caus: poolD(x, z) < 3 ? 0.5 : 0, topK: 0.95 });
  }
  return topAt;
}
