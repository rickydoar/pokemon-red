import { clamp, lerp, smooth } from '../../../core.js';
import { tube, canopy, surface, V, UP, TAU, dirA, lin, mulc, T } from './kit.js';

/** Buttress fin: a tall, thin wedge running out from a trunk at `o`. */
export function fin(W, o, a, r0, len, h, th, col, attr, { wig = 0, ground = () => o.y, seg = 10, sides = 8 } = {}) {
  const mid = (t) => { const d = lerp(r0 * 0.5, r0 + len, t), c = o.clone().addScaledVector(dirA(a + wig * t * t), d); c.y = lerp(o.y, ground(c.x, c.z), smooth(0, 0.5, t)); return c; };
  const topAt = (t) => h * Math.pow(1 - t, 1.7) + 0.35 * (1 - t) - 0.8 * smooth(0.65, 1, t);
  surface(W, sides, seg, (u, t) => {
    const q = u * TAU, cy = Math.cos(q) * 0.5 + 0.5, sx = Math.sin(q), c = mid(t), s = dirA(a + wig * t * t + 1.5708);
    const w = th * lerp(1.3, 0.35, t) * (1 + 0.7 * (1 - cy));
    return c.addScaledVector(s, sx * w).add(V(0, lerp(-1.8, topAt(t), cy), 0));
  }, (p, n, u, t) => [col, attr(t, p, n), [u * 2 + a, (t * len) / 3]], { wrap: true, inside: (u, t) => mid(t).add(V(0, (topAt(t) - 1.8) / 2, 0)) });
}

/** Hanging curtain of vines or moss. */
export function vines(L, R, p, w, len, facing, pal = 1, tile = T.vine) {
  L.pal = pal;
  const s = V(-facing.z, 0, facing.x).normalize().multiplyScalar(w / 2), n = facing.clone().setY(0.5).normalize(), ph = R(), rows = [];
  for (let k = 0; k <= 3; k++) { const t = k / 3; rows.push({ c: p.clone().add(V(0, -len * t, 0)), s: s.clone().multiplyScalar(1 - 0.2 * t), n, t: 1 - t, sw: 0.12 + t * 0.4, ao: lerp(0.65, 1, t), bias: 0.05 - t * 0.1 }); }
  L.strip(rows, tile, ph);
}

/**
 * Old-growth giant: a fluted trunk on buttress fins, forking into a broad crown.
 * `low` adds side boughs [angle, height, reach]. Returns anchor points under the limbs.
 */
