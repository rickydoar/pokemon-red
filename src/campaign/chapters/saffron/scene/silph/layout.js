import { rng, clamp } from '../../../../../core.js';

// Reads a Silph floor plan into rooms, corridors, wall runs and the solid mass between them,
// and finds places for furniture that keep every route open. Nothing here depends on quality.

const PI = Math.PI;
export const SIDES = {
  n: { nx: 0, nz: -1, ry: 0 }, s: { nx: 0, nz: 1, ry: PI },
  w: { nx: -1, nz: 0, ry: PI / 2 }, e: { nx: 1, nz: 0, ry: -PI / 2 },
};

const uniq = (a) => [...new Set(a.map((v) => +v.toFixed(3)))].sort((p, q) => p - q);
const inBox = (b, x, z) => x > b[0] && x < b[2] && z > b[1] && z < b[3];
export const segDist = (x, z, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz, t = l ? clamp(((x - ax) * dx + (z - az) * dz) / l, 0, 1) : 0;
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};
const boxDist = (b, x, z) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3]));
const overlap = (a, b, m = 0) => a[0] < b[2] + m && a[2] > b[0] - m && a[1] < b[3] + m && a[3] > b[1] - m;
const gapBetween = (a, b) => Math.hypot(Math.max(a[0] - b[2], 0, b[0] - a[2]), Math.max(a[1] - b[3], 0, b[1] - a[3]));

