import { chamferRect, curve } from '../../town/kit.js';
import { QUALITY } from '../../shared.js';
import { M, C } from './mats.js';

export const seg = (n) => Math.max(4, Math.round(n * Math.min(1.2, 0.55 + 0.45 * QUALITY.k)));
export const gold = (K, c = C.gold) => K.mat(c, 'plain', M.gold);
export const lacquer = (K, c = C.red) => K.mat(c, 'plain', M.lacquer);
export const stone = (K, c = C.stone, l = 'stone') => K.mat(c, l, M.matte);

/** Onion-shaped gilded finial standing on y. */
export function finial(K, x, y, z, s = 1, n = 10) {
  gold(K);
  const P = [[0.8, 0], [0.8, 0.25], [0.55, 0.4], [0.95, 0.85], [1.0, 1.25], [0.75, 1.75], [0.3, 2.2], [0.12, 2.6], [0, 3.0]];
  K.lathe(x, y, z, P.map(([r, h]) => [r * s, h * s]), n, { crease: 0.3 });
}

/** Tall tiered spire. */
export function spire(K, x, y, z, h) {
  gold(K);
  const s = h / 4;
  K.lathe(x, y, z, [[0.5, 0], [0.45, 0.3], [0.2, 0.6], [0.12, 3.4], [0, 4]].map(([r, t]) => [r * s, t * s]), 10);
  for (let i = 0; i < 4; i++) { const r = (0.42 - i * 0.07) * s, t = (1.0 + i * 0.5) * s; K.lathe(x, y + t, z, [[0.1 * s, -0.1 * s], [r, -0.04 * s], [r, 0.04 * s], [0.1 * s, 0.1 * s]], 10); }
  K.ball(x, y + 3.2 * s, z, 0.28 * s, 0.34 * s, 0.28 * s, 10, 6, { ao: 0 });
}

/** Faceted golden nugget, the prize of the gauntlet. */
export function nugget(K, x, y, z, s = 1) {
  gold(K);
  const lump = (cx, cy, cz, rx, ry, rz, seed) => {
    const n = 7, rings = [[-0.8, 0.55], [-0.35, 1], [0.3, 0.95], [0.75, 0.5]];
    const pt = (i, j) => {
      const [h, r] = rings[i], jj = j % n, a = ((jj + (i % 2) * 0.5) / n) * Math.PI * 2 + seed;
      const w = r * (0.82 + 0.3 * Math.abs(Math.sin(jj * 12.9 + i * 7.1 + seed * 3)));
      return [cx + Math.cos(a) * w * rx, cy + h * ry, cz + Math.sin(a) * w * rz];
    };
    const tri = (A, B, C) => {
      const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * (A[0] - cx) + ny * (A[1] - cy) + nz * (A[2] - cz) < 0) { nx = -nx; ny = -ny; nz = -nz; }
      K.face([A, B, C], [nx, ny, nz]);
    };
    for (let j = 0; j < n; j++) {
      tri([cx, cy - ry, cz], pt(0, j), pt(0, j + 1));
      tri([cx, cy + ry, cz], pt(3, j), pt(3, j + 1));
      for (let i = 0; i < 3; i++) {
        if (i % 2 === 0) { tri(pt(i, j), pt(i, j + 1), pt(i + 1, j)); tri(pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j)); }
        else { tri(pt(i, j), pt(i + 1, j + 1), pt(i + 1, j)); tri(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1)); }
      }
    }
  };
  lump(x, y, z, 1.0 * s, 0.95 * s, 0.9 * s, 1);
  lump(x + 0.6 * s, y - 0.25 * s, z + 0.25 * s, 0.55 * s, 0.55 * s, 0.5 * s, 2);
  lump(x - 0.6 * s, y - 0.3 * s, z + 0.1 * s, 0.5 * s, 0.5 * s, 0.5 * s, 3);
}

/** Cut gem facing +Z. */
export function gem(K, x, y, z, s = 1) {
  gold(K, 0xffc850);
  K.push(x, y, z, 0, Math.PI / 2, 0, [s * 0.8, s, s]);
  K.lathe(0, 0, 0, [[0, -0.1], [1, 0.1], [0.55, 0.5], [0, 0.5]], 8, { crease: 1.1 });
  K.pop();
}

