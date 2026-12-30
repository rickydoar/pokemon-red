import { G } from './state.js';
import { CAVES } from './map.js';
import { WORLD_BOX } from './explore/trails.js';
import { CAVE_BOX } from './hd/cave/path.js';

// A* over an Area, used for the objective arrow and for automated playtests.
const cache = new WeakMap();
const RADIUS = 0.45;

function bounds(area) {
  if (area.navBox) return area.navBox;
  if (area.id === 'world') return [...WORLD_BOX, 1];
  if (area.cave) return [...CAVE_BOX, 0.5];
  return [-area.hw, -area.hd, area.hw, area.hd, 0.25];
}

function gridFor(area) {
  let g = cache.get(area);
  const nk = area.navKey?.();
  if (g && g.cols === area.cols.length && g.nk === nk) return g;
  const inside = area.navInside || area.inside;
  const [x0, z0, x1, z1, s] = bounds(area);
  const W = Math.ceil((x1 - x0) / s), H = Math.ceil((z1 - z0) / s), N = W * H, ok = new Uint8Array(N);
  // ok: 1 = open, 2 = open with room to spare
  // skip whole blocks that lie far outside the walkable ground
  const B = area.farOutside ? 6 : Math.max(W, H);
  for (let bj = 0; bj < H; bj += B) for (let bi = 0; bi < W; bi += B) {
    if (area.farOutside?.(x0 + (bi + B / 2) * s, z0 + (bj + B / 2) * s, B * s * 0.75)) continue;
    for (let j = bj; j < Math.min(H, bj + B); j++) for (let i = bi; i < Math.min(W, bi + B); i++) {
      if (inside(x0 + (i + 0.5) * s, z0 + (j + 0.5) * s)) ok[j * W + i] = 2;
    }
  }
  // On the coarse grid a thin fence or post can slip between cell centres, so steps near any
  // collider or border are also tested halfway.
  const watch = s >= 0.75 ? new Uint8Array(N) : null;
  for (const o of area.cols) {
    if (o.nav) continue; // routes lead through story obstacles
    const e = (o.r || Math.hypot(o.hw, o.hd)) + RADIUS + (watch ? s : 0);
    const i0 = Math.max(0, Math.floor((o.x - e - x0) / s)), i1 = Math.min(W - 1, Math.floor((o.x + e - x0) / s));
    const j0 = Math.max(0, Math.floor((o.z - e - z0) / s)), j1 = Math.min(H - 1, Math.floor((o.z + e - z0) / s));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = j * W + i; if (!ok[c]) continue;
      if (watch) watch[c] = 1;
      if (area.hitTest(o, x0 + (i + 0.5) * s, z0 + (j + 0.5) * s, RADIUS)) ok[c] = 0;
    }
  }
  // cells beside an obstacle or an edge cost more, which keeps paths off corners
  for (let j = 1; j < H - 1; j++) for (let i = 1, c = j * W + 1; i < W - 1; i++, c++) if (ok[c] && (!ok[c - 1] || !ok[c + 1] || !ok[c - W] || !ok[c + W] || !ok[c - W - 1] || !ok[c - W + 1] || !ok[c + W - 1] || !ok[c + W + 1])) ok[c] = 1;
  if (watch) for (let c = 0; c < N; c++) if (ok[c] === 1) watch[c] = 1;
  g = { nk, x0, z0, s, W, H, ok, watch, cols: area.cols.length, cost: new Float32Array(N), from: new Int32Array(N), seen: new Uint32Array(N), done: new Uint32Array(N), edge: watch && new Int8Array(N * 4), gen: 0 };
  // drop isolated pockets so a path target never snaps to one
  const reg = new Int32Array(N), sizes = [0], q = new Int32Array(N);
  for (let c0 = 0; c0 < N; c0++) {
    if (!ok[c0] || reg[c0]) continue;
    const id = sizes.length; let n = 0, top = 0; reg[c0] = id; q[top++] = c0;
    while (top) {
      const c = q[--top]; n++;
      for (let k = 0; k < 8; k++) {
        if (k & 2) continue;
        const e = c + DX[k] + DZ[k] * W;
        if (e >= 0 && e < N && ok[e] && !reg[e] && open(area, g, c, k)) { reg[e] = id; q[top++] = e; }
      }
    }
    sizes.push(n);
  }
  let big = 0; for (const n of sizes) if (n > big) big = n;
  for (let c = 0; c < N; c++) if (ok[c] && sizes[reg[c]] < (area.keepPockets ? 4 : big * 0.2)) ok[c] = 0;
  g.mask = new Uint16Array(N); g.av = new Uint32Array(N); g.off = DX.map((d, k) => d + DZ[k] * W);
  cache.set(area, g); return g;
}

