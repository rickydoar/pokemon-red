import { lerp, smooth, noise, fbm } from '../../../../../../core.js';
import { Field2, n3, f3, smin, smax } from '../../../../../../hd/cave/geo.js';
import { shapeSet } from '../../../../../geo.js';
import { ell, segD, WATER_Y } from '../../../scene/foam-shape.js';

// Carves a cavern around any floor plan, in the manner of ../../../scene/foam-shape.js.

export { WATER_Y };
export const rectD = (x, z, cx, cz, hw, hd, r = 0) => { const qx = Math.abs(x - cx) - hw + r, qz = Math.abs(z - cz) - hd + r; return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - r; };
const lineD = (x, z, pts) => { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segD(x, z, pts[i], pts[i + 1])); return d; };

/** Frame behind a portal: `out` runs away from the floor, `side` along local +X of a frame turned by `yaw`. */
export function gate(p, kind) {
  const ox = -Math.sin(p.yaw), oz = -Math.cos(p.yaw);
  return {
    p, kind, x: p.x, z: p.z, ox, oz, yaw: p.yaw, len: kind === 'sea' ? 16 : 13, w: kind === 'sea' ? 4.6 : 3.6,
    at: (out, side = 0) => [p.x + ox * out - oz * side, p.z + oz * out + ox * side],
    local: (x, z) => { const dx = x - p.x, dz = z - p.z; return [dx * ox + dz * oz, dz * ox - dx * oz]; },
  };
}

/**
 * plan: { halls: [[x,z,rx,rz]], roofs: [[x,z,h]], roof, margin, pools: [[x,z,rx,rz]], pans, flats: [[x,z,r]],
 *   water: shapes, pits: [[x,z,r]], runs: [{ pts, w }], tight: [[x,z,r]], secret: [x,z,r], rough, seed }
 */