/** Round paper lantern hanging with its centre at y. */
export function paperLantern(K, x, y, z, s = 1, col = C.glow) {
  K.mat(col, 'plain', M.glow);
  K.ball(x, y, z, 0.3 * s, 0.38 * s, 0.3 * s, 10, 6, { ao: 0.15 });
  K.mat(C.ink, 'plain');
  K.cyl(x, y + 0.32 * s, z, 0.17 * s, 0.15 * s, 0.1 * s, 8, { b: 0 });
  K.cyl(x, y - 0.42 * s, z, 0.15 * s, 0.17 * s, 0.1 * s, 8, { b: 0, bottom: true });
}

/**
 * Swept hip roof with upturned corners. (hw, hd) half extents at the eave; the ridge runs along X.
 */
export function hipRoof(K, x, y, z, hw, hd, h, o = {}) {
  const ridge = o.ridge ?? Math.max(0, hw - hd * 0.9), lift = o.lift ?? h * 0.35, col = o.col ?? C.roof;
  const nu = o.nu ?? seg(10), nv = o.nv ?? 6, top = o.top ?? 0; // top > 0 leaves an opening (skirt roof)
  const prof = (t) => h * (0.25 * t + 0.75 * t * t);
  const rx = ridge + top, rz = top * (hd / hw);
  const P = (side, s, t) => { // s -1..1 across the face, t 0 eave .. 1 ridge
    const ex = hw + (rx - hw) * t, ez = hd + (rz - hd) * t;
    const corner = Math.pow(Math.abs(s), 3) * (1 - t) * (1 - t);
    const yy = y + prof(t) + lift * corner + lift * 0.25 * (1 - t) ** 4;
    const flare = 1 + 0.06 * corner;
    if (side === 0) return [x + s * ex * flare, yy, z + ez * flare];
    if (side === 1) return [x - s * ex * flare, yy, z - ez * flare];
    if (side === 2) return [x + ex * flare, yy, z - s * ez * flare];
    return [x - ex * flare, yy, z + s * ez * flare];
  };
  const th = o.th ?? 0.18;
  for (let f = 0; f < 4; f++) {
    const span = f < 2 ? hw : hd;
    K.mat(col, 'shingle', M.tile);
    K.grid(nu, nv, (u, v) => [...P(f, u * 2 - 1, v), 0.85 + 0.25 * v], { su: span * 2, sv: Math.hypot(hd, h), n: (p, n) => (n[1] < 0 ? n.map((q) => -q) : n) });
    if (!o.simple && !QUALITY.low) {
      // rolled tile ribs running down each slope
      const ribs = Math.max(3, Math.round(span * 2.4));
      K.mat(o.rib ?? C.roofRib, 'plain', M.tile);
      for (let i = 1; i < ribs; i++) {
        const sv = (i / ribs) * 2 - 1, pts = [];
        for (let k = 0; k <= 4; k++) { const p = P(f, sv, (k / 4) * 0.96); pts.push([p[0], p[1] + th * 0.15, p[2]]); }
        K.tube(pts, (t) => th * (0.5 - t * 0.3), 4);
      }
    }
    K.mat(C.redDark, 'wood');
    K.grid(nu, 2, (u, v) => { const p = P(f, u * 2 - 1, v * 0.6); return [p[0], p[1] - th, p[2], 0.7]; }, { n: () => [0, -1, 0] });
    // gilded fascia
    gold(K, o.trim ?? C.gold);
    const edge = []; for (let i = 0; i <= nu; i++) { const p = P(f, (i / nu) * 2 - 1, 0); edge.push([p[0], p[1] - th * 0.5, p[2]]); }
    K.sweep(edge, chamferRect(th * 0.8, th * 1.3, th * 0.2), { cap: false });
  }
  for (const s of [-1, 1]) for (const f of [0, 1]) {
    const pts = []; for (let i = 0; i <= 6; i++) { const p = P(f, s, i / 6); pts.push([p[0], p[1] + 0.05, p[2]]); }
    gold(K, o.trim ?? C.gold); K.tube(pts, (t) => th * (0.85 - t * 0.4), 6);
    const p = P(f, s, 0), ox = p[0] - x, oz = p[2] - z, ol = Math.hypot(ox, oz) || 1, e = th * 3;
    K.tube(curve([[p[0] - (ox / ol) * e * 0.5, p[1], p[2] - (oz / ol) * e * 0.5], [p[0] + (ox / ol) * e * 0.5, p[1] + e * 0.3, p[2] + (oz / ol) * e * 0.5], [p[0] + (ox / ol) * e * 0.8, p[1] + e, p[2] + (oz / ol) * e * 0.8]], 5), (t) => th * (0.9 - t * 0.75), 6);
    if (o.lanterns) { K.mat(C.ink); const q = P(f, s * 0.9, 0.08); K.rod([q[0], q[1] - th, q[2]], [q[0], q[1] - th - 0.5, q[2]], 0.03, 0.03, 4, { top: false }); paperLantern(K, q[0], q[1] - th - 0.85, q[2], 1.1); }
  }
  if (!top && ridge > 0.05) {
    gold(K); K.box(x, y + h + 0.08, z, ridge * 2 + 0.3, 0.35, 0.4, { b: 0.1 });
    for (const s of [-1, 1]) K.tube(curve([[x + s * ridge, y + h, z], [x + s * (ridge + 0.35), y + h + 0.4, z], [x + s * (ridge + 0.2), y + h + 0.9, z]], 6), (t) => 0.2 - t * 0.14, 6);
  }
}

