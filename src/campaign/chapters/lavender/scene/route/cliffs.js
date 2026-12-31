import { clamp, lerp, smooth, noise, fbm } from '../../../../../core.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { floorDist, waterDist, tier, vista, mine, CAVE, HOLLOW } from './plan.js';
import { Rocks, lin, graniteAt, SAND, GRANITE, Q } from './rock.js';

// Layered cliff walls that follow the edge of the canyon floor.

/** Marching squares over fn, returning polylines of [x, z]. */
export function contours(fn, [x0, z0, x1, z1], st, iso = 0) {
  const nx = Math.ceil((x1 - x0) / st) + 1, nz = Math.ceil((z1 - z0) / st) + 1, V = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) V[j * nx + i] = fn(x0 + i * st, z0 + j * st) - iso;
  const pts = new Map(), adj = new Map();
  const edge = (i, j, v) => {
    const key = (j * nx + i) * 2 + v;
    if (!pts.has(key)) {
      const a = V[j * nx + i], b = v ? V[(j + 1) * nx + i] : V[j * nx + i + 1], t = a / (a - b);
      pts.set(key, [x0 + (i + (v ? 0 : t)) * st, z0 + (j + (v ? t : 0)) * st]); adj.set(key, []);
    }
    return key;
  };
  const link = (a, b) => { adj.get(a).push(b); adj.get(b).push(a); };
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const k = j * nx + i, c = (V[k] > 0 ? 1 : 0) | (V[k + 1] > 0 ? 2 : 0) | (V[k + nx + 1] > 0 ? 4 : 0) | (V[k + nx] > 0 ? 8 : 0);
    if (c === 0 || c === 15) continue;
    const T = () => edge(i, j, 0), B = () => edge(i, j + 1, 0), L = () => edge(i, j, 1), Rr = () => edge(i + 1, j, 1);
    switch (c) {
      case 1: case 14: link(L(), T()); break;
      case 2: case 13: link(T(), Rr()); break;
      case 3: case 12: link(L(), Rr()); break;
      case 4: case 11: link(Rr(), B()); break;
      case 6: case 9: link(T(), B()); break;
      case 7: case 8: link(L(), B()); break;
      case 5: link(L(), T()); link(Rr(), B()); break;
      case 10: link(T(), Rr()); link(L(), B()); break;
    }
  }
  const seen = new Set(), out = [];
  const run = (s) => {
    const line = []; let k = s;
    while (k !== undefined && !seen.has(k)) { seen.add(k); line.push(pts.get(k)); k = adj.get(k).find((n) => !seen.has(n)); }
    if (line.length > 3) { const closed = adj.get(s).length === 2 && line.length > 8 && Math.hypot(line[0][0] - line.at(-1)[0], line[0][1] - line.at(-1)[1]) < st * 1.5; out.push({ line, closed }); }
  };
  for (const [k, a] of adj) if (a.length === 1 && !seen.has(k)) run(k);
  for (const k of adj.keys()) if (!seen.has(k)) run(k);
  return out;
}

/** Evenly spaced samples along a polyline. */
export function resample(line, closed, step) {
  const P = closed ? [...line, line[0]] : line, out = [];
  let acc = 0, next = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, az] = P[i], [bx, bz] = P[i + 1], l = Math.hypot(bx - ax, bz - az);
    while (next <= acc + l && l > 0) { const t = (next - acc) / l; out.push([ax + (bx - ax) * t, az + (bz - az) * t]); next += step; }
    acc += l;
  }
  return out;
}

const grad = (fn, x, z) => { const gx = fn(x + 1, z) - fn(x - 1, z), gz = fn(x, z + 1) - fn(x, z - 1), l = Math.hypot(gx, gz) || 1; return [gx / l, gz / l]; };

/** Where the generic walls give way to set pieces. */
function skip(x, z) {
  if (!mine(x, z, 6)) return true;
  const a = CAVE.la(x, z), b = CAVE.lb(x, z);
  if (Math.abs(a) < 26 && b < 5 && b > -40) return true;
  if (vista(x, z) > 0.25) return true;
  if (x < -175) return true;
  return false;
}

/**
 * One stretch of stratified wall. S: [{x, z, nx, nz (into the hill), y0, y1}].
 * The face bulges toward the floor in buttresses and steps back bed by bed.
 */