export function carve(D, plan, gates) {
  const { halls = [], roofs = [], pools = [], pans = [], flats = [], pits = [], runs = [], tight = [], secret = null } = plan;
  const water = shapeSet(plan.water || [], 12), sd = plan.seed || 0, margin = plan.margin ?? 2.2, rough = plan.rough ?? 1;
  const b = [...D.box];
  const grow = (x, z, rx, rz = rx) => { b[0] = Math.min(b[0], x - rx); b[1] = Math.min(b[1], z - rz); b[2] = Math.max(b[2], x + rx); b[3] = Math.max(b[3], z + rz); };
  for (const [x, z, rx, rz] of halls) grow(x, z, rx, rz);
  if (!water.empty) { grow(water.box[0], water.box[1], 2); grow(water.box[2], water.box[3], 2); }
  for (const g of gates) grow(...g.at(g.len), 5);
  const top = Math.max(plan.roof || 10, ...roofs.map((r) => r[2]));
  const box = { x0: Math.floor(b[0] - 11), z0: Math.floor(b[1] - 11), w: Math.ceil(b[2] - b[0] + 23), d: Math.ceil(b[3] - b[1] + 23), y0: -5, h: Math.ceil(top + 12) };
  const F = (step, fn) => new Field2(box.x0, box.z0, box.w, box.d, step, fn);

  const MF = F(0.5, (x, z) => D.main.d(x, z, 20)), SF = F(0.5, (x, z) => (D.trailSet.empty ? 12 : D.trailSet.d(x, z, 12)));
  const mainD = (x, z) => MF.at(x, z), sideD = (x, z) => SF.at(x, z), walkD = (x, z) => Math.min(MF.at(x, z), SF.at(x, z));
  const siteD = (x, z) => { let d = 99; for (const s of D.sites || []) d = Math.min(d, rectD(x, z, s.at[0], s.at[1], s.size[0] / 2, s.size[1] / 2)); return d; };
  const tightK = (x, z) => { let k = 0; for (const [a, c, r] of tight) k = Math.max(k, 1 - smooth(r * 0.6, r, Math.hypot(x - a, z - c))); return k; };
  const grottoK = (x, z) => (secret ? 1 - smooth(secret[2] + 3, secret[2] + 8, Math.hypot(x - secret[0], z - secret[1])) : 0);

  const gateD = (x, z) => { let d = 99; for (const g of gates) d = Math.min(d, segD(x, z, g.at(-2), g.at(g.len)) - g.w); return d; };
  const WF = F(0.5, (x, z) => {
    if (water.empty) return 8;
    const d = water.d(x, z, 10);
    return d > 8 ? 8 : d + (noise(x * 0.2 + sd, z * 0.2) - 0.5) * 1.4;
  });
  const wetD = (x, z) => WF.at(x, z);
  const MW = F(1, (x, z) => {
    let d = mainD(x, z) - lerp(margin, 0.5, tightK(x, z));
    for (const h of halls) d = smin(d, ell(x, z, h), 3.5);
    if (!water.empty) d = smin(d, wetD(x, z) - 1.8, 2.5);
    for (const g of gates) d = smin(d, Math.hypot(x - g.x, z - g.z) - 7, 2.5);
    return smin(d, gateD(x, z), 2);
  });
  const SW = F(1, (x, z) => {
    const s = sideD(x, z); if (s > 11) return s;
    const g = secret ? Math.hypot(x - secret[0], z - secret[1]) - secret[2] : 99;
    let d = s - lerp(0.15, 1.2, smooth(4, 0, g));
    if (secret) d = smin(d, g - 3.5, 3);
    return d;
  });
  const W = F(0.5, (x, z) => smin(MW.at(x, z), SW.at(x, z), 1));
  const mouth = D.trails[0]?.pts[0];
  const SEAM = F(1, (x, z) => {
    if (!mouth) return 0;
    const a = MW.at(x, z), c = SW.at(x, z);
    if (a < -1 || c < -1 || a > 8 || c > 8) return 0;
    return smooth(5, 9, Math.hypot(x - mouth[0], z - mouth[1])) * smooth(-1, 0.3, Math.min(a, c)) * (1 - smooth(1, 5, Math.abs(a - c)));
  });

  const H = F(1, (x, z) => {
    let s = (plan.roof || 10) * 2e-5, w = 2e-5;
    for (const [a, c, h] of roofs) { const q = (x - a) ** 2 + (z - c) ** 2, k = 1 / (q * q + 300); s += h * k; w += k; }
    let h = Math.max(7.5, (s / w) * lerp(0.72, 1, smooth(0, -10, W.at(x, z))));
    for (const g of gates) { const [o, l] = g.local(x, z); if (o > -4) h = lerp(h, g.kind === 'up' ? 12 : g.kind === 'down' ? lerp(8, 4.5, smooth(4, 10, o)) : 8.5, smooth(-4, 4, o) * (1 - smooth(5, 10, Math.abs(l)))); }
    if (mouth) { const k = smooth(-2, 5, MW.at(x, z) - SW.at(x, z)); if (k > 0) h = lerp(h, lerp(4.4, 12, grottoK(x, z)), k); }
    return h;
  }).blur(2, 2);

  const flatK = (x, z) => { let f = 1 - smooth(5, 8, gateD(x, z) + 4); for (const [a, c, r] of flats) f = Math.max(f, 1 - smooth(r, r + 3, Math.hypot(x - a, z - c))); return f; };
  const PF = F(0.5, (x, z) => {
    let d = 99; for (const p of pools) d = Math.min(d, ell(x, z, p));
    return d > 6 ? 6 : smax(d + (noise(x * 0.25 + sd, z * 0.25) - 0.5) * 1.6, 0.6 - walkD(x, z), 1);
  });
  const poolD = (x, z) => PF.at(x, z);
  const pitD = (x, z) => { let d = 99; for (const [a, c, r] of pits) d = Math.min(d, Math.hypot(x - a, z - c) - r); return d; };
  const runD = (x, z) => { let d = 99; for (const r of runs) d = Math.min(d, lineD(x, z, r.pts) - r.w); return d; };

  const floorRaw = (x, z) => {
    const cd = walkD(x, z);
    let h = 0;
    if (cd > 0.2) {
      const f = flatK(x, z), n = fbm(x * 0.16 + 3 + sd, z * 0.16, 2);
      h = smooth(0.2, 6, cd) * (0.25 + n * 1.5) * (1 - f) + smooth(-4, 1, W.at(x, z)) * smooth(0.2, 2.5, cd) * 0.9 * (1 - f * 0.7);
      const pd = poolD(x, z);
      if (pd < 2) h = lerp(-0.06, h, smooth(0, 2, pd));
      const c = wetD(x, z);
      if (c < 3) {
        // the bank holds up the walkable floor, which crosses water as a shelf of ice
        const e = Math.max(c, 0.3 - cd);
        if (e < 3) h = e > 0 ? Math.min(h, e * 0.5) : e > -0.6 ? WATER_Y * smooth(0, -0.6, e) : WATER_Y - 1.8 * smooth(-0.6, -2.8, e);
      }
    }
    const p = pitD(x, z);
    if (p < 0.6) h = Math.min(h, -3.2 * (1 - smooth(-0.5, 0.4, p)));
    for (const g of gates) {
      if (g.kind !== 'down') continue;
      const [o, l] = g.local(x, z);
      if (o > 2.5 && Math.abs(l) < 5) h = Math.min(h, -Math.min(4.2, (o - 2.5) * 0.62) - 0.3 * smooth(2.5, 3.5, o));
    }
    return h;
  };
  const FL = F(0.5, floorRaw), floor = (x, z) => FL.at(x, z);

  const snow = (x, z) => {
    let d = Math.min(poolD(x, z), pitD(x, z) - 0.8, runD(x, z));
    for (const p of pans) d = Math.min(d, ell(x, z, p));
    if (D.sites) d = Math.min(d, siteD(x, z) + 1.5 + (noise(x * 0.3, z * 0.3) - 0.5) * 3);
    if (secret) d = Math.min(d, Math.hypot(x - secret[0], z - secret[1]) - secret[2] - 3);
    let s = smooth(-1, 1.2, d);
    // drifts left lying across the reserved chambers
    if (D.sites && siteD(x, z) < 0) s = Math.max(s, smooth(0.5, 0.68, fbm(x * 0.18 + sd, z * 0.18, 2)) * 0.8);
    s = Math.max(s, smooth(0.5, 2.5, walkD(x, z)) * smooth(0, 1.5, poolD(x, z)) * (1 - grottoK(x, z)));
    return s * smooth(0.3, 2.2, wetD(x, z));
  };

  const sdf = (x, y, z) => {
    const w = W.at(x, z), h = H.at(x, z);
    if (w > 6) return w;
    if (w < -10 && y < h - 6) return Math.max(w, y - h);
    const X = x + sd * 7.1;
    const big = f3(X * 0.08, y * 0.09, z * 0.08) - 0.5;
    const fl = 1 - Math.abs(n3(X * 0.32 + 9, y * 0.07, z * 0.32) * 2 - 1);
    const sc = Math.abs(n3(X * 0.2 + 4, y * 0.28, z * 0.2) * 2 - 1);
    let disp = (big * 4.2 + (fl - 0.55) * 1.5 + (0.4 - sc) * 1.6) * rough;
    const ly = y / 6 + big * 1.2, f = ly - Math.floor(ly);
    disp += smooth(0.55, 0.8, f) * (1 - smooth(0.85, 1, f)) * 1.1 * smooth(0.35, 0.6, n3(X * 0.1 + 3, ly * 0.5, z * 0.1));
    if (disp > 0) disp *= 0.7;
    let d = smax(w + disp + smooth(h * 0.35, h, y) * 3.5, y - h + big * 3.5 + (fl - 0.5) * 1.2, 4);
    const s = SEAM.at(x, z);
    if (s > 0.01) d += s * 3;
    if (y < 8) {
      const cd = walkD(x, z);
      if (cd < 1.5) d = Math.min(d, Math.max(cd - 0.15, (y - (sideD(x, z) < mainD(x, z) && mainD(x, z) > 2 ? 3.1 : 5)) * 1.6 + Math.min(cd, 0) * 0.6));
    }
    return d;
  };
  const cast = (x, y, z, dx, dz, max = 60) => {
    let t = 0;
    for (let i = 0; i < 90 && t < max; i++) { const d = sdf(x + dx * t, y, z + dz * t); if (d > -0.05) break; t += Math.max(0.15, -d * 0.6); }
    return [x + dx * t, z + dz * t];
  };
  const ceil = (x, z) => { let y = 2; for (let i = 0; i < 70; i++) { const d = sdf(x, y, z); if (d > -0.05) break; y += Math.max(0.2, -d * 0.7); } return y; };
  const occlude = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 1.5); let deep = 0;
    for (let i = 1; i < n; i++) { const t = i / n, w = W.at(ax + (bx - ax) * t, az + (bz - az) * t); if (w > 2 && L * (1 - t) > 2.5) deep = Math.max(deep, w); }
    return 1 - smooth(2, 4.5, deep);
  };
  return { box, top, water, W, H, mainD, sideD, walkD, siteD, poolD, pitD, wetD, runD, gateD, floor, floorRaw, snow, sdf, cast, ceil, occlude, grottoK };
}