const DX = [1, 0, 1, -1, -1, 0, -1, 1], DZ = [0, 1, 1, 1, 0, -1, -1, -1];

/** Whether a walker can cross between two neighbouring open cells. */
function open(area, g, c, k) {
  const { W, H, ok, s, x0, z0, edge, watch } = g, x = c % W, z = (c / W) | 0, u = x + DX[k], v = z + DZ[k];
  if (u < 0 || v < 0 || u >= W || v >= H) return false;
  const n = v * W + u;
  if (!ok[n]) return false;
  if (k & 2 && (!ok[z * W + u] || !ok[v * W + x])) return false;
  if (!watch || !(watch[c] | watch[n])) return true;
  const key = k < 4 ? c * 4 + k : n * 4 + k - 4;
  if (!edge[key]) {
    const mx = x0 + (x + 0.5 + DX[k] / 2) * s, mz = z0 + (z + 0.5 + DZ[k] / 2) * s;
    edge[key] = (area.navBlocked || area.blocked).call(area, mx, mz, RADIUS * 0.9) || ((ok[c] === 1 || ok[n] === 1) && !(area.navInside || area.inside)(mx, mz)) ? 2 : 1;
  }
  return edge[key] === 1;
}

const cellOf = (g, p) => [Math.min(g.W - 1, Math.max(0, Math.floor((p.x - g.x0) / g.s))), Math.min(g.H - 1, Math.max(0, Math.floor((p.z - g.z0) / g.s)))];
const pointOf = (g, c) => ({ x: g.x0 + ((c % g.W) + 0.5) * g.s, z: g.z0 + (((c / g.W) | 0) + 0.5) * g.s });

function snap(g, p) {
  const [i, j] = cellOf(g, p), { W, H, ok, s } = g, lim = Math.ceil(16 / s);
  let best = -1, bd = 1e9;
  for (let r = 0; r < lim && r <= bd; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    if (Math.max(Math.abs(x), Math.abs(y)) !== r) continue;
    const u = i + x, v = j + y;
    if (u < 0 || v < 0 || u >= W || v >= H || !ok[v * W + u]) continue;
    const d = Math.hypot(x, y); if (d < bd) { bd = d; best = v * W + u; }
  }
  return best;
}

// Binary heap shared by all searches; only one runs at a time.
let heapC = new Int32Array(4096), heapF = new Float64Array(4096), heapN = 0;
function push(c, f) {
  if (heapN === heapC.length) { const C = new Int32Array(heapN * 2), F = new Float64Array(heapN * 2); C.set(heapC); F.set(heapF); heapC = C; heapF = F; }
  let i = heapN++;
  while (i) { const p = (i - 1) >> 1; if (heapF[p] <= f) break; heapC[i] = heapC[p]; heapF[i] = heapF[p]; i = p; }
  heapC[i] = c; heapF[i] = f;
}
function pop() {
  const top = heapC[0], L = --heapN, c = heapC[L], f = heapF[L];
  if (L) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= L) break; if (k + 1 < L && heapF[k + 1] < heapF[k]) k++; if (heapF[k] >= f) break; heapC[i] = heapC[k]; heapF[i] = heapF[k]; i = k; } heapC[i] = c; heapF[i] = f; }
  return top;
}

