import * as THREE from 'three';
import { rgb } from './kit.js';

// Derives a variant of a cached room layout without touching the original: drops some pieces
// and hands fixed colors over to palette slots, so one variant serves every town.

function derive(src, attrs, index) {
  const g = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(src.attributes)) g.setAttribute(k, attrs[k] || a);
  g.setIndex(index || src.index);
  if (!src.boundingSphere) src.computeBoundingSphere();
  if (!src.boundingBox) src.computeBoundingBox();
  g.boundingSphere = src.boundingSphere.clone(); g.boundingBox = src.boundingBox.clone();
  return g;
}
function keep(src, drop) {
  if (!drop) return null;
  const P = src.attributes.position.array, I = src.index.array, out = [];
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
    if (drop((P[a] + P[b] + P[c]) / 3, (P[a + 1] + P[b + 1] + P[c + 1]) / 3, (P[a + 2] + P[b + 2] + P[c + 2]) / 3, I[i])) continue;
    out.push(I[i], I[i + 1], I[i + 2]);
  }
  return new THREE.BufferAttribute(src.attributes.position.count < 65536 ? new Uint16Array(out) : new Uint32Array(out), 1);
}

/**
 * map: [{ from: hex, slot, k, where(x, y, z, fx) }] recolors matching vertices through a palette slot.
 * drop: { K, T, L, D, G, flora } predicates on triangle centroids.
 */
export function reskin(B, map, drop = {}) {
  const rules = map.map((r) => { const c = rgb(r.from), l = c[0] * c[0] + c[1] * c[1] + c[2] * c[2]; return { ...r, c, l }; });
  const out = { ...B };
  for (const key of ['K', 'S']) {
    const src = B[key]; if (!src) continue;
    const P = src.attributes.position.array, C0 = src.attributes.color.array, S0 = src.attributes.aS.array;
    const C = C0.slice(), S = S0.slice();
    for (let i = 0, n = P.length / 3; i < n; i++) {
      const code = S[i * 4 + 2]; if (code >= 16) continue;
      const r = C0[i * 3], g = C0[i * 3 + 1], b = C0[i * 3 + 2];
      for (const m of rules) {
        const k = (r * m.c[0] + g * m.c[1] + b * m.c[2]) / m.l;
        if (k < 0.3 || k > 1.6) continue;
        const e = Math.abs(r - m.c[0] * k) + Math.abs(g - m.c[1] * k) + Math.abs(b - m.c[2] * k);
        if (e > 0.006 * (r + g + b) + 1e-4) continue;
        if (m.where && !m.where(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], code, key)) continue;
        const v = k * (m.k ?? 1);
        C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = v; S[i * 4 + 2] = (m.fx ?? code) + m.slot * 16;
        break;
      }
    }
    out[key] = derive(src, { color: new THREE.BufferAttribute(C, 3), aS: new THREE.BufferAttribute(S, 4) }, keep(src, drop[key]));
  }
  for (const key of ['T', 'L', 'D', 'G', 'flora']) if (B[key] && drop[key]) out[key] = derive(B[key], {}, keep(B[key], drop[key]));
  return out;
}

/** Repacks a Build's atlas with free rectangles, so mixed sizes waste less space than shelves do. */
function packTight(A) {
  let free = [[0, 0, A.W, A.H]];
  const shelf = A.add.bind(A), pad = 6;
  A.add = (w, h, fn, key) => {
    if (key && A.memo[key]) return A.memo[key];
    const W = w + pad * 2, H = h + pad * 2;
    let best = null;
    for (const f of free) if (f[2] >= W && f[3] >= H && (!best || f[1] < best[1] || (f[1] === best[1] && f[0] < best[0]))) best = f;
    if (!best) { A.x = 0; A.y = A.H; return shelf(w, h, fn, key); }
    const [x, y] = best, next = [];
    for (const f of free) {
      const [fx, fy, fw, fh] = f;
      if (x >= fx + fw || x + W <= fx || y >= fy + fh || y + H <= fy) { next.push(f); continue; }
      if (x > fx) next.push([fx, fy, x - fx, fh]);
      if (x + W < fx + fw) next.push([x + W, fy, fx + fw - x - W, fh]);
      if (y > fy) next.push([fx, fy, fw, y - fy]);
      if (y + H < fy + fh) next.push([fx, y + H, fw, fy + fh - y - H]);
    }
    free = next.filter((a, i) => !next.some((b, j) => i !== j && a[0] >= b[0] && a[1] >= b[1] && a[0] + a[2] <= b[0] + b[2] && a[1] + a[3] <= b[1] + b[3] && (j < i || a.some((v, k) => v !== b[k]))));
    A.x = x; A.y = y; A.row = 0;
    return shelf(w, h, fn, key);
  };
  return A;
}

/** Named art for a Build, painted into its atlas on first use. defs: { name: [w, h, painter] }. */
export function artSlots(B, defs) {
  packTight(B.A);
  const out = {};
  for (const [name, [w, h, fn]] of Object.entries(defs)) Object.defineProperty(out, name, { get: () => B.A.add(w, h, fn, name) });
  return out;
}