/** Analyse the plan of one floor. */
export function analyse(D, AT, seed) {
  const rooms = D.plan.list.map((o, i) => ({ id: o.id, kind: o.kind || 'office', isle: o.isle, src: o, b: [...o.b], i }));
  // Corridors reach into the rooms they join; keep only the stretch between them.
  const halls = (D.ground || []).filter((g) => g.hall && g.rect).map((g, i) => {
    const [x, z, hw, hd] = g.rect, b = [x - hw, z - hd, x + hw, z + hd];
    for (const { b: o } of rooms) {
      if (!overlap(b, o)) continue;
      if (o[0] <= b[0] && o[2] >= b[2]) { if (o[1] <= b[1]) b[1] = Math.max(b[1], o[3]); else b[3] = Math.min(b[3], o[1]); }
      else if (o[1] <= b[1] && o[3] >= b[3]) { if (o[0] <= b[0]) b[0] = Math.max(b[0], o[2]); else b[2] = Math.min(b[2], o[0]); }
    }
    return { id: 'hall' + i, hall: true, kind: 'corridor', b, along: b[2] - b[0] > b[3] - b[1] ? 'x' : 'z' };
  }).filter((h) => h.b[2] - h.b[0] > 0.05 && h.b[3] - h.b[1] > 0.05);
  const shapes = [...rooms, ...halls];
  for (const s of shapes) { [s.x0, s.z0, s.x1, s.z1] = s.b; s.cx = (s.x0 + s.x1) / 2; s.cz = (s.z0 + s.z1) / 2; s.w = s.x1 - s.x0; s.d = s.z1 - s.z0; }
  const box = [Math.min(...shapes.map((s) => s.x0)), Math.min(...shapes.map((s) => s.z0)), Math.max(...shapes.map((s) => s.x1)), Math.max(...shapes.map((s) => s.z1))];
  const at = (x, z) => { for (const s of shapes) if (inBox(s.b, x, z)) return s; return null; };
  const open = (x, z) => !!at(x, z);

  /** Distance north from (x, z) to the next walkable floor, or Infinity. */
  const behind = (x, z, spread = 1.5) => {
    let best = Infinity;
    for (const s of rooms) if (s.z1 <= z + 0.01 && s.x1 > x - spread && s.x0 < x + spread) best = Math.min(best, z - s.z1);
    return best;
  };

  // ---- wall runs and openings along every side
  for (const s of shapes) {
    s.walls = []; s.doors = [];
    for (const side of ['n', 's', 'w', 'e']) {
      const { nx, nz } = SIDES[side], horiz = !!nz;
      const a0 = horiz ? s.x0 : s.z0, a1 = horiz ? s.x1 : s.z1, fixed = side === 'n' ? s.z0 : side === 's' ? s.z1 : side === 'w' ? s.x0 : s.x1;
      const cuts = uniq([a0, a1, ...shapes.flatMap((o) => (horiz ? [o.x0, o.x1] : [o.z0, o.z1])).filter((v) => v > a0 && v < a1)]);
      let run = null;
      for (let i = 0; i < cuts.length - 1; i++) {
        const m = (cuts[i] + cuts[i + 1]) / 2, px = horiz ? m : fixed + nx * 0.05, pz = horiz ? fixed + nz * 0.05 : m;
        const o = at(px, pz);
        if (run && run.o === o) run.a1 = cuts[i + 1];
        else { run = { side, a0: cuts[i], a1: cuts[i + 1], fixed, o, nx, nz, horiz, owner: s }; (o ? s.doors : s.walls).push(run); }
      }
    }
    for (const r of [...s.walls, ...s.doors]) {
      r.len = r.a1 - r.a0; r.mid = (r.a0 + r.a1) / 2;
      r.x = r.horiz ? r.mid : r.fixed; r.z = r.horiz ? r.fixed : r.mid;
      r.ry = SIDES[r.side].ry;
    }
  }

  const plate = makePlate(shapes, box, at);

  // ---- spots
  const spots = [];
  for (const [name, v] of Object.entries(AT)) for (const p of typeof v[0] === 'number' ? [v] : v) spots.push({ name, x: p[0], z: p[1], yaw: p[2] ?? 0, guard: /^(grunt|sci|rival|giovanni)/.test(name) });
  const portals = Object.values(D.portals || {});
  const pads = D.pads || [];
  const R = rng(seed);
  const seen = {};
  for (const r of rooms) {
    r.nth = seen[r.kind] = (seen[r.kind] ?? -1) + 1;
    const has = (x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
    r.spots = spots.filter((p) => has(p.x, p.z));
    r.spot = (n) => r.spots.find((p) => p.name === n);
    r.portals = portals.filter((p) => has(p.x, p.z));
    r.pads = pads.filter((p) => has(p.at[0], p.at[1]));
    r.lands = pads.filter((p) => has(p.to[0], p.to[1])).map((p) => p.to);
    r.finds = (D.finds || []).filter((f) => has(f.at[0], f.at[1]));
    r.R = rng(Math.floor(R() * 1e6));
    planner(r);
  }
  return { rooms, halls, shapes, box, at, open, behind, plate, spots, portals, pads, R };
}

/** The outline of the floor plate and the solid blocks that fill it. */
function makePlate(shapes, box, at) {
  const xs = uniq(shapes.flatMap((s) => [s.x0, s.x1])), zs = uniq(shapes.flatMap((s) => [s.z0, s.z1]));
  const nx = xs.length - 1, nz = zs.length - 1;
  const cell = []; // 1 walkable, 2 mass, 0 outside
  for (let j = 0; j < nz; j++) { cell.push([]); for (let i = 0; i < nx; i++) cell[j].push(at((xs[i] + xs[i + 1]) / 2, (zs[j] + zs[j + 1]) / 2) ? 1 : 0); }
  // extent of each column
  const top = [], bot = [];
  for (let i = 0; i < nx; i++) {
    let t = Infinity, b = -Infinity;
    for (let j = 0; j < nz; j++) if (cell[j][i]) { t = Math.min(t, zs[j]); b = Math.max(b, zs[j + 1]); }
    top.push(t); bot.push(b);
  }
  // Fill notches between neighbours and flatten shallow steps, so the plate reads as one slab.
  const close = (arr, sgn, edge) => {
    const out = arr.slice();
    for (let i = 0; i < nx; i++) {
      let v = arr[i] * sgn;
      const reach = (dir) => { let best = Infinity, far = Infinity; for (let k = i + dir; k >= 0 && k < nx; k += dir) { const d = dir > 0 ? xs[k] - xs[i + 1] : xs[i] - xs[k + 1]; const w = arr[k] * sgn; if (d < 14) best = Math.min(best, w); far = Math.min(far, w); } return [best, far]; };
      const [l, lf] = reach(-1), [r, rf] = reach(1);
      v = Math.min(v, Math.max(l, r));
      const both = Math.max(lf, rf);
      if (both < Infinity && v - both < 9) v = Math.min(v, both);
      if (v - edge * sgn <= 4) v = edge * sgn;
      out[i] = v * sgn;
    }
    return out;
  };
  const T = close(top, 1, box[1]), B = close(bot, -1, box[3]);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (cell[j][i]) continue;
    const z = (zs[j] + zs[j + 1]) / 2;
    if (z > T[i] && z < B[i]) cell[j][i] = 2;
  }
  // greedy rectangles of mass
  const used = cell.map((r) => r.map((c) => c !== 2)), mass = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (used[j][i]) continue;
    let i1 = i; while (i1 + 1 < nx && !used[j][i1 + 1]) i1++;
    let j1 = j; outer: while (j1 + 1 < nz) { for (let k = i; k <= i1; k++) if (used[j1 + 1][k]) break outer; j1++; }
    for (let a = j; a <= j1; a++) for (let k = i; k <= i1; k++) used[a][k] = true;
    mass.push([xs[i], zs[j], xs[i1 + 1], zs[j1 + 1]]);
  }
  const find = (arr, v) => { let lo = 0, hi = arr.length - 2; if (v < arr[0] || v > arr[arr.length - 1]) return -1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m] <= v) lo = m; else hi = m - 1; } return lo; };
  const get = (x, z) => { const i = find(xs, x), j = find(zs, z); return i < 0 || j < 0 ? 0 : cell[j][i]; };
  // columns of the slab
  const cols = [];
  for (let i = 0; i < nx; i++) {
    if (T[i] === Infinity) continue;
    const l = cols[cols.length - 1];
    if (l && l[1] === T[i] && l[3] === B[i] && l[2] === xs[i]) l[2] = xs[i + 1]; else cols.push([xs[i], T[i], xs[i + 1], B[i]]);
  }
  return { mass, cols, get, inside: (x, z) => get(x, z) > 0 };
}