/** Stone garden lantern. */
export function stoneLantern(K, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  stone(K, C.stoneDark); K.lathe(0, -0.3, 0, [[0.55, 0, 0.7], [0.55, 0.45], [0.4, 0.6], [0.22, 0.7]], 6, { crease: 0.5 });
  stone(K); K.lathe(0, 0.4, 0, [[0.2, 0, 0.8], [0.17, 0.5], [0.24, 0.6], [0.17, 0.7], [0.2, 1.0]], 10);
  stone(K, C.ivory); K.lathe(0, 1.4, 0, [[0.2, 0], [0.5, 0.18], [0.5, 0.3], [0, 0.3]], 6);
  K.mat(C.glow, 'plain', M.glow); K.cyl(0, 1.7, 0, 0.26, 0.26, 0.45, 6, { top: false });
  stone(K, C.stoneDark); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; K.box(Math.cos(a) * 0.3, 1.92, Math.sin(a) * 0.3, 0.09, 0.46, 0.09, { b: 0 }); }
  stone(K, C.stone); K.lathe(0, 2.12, 0, [[0, 0.05], [0.7, 0], [0.72, 0.1], [0.4, 0.25], [0.15, 0.5], [0, 0.52]], 6, { crease: 0.5 });
  finial(K, 0, 2.6, 0, 0.13, 8);
  K.pop();
}

/** World-space helper so cloth can be hung from inside a transformed Kit. */
export function hanger(K, cloth) {
  const yaw = () => { const e = K.M.elements; return Math.atan2(e[8], e[10]); };
  return {
    banner(x, y, z, ry, w, h, col, st, amp) { const p = K.world(x, y, z); cloth.banner(p.x, p.y, p.z, yaw() + ry, w, h, col, st, amp); },
    flag(x, y, z, ry, l, h, col, amp) { const p = K.world(x, y, z); cloth.flag(p.x, p.y, p.z, yaw() + ry, l, h, col, amp); },
    pennant(x, y, z, ry, w, col) { const p = K.world(x, y, z); cloth.pennant(p.x, p.y, p.z, yaw() + ry, w, col); },
  };
}

// One colour for each of the five challengers of the gauntlet.
export const BANNERS = [0xc23a32, 0x2f5aa8, 0x2a8a6a, 0x7a4aa8, 0xd8702a];

/** Ceremonial banner pole; the banner hangs toward local +X and faces +Z. */
export function bannerPole(K, H, h, col, st, o = {}) {
  const w = o.w ?? 1.3, len = o.len ?? h * 0.5, side = o.side ?? 1;
  stone(K, C.stoneDark, 'masonry'); K.box(0, 0.1, 0, 0.9, 1.2, 0.9, { b: 0.06, ao: 0.3 });
  stone(K, C.ivory); K.box(0, 0.78, 0, 1.05, 0.18, 1.05, { b: 0.05 });
  lacquer(K); K.cyl(0, 0.85, 0, 0.13, 0.09, h - 0.85, 10, { k0: 0.8 });
  gold(K); for (const t of [1.0, 1.5, h - 0.3]) K.cyl(0, t, 0, 0.16, 0.16, 0.12, 10, { b: 0 });
  finial(K, 0, h, 0, 0.2);
  const y = h - 0.55, cx = side * (w / 2 + 0.2);
  K.rod([0, y, 0], [side * (w + 0.45), y, 0], 0.05, 0.05, 6);
  K.ball(side * (w + 0.48), y, 0, 0.09, 0.09, 0.09, 6, 4);
  H.banner(cx, y - 0.03, 0, 0, w, len, col, st, 0.4);
}

export { curve, chamferRect };
