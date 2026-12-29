import * as THREE from 'three';
import { clamp, lerp, smooth } from '../../../core.js';
import { tube, canopy, V, UP, TAU, dirA, lin, TILE } from './kit.js';

/**
 * Old-growth giant: a tall fluted trunk on buttress roots, forking high into a broad crown.
 * Returns anchor points under the limbs for hanging things.
 */
export function giant(W, L, R, x, y, z, { H = 34, r = 2.2, fork = 0.55, col = lin(0x80685a), pal = 1, lod = 0, ground = () => y, spread = 9, lean = V(), limbs = 5, moss = 0.5, glow = 0, crown = true, size = 3.2, low = null } = {}) {
  const o = V(x, y, z), top = H * fork, seg = [16, 8, 4][lod], sides = [18, 10, 6][lod];
  const bend = dirA(R() * TAU).multiplyScalar(r * 0.6);
  const axis = (t) => o.clone().addScaledVector(lean, t * t).addScaledVector(bend, Math.sin(t * 3.14)).add(V(0, lerp(-2.5, top, t), 0));
  const sway = (p) => 0.3 * Math.pow(clamp((p.y - y - top * 0.6) / (H - top * 0.6), 0, 1.2), 2);
  const attr = (t, p, n, m = 1) => { const hy = p.y - y; return [sway(p), lerp(1, 0.65, smooth(top * 0.6, top + 4, hy)) * clamp(0.95 + (m - 1) * 0.8, 0.75, 1.05), moss * (0.6 + 0.6 * smooth(8, 0, hy)), glow * smooth(9, 1, hy)]; };
  const fl = R() * 6, nf = 6;
  const rad = (t) => { const hy = lerp(-2.5, top, t); return r * (1 + 0.75 * Math.exp(-Math.max(hy, -1) / (r * 1.3))) * lerp(1, 0.72, t); };
  tube(W, [0, 0.25, 0.5, 0.75, 1].map(axis), rad, { seg, sides, col, attr, twist: 0.8, uvScale: 0.45, seed: R(), shape: lod > 1 ? null : (t, a) => 1 + (0.1 + 0.22 * smooth(0.4, 0, t)) * Math.sin(a * nf + fl) });
  if (lod < 2) for (let i = 0; i < (lod ? 4 : 6); i++) {
    const a = fl + (i / 6) * TAU + R() * 0.5, len = r * (2.6 + R() * 1.6), wig = (R() - 0.5) * 0.5;
    const P = (d, da, hy) => { const p = o.clone().addScaledVector(dirA(a + da), d); p.y = ground(p.x, p.z) + hy; return p; };
    tube(W, [P(r * 0.5, 0, r * 2.2), P(r * 1.25, wig * 0.2, r * 0.7), P(r * 2, wig * 0.5, r * 0.15), P(lerp(r * 2, len + r, 0.6), wig, -r * 0.05), P(len + r, wig * 1.2, -r * 0.6)],
      (t) => r * lerp(0.55, 0.1, Math.pow(t, 0.8)), { seg: lod ? 5 : 12, sides: lod ? 5 : 9, col, attr, seed: R(), uvScale: 0.6 });
  }
  const hang = [], lobes = [], f0 = axis(0.93), a0 = R() * TAU;
  const nl = lod > 1 ? 3 : limbs;
  for (let i = 0; i < nl; i++) {
    const a = a0 + (i / nl) * TAU + (R() - 0.5) * 0.5, sp = spread * (0.75 + R() * 0.45), rise = (H - top) * (0.25 + R() * 0.3);
    const st = axis(0.72 + R() * 0.2), end = f0.clone().addScaledVector(dirA(a), sp).add(V(0, rise, 0));
    const mid = st.clone().lerp(end, 0.5).add(V(0, -1.2, 0));
    if (lod < 2) tube(W, [st, st.clone().lerp(mid, 0.4), mid, end], (t) => r * lerp(0.55, 0.15, t), { seg: lod ? 4 : 9, sides: lod ? 5 : 9, col, attr, seed: R(), uvScale: 0.6 });
    hang.push(mid.clone().lerp(end, 0.3), end.clone().lerp(mid, 0.2));
    const lr = spread * 0.55;
    lobes.push({ c: end.clone().add(V(0, 1, 0)), r: V(lr, lr * 0.62, lr) });
    if (lod < 2) lobes.push({ c: end.clone().addScaledVector(dirA(a + 0.9), lr * 0.8).add(V(0, 1.5 + R() * 2, 0)), r: V(lr * 0.75, lr * 0.5, lr * 0.75) });
  }
  if (low) for (const [a, hy, sp] of low) {
    const st = axis((hy + 2.5) / (top + 2.5)), end = st.clone().addScaledVector(dirA(a), sp).add(V(0, 2.5, 0)), mid = st.clone().lerp(end, 0.5).add(V(0, -0.6, 0));
    tube(W, [st, mid, end], (t) => r * lerp(0.4, 0.1, t), { seg: 7, sides: 8, col, attr, seed: R(), uvScale: 0.6 });
    hang.push(mid.clone().lerp(end, 0.5));
    L.pal = pal;
    canopy(L, [{ c: end.clone().add(V(0, 0.8, 0)), r: V(3.6, 2.0, 3.6) }, { c: mid.clone().add(V(0, 1.6, 0)), r: V(2.8, 1.7, 2.8) }, { c: end.clone().addScaledVector(dirA(a + 1.3), 2.8), r: V(2.4, 1.5, 2.4) }], R, { size: 2.2, density: 0.9, sway: () => 0.2, minY: -0.95, aoMin: 0.5 });
  }
  const crownC = f0.clone().add(V(0, (H - top) * 0.75, 0));
  tube(W, [axis(0.9), f0.clone().lerp(crownC, 0.5), crownC], (t) => r * lerp(0.75, 0.2, t), { seg: 4, sides: lod ? 5 : 8, col, attr, uvScale: 0.5 });
  lobes.push({ c: crownC, r: V(spread * 0.75, spread * 0.45, spread * 0.75) });
  if (crown) { L.pal = pal; canopy(L, lobes, R, { size: size * (lod ? 1.4 : 1), density: 0.8, sway, far: lod > 1, minY: -0.95, aoMin: 0.45 }); }
  return { hang, axis, rad, lobes };
}

