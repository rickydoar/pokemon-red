// Skin weight diffusion over a mesh. Each vertex only visits the range of bones that carry weight
// around it, which gives the same result as the full loop at a fraction of the cost.

/** Active [lo, hi) bone range of every vertex in a dense n x K weight table. */
export function ranges(W, n, K) {
  const R = new Int32Array(n * 2);
  for (let i = 0; i < n; i++) {
    let lo = 0, hi = K; const o = i * K;
    while (lo < K && W[o + lo] === 0) lo++;
    while (hi > lo && W[o + hi - 1] === 0) hi--;
    R[i * 2] = lo; R[i * 2 + 1] = hi;
  }
  return R;
}

/**
 * One pass: out[i] = W[i] * self + sum(W[j]) * (share / degree) over the neighbors adj[deg[i]..deg[i+1]).
 * Vertices without neighbors are copied. `R` and `Q` hold the ranges of W and out.
 */
export function diffuse(W, out, R, Q, n, K, deg, adj, self, share) {
  for (let i = 0; i < n; i++) {
    const o = i * K, s = deg[i], e = deg[i + 1], d = e - s;
    let lo = R[i * 2], hi = R[i * 2 + 1];
    const k = d ? self : 1;
    for (let b = lo; b < hi; b++) out[o + b] = W[o + b] * k;
    if (d) {
      const inv = share / d;
      for (let m = s; m < e; m++) {
        const j = adj[m], l2 = R[j * 2], h2 = R[j * 2 + 1], q = j * K;
        if (l2 < lo) { for (let b = l2; b < lo; b++) out[o + b] = 0; lo = l2; }
        if (h2 > hi) { for (let b = hi; b < h2; b++) out[o + b] = 0; hi = h2; }
        for (let b = l2; b < h2; b++) out[o + b] += W[q + b] * inv;
      }
    }
    Q[i * 2] = lo; Q[i * 2 + 1] = hi;
  }
}