// Bit k of mask[c] says whether the step from c in direction k is open. 0x100 marks a known cell.
function steps(area, g, c) {
  let m = g.mask[c];
  if (m) return m;
  m = 256;
  for (let k = 0; k < 8; k++) if (open(area, g, c, k)) m |= 1 << k;
  return (g.mask[c] = m);
}

function search(area, g, S, E, avoid) {
  const { W, ok, cost, from, seen, done, mask, av } = g, gen = ++g.gen;
  const ex = E % W, ez = (E / W) | 0;
  const OFF = g.off;
  if (avoid) for (const c of avoid) av[c] = gen;
  heapN = 0; push(S, 0);
  seen[S] = gen; cost[S] = 0; from[S] = -1;
  while (heapN) {
    const c = pop();
    if (c === E) return true;
    if (done[c] === gen) continue;
    done[c] = gen;
    const m = mask[c] || steps(area, g, c), base = cost[c];
    for (let k = 0; k < 8; k++) {
      if (!(m & (1 << k))) continue;
      const n = c + OFF[k];
      if (done[n] === gen) continue;
      let nc = base + (k & 2 ? 1.414 : 1) * (ok[n] === 1 ? 1.6 : 1);
      if (av[n] === gen) nc += 30;
      if (seen[n] === gen && nc >= cost[n]) continue;
      seen[n] = gen; cost[n] = nc; from[n] = c;
      const nz = (n / W) | 0, ax = Math.abs(n - nz * W - ex), az = Math.abs(nz - ez);
      push(n, nc + Math.max(ax, az) + 0.414 * Math.min(ax, az));
    }
  }
  return false;
}

// People standing in the way, except the one being walked to.
function bystanders(area, g, a, b) {
  if (G.area !== area || !G.npcs?.length) return null;
  let set = null;
  for (const n of G.npcs) {
    if (!n.solid || Math.hypot(n.x - b.x, n.z - b.z) < 3 || Math.hypot(n.x - a.x, n.z - a.z) > 60) continue;
    const r = n.solid + 0.55, [i0, j0] = cellOf(g, { x: n.x - r, z: n.z - r }), [i1, j1] = cellOf(g, { x: n.x + r, z: n.z + r });
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      if (Math.hypot(g.x0 + (i + 0.5) * g.s - n.x, g.z0 + (j + 0.5) * g.s - n.z) < r) (set ||= new Set()).add(j * g.W + i);
    }
  }
  return set;
}

// Mt. Moon splits the overworld; the way across starts at the cave mouth on this side
const goal = (area, a, b) => (area.id === 'world' && (a.x > 183) !== (b.x > 183) ? CAVES[a.x > 183 ? 'east' : 'west'].door : b);
function trace(g, S, E) {
  const out = [];
  for (let c = E; c !== S && c >= 0; c = g.from[c]) out.push(c);
  return out.reverse();
}

export function findPath(area, a, b) {
  const g = gridFor(area); b = goal(area, a, b);
  const S = snap(g, a), E = snap(g, b);
  if (S < 0 || E < 0 || S === E) return [];
  if (!search(area, g, S, E, bystanders(area, g, a, b))) return [];
  return thin(g, trace(g, S, E));
}

/**
 * findPath for the objective arrow, which asks again every moment. Reuses the last route while
 * the walker stands still or keeps following it, and searches afresh now and then.
 */
