import { dist, TUNE } from './shape.js';

// Finds a way over a site's blocks for the autopilot and the partner: a grid whose steps may walk,
// drop off an edge or jump.

const CS = 0.4, PAD = 4;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const OPEN = 1, WET = 2;

function gridOf(A, S) {
  if (S.grid) return S.grid;
  const W = A.climb, [u0, v0, u1, v1] = S.box;
  const ou = u0 - PAD, ov = v0 - PAD, nu = Math.ceil((u1 - u0 + PAD * 2) / CS) + 1, nv = Math.ceil((v1 - v0 + PAD * 2) / CS) + 1, N = nu * nv;
  const g = { ou, ov, nu, nv, N, kind: new Uint8Array(N), y: new Float32Array(N), tight: new Uint8Array(N), cost: new Float32Array(N), from: new Int32Array(N), how: new Uint8Array(N), jumps: new Map(), done: new Uint8Array(N) };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const c = j * nu + i, u = ou + i * CS, v = ov + j * CS, x = S.wx(u, v), z = S.wz(u, v);
    const b = W.blockAt(S, x, z);
    g.y[c] = W.y(S, x, z);
    if (!A.inside(x, z) || W.solid(x, z, 0.4) || b?.wall) continue;
    if (!b && W.wet(S, x, z)) { g.kind[c] = WET; continue; }
    g.kind[c] = OPEN;
    for (const q of S.blocks) if (q !== b && q.top > g.y[c] + TUNE.step && dist(q, x, z) < TUNE.body + 0.05) { g.tight[c] = 1; break; }
  }
  return (S.grid = g);
}

const cellAt = (S, g, x, z) => {
  const i = Math.max(0, Math.min(g.nu - 1, Math.round((S.u(x, z) - g.ou) / CS))), j = Math.max(0, Math.min(g.nv - 1, Math.round((S.v(x, z) - g.ov) / CS)));
  return j * g.nu + i;
};
const pointOf = (S, g, c) => S.at(g.ou + (c % g.nu) * CS, g.ov + ((c / g.nu) | 0) * CS);
const free = (g, c) => g.kind[c] === OPEN && !g.tight[c];

function snap(g, c, y) {
  if (free(g, c)) return c;
  const ci = c % g.nu, cj = (c / g.nu) | 0;
  let best = -1, bd = 1e9;
  for (let r = 1; r < 12 && best < 0; r++) for (let j = cj - r; j <= cj + r; j++) for (let i = ci - r; i <= ci + r; i++) {
    if (i < 0 || j < 0 || i >= g.nu || j >= g.nv || !free(g, j * g.nu + i)) continue;
    const n = j * g.nu + i, d = Math.hypot(i - ci, j - cj) + (y === undefined ? 0 : Math.abs(g.y[n] - y) * 4);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

const RAYS = Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * Math.PI * 2), Math.sin((i / 16) * Math.PI * 2)]);

/** Jumps that start in cell c: [target, cost, ...]. */
function jumpsFrom(g, c) {
  let out = g.jumps.get(c);
  if (out) return out;
  out = [];
  g.jumps.set(c, out);
  const ci = c % g.nu, cj = (c / g.nu) | 0, y0 = g.y[c];
  const at = (dx, dz, k) => { const i = Math.round(ci + dx * k), j = Math.round(cj + dz * k); return i < 0 || j < 0 || i >= g.nu || j >= g.nv ? -1 : j * g.nu + i; };
  for (const [dx, dz] of RAYS) {
    let kind = '', peak = y0;
    for (let k = 1; k * CS <= TUNE.reach; k++) {
      const n = at(dx, dz, k);
      if (n < 0 || !g.kind[n]) break;
      if (g.kind[n] === WET) { kind ||= 'gap'; continue; }
      const y = g.y[n], rise = y - y0;
      if (rise > TUNE.climb) break;
      if (!kind) {
        if (rise > TUNE.step) kind = 'up';
        else if (rise < -TUNE.step) kind = 'gap';
        else if (k * CS > 1.2) break;
        if (kind !== 'up') continue;
      }
      if (kind === 'gap' && rise < -TUNE.step) continue;
      if (rise > TUNE.step) peak = Math.max(peak, y);
      if (!free(g, n) || (y < peak - 0.05 && rise > TUNE.step) || k < 2) continue;
      // land a little way in from the edge
      const m = at(dx, dz, k + 1.5), deep = m >= 0 && free(g, m) && Math.abs(g.y[m] - y) < 0.1;
      out.push(deep ? m : n, k * CS + 2.5);
      break;
    }
  }
  return out;
}

