// Coarse A* over an Area, used for the objective arrow and for automated playtests.
const cache = new WeakMap();
function gridFor(area) {
  let g = cache.get(area); if (g) return g;
  let x0, z0, x1, z1, s;
  if (area.id === 'world') { [x0, z0, x1, z1, s] = [-115, -330, 375, 200, 2]; }
  else if (area.cave) { [x0, z0, x1, z1, s] = [-26, -56, 26, 48, 1]; }
  else { [x0, z0, x1, z1, s] = [-area.hw, -area.hd, area.hw, area.hd, 0.5]; }
  const W = Math.ceil((x1 - x0) / s), H = Math.ceil((z1 - z0) / s), ok = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = x0 + (i + 0.5) * s, z = z0 + (j + 0.5) * s; ok[j * W + i] = area.inside(x, z) && !area.blocked(x, z, 0.45) ? 1 : 0; }
  // drop isolated pockets so a path target never snaps to one
  const reg = new Int32Array(W * H), sizes = [0], q = [];
  for (let c0 = 0; c0 < ok.length; c0++) { if (!ok[c0] || reg[c0]) continue; const id = sizes.length; let n = 0; reg[c0] = id; q.push(c0);
    while (q.length) { const c = q.pop(); n++; const x = c % W; for (const d of [x > 0 ? c - 1 : -1, x < W - 1 ? c + 1 : -1, c - W, c + W]) if (d >= 0 && d < ok.length && ok[d] && !reg[d]) { reg[d] = id; q.push(d); } }
    sizes.push(n); }
  const big = Math.max(...sizes); for (let c = 0; c < ok.length; c++) if (ok[c] && sizes[reg[c]] < big * 0.2) ok[c] = 0;
  g = { x0, z0, s, W, H, ok }; cache.set(area, g); return g;
}
export function findPath(area, a, b) {
  const { x0, z0, s, W, H, ok } = gridFor(area);
  const cell = (p) => [Math.min(W - 1, Math.max(0, Math.floor((p.x - x0) / s))), Math.min(H - 1, Math.max(0, Math.floor((p.z - z0) / s)))];
  const snap = ([i, j]) => { for (let r = 0; r < 8; r++) { let best = -1, bd = 1e9; for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { const u = i + x, v = j + y; if (u >= 0 && v >= 0 && u < W && v < H && ok[v * W + u] && x * x + y * y < bd) { bd = x * x + y * y; best = v * W + u; } } if (best >= 0) return best; } return -1; };
  const S = snap(cell(a)), E = snap(cell(b)); if (S < 0 || E < 0) return [];
  const cost = new Float64Array(W * H).fill(1e9), from = new Int32Array(W * H).fill(-1), heap = [[0, S]]; cost[S] = 0;
  const ex = E % W, ez = (E / W) | 0;
  const push = (n) => { heap.push(n); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= n[0]) break; heap[i] = heap[p]; i = p; } heap[i] = n; };
  const pop = () => { const top = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= n[0]) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return top; };
  while (heap.length) {
    const c = pop()[1]; if (c === E) break; const x = c % W, z = (c / W) | 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const u = x + dx, v = z + dz; if (u < 0 || v < 0 || u >= W || v >= H) continue; const n = v * W + u; if (!ok[n]) continue;
      if (dx && dz && (!ok[z * W + u] || !ok[v * W + x])) continue;
      const nc = cost[c] + (dx && dz ? 1.414 : 1); if (nc < cost[n]) { cost[n] = nc; from[n] = c; push([nc + Math.hypot(u - ex, v - ez), n]); }
    }
  }
  if (from[E] < 0 && S !== E) return [];
  const out = []; for (let c = E; c !== S && c >= 0; c = from[c]) out.push({ x: x0 + ((c % W) + 0.5) * s, z: z0 + (((c / W) | 0) + 0.5) * s });
  return out.reverse();
}