function wall(G, S, o = {}) {
  const n = S.length; if (n < 4) return;
  const R = G.R, depth = o.depth ?? 5, lod = QUALITY.low || o.lod;
  let hmax = 0; for (const s of S) hmax = Math.max(hmax, s.y1 - s.y0);
  const nb = clamp(Math.round(hmax / (lod ? 4.5 : 2.8)), 1, lod ? 3 : 6);
  // buttresses: runs of columns sharing an offset
  const butt = []; let i = 0;
  while (i < n) { const len = 2 + Math.floor(R() * 4), off = R() * (o.bulge ?? 1.6), lift = (R() - 0.4) * (o.lift ?? 1.6), tone = 0.95 + R() * 0.1; for (let k = 0; k < len && i < n; k++, i++) butt.push({ off: off + (k === 0 ? -0.5 : 0), lift, tone, edge: k === 0 }); }
  const cuts = [0]; for (let b = 1; b < nb; b++) cuts.push((b + (R() - 0.5) * 0.5) / nb); cuts.push(1);
  const rows = [];
  const end = (i) => smooth(0, 3, Math.min(i, n - 1 - i));
  const row = (t, back, ao, turf, edge, jit, tone, dy = 0) => rows.push(S.map((s, i) => {
    const B = butt[i], e = end(i), h = (s.y1 - s.y0 + B.lift * e) * lerp(0.55, 1, e);
    const d = back - B.off * (1 - t * 0.5) + (jit ? jit[i] : 0) + (1 - e) * 3 + t * (o.batter ?? 1.2);
    const y = s.y0 + h * t + dy + (t > 0 && t < 1 ? (noise(s.x * 0.15, s.z * 0.15 + t * 3) - 0.5) * 0.8 : 0);
    return [s.x + s.nx * d, y, s.z + s.nz * d, ao * (B.edge ? 0.82 : 1) * lerp(0.6, 1, smooth(0, 4, y - s.y0)), turf, edge, tone * B.tone, s.g];
  }));
  row(0, -0.6, 0.7, 0, 0, null, 1, -2);
  for (let b = 0; b < nb; b++) {
    const t0 = cuts[b], t1 = cuts[b + 1], last = b === nb - 1, tone = 0.94 + R() * 0.12;
    const jit = S.map((s) => (noise(s.x * 0.22 + b * 7, s.z * 0.22) - 0.5) * 1.3);
    const over = R() < 0.35 ? -0.35 : 0.1;
    if (b) row(t0, over + 0.25, 0.6, 0, 0, jit, tone, 0.05);
    if (!lod) row(lerp(t0, t1, 0.35), over, 0.95, 0, 0, jit, tone);
    row(t1, 0.15, 1, 0.1, 0.3, jit, tone, -0.3);
    row(t1, last ? 0.9 : 0.6, 1, last ? 1 : 0.75, 0.9, jit, tone);
  }
  const turf = o.turf ?? 0.4;
  for (const r of rows) for (const p of r) p[4] *= turf;
  // crown running back into the hillside
  const top = rows[rows.length - 1];
  rows.push(S.map((s, i) => { const p = top[i], x = s.x + s.nx * depth, z = s.z + s.nz * depth; return [x, Math.max(p[1] - 0.4, Math.min(p[1] + 1.5, o.ground(x, z) + 0.3)), z, 1, turf, 0, 1, s.g]; }));
  rows.push(S.map((s, i) => { const p = rows[rows.length - 1][i], x = s.x + s.nx * (depth + 3), z = s.z + s.nz * (depth + 3); return [x, Math.min(p[1], o.ground(x, z)) - 2.5, z, 0.8, turf * 0.5, 0, 1, s.g]; }));
  const capFrom = rows.length - 3;
  G.sheet(rows, false, lin(o.col ?? SAND[0]), 0, (p, i, j) => (j >= capFrom ? [0, 1, 0] : [-S[i].nx, 0.8, -S[i].nz]), 0.5);
}

