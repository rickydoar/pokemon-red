import { deriveGround } from '../../terrain/ground.js';
import { TILE, tileHashes } from './pack.js';

// Reuses baked ground data even when a few blocks of the field differ (props that shift with
// quality, small later edits): only those blocks and their surroundings are derived again.

const MARGIN = 16, LIMIT = 0.35;

/**
 * baked: deriveGround() output for the field whose tileHashes() were `hashes`.
 * Returns { data, patched } or null when too much has changed.
 */
export function patchGround(F, baked, hashes) {
  const now = tileHashes(F), { nx, nz } = F, tx = Math.ceil(nx / TILE), tz = Math.ceil(nz / TILE);
  if (!hashes || hashes.length !== now.length) return null;
  const dirty = new Uint8Array(now.length); let n = 0;
  for (let t = 0; t < now.length; t++) {
    if (now[t] === hashes[t] >>> 0) continue;
    const i = t % tx, j = (t / tx) | 0;
    for (let b = Math.max(0, j - 1); b <= Math.min(tz - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(tx - 1, i + 1); a++) {
      const u = b * tx + a; dirty[u] = 1;
    }
  }
  for (let t = 0; t < dirty.length; t++) if (dirty[t]) n++;
  if (!n) return { data: baked, patched: 0 };
  if (n > dirty.length * LIMIT) return null;

  // group touching blocks into rectangles
  const seen = new Uint8Array(dirty.length), stack = [];
  for (let t0 = 0; t0 < dirty.length; t0++) {
    if (!dirty[t0] || seen[t0]) continue;
    let a0 = tx, a1 = 0, b0 = tz, b1 = 0; const group = [];
    seen[t0] = 1; stack.push(t0);
    while (stack.length) {
      const t = stack.pop(), a = t % tx, b = (t / tx) | 0; group.push(t);
      a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b);
      for (const [c, d] of [[a - 1, b], [a + 1, b], [a, b - 1], [a, b + 1]]) {
        if (c < 0 || d < 0 || c >= tx || d >= tz) continue;
        const u = d * tx + c; if (dirty[u] && !seen[u]) { seen[u] = 1; stack.push(u); }
      }
    }
    const i0 = Math.max(0, a0 * TILE - MARGIN), i1 = Math.min(nx, (a1 + 1) * TILE + MARGIN);
    const j0 = Math.max(0, b0 * TILE - MARGIN), j1 = Math.min(nz, (b1 + 1) * TILE + MARGIN);
    const w = i1 - i0, h = j1 - j0, W = { nx: w, nz: h, step: F.step, waterY: F.waterY, H: new Float32Array(w * h), A: new Uint8Array(w * h * 4), B: new Uint8Array(w * h * 4) };
    for (let j = 0; j < h; j++) {
      const k = (j0 + j) * nx + i0;
      W.H.set(F.H.subarray(k, k + w), j * w); W.A.set(F.A.subarray(k * 4, (k + w) * 4), j * w * 4); W.B.set(F.B.subarray(k * 4, (k + w) * 4), j * w * 4);
    }
    const D = deriveGround(W, true);
    for (const t of group) {
      const a = (t % tx) * TILE, b = ((t / tx) | 0) * TILE;
      for (let j = b; j < Math.min(nz, b + TILE); j++) for (let i = a; i < Math.min(nx, a + TILE); i++) {
        const k = j * nx + i, m = (j - j0) * w + i - i0;
        baked.wear[k] = D.wear[m]; baked.allow[k] = D.allow[m]; baked.top[k] = D.top[m]; baked.foot[k] = D.foot[m];
        for (let c = 0; c < 3; c++) baked.M[k * 4 + c] = D.M[m * 4 + c];
      }
    }
  }
  return { data: baked, patched: n };
}