// ---------------------------------------------------------------- placement
const STEP = 0.5;

function planner(r) {
  r.keep = []; r.items = []; r.anchors = []; r.paint = []; r.taken = [];
  const gw = Math.ceil(r.w / STEP), gd = Math.ceil(r.d / STEP);
  const gx = (i) => r.x0 + (i + 0.5) * STEP, gz = (j) => r.z0 + (j + 0.5) * STEP;
  const base = new Float32Array(gw * gd);
  for (let j = 0; j < gd; j++) for (let i = 0; i < gw; i++) {
    const x = gx(i), z = gz(j); let d = 9;
    for (const w of r.walls) d = Math.min(d, w.horiz ? segDist(x, z, w.a0, w.fixed, w.a1, w.fixed) : segDist(x, z, w.fixed, w.a0, w.fixed, w.a1));
    base[j * gw + i] = d;
  }
  let clear = base.slice();

  r.disc = (x, z, rad, tag) => r.keep.push({ x, z, r: rad, tag });
  r.lane = (ax, az, bx, bz, rad, tag) => r.keep.push({ ax, az, bx, bz, r: rad, tag });
  r.zone = (b, tag) => r.keep.push({ b, tag });
  const anchor = (x, z, rad, reach = 1.6, tag) => { r.anchors.push({ x, z, reach, tag }); r.disc(x, z, rad, tag); };

  for (const d of r.doors) {
    const deep = Math.min(2.8, (d.horiz ? r.d : r.w) * 0.25);
    const ix = d.x - d.nx * 1.6, iz = d.z - d.nz * 1.6;
    r.anchors.push({ x: ix, z: iz, reach: 1.2, tag: 'door', door: d });
    const ex = d.x - d.nx * deep, ez = d.z - d.nz * deep;
    r.zone(d.horiz ? [d.a0 - 0.2, Math.min(d.z, ez), d.a1 + 0.2, Math.max(d.z, ez)] : [Math.min(d.x, ex), d.a0 - 0.2, Math.max(d.x, ex), d.a1 + 0.2], 'door');
  }
  for (const p of r.portals) { anchor(p.spawn.x, p.spawn.z, 2.0, 1.5, 'portal'); r.lane(p.x, p.z, p.spawn.x, p.spawn.z, 2.1, 'portal'); }
  for (const p of r.pads) anchor(p.at[0], p.at[1], 2.2, 1.2, 'pad');
  for (const l of r.lands) {
    anchor(l[0], l[1], 1.6, 1.2, 'land');
    for (const p of r.pads) if (Math.hypot(p.at[0] - l[0], p.at[1] - l[1]) < 4) r.lane(p.at[0], p.at[1], l[0], l[1], 1.6, 'pad');
  }
  for (const f of r.finds) anchor(f.at[0], f.at[1], 1.5, 1.7, 'find');
  for (const s of r.spots) {
    anchor(s.x, s.z, s.name === 'lapras' ? 2.3 : s.guard ? 2.0 : 1.7, 1.9, s.name);
    if (s.guard) {
      const yaws = s.name === 'grunt3' ? [0, -PI / 2] : [s.yaw];
      for (const y of yaws) r.lane(s.x, s.z, s.x + Math.sin(y) * 6, s.z + Math.cos(y) * 6, 1.2, 'sight');
    }
  }

  const hitsKeep = (b, skip) => {
    for (const k of r.keep) {
      if (skip && skip.includes(k.tag)) continue;
      if (k.b) { if (overlap(b, k.b)) return true; }
      else if (k.ax !== undefined) {
        const n = Math.ceil(Math.hypot(k.bx - k.ax, k.bz - k.az) / 0.5) || 1;
        for (let i = 0; i <= n; i++) if (boxDist(b, k.ax + ((k.bx - k.ax) * i) / n, k.az + ((k.bz - k.az) * i) / n) < k.r) return true;
      } else if (boxDist(b, k.x, k.z) < k.r) return true;
    }
    return false;
  };

  // Are all anchors joined by floor with at least `c` clearance?
  const seenG = new Int32Array(gw * gd), queue = new Int32Array(gw * gd); let gen = 0;
  const joined = (cl, c) => {
    if (r.anchors.length < 2) return true;
    gen++;
    const near = (a, fn) => {
      const i0 = Math.max(0, Math.floor((a.x - a.reach - r.x0) / STEP)), i1 = Math.min(gw - 1, Math.floor((a.x + a.reach - r.x0) / STEP));
      const j0 = Math.max(0, Math.floor((a.z - a.reach - r.z0) / STEP)), j1 = Math.min(gd - 1, Math.floor((a.z + a.reach - r.z0) / STEP));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (Math.hypot(gx(i) - a.x, gz(j) - a.z) <= a.reach + 0.3 && fn(j * gw + i)) return true;
      return false;
    };
    let h = 0, t = 0;
    near(r.anchors[0], (k) => { if (cl[k] >= c) { seenG[k] = gen; queue[t++] = k; } });
    while (h < t) {
      const k = queue[h++], i = k % gw;
      for (const e of [i > 0 ? k - 1 : -1, i < gw - 1 ? k + 1 : -1, k - gw, k + gw]) if (e >= 0 && e < cl.length && seenG[e] !== gen && cl[e] >= c) { seenG[e] = gen; queue[t++] = e; }
    }
    return r.anchors.every((a) => near(a, (k) => seenG[k] === gen));
  };
  r.route = 1.5;
  while (r.route > 0.6 && !joined(clear, r.route)) r.route -= 0.2;

  const stamp = (cl, b) => {
    const m = 2;
    const i0 = Math.max(0, Math.floor((b[0] - m - r.x0) / STEP)), i1 = Math.min(gw - 1, Math.floor((b[2] + m - r.x0) / STEP));
    const j0 = Math.max(0, Math.floor((b[1] - m - r.z0) / STEP)), j1 = Math.min(gd - 1, Math.floor((b[3] + m - r.z0) / STEP));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * gw + i; cl[k] = Math.min(cl[k], boxDist(b, gx(i), gz(j))); }
    return cl;
  };
  const scratch = new Float32Array(gw * gd);

  r.foot = (w, d, x, z, ry) => {
    const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry)), hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
    return [x - hw, z - hd, x + hw, z + hd];
  };
  /** Whether a footprint fits. o.gap: spacing to other items, o.skip: keep tags to ignore. */
  r.fits = (b, o = {}) => {
    const m = o.inset ?? 0.05;
    if (b[0] < r.x0 + m - 1e-3 || b[2] > r.x1 - m + 1e-3 || b[1] < r.z0 + m - 1e-3 || b[3] > r.z1 - m + 1e-3) return false;
    if (hitsKeep(b, o.skip)) return false;
    for (const it of r.items) {
      const g = gapBetween(b, it.b);
      if (g < (o.gap ?? 0.25) || overlap(b, it.b)) return false;
      if (o.aisle && g > 0.6 && g < o.aisle) return false;
    }
    if (o.aisle) for (const g of [b[0] - r.x0, r.x1 - b[2], b[1] - r.z0, r.z1 - b[3]]) if (g > 0.6 && g < o.aisle) return false;
    scratch.set(clear); stamp(scratch, b);
    return joined(scratch, r.route);
  };
  r.claim = (b, o = {}) => { const it = { b, ...o }; r.items.push(it); stamp(clear, b); return it; };
  r.free = (x, z, rad = 0.3) => {
    if (x < r.x0 + rad || x > r.x1 - rad || z < r.z0 + rad || z > r.z1 - rad) return false;
    return !r.items.some((it) => boxDist(it.b, x, z) < rad);
  };
  r.clearAt = (x, z) => { const i = clamp(Math.floor((x - r.x0) / STEP), 0, gw - 1), j = clamp(Math.floor((z - r.z0) / STEP), 0, gd - 1); return clear[j * gw + i]; };

  /** Candidates along the solid walls of the given sides, nearest the preferred fraction first. */
  r.along = (sides, w, d, o = {}) => {
    const out = [], off = o.off ?? 0.12, pref = o.at ?? 0.5;
    for (const side of sides) {
      const S = SIDES[side], horiz = !!S.nz, len = horiz ? r.w : r.d, a0 = horiz ? r.x0 : r.z0;
      const fixed = side === 'n' ? r.z0 : side === 's' ? r.z1 : side === 'w' ? r.x0 : r.x1;
      const want = o.want ?? a0 + len * pref;
      for (const wl of r.walls) {
        if (wl.side !== side || wl.len < w + 0.1) continue;
        const lo = wl.a0 + w / 2 + 0.08, hi = wl.a1 - w / 2 - 0.08, n = Math.max(0, Math.ceil((hi - lo) / 0.4));
        for (let i = 0; i <= n; i++) {
          const a = n ? lo + ((hi - lo) * i) / n : (lo + hi) / 2, q = fixed - (S.nx + S.nz) * (d / 2 + off);
          out.push({ x: horiz ? a : q, z: horiz ? q : a, ry: S.ry, side, wall: wl, a, cost: Math.abs(a - want) + sides.indexOf(side) * (o.bias ?? 6) });
        }
      }
    }
    return out.sort((p, q) => p.cost - q.cost);
  };
  r.around = (x, z, rad = 4, st = 0.5) => {
    const out = [];
    for (let a = -rad; a <= rad; a += st) for (let b = -rad; b <= rad; b += st) { const c = Math.hypot(a, b); if (c <= rad) out.push({ x: x + a, z: z + b, cost: c }); }
    return out.sort((p, q) => p.cost - q.cost);
  };
  /** Reserve a stretch of the north wall face. */
  r.faceFree = (a0, a1) => !r.taken.some(([p, q]) => a0 < q && a1 > p);
  r.takeFace = (a0, a1) => r.taken.push([a0, a1]);
}