function split(S, closed, keep, max = 40) {
  const out = []; let cur = [];
  // start a closed loop at a gap so no stretch is cut in two
  if (closed) { const g = S.findIndex((s) => !keep(s)); if (g > 0) S = [...S.slice(g), ...S.slice(0, g)]; else if (g < 0) S = [...S, S[0]]; }
  const flush = () => { if (cur.length > 4) out.push(cur); cur = []; };
  for (const s of S) {
    if (!keep(s)) { flush(); continue; }
    cur.push(s);
    if (cur.length >= max) { const tail = cur.slice(-3); flush(); cur = tail; }
  }
  flush();
  return out;
}

export function buildCliffs(W) {
  const { F, R, V } = W, H = F.height;
  const box = [-200, -140, 200, 145];
  const perches = [];

  // ---- first wall along the floor
  const st = QUALITY.low ? 2.2 : 1.5;
  for (const { line, closed } of contours(floorDist, box, 2, 3.4)) {
    const S = resample(line, closed, st).map(([x, z]) => {
      const [nx, nz] = grad(floorDist, x, z);
      const y0 = H(x - nx * 3.2, z - nz * 3.2);
      let y1 = -1e9; for (const d of [1.5, 3, 5, 7]) y1 = Math.max(y1, H(x + nx * d, z + nz * d));
      y1 = Math.min(y1, y0 + Math.max(tier(x, z), 3) + 1.5);
      return { x, z, nx, nz, y0, y1: y1 + 0.4, g: graniteAt(x, z) };
    });
    // smooth the crown line
    const sm = S.map((s, i) => { let a = 0, c = 0; for (let k = -2; k <= 2; k++) { const q = S[i + k]; if (q) { a += q.y1; c++; } } return a / c; });
    S.forEach((s, i) => (s.y1 = sm[i]));
    const keep = (s) => !skip(s.x, s.z) && s.y1 - s.y0 > 2.6 && waterDist(s.x, s.z) > 5;
    for (const run of split(S, closed, keep, 46)) {
      const m = run[run.length >> 1], G = W.rocks(m.x, m.z);
      const green = Math.hypot(m.x - HOLLOW.x, m.z - HOLLOW.z) < 20;
      wall(G, run, { ground: H, turf: green ? 0.95 : 0.42, col: m.g > 0.5 ? GRANITE[1] : SAND[Math.floor(R() * 4)] });
      // buttress columns, fallen blocks and perched pines
      for (let i = 3; i < run.length - 3; i++) {
        const s = run[i], h = s.y1 - s.y0, r = R();
        if (r < 0.07 * st) {
          const rad = 1.3 + R() * 1.3, x = s.x + s.nx * (rad * 0.3), z = s.z + s.nz * (rad * 0.3);
          const top = G.stack(x, s.y0, z, rad, h * (0.45 + R() * 0.75), { turf: green ? 0.9 : 0.45, sink: 2 });
          if (R() < 0.3 && !green) perches.push(top);
        } else if (r > 1 - 0.1 * st) {
          const d = 1.6 + V() * 1.6, x = s.x - s.nx * d, z = s.z - s.nz * d, q = 0.3 + V() * V() * 1.1;
          if (W.walk(x, z) > q * 0.6 && W.ctx.free(x, z, q) && V() < 0.4 + Q * 0.6) G.rock(x, H(x, z), z, q);
        }
      }
    }
  }

  // ---- upper escarpments
  for (const [iso, step] of [[20, 3], [38, 4]]) {
    for (const { line, closed } of contours(floorDist, box, 3, iso)) {
      const S = resample(line, closed, step * (QUALITY.low ? 1.4 : 1)).map(([x, z]) => {
        const [nx, nz] = grad(floorDist, x, z);
        const y0 = Math.min(H(x - nx * 3, z - nz * 3), H(x, z));
        const y1 = Math.max(H(x + nx * 5, z + nz * 5), H(x + nx * 9, z + nz * 9), y0 + 5 + fbm(x * 0.05, z * 0.05, 2) * 10);
        return { x, z, nx, nz, y0, y1: y1 + 1, g: graniteAt(x, z) };
      });
      const keep = (s) => mine(s.x, s.z, 10) && vista(s.x, s.z) < 0.1 && waterDist(s.x, s.z) > 8 && fbm(s.x * 0.03 + iso, s.z * 0.03, 2) > 0.42 && !(Math.abs(CAVE.la(s.x, s.z)) < 20 && Math.abs(CAVE.lb(s.x, s.z)) < 24) && s.x < 60;
      for (const run of split(S, closed, keep, 24)) {
        const m = run[run.length >> 1];
        wall(W.rocks(m.x, m.z), run, { ground: H, lod: true, depth: 8, bulge: 3, lift: 4, batter: 2.5, turf: 0.4, col: m.g > 0.5 ? GRANITE[0] : SAND[1] });
      }
    }
  }

  // ---- free-standing crags and hoodoos on the benches
  let placed = 0;
  for (let i = 0; i < 900 && placed < 70; i++) {
    const x = -190 + R() * 250, z = -135 + R() * 270, e = floorDist(x, z), s = 0.8 + R() * 1.2, k = R();
    if (e < 9 || e > 65 || waterDist(x, z) < 8 || vista(x, z) > 0.05 || !mine(x, z, 10)) continue;
    if (Math.hypot(x - CAVE.x, z - CAVE.z) < 30 || !W.ctx.free(x, z, 6 * s)) continue;
    if (noise(x * 0.05 + 3, z * 0.05) < 0.4) continue;
    const G = W.rocks(x, z), y = W.low(x, z, 3 * s), lod = e > 28, south = z > -5 && x < 0 ? 0.7 : 1;
    if (k < 0.25) {
      // hoodoo with a caprock
      const t = G.stack(x, y, z, 2.2 * s, 9 * s * south, { prof: (u) => 1.15 - 0.75 * Math.sin(u * 2.2), beds: 4, turf: 0, lod, lean: [0, 0] });
      G.chunk(t[0], t[1] + 0.6 * s, t[2], 2.6 * s, 1.2 * s, 2.2 * s, { g: t[1] - 2, turf: 0.4, lod: lod ? 1 : 0 });
    } else if (k < 0.6) {
      const t = G.stack(x, y, z, 4 * s, 8 * s * south, { sx: 1.4, beds: 4, turf: 0.55, lod, sink: 5 });
      G.stack(x + 4 * s, y, z + 1.5 * s, 2.6 * s, 4.5 * s * south, { beds: 2, lod, sink: 4 });
      if (R() < 0.5) perches.push(t);
    } else {
      G.crag(x, y, z, 3 * s, 13 * s * south, { taper: 0.5, beds: 3, crown: 0.5, turf: 0.3, sink: 5, lod: lod ? 1 : 0 });
      G.crag(x - 3 * s, y, z + 2 * s, 2 * s, 7 * s * south, { taper: 0.55, beds: 2, crown: 0.5, turf: 0.3, sink: 4, lod: 1 });
    }
    W.ctx.take(x, z, 6 * s); placed++;
  }
  for (const [x, y, z] of perches) W.add('pine', x, z, 0.55 + V() * 0.4, { y: y - 0.3 });

  // ---- the great peaks behind the pass
  const far = new Rocks(77, { big: 0.5 });
  const peaks = [[-120, -150, 70, 70], [-50, -165, 95, 80], [20, -150, 80, 65], [-190, -110, 55, 60], [-20, 150, 85, 75], [-110, 150, 50, 60], [230, -90, 80, 70], [240, 40, 65, 70], [170, -190, 70, 60]];
  for (const [x, z, h, r] of peaks) {
    const y0 = Math.max(0, H(clamp(x, F.x0 + 5, F.x0 + F.w - 5), clamp(z, F.z0 + 5, F.z0 + F.d - 5)) - 25);
    far.peak(x, y0, z, h, r, r * 0.85, { col: graniteAt(x, z) > 0.5 ? GRANITE[1] : SAND[1], turf: 0.35, pw: 1.1, blunt: 0.2, seg: QUALITY.low ? 32 : 48, rows: QUALITY.low ? 10 : 14 });
  }
  // peaks carry w=1 (granite); give the western ones sandstone
  for (let i = 0; i < far.A.length; i += 4) far.A[i + 3] = 0.25 + graniteAt(far.P[(i / 4) * 3], far.P[(i / 4) * 3 + 2]) * 0.6;
  W.root.add(far.mesh({ cast: false, name: 'r9-peaks' }));
  for (const [x, y, z, r] of [[-60, 62, -140, 30], [10, 55, -130, 26], [-20, 55, 125, 28], [-130, 45, -125, 24]]) W.mist.push({ x, y, z, r, a: 0.35 });
}