export function giant(W, L, R, x, y, z, { H = 30, r = 2.2, fork = 0.5, col = lin(0x86705e), pal = 1, pal2 = pal, lod = 0, ground = () => y, spread = 9, lean = V(), limbs = 5, moss = 0.5, glow = 0, size = 3, low = [] } = {}) {
  const o = V(x, y, z), top = H * fork, seg = [18, 8, 4][lod], sides = [24, 12, 7][lod];
  const bend = dirA(R() * TAU).multiplyScalar(r * 0.7);
  const axis = (t) => o.clone().addScaledVector(lean, t * t).addScaledVector(bend, Math.sin(t * 3.14)).add(V(0, lerp(-2.5, top, t), 0));
  const tAt = (hy) => (hy + 2.5) / (top + 2.5);
  const sway = (p) => 0.28 * Math.pow(clamp((p.y - y - top * 0.5) / (H - top * 0.5), 0, 1.2), 2);
  const attr = (t, p, n, m = 1) => { const hy = p.y - y; return [sway(p), lerp(1, 0.65, smooth(top * 0.6, top + 4, hy)) * lerp(0.75, 1, smooth(-0.5, 1.5, hy)) * clamp(0.95 + (m - 1) * 0.9, 0.72, 1.05), moss * (0.7 + 0.4 * smooth(8, 0, hy)), glow * smooth(9, 1, hy)]; };
  const fl = R() * 6;
  const core = (hy) => r * (1 + 0.6 * Math.exp(-Math.max(hy, -1) / (r * 1.2))) * lerp(1, 0.75, clamp(hy / top, 0, 1));
  tube(W, [0, 0.25, 0.5, 0.75, 1].map(axis), (t) => core(lerp(-2.5, top, t)), { seg, sides, col, attr, twist: 1.4, uvScale: 0.5, seed: R(), shape: lod > 1 ? null : (t, a) => 1 + (0.12 + 0.12 * smooth(0.4, 0, t)) * Math.sin(a * 6 + fl) + 0.05 * Math.sin(a * 11 + t * 8) });
  if (lod < 2) {
    const nb = lod ? 5 : 7;
    for (let i = 0; i < nb; i++) {
      const a = fl + (i / nb) * TAU + (R() - 0.5) * 0.4, len = r * (1.8 + R() * 1.2), wig = (R() - 0.5) * 0.5;
      fin(W, o, a, r, len, r * (2 + R()), r * 0.38, col, attr, { wig, ground, seg: lod ? 5 : 10, sides: lod ? 6 : 8 });
      if (!lod) {
        const P = (d, da, hy) => { const p = o.clone().addScaledVector(dirA(a + wig + da), d); p.y = ground(p.x, p.z) + hy; return p; }, e = r + len;
        tube(W, [P(e - r, 0, r * 0.3), P(e, 0.05, 0.1), P(e + r * 0.8, 0.2, 0), P(e + r * 1.6, 0.15, -0.8)], (t) => r * lerp(0.3, 0.08, t), { seg: 8, sides: 7, col, attr, seed: R() });
      }
    }
    if (!lod) for (let i = 0; i < 4; i++) {
      const a = fl + 0.4 + i * 1.57, pts = [];
      for (let k = 0; k <= 5; k++) { const hy = 1 + (k / 5) * (top - 2); pts.push(axis(tAt(hy)).addScaledVector(dirA(a + k * 0.35), core(hy) * (k === 5 ? 0.75 : 0.93))); }
      tube(W, pts, (t) => r * 0.28 * (0.5 + 0.6 * Math.sin(Math.PI * clamp(t, 0.05, 0.95))) * lerp(1, 0.1, smooth(0.8, 1, t)), { seg: 14, sides: 8, col, attr, seed: R(), uvScale: 0.6 });
    }
  }
  const hang = [], lobes = [], f0 = axis(0.93), a0 = R() * TAU, nl = lod > 1 ? 3 : limbs;
  const lobe = (c, rx, ry, i) => lobes.push({ c, r: V(rx, ry, rx), pal: i % 3 === 1 ? pal2 : pal });
  for (const [a, hy, sp] of low) {
    const st = axis(tAt(hy)), end = st.clone().addScaledVector(dirA(a), sp).add(V(0, 2.2, 0)), mid = st.clone().lerp(end, 0.5).add(V(0, -0.7, 0));
    const c = tube(W, [st, st.clone().lerp(mid, 0.4).add(V(0, 0.3, 0)), mid, end], (t) => r * lerp(0.42, 0.1, t), { seg: 10, sides: 9, col, attr, seed: R(), uvScale: 0.6 });
    for (const t of [0.45, 0.65, 0.85]) hang.push(c.getPointAt(t));
    const e2 = end.clone().addScaledVector(dirA(a + 1.2), 3).add(V(0, -0.6, 0));
    tube(W, [mid, mid.clone().lerp(e2, 0.5).add(V(0, -0.3, 0)), e2], (t) => r * lerp(0.18, 0.06, t), { seg: 5, sides: 6, col, attr });
    const k = sp / 9;
    canopy(L, [{ c: end.clone().add(V(0, 0.9, 0)), r: V(3.8 * k, 2.1 * k, 3.8 * k), pal }, { c: mid.clone().lerp(end, 0.3).add(V(0, 1.8, 0)), r: V(3 * k, 1.8 * k, 3 * k), pal: pal2 }, { c: e2.add(V(0, 0.7, 0)), r: V(2.8 * k, 1.6 * k, 2.8 * k), pal }], R, { size: 2.3, density: 1, sway: () => 0.18, minY: -0.9, aoMin: 0.5 });
  }
  for (let i = 0; i < nl; i++) {
    const a = a0 + (i / nl) * TAU + (R() - 0.5) * 0.5, sp = spread * (0.75 + R() * 0.45), rise = (H - top) * (0.25 + R() * 0.3);
    const st = axis(0.75 + R() * 0.17), end = f0.clone().addScaledVector(dirA(a), sp).add(V(0, rise, 0));
    const m1 = st.clone().lerp(end, 0.3).add(V(0, 0.8, 0)), mid = st.clone().lerp(end, 0.65).add(V(0, -1, 0));
    if (lod < 2) tube(W, [st, m1, mid, end], (t) => r * lerp(0.55, 0.14, t), { seg: lod ? 5 : 12, sides: lod ? 6 : 10, col, attr, seed: R(), uvScale: 0.6 });
    hang.push(mid, end.clone().lerp(mid, 0.3));
    const lr = spread * 0.52;
    lobe(end.clone().add(V(0, 1, 0)), lr, lr * 0.62, i);
    if (lod < 2) {
      const e2 = end.clone().addScaledVector(dirA(a + 1.1), lr * 0.85).add(V(0, -0.5 + R() * 2, 0));
      if (!lod) tube(W, [mid, mid.clone().lerp(e2, 0.5), e2], (t) => r * lerp(0.22, 0.07, t), { seg: 5, sides: 6, col, attr });
      lobe(e2.add(V(0, 0.8, 0)), lr * 0.75, lr * 0.5, i + 1);
    }
  }
  const crownC = f0.clone().add(V(0, (H - top) * 0.72, 0));
  tube(W, [axis(0.9), f0.clone().lerp(crownC, 0.5), crownC], (t) => r * lerp(0.75, 0.2, t), { seg: 4, sides: lod ? 5 : 8, col, attr, uvScale: 0.5 });
  lobe(crownC, spread * 0.7, spread * 0.42, 1);
  canopy(L, lobes, R, { size: size * (lod ? 1.4 : 1), density: 0.85, sway, far: lod > 1, minY: -0.95, aoMin: 0.45 });
  return { hang, at: (hy) => axis(tAt(hy)), core };
}

