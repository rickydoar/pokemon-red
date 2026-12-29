import { G } from './state.js';

// A* over an Area, used for the objective arrow and for automated playtests.
const cache = new WeakMap();
const RADIUS = 0.45;

function bounds(area) {
  if (area.id === 'world') return [-115, -330, 375, 200, 1];
  if (area.cave) return [-26, -56, 26, 48, 0.5];
  return [-area.hw, -area.hd, area.hw, area.hd, 0.25];
}

function gridFor(area) {
  let g = cache.get(area);
  if (g && g.cols === area.cols.length) return g;
  const [x0, z0, x1, z1, s] = bounds(area);
  const W = Math.ceil((x1 - x0) / s), H = Math.ceil((z1 - z0) / s), N = W * H, ok = new Uint8Array(N);
  // ok: 1 = open, 2 = open with room to spare
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = x0 + (i + 0.5) * s, z = z0 + (j + 0.5) * s;
    if (area.inside(x, z) && !area.blocked(x, z, RADIUS)) ok[j * W + i] = area.blocked(x, z, RADIUS + 0.5) ? 1 : 2;
  }
  // drop isolated pockets so a path target never snaps to one
  const reg = new Int32Array(N), sizes = [0], q = new Int32Array(N);
  for (let c0 = 0; c0 < N; c0++) {
    if (!ok[c0] || reg[c0]) continue;
    const id = sizes.length; let n = 0, top = 0; reg[c0] = id; q[top++] = c0;
    const visit = (e) => { if (ok[e] && !reg[e]) { reg[e] = id; q[top++] = e; } };
    while (top) {
      const c = q[--top], x = c % W; n++;
      if (x > 0) visit(c - 1); if (x < W - 1) visit(c + 1); if (c >= W) visit(c - W); if (c < N - W) visit(c + W);
    }
    sizes.push(n);
  }
  const big = Math.max(...sizes);
  for (let c = 0; c < N; c++) if (ok[c] && sizes[reg[c]] < big * 0.2) ok[c] = 0;
  g = { x0, z0, s, W, H, ok, cols: area.cols.length, cost: new Float32Array(N), from: new Int32Array(N), seen: new Uint32Array(N), done: new Uint32Array(N), edge: new Int8Array(N * 4), gen: 0 };
  cache.set(area, g); return g;
}

const DX = [1, 0, 1, -1, -1, 0, -1, 1], DZ = [0, 1, 1, 1, 0, -1, -1, -1];

/** Whether a walker can cross between two neighbouring open cells. */
function open(area, g, c, k) {
  const { W, H, ok, s, x0, z0, edge } = g, x = c % W, z = (c / W) | 0, u = x + DX[k], v = z + DZ[k];
  if (u < 0 || v < 0 || u >= W || v >= H) return false;
  const n = v * W + u;
  if (!ok[n]) return false;
  if (DX[k] && DZ[k] && (!ok[z * W + u] || !ok[v * W + x])) return false;
  if (s < 0.75) return true;
  const key = k < 4 ? c * 4 + k : n * 4 + k - 4;
  if (!edge[key]) {
    // thin fences can slip between cell centres
    const mx = x0 + (x + 0.5 + DX[k] / 2) * s, mz = z0 + (z + 0.5 + DZ[k] / 2) * s;
    edge[key] = area.blocked(mx, mz, RADIUS * 0.9) ? 2 : 1;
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

function search(area, g, S, E, avoid) {
  const { W, ok, cost, from, seen, done } = g, gen = ++g.gen;
  const ex = E % W, ez = (E / W) | 0;
  const heapC = [S], heapF = [0];
  const push = (c, f) => { let i = heapC.length; heapC.push(c); heapF.push(f); while (i) { const p = (i - 1) >> 1; if (heapF[p] <= f) break; heapC[i] = heapC[p]; heapF[i] = heapF[p]; i = p; } heapC[i] = c; heapF[i] = f; };
  const pop = () => {
    const top = heapC[0], c = heapC.pop(), f = heapF.pop(), L = heapC.length;
    if (L) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= L) break; if (k + 1 < L && heapF[k + 1] < heapF[k]) k++; if (heapF[k] >= f) break; heapC[i] = heapC[k]; heapF[i] = heapF[k]; i = k; } heapC[i] = c; heapF[i] = f; }
    return top;
  };
  seen[S] = gen; cost[S] = 0; from[S] = -1;
  while (heapC.length) {
    const c = pop();
    if (c === E) return true;
    if (done[c] === gen) continue;
    done[c] = gen;
    for (let k = 0; k < 8; k++) {
      if (!open(area, g, c, k)) continue;
      const n = c + DX[k] + DZ[k] * W;
      if (done[n] === gen) continue;
      let nc = cost[c] + (k & 2 ? 1.414 : 1) * (ok[n] === 1 ? 1.6 : 1);
      if (avoid?.has(n)) nc += 30;
      if (seen[n] === gen && nc >= cost[n]) continue;
      seen[n] = gen; cost[n] = nc; from[n] = c;
      const ax = Math.abs((n % W) - ex), az = Math.abs(((n / W) | 0) - ez);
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
      const c = j * g.W + i, p = pointOf(g, c);
      if (Math.hypot(p.x - n.x, p.z - n.z) < r) (set ||= new Set()).add(c);
    }
  }
  return set;
}

export function findPath(area, a, b) {
  const g = gridFor(area);
  const S = snap(g, a), E = snap(g, b);
  if (S < 0 || E < 0 || S === E) return [];
  if (!search(area, g, S, E, bystanders(area, g, a, b))) return [];
  const out = [];
  for (let c = E; c !== S && c >= 0; c = g.from[c]) out.push(pointOf(g, c));
  out.reverse();
  // keep the spacing callers expect from the coarser grid this replaced
  return out.filter((_, i) => i % 2 === 0 || i === out.length - 1);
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
  const sealed = (p) => {
    const g = gridFor(area), [i, j] = cellOf(g, p), n = Math.ceil(1.5 / g.s);
    for (let v = Math.max(0, j - n); v <= Math.min(g.H - 1, j + n); v++) for (let u = Math.max(0, i - n); u <= Math.min(g.W - 1, i + n); u++) if (g.ok[v * g.W + u]) return false;
    return true;
  };
  const rescue = (p, r) => {
    const q = nearestOpen(area, p.x, p.z) || area.spawn || area.ends?.west.spawn;
    if (q && area.inside(q.x, q.z) && !area.blocked(q.x, q.z, r)) { p.x = q.x; p.z = q.z; }
  };
  const last = new WeakMap();
  area.move = (p, dx, dz, r) => {
    if (p !== G.player) return move(p, dx, dz, r);
    const seen = last.get(p);
    // only judge positions that did not come from walking
    if (!seen || seen.x !== p.x || seen.z !== p.z) {
      if (stuck(p, r)) { const q = area.resolve({ x: p.x, z: p.z }, r); if (!stuck(q, r) && !sealed(q)) { p.x = q.x; p.z = q.z; } else rescue(p, r); }
      else if (sealed(p)) rescue(p, r);
    }
    move(p, dx, dz, r);
    if (stuck(p, r)) rescue(p, r);
    if (seen) { seen.x = p.x; seen.z = p.z; } else last.set(p, { x: p.x, z: p.z });
  };
  return area;
}