/** A curtain of hanging vines. */
export function vines(L, R, p, w, len, facing, pal = 1) {
  L.pal = pal;
  const s = V(-facing.z, 0, facing.x).normalize().multiplyScalar(w / 2), n = facing.clone().setY(0.5).normalize(), ph = R(), rows = [];
  for (let k = 0; k <= 3; k++) { const t = k / 3; rows.push({ c: p.clone().add(V(0, -len * t, 0)), s, n, t: 1 - t, sw: 0.15 + t * 0.5, ao: lerp(0.6, 1, t), bias: 0 }); }
  L.strip(rows, TILE.vine, ph);
}

/** Fallen mossy log from a to b. */
export function log(W, R, a, b, r, col = lin(0x8a7260)) {
  const d = b.clone().sub(a), side = d.clone().cross(UP).normalize();
  const pts = [0, 0.33, 0.66, 1].map((t) => a.clone().lerp(b, t).addScaledVector(side, Math.sin(t * 3.14) * r * 0.5));
  const attr = (t, p, n) => [0, 0.9, 0.75, 0];
  tube(W, pts, (t) => r * lerp(1.1, 0.8, t), { seg: 10, sides: 14, col, attr, uvScale: 0.6, shape: (t, an) => 1 + 0.06 * Math.sin(an * 7) });
  // end caps with rings
  const dn = d.clone().normalize();
  for (const [c, sgn, rr] of [[a, -1, r * 1.1], [b, 1, r * 0.8]]) {
    const n = dn.clone().multiplyScalar(sgn), u = n.clone().cross(UP).normalize(), v = n.clone().cross(u);
    const rings = [0, 0.3, 0.55, 0.8, 1.0];
    rings.forEach((q, k) => {
      const cc = k === 4 ? col : lin(k % 2 ? 0xc8a878 : 0xb89468), base = W.count;
      for (let i = 0; i < 14; i++) { const an = (i / 14) * TAU; W.v(c.clone().addScaledVector(u, Math.cos(an) * rr * q * 1.02).addScaledVector(v, Math.sin(an) * rr * q * 1.02).addScaledVector(n, 0.05 * (1 - q)), n, 0, 0, cc, [0, 1, 0, 0]); }
      if (k) for (let i = 0; i < 14; i++) { const i0 = base - 14 + i, i1 = base - 14 + ((i + 1) % 14); W.i.push(i0, i0 + 14, i1 + 14, i0, i1 + 14, i1); }
    });
  }
  // broken stubs
  for (let i = 0; i < 3; i++) {
    const c = a.clone().lerp(b, 0.25 + i * 0.25), out = side.clone().multiplyScalar(R() < 0.5 ? 1 : -1).add(V(0, 0.6 + R(), 0)).addScaledVector(dn, 0.5).normalize();
    tube(W, [c, c.clone().addScaledVector(out, r * 1.5), c.clone().addScaledVector(out, r * (2 + R()))], (t) => r * lerp(0.3, 0.12, t), { seg: 3, sides: 6, col, attr });
  }
  return pts;
}