/** Fallen mossy log from a to b, hollow at the far end. */
export function log(W, R, a, b, r, col = lin(0x86705e)) {
  const d = b.clone().sub(a), dn = d.clone().normalize(), side = dn.clone().cross(UP).normalize(), up = side.clone().cross(dn);
  const axis = (t) => a.clone().lerp(b, t).addScaledVector(side, Math.sin(t * 3.14) * r * 0.4);
  const rad = (t) => r * lerp(1.08, 0.82, t) * (1 + 0.25 * smooth(0.12, 0, t));
  const attr = () => [0, 0.9, 0.7, 0], ph = R() * 6;
  const jag = (an) => (Math.sin(an * 3 + ph) * 0.5 + Math.sin(an * 7 + ph * 2) * 0.3) * r * 0.7;
  const ringP = (t, an, k = 1) => { const rr = rad(t) * k * (1 + 0.05 * Math.sin(an * 9)); return axis(t).addScaledVector(side, Math.cos(an) * rr).addScaledVector(up, Math.sin(an) * rr).addScaledVector(dn, jag(an) * smooth(0.85, 1, t)); };
  const len = d.length();
  surface(W, 20, 14, (u, v) => ringP(v, u * TAU), (p, n, u, v) => [col, [0, lerp(0.6, 1, smooth(-0.6, 0.3, n.y)), 0.72, 0], [u * 4, (v * len) / 3]], { wrap: true, inside: (u, v) => axis(v) });
  // hollow interior
  surface(W, 20, 3, (u, v) => ringP(lerp(1, 0.7, v), u * TAU, lerp(0.78, 0.5, v)), (p, n, u, v) => [mulc(col, 0.5), [0, lerp(0.5, 0, v), 0, 0], [u * 3, v]], { wrap: true, inside: (u, v) => ringP(0.85, u * TAU, 3) });
  surface(W, 20, 1, (u, v) => ringP(1, u * TAU, lerp(1, 0.78, v)), () => [lin(0xb09070), [0, 0.9, 0, 0]], { wrap: true, inside: axis(0.5) });
  surface(W, 20, 1, (u, v) => ringP(0.7, u * TAU, lerp(0.5, 0.01, v)), () => [mulc(col, 0.3), [0, 0, 0, 0]], { wrap: true, inside: axis(0) });
  // root plate at the near end
  surface(W, 20, 3, (u, v) => ringP(0, u * TAU, lerp(1, 0.02, v)).addScaledVector(dn, -r * 0.4 * v), (p, n, u, v) => [mulc(col, 0.8), [0, 0.8, 0.5, 0], [u * 4, v]], { wrap: true, inside: axis(0.5) });
  for (let i = 0; i < 6; i++) {
    const an = (i / 6) * TAU + R() * 0.5, out = side.clone().multiplyScalar(Math.cos(an)).addScaledVector(up, Math.sin(an));
    if (out.y < -0.3 || out.y > 0.6) continue;
    const s0 = ringP(0.02, an, 0.8), l = r * (0.7 + R() * 0.6);
    tube(W, [s0, s0.clone().addScaledVector(out, l * 0.6).addScaledVector(dn, -l * 0.4), s0.clone().addScaledVector(out, l).addScaledVector(dn, -l * 0.9)], (t) => r * lerp(0.35, 0.08, t), { seg: 6, sides: 6, col, attr });
  }
  const st = ringP(0.55, 1.2 + R() * 0.8, 0.7), out = up.clone().addScaledVector(side, 0.6).addScaledVector(dn, 0.6).normalize();
  tube(W, [st, st.clone().addScaledVector(out, r * 0.8), st.clone().addScaledVector(out, r * 1.4)], (t) => r * lerp(0.25, 0.14, t), { seg: 3, sides: 7, col, attr });
  return { axis, top: (t) => ringP(t, 1.5708, 0.95), side };
}

/** A big arching fern. */
export function fern(L, R, x, y, z, s = 1, pal = 1, n = 9) {
  L.pal = pal; const o = V(x, y, z);
  for (let i = 0; i < n; i++) {
    const inner = i > n * 0.65, a = i * 2.4 + R() * 0.4, d = dirA(a), sd = dirA(a + 1.5708), len = s * (0.9 + R() * 0.35), lift = inner ? 1.4 : 1.05 + R() * 0.2;
    const rows = [], p = o.clone().addScaledVector(d, 0.05 * s).add(V(0, -0.05, 0));
    for (let k = 0; k <= 4; k++) {
      const t = k / 4, el = lift - t * (inner ? 1 : 1.6);
      rows.push({ c: p.clone(), s: sd.clone().multiplyScalar(len * 0.3), n: d.clone().multiplyScalar(Math.sin(el)).setY(Math.cos(el) + 0.6).normalize(), t, sw: t * 0.1 * s, ao: lerp(0.45, 1, Math.min(1, t * 1.5)), bias: t * 0.15 - 0.1 });
      p.addScaledVector(d, (Math.cos(el) * len) / 4); p.y += (Math.sin(el) * len) / 4;
    }
    L.strip(rows, T.fern, R());
  }
}