/** Way from a to b over the site: [{ x, z, y, jump }] or null. */
export function plan(A, S, a, b) {
  const g = gridOf(A, S), s = snap(g, cellAt(S, g, a.x, a.z), A.climb.y(S, a.x, a.z)), e = snap(g, cellAt(S, g, b.x, b.z));
  if (s < 0 || e < 0) return null;
  const { cost, from, how, nu, nv } = g;
  cost.fill(Infinity); g.done.fill(0); cost[s] = 0; from[s] = -1; how[s] = 0;
  const ei = e % nu, ej = (e / nu) | 0, heap = [[0, s]];
  const push = (f, c) => { let i = heap.push([f, c]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= f) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      heap[0] = last; let i = 0;
      for (;;) { const l = i * 2 + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; }
    }
    return top[1];
  };
  const relax = (c, n, w, j) => {
    const nc = cost[c] + w;
    if (nc >= cost[n] - 1e-4) return;
    cost[n] = nc; from[n] = c; how[n] = j;
    push(nc + Math.hypot((n % nu) - ei, ((n / nu) | 0) - ej) * CS, n);
  };
  let found = false;
  while (heap.length) {
    const c = pop();
    if (c === e) { found = true; break; }
    if (g.done[c]) continue;
    g.done[c] = 1;
    const ci = c % nu, cj = (c / nu) | 0;
    for (const [di, dj] of DIRS) {
      const i = ci + di, j = cj + dj;
      if (i < 0 || j < 0 || i >= nu || j >= nv) continue;
      let n = j * nu + i;
      const len = Math.hypot(di, dj) * CS;
      if (g.kind[n] !== OPEN || g.y[n] - g.y[c] > TUNE.step) continue;
      if (g.y[c] - g.y[n] > TUNE.step) {
        // drop off the edge onto the first free cell below
        let k = 1;
        while (g.tight[n] && k < 4) { k++; const i2 = ci + di * k, j2 = cj + dj * k; if (i2 < 0 || j2 < 0 || i2 >= nu || j2 >= nv) break; n = j2 * nu + i2; }
        if (free(g, n) && g.y[n] < g.y[c]) relax(c, n, len * k + 0.3, 0);
        continue;
      }
      if (g.tight[n]) continue;
      if (di && dj && (!free(g, cj * nu + i) || !free(g, j * nu + ci))) continue;
      relax(c, n, len, 0);
    }
    const J = jumpsFrom(g, c);
    for (let k = 0; k < J.length; k += 2) relax(c, J[k], J[k + 1], 1);
  }
  if (!found) return null;
  const out = [];
  for (let c = e; c !== s && c >= 0; c = from[c]) out.push({ ...pointOf(S, g, c), y: g.y[c], jump: !!how[c] });
  return out.reverse();
}

/** Whether walking straight from a to b stays on open, even ground. */
export function clear(A, S, a, b) {
  const W = A.climb, d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(d / 0.3));
  let y = W.y(S, a.x, a.z);
  for (let i = 1; i <= n; i++) {
    const x = a.x + ((b.x - a.x) * i) / n, z = a.z + ((b.z - a.z) * i) / n, t = W.top(S, x, z);
    if (t === -Infinity && W.wet(S, x, z)) return false;
    const h = Math.max(W.floor(S, x, z), t);
    if (Math.abs(h - y) > TUNE.step) return false;
    y = h;
  }
  return true;
}