export function guidePath(area, a, b) {
  const g = gridFor(area); b = goal(area, a, b);
  const S = snap(g, a), E = snap(g, b);
  if (S < 0 || E < 0 || S === E) return [];
  const m = g.memo;
  if (m && m.E === E) {
    if (m.S === S && m.age < 6) { m.age++; return m.path; }
    if (m.age < 4 && m.cells.length > 40) {
      const sx = S % g.W, sz = (S / g.W) | 0;
      for (let i = Math.min(m.cells.length - 2, 24); i >= 0; i--) {
        const c = m.cells[i];
        if (Math.abs((c % g.W) - sx) + Math.abs(((c / g.W) | 0) - sz) > 1) continue;
        m.cells = m.cells.slice(c === S ? i + 1 : i); m.S = S; m.age++;
        return (m.path = thin(g, m.cells));
      }
    }
  }
  const cells = search(area, g, S, E, bystanders(area, g, a, b)) ? trace(g, S, E) : [];
  g.memo = { S, E, cells, age: 0, path: thin(g, cells) };
  return g.memo.path;
}

function thin(g, cells) {
  const out = cells.map((c) => pointOf(g, c));
  // Keep the spacing callers expect from the coarser grid this replaced, plus every corner
  // so that walkers do not cut across them.
  return out.filter((p, i) => {
    if (i % 2 === 0 || i === out.length - 1) return true;
    const u = out[i - 1], v = out[i + 1];
    return Math.abs(p.x - u.x - (v.x - p.x)) > 1e-6 || Math.abs(p.z - u.z - (v.z - p.z)) > 1e-6;
  });
}

/** Nearest point on the main walkable network, or null. */
export function nearestOpen(area, x, z) {
  const g = gridFor(area), c = snap(g, { x, z });
  return c < 0 ? null : pointOf(g, c);
}

/**
 * Rescues a walker that was placed inside solid geometry or in a sealed pocket, as happens when
 * an old save is loaded after the scenery changed. Ordinary movement is untouched.
 */
export function guardArea(area) {
  const move = area.move.bind(area);
  const stuck = (p, r) => !area.inside(p.x, p.z) || area.blocked(p.x, p.z, r * 0.75);
  // True when walking from p cannot reach the main network. Nooks that the grid is too coarse
  // for are explored at a finer step before giving up on them.
  const sealed = (p, r) => {
    const g = gridFor(area), on = (x, z) => { const [i, j] = cellOf(g, { x, z }); return g.ok[j * g.W + i] > 0; };
    if (on(p.x, p.z)) return false;
    const st = Math.min(0.25, g.s), seen = new Set([0]), q = [0, 0];
    for (let h = 0; h < q.length; h += 2) {
      if (seen.size > 6000) return false;
      for (let k = 0; k < 8; k++) {
        const i = q[h] + DX[k], j = q[h + 1] + DZ[k], key = i * 4096 + j;
        if (seen.has(key)) continue;
        seen.add(key);
        const x = p.x + i * st, z = p.z + j * st;
        if (!area.inside(x, z) || area.blocked(x, z, r * 0.9)) continue;
        if (on(x, z)) return false;
        q.push(i, j);
      }
    }
    return true;
  };
  const rescue = (p, r) => {
    const q = nearestOpen(area, p.x, p.z) || area.spawn || area.ends?.west.spawn;
    if (q && area.inside(q.x, q.z) && !area.blocked(q.x, q.z, r)) { p.x = q.x; p.z = q.z; }
  };
  let lx = NaN, lz = NaN;
  area.move = (p, dx, dz, r) => {
    if (p !== G.player) return move(p, dx, dz, r);
    // only judge positions that did not come from walking
    if (p.x !== lx || p.z !== lz) {
      if (stuck(p, r)) { const q = area.resolve({ x: p.x, z: p.z }, r); if (!stuck(q, r) && !sealed(q, r)) { p.x = q.x; p.z = q.z; } else rescue(p, r); }
      else if (sealed(p, r)) rescue(p, r);
    }
    move(p, dx, dz, r);
    // wedged deep inside geometry that walking cannot push out of
    if (area.blocked(p.x, p.z, r * 0.25)) rescue(p, r);
    lx = p.x; lz = p.z;
  };
  return area;
}
