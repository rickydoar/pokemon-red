import { FX, CFX, mul, curve, sag, roundRect, circlePts, parts, c, cp, HP, TAU, seg, V } from './lib.js';
import { anchor, lifeRing, flag, flagPole, signals } from './props.js';
import { SHIP, PIER } from '../../layout/vermilion.js';
import { WY, TY, smooth, lerp, clamp } from '../../look/vermilion-plan.js';

// The S.S. Anne. Local frame: origin at the waterline amidships, bow toward +X, town side toward -Z.

const L = SHIP.len, HB = SHIP.beam / 2, HL = L / 2;
const HULL = 0x22365e, HULL2 = 0x1c2c50, BOOT = 0xc83a2a, WHITE = 0xfbf6ec, CREAM = 0xf3e6cc, RED = 0xdc4428, TEAK = 0xc8986a, GOLD = 0xf2b83c;
const DECK = 8.2; // main deck above the waterline

const enamel = (K, col) => K.mat(col, 'plain', CFX.enamel);

// Half breadth at deck level for t in 0 (stern) .. 1 (bow).
function breadth(t) {
  if (t < 0.2) { const u = 1 - t / 0.2; return HB * Math.sqrt(Math.max(0, 1 - u * u * 0.97)); }
  if (t > 0.66) { const u = (t - 0.66) / 0.34; return HB * Math.max(0, 1 - Math.pow(u, 1.9)) ** 0.85; }
  return HB;
}
const sheer = (t) => DECK + 2.6 * smooth(0.55, 1, t) ** 1.5 + 0.8 * smooth(0.25, 0, t);
/** Point on the hull. v: 0 keel .. 1 deck edge. */
function hullPt(t, y, s, out = 0) {
  const top = sheer(t), k = clamp((y + 3) / (top + 3), 0, 1.2);
  let x = -HL + t * L, w = breadth(t);
  // raked stem and tucked counter stern
  const bow = smooth(0.7, 1, t), stern = smooth(0.22, 0, t);
  x -= bow * (1 - k) * 5.5;
  x += stern * (1 - smooth(0.1, 0.6, k)) * 6;
  w *= 1 - stern * (1 - smooth(0, 0.7, k)) * 0.45;
  w *= 1 - bow * (1 - k) * 0.35;
  // bilge
  w *= 0.82 + 0.18 * smooth(0, 0.3, k);
  w *= 1 - 0.02 * smooth(0.6, 1, k);
  return [x, y, s * Math.max(0, w + out)];
}
const tOf = (x) => (x + HL) / L;

function stations(n) {
  const out = [];
  for (let i = 0; i <= n; i++) { const u = i / n; out.push(u - 0.06 * Math.sin(u * TAU)); }
  return out;
}

function hull(K) {
  const st = stations(seg(56, 36)), n = st.length - 1;
  // [y0, y1, colour, follows sheer]
  const bands = [
    [-3, 1.1, BOOT, 0], [1.1, 1.45, WHITE, 0], [1.45, -1.5, HULL, 2], [-1.5, -1.2, GOLD, 3], [-1.2, -0.95, HULL, 3], [-0.95, 0, WHITE, 3],
  ];
  for (const s of [-1, 1]) for (const [a, b, col, mode] of bands) {
    enamel(K, col);
    const Y = (v, t, top) => (mode === 3 || (mode === 2 && top) ? sheer(t) + v : v);
    K.grid(n, mode === 2 ? 4 : 2, (u, v) => {
      const t = st[Math.round(u * n)], y = lerp(Y(a, t, false), Y(b, t, true), v);
      return [...hullPt(t, y, s), mode === 2 ? 0.9 + v * 0.2 : 1];
    }, { flip: s < 0, su: L, sv: 2 });
  }
  // transom
  for (const [a, b, col, mode] of bands) {
    enamel(K, col);
    const y0 = mode === 3 ? sheer(0) + a : a, y1 = mode >= 2 ? sheer(0) + b : b;
    K.grid(1, 2, (u, v) => { const p = hullPt(0, lerp(y0, y1, v), 1); return [p[0], p[1], p[2] * (1 - 2 * u)]; }, { n: () => [-1, 0, 0] });
  }
  // deck
  K.mat(TEAK, 'planks');
  K.grid(n, 2, (u, v) => { const t = st[Math.round(u * n)], p = hullPt(t, sheer(t), 1); return [p[0], p[1] - 0.05, p[2] * (v * 2 - 1)]; }, { n: () => [0, 1, 0], su: L, sv: HB * 2 });
  // gunwale
  for (const s of [-1, 1]) {
    K.mat(V.wood, 'wood');
    K.tube(st.map((t) => hullPt(t, sheer(t) + 0.05, s, -0.05)), 0.16, 5);
  }
  // rubbing strake
  for (const s of [-1, 1]) { enamel(K, HULL2); K.tube(st.slice(4, n - 4).map((t) => hullPt(t, 4.3, s, 0.02)), 0.1, 4); }
}

/** Frame on the hull side at x, y; local +Z points outward. */
function onHull(K, x, y, s, fn, out = 0.02) {
  const t = tOf(x), p = hullPt(t, y, s, out), q = hullPt(t + 0.01, y, s, out);
  const ang = Math.atan2(-(q[2] - p[2]), q[0] - p[0]);
  K.push(p[0], p[1], p[2], s > 0 ? ang : ang + Math.PI); fn(); K.pop();
}

function port(K, r, lit) {
  parts.glass(K, circlePts(r, 10), 0.03, lit);
  K.mat(GOLD, 'plain', FX.gloss);
  K.push(0, 0, 0, 0, HP); K.lathe(0, 0, 0, [[r * 1.35, 0], [r * 1.25, 0.1], [r, 0.08]], 10); K.pop();
}

/** Row of windows on a wall in the XY plane. */
function windows(K, x0, x1, y, h, w = 1.1, gap = 1.7, lit = 0.2, z = 0.04) {
  const n = Math.max(1, Math.floor((x1 - x0) / gap)), st = (x1 - x0) / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + (i + 0.5) * st;
    parts.glass(K, [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]], z, K.R() < lit);
  }
  enamel(K, CREAM); K.box((x0 + x1) / 2, y - 0.08, z + 0.04, x1 - x0, 0.12, 0.14, { b: 0, skip: 'z' });
}

/** Plan outline of a deckhouse with a rounded front. */
function housePlan(x0, x1, hb, rf = hb * 0.8, ra = 1.5) {
  const pts = [], n = 6;
  for (let i = 0; i <= n; i++) { const a = -HP + (i / n) * HP; pts.push([x1 - rf + Math.cos(a) * rf, -hb + rf + Math.sin(a) * rf]); }
  for (let i = 0; i <= n; i++) { const a = (i / n) * HP; pts.push([x1 - rf + Math.cos(a) * rf, hb - rf + Math.sin(a) * rf]); }
  for (let i = 0; i <= 3; i++) { const a = HP + (i / 3) * HP; pts.push([x0 + ra + Math.cos(a) * ra, hb - ra + Math.sin(a) * ra]); }
  for (let i = 0; i <= 3; i++) { const a = Math.PI + (i / 3) * HP; pts.push([x0 + ra + Math.cos(a) * ra, -hb + ra + Math.sin(a) * ra]); }
  return pts;
}
const grow = (pts, cx, e) => pts.map(([x, z]) => { const dx = x - cx, l = Math.hypot(dx, z) || 1; return [x + (dx / l) * e * 0.6 + Math.sign(dx) * e * 0.5, z + Math.sign(z) * e * Math.min(1, Math.abs(z) / 3)]; });

/** Strip around a plan outline. */
function ribbon(K, pts, y0, y1, e = 0.04, cx = 0) {
  const P = grow(pts, cx, e), n = P.length;
  for (let i = 0; i < n; i++) {
    const a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
    if (l < 1e-3) continue;
    K.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [dz / l, 0, -dx / l]);
  }
}

/** One tier of superstructure. */
function tier(K, x0, x1, hb, y0, h, o = {}) {
  const rf = o.rf ?? Math.min(hb * 0.9, 5), plan = housePlan(x0, x1, hb, rf, o.ra ?? 1.5), cx = (x0 + x1) / 2;
  enamel(K, o.col ?? WHITE); c.slab(K, plan, y0, y0 + h, { b: 0.05, back: false, smooth: 0.8 });
  // overhanging deck above
  const over = o.over ?? 0.5, roof = housePlan(x0 - over, x1 + over, hb + over, rf + over, (o.ra ?? 1.5) + over);
  enamel(K, WHITE); c.slab(K, roof, y0 + h, y0 + h + 0.35, { b: 0.08, smooth: 0.8 });
  K.mat(TEAK, 'planks'); K.face(roof.map(([x, z]) => [x, y0 + h + 0.37, z]), [0, 1, 0]);
  if (o.stripe) { enamel(K, o.stripe); ribbon(K, roof, y0 + h + 0.1, y0 + h + 0.26, 0.03, cx); }
  // glazing around the rounded front
  if (o.front !== false) {
    const fr = plan.slice(0, 14);
    for (let i = 0; i < fr.length - 1; i++) {
      const a = fr[i], b = fr[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz);
      if (l < 0.3) continue;
      const m = Math.max(1, Math.round(l / 1.3));
      for (let k = 0; k < m; k++) {
        const u = (k + 0.5) / m;
        K.push(a[0] + dx * u, 0, a[1] + dz * u, Math.atan2(dz, -dx));
        const w = (l / m) * 0.72, wy = y0 + h * 0.4, wh = h * 0.4;
        parts.glass(K, [[-w / 2, wy], [w / 2, wy], [w / 2, wy + wh], [-w / 2, wy + wh]], 0.05, false);
        K.pop();
      }
    }
  }
  for (const s of [-1, 1]) {
    K.push(0, 0, s * hb, s > 0 ? 0 : Math.PI);
    const a = s > 0 ? x0 + 1.8 : -(x1 - rf - 0.3), b = s > 0 ? x1 - rf - 0.3 : -(x0 + 1.8);
    windows(K, a, b, y0 + h * 0.4, h * 0.4, o.w ?? 1.1, o.gap ?? 1.8, o.lit ?? 0.18);
    if (o.doors) for (let x = a + 4; x < b - 2; x += 11) { K.mat(V.wood, 'wood'); K.box(x, y0 + 1.05, 0.08, 1.1, 2.1, 0.1, { b: 0.02 }); }
    K.pop();
  }
  return { y: y0 + h + 0.37, roof };
}

/** Light railing along a polyline of [x,y,z]. */
function rail(K, pts, h = 1.05, gap = 2.2, col = WHITE) {
  enamel(K, col);
  K.tube(pts.map(([x, y, z]) => [x, y + h, z]), 0.06, 4);
  K.tube(pts.map(([x, y, z]) => [x, y + h * 0.5, z]), 0.035, 3);
  let acc = gap;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    let d = gap - acc;
    while (d <= l) { const t = d / l; K.box(lerp(a[0], b[0], t), lerp(a[1], b[1], t) + h / 2, lerp(a[2], b[2], t), 0.07, h, 0.07, { b: 0, skip: 'yY' }); d += gap; }
    acc = gap - d;
  }
}
const loop = (plan, y) => [...plan, plan[0]].map(([x, z]) => [x, y, z * 0.97]);

function funnel(C, x, y, h, r) {
  const { K } = C, n = seg(28, 16);
  K.push(x, y, 0, 0, 0, 0.13, [1.45, 1, 1]);
  const R = (t) => r * (1 - 0.1 * t);
  const band = (t0, t1, col, e = 0) => { enamel(K, col); K.lathe(0, t0 * h, 0, [[R(t0) + e, 0, 0.88], [R(t1) + e, (t1 - t0) * h, 1.05]], n); };
  band(-0.08, 0.5, RED); band(0.5, 0.56, WHITE); band(0.56, 0.64, RED); band(0.64, 0.7, WHITE); band(0.7, 0.76, RED); band(0.76, 1, HULL2);
  enamel(K, HULL2); K.lathe(0, h - 0.3, 0, [[R(1), 0], [R(1) + 0.15, 0.1], [R(1) + 0.15, 0.4], [R(1) - 0.2, 0.4], [R(1) - 0.25, -0.8, 0.3], [0, -0.8, 0.2]], n);
  enamel(K, mul(RED, 0.8)); K.lathe(0, -0.2, 0, [[r + 0.3, 0], [r + 0.3, 0.6], [r, 0.8]], n);
  K.pop();
  // emblem on both flanks
  const ey = y + h * 0.28, ex = x - h * 0.28 * 0.13;
  for (const s of [-1, 1]) {
    K.push(ex, ey, s * (R(0.28) - 0.12), s > 0 ? 0 : Math.PI);
    enamel(K, WHITE); c.disc(K, 0, 0, 0, 1.25, 0.25, 24, 0.05);
    anchor(K, 0, -0.85, 0.3, 0.8, HULL, CFX.enamel);
    K.pop();
  }
  // steam pipes
  K.mat(GOLD, 'plain', FX.gloss);
  K.rod([x + r * 1.5, y, 0], [x + r * 1.35 - h * 0.13 * 0.9, y + h * 0.9, 0], 0.14, 0.12, 6);
  K.rod([x + r * 1.45 - 0.4, y, 0.6], [x + r * 1.3 - h * 0.13 * 0.8 - 0.4, y + h * 0.8, 0.6], 0.1, 0.1, 6);
  // stays
  K.mat(0x505868);
  for (const s of [-1, 1]) for (const d of [-1, 1]) K.tube([[x - h * 0.09 + d * 1.5, y + h * 0.7, s * r * 0.8], [x + d * 4.5, y, s * 4.2]], 0.03, 3);
  return [x - h * 0.13, y + h, 0];
}

function lifeboat(K, x, y, z, s) {
  const len = 6.4, f = (u, v, e) => { const t = u * 2 - 1, w = 1.05 * Math.pow(Math.max(0, 1 - t * t), 0.55) + 0.02, a = v * HP; return [t * len / 2, 0.5 + t * t * 0.3 - Math.cos(a) * 0.95 * (0.5 + 0.5 * (1 - t * t)), e * Math.sin(a) * w]; };
  K.push(x, y, z);
  for (const e of [-1, 1]) {
    enamel(K, WHITE); K.grid(10, 3, (u, v) => f(u, v * 0.75, e), { flip: e < 0 });
    enamel(K, 0xf0782a); K.grid(10, 1, (u, v) => f(u, 0.75 + v * 0.25, e), { flip: e < 0 });
    K.mat(V.wood, 'wood'); K.tube(Array.from({ length: 11 }, (_, i) => f(i / 10, 1, e)), 0.07, 4);
  }
  K.mat(0xf4e2c0, 'cloth'); K.grid(10, 4, (u, v) => { const p = f(u, 1, 1); return [p[0], p[1] + Math.sin(v * Math.PI) * 0.35 * (p[2]), p[2] * (v * 2 - 1)]; }, { n: () => [0, 1, 0] });
  // davits
  enamel(K, WHITE);
  for (const d of [-1, 1]) {
    const bx = d * 2.6;
    K.tube(curve([[bx, -1.6, -s * 1.5], [bx, 0.6, -s * 1.5], [bx, 1.9, -s * 0.9], [bx, 2.1, 0]], 8), 0.1, 5);
    K.mat(V.rope, 'rope'); K.tube([[bx, 2.1, 0], [bx, 0.7, 0]], 0.03, 3);
    enamel(K, WHITE);
  }
  K.pop();
}

function cowl(K, x, y, z, s = 1, ry = 0) {
  K.push(x, y, z, ry, 0, 0, s);
  enamel(K, WHITE);
  K.tube(curve([[0, -0.2, 0], [0, 1.2, 0], [0.15, 1.8, 0], [0.6, 2.0, 0]], 8), (t) => 0.3 + Math.max(0, t - 0.6) * 1.1, 10);
  enamel(K, RED); K.push(0.62, 2.0, 0, HP); c.disc(K, 0, 0, -0.02, 0.62, 0.04, 12, 0); K.pop();
  K.pop();
}

function mast(C, x, y, top) {
  const { K } = C, rake = 1.2;
  enamel(K, 0xe8c890); K.rod([x, y - 0.5, 0], [x - rake, top, 0], 0.42, 0.14, 10);
  const at = (t) => [x - rake * t, lerp(y, top, t), 0];
  const [cx, cy] = at(0.55);
  enamel(K, WHITE); K.lathe(cx, cy, 0, [[0.3, -0.4], [1.0, 0], [1.0, 1.0], [0.9, 1.0], [0.9, 0.3, 0.6], [0, 0.3, 0.6]], 12);
  enamel(K, RED); K.lathe(cx, cy + 0.6, 0, [[1.03, 0], [1.03, 0.3]], 12);
  const [yx, yy] = at(0.78);
  enamel(K, 0xe8c890); K.rod([yx, yy, -4], [yx, yy, 4], 0.12, 0.12, 6, { bottom: true });
  K.mat(0xfff0c0, 'plain', FX.glow); K.ball(x - rake, top + 0.2, 0, 0.25, 0.25, 0.25, 8, 6);
  K.mat(0x505868);
  for (const s of [-1, 1]) for (const d of [-2.5, 0, 2.5]) K.tube([[cx, cy, s * 0.4], [x + d, y, s * Math.min(6.5, breadth(tOf(x + d)) - 0.6)]], 0.035, 3);
  flag(C, x - rake, top - 0.2, 0, 4.2, 1.6, [RED, WHITE, HULL], { pennant: true });
  return [x - rake * 0.95, top - 1, 0];
}

function nameBoard(C, x, y, s, w, h) {
  onHull(C.K, x, y, s, () => {
    c.sign(C, 'S.S. ANNE', 0, 0, 0, w, h, { bg: '#22365e', fg: '#ffd060', f: 0, style: 'serif', track: 0.08, size: 0.95, shadow: 'rgba(0,0,0,0.5)', px: 200 });
  }, 0.06);
}

export function buildShip(X) {
  const tops = [];
  X.chunk((C, K) => {
    K.push(SHIP.x, WY, SHIP.z);
    hull(K);

    // portholes
    const gx = PIER.x - SHIP.x; // gangway position
    for (const s of [-1, 1]) {
      for (let x = -30; x <= 22; x += 2.6) {
        if (s < 0 && Math.abs(x - gx - 5) < 9) continue;
        if (x > 12 && x < 25) continue;
        onHull(K, x, 5.5, s, () => port(K, 0.34, K.R() < 0.25));
      }
      for (let x = -27; x <= 24; x += 3.4) {
        if (s < 0 && Math.abs(x - gx - 5) < 9) continue;
        onHull(K, x, 3.1, s, () => port(K, 0.28, K.R() < 0.2));
      }
      nameBoard(C, 18.5, 5.6, s, 11, 1.7);
      // bow anchor and gilded scroll
      onHull(K, 31, 6.2, s, () => {
        K.mat(0x10182c); c.disc(K, 0, 1.6, -0.1, 0.6, 0.2, 12, 0);
        anchor(K, 0, -1.6, 0.3, 1.6, 0x3a3e48);
      }, 0.1);
      K.mat(GOLD, 'plain', FX.gloss);
      K.tube(Array.from({ length: 12 }, (_, i) => { const t = 0.86 + i * 0.0125; return hullPt(t, sheer(t) - 1.9 - Math.sin(i / 11 * Math.PI) * 0.9, s, 0.08); }), (t) => 0.06 + t * 0.1, 5);
    }
    // stern name
    K.push(hullPt(0, 5.5, 1)[0] - 0.25, 5.6, 0, -HP);
    enamel(K, HULL); K.box(0, 0, -0.2, 5.4, 1.6, 0.5, { b: 0.05 });
    c.sign(C, 'S.S. ANNE', 0, 0, 0.05, 5, 1.2, { bg: '#22365e', fg: '#ffd060', f: 0, style: 'serif', size: 0.9, px: 128 });
    K.pop();

    // forecastle break and deck rails
    const edge = (t0, t1, s, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = lerp(t0, t1, i / n); return hullPt(t, sheer(t), s, -0.25); });
    for (const s of [-1, 1]) { rail(K, edge(0.005, 0.2, s, 10)); rail(K, edge(0.7, 0.995, s, 14)); }

    // ---- superstructure ----
    const y0 = DECK - 0.1;
    // promenade deck: open colonnade around an inner house
    const A = tier(K, -27, 17, 5.6, y0, 3.0, { over: 1.9, rf: 4.5, doors: true, stripe: RED });
    enamel(K, WHITE);
    for (const s of [-1, 1]) {
      for (let x = -27; x <= 13; x += 2.5) K.box(x, y0 + 1.5, s * 7.3, 0.22, 3.0, 0.22, { b: 0, skip: 'yY' });
      rail(K, [[-27.5, y0 + 0.1, s * 7.4], [13, y0 + 0.1, s * 7.4]], 1.0, 2.5);
      // lifebuoys on the promenade
      for (let x = -23; x <= 12; x += 8.75) { K.push(x + 1.25, y0 + 0.75, s * 7.5, s > 0 ? 0 : Math.PI); lifeRing(K, 0, 0, 0, 0.38); K.pop(); }
    }
    const B = tier(K, -23, 16, 6.2, A.y, 3.0, { over: 0.5, rf: 5, w: 1.5, gap: 2.0, stripe: HULL, lit: 0.25 });
    const Cc = tier(K, -17, 13.5, 4.4, B.y, 2.8, { over: 0.4, rf: 3.5, w: 1.0, gap: 2.2 });
    for (const s of [-1, 1]) {
      rail(K, [[-27.5, A.y, s * 7.3], [13, A.y, s * 7.3]], 1.0, 2.5);
      rail(K, [[-22.5, B.y, s * 6.55], [11.5, B.y, s * 6.55]], 1.0, 2.5);
      for (let i = 0; i < 4; i++) lifeboat(K, -14.5 + i * 7.6, B.y + 1.5, s * 6.3, s);
    }
    rail(K, loop(A.roof.slice(0, 14), A.y).slice(0, -1), 1.0, 2);

    // bridge
    const by = Cc.y;
    const D = tier(K, 8, 14.5, 4.6, by, 2.8, { over: 0.5, rf: 2.2, ra: 0.5, w: 1.2, gap: 1.5, lit: 0, stripe: RED });
    for (const s of [-1, 1]) {
      enamel(K, WHITE); K.box(12.5, by + 0.1, s * 6.2, 2.6, 0.3, 3.6, { b: 0.05 });
      K.box(13.7, by + 0.8, s * 6.2, 0.15, 1.2, 3.6, { b: 0.03 }); K.box(12.5, by + 0.8, s * 7.95, 2.6, 1.2, 0.15, { b: 0.03 });
      K.beam([12.5, by - 1.5, s * 4.3], [12.5, by, s * 7.5], 0.2, 0.2);
      K.mat(s < 0 ? 0xff4030 : 0x40ff70, 'plain', FX.glow); K.ball(12.5, by + 1.6, s * 7.95, 0.22, 0.22, 0.22, 8, 6);
    }
    rail(K, loop(D.roof, D.y), 0.9, 2);
    // radar
    enamel(K, WHITE); K.cyl(11, D.y, 0, 0.3, 0.2, 2.2, 8);
    C.spin(11, D.y + 2.4, 0, [0, 1, 0], 1.6, (S) => { enamel(S, HULL); S.box(0, 0, 0, 0.4, 0.4, 4.2, { b: 0.08 }); enamel(S, RED); S.box(0.22, 0, 0, 0.06, 0.25, 3.8, { b: 0 }); });
    // name boards over the promenade
    for (const s of [-1, 1]) {
      K.push(11.3, D.y + 0.75, s * 5.15, s > 0 ? 0 : Math.PI);
      enamel(K, HULL); K.box(0, 0, -0.08, 5.6, 1.2, 0.14, { b: 0.03 });
      c.sign(C, 'S.S. ANNE', 0, 0, 0, 5.3, 1.0, { bg: '#22365e', fg: '#fff4dc', f: 0, style: 'serif', track: 0.06, size: 0.9, px: 128 });
      K.pop();
    }

    // funnels
    for (const x of [3.5, -5, -13.5]) tops.push(funnel(C, x, Cc.y, 10.5, 2.0));
    for (const x of [6.5, -0.8, -9.3, -16]) for (const s of [-1, 1]) cowl(K, x, Cc.y, s * 3.3, 1.0, 0);
    // skylights aft
    for (const x of [-20.5]) { K.mat(V.wood, 'wood'); K.box(x, B.y + 0.3, 0, 3, 0.6, 5, { b: 0.05 }); K.mat(0x6a90b8, 'plain', CFX.dome); K.box(x, B.y + 0.7, 0, 2.6, 0.3, 4.6, { b: 0.1 }); }

    // aft sun deck: pool and parasols
    enamel(K, WHITE); K.box(-25.6, A.y + 0.2, 0, 3.6, 0.4, 7, { b: 0.1 });
    c.pool(K, [[-27.1, -3.2], [-24.1, -3.2], [-24.1, 3.2], [-27.1, 3.2]], A.y + 0.42);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = -20 + i * 1.6; K.mat(i % 2 ? RED : V.navyLight, 'cloth'); K.box(x, A.y + 0.35, s * 6.8, 1.3, 0.1, 0.6, { b: 0 });
    }
    // stern deckhouse
    tier(K, -35, -30.5, 3, sheer(0.1) - 0.3, 2.4, { rf: 1, ra: 1.5, over: 0.3 });

    // foredeck: hatches, capstans, cranes
    const fy = (x) => sheer(tOf(x));
    K.mat(0x8a6a50, 'planks'); K.box(22.5, fy(22.5) + 0.3, 0, 4.5, 0.9, 5.5, { b: 0.05 });
    K.mat(0x5a7a8a, 'cloth'); K.box(22.5, fy(22.5) + 0.8, 0, 4.7, 0.2, 5.7, { b: 0.08 });
    for (const s of [-1, 1]) {
      K.mat(0x3a4050, 'plain', FX.gloss); K.lathe(34, fy(34) - 0.1, s * 1.4, [[0.6, 0], [0.4, 0.4], [0.4, 0.8], [0.6, 0.9], [0.6, 1.1], [0, 1.15]], 10);
      K.tube([[34, fy(34) + 0.3, s * 1.4], [37.5, fy(37.5) + 0.1, s * 0.8]], 0.12, 5);
      for (const x of [20, 30]) { K.mat(0x3a4050, 'plain', FX.gloss); const z = s * (breadth(tOf(x)) - 1.2); for (const d of [-0.4, 0.4]) K.cyl(x + d, fy(x) - 0.1, z, 0.2, 0.2, 0.7, 8); }
      enamel(K, 0xe8c890); K.rod([27.5, fy(27.5) + 1.5, s * 0.8], [21.5, fy(22) + 6.5, s * 2.5], 0.18, 0.1, 6);
      K.mat(0x505868); K.tube([[21.5, fy(22) + 6.5, s * 2.5], [21.5, fy(22) + 3, s * 2.5]], 0.03, 3);
    }
    enamel(K, WHITE); // breakwater
    for (const s of [-1, 1]) K.beam([31.5, fy(31.5) + 0.5, 0], [29.5, fy(29.5) + 0.5, s * 4.5], 0.15, 1.2);

    // masts and dressing lines
    const m1 = mast(C, 28, fy(28), 36), m2 = mast(C, -29.5, sheer(0.15), 33);
    const bow = [HL - 0.6, sheer(1) + 0.3, 0], stern = [-HL + 0.8, sheer(0) + 0.3, 0];
    signals(C, [bow[0], bow[1] + 3.5, 0], m1, 1.0, 1.1);
    signals(C, m1, m2, 3.2, 1.1);
    signals(C, m2, [stern[0], stern[1] + 4.5, 0], 0.8, 1.1);
    flagPole(C, bow[0], bow[1], 0, 4, 2.4, 1.5, [HULL, GOLD, HULL], { r: 0.1 });
    flagPole(C, stern[0], stern[1], 0, 6.5, 5, 3, [RED, WHITE, RED], { r: 0.13, turn: Math.PI - 0.3 });

    gangway(C, gx);

    // mooring lines to dolphins fore and aft
    K.pop();
    for (const [dx, hx] of [[-46, -36], [54, 34], [-30, -26], [30, 26]]) {
      const z = dx < -40 || dx > 50 ? SHIP.z - 6 : SHIP.z - 13.5;
      dolphin(K, dx, z);
      const p = hullPt(tOf(hx), sheer(tOf(hx)) - 0.5, -1, 0.1);
      K.mat(V.rope, 'rope');
      for (const o of [-1.5, 1.5]) K.tube(sag([SHIP.x + p[0] + o, WY + p[1], SHIP.z + p[2]], [dx, WY + 2.6, z], 1.2, 10), 0.09, 4);
    }
    // fenders
    for (const x of [-20, -10, 20]) { K.mat(0x2a2c34); K.push(SHIP.x + x, WY + 1.6, SHIP.z - HB - 0.3); K.torus(0, 0, 0, 0.8, 0.35, 12, 6); K.pop(); }
  }, { far: 900, name: 'ss-anne' });
  return tops.map(([x, y, z]) => [SHIP.x + x, WY + y, SHIP.z + z]);
}

/** Cluster of mooring piles. */
function dolphin(K, x, z) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, ca = Math.cos(a), sa = Math.sin(a);
    K.mat(K.vary(0x7a5a40, 0.1), 'wood'); K.rod([x + ca * 1.1, WY - 3, z + sa * 1.1], [x + ca * 0.45, WY + 3.2 + (i % 2) * 0.3, z + sa * 0.45], 0.3, 0.26, 7);
  }
  K.mat(0x3a4050, 'plain', FX.gloss); c.hring(K, x, WY + 2.2, z, 0.85, 0.08, 12, 4); c.hring(K, x, WY + 1.2, z, 1.0, 0.08, 12, 4);
  K.mat(V.rope, 'rope'); c.hring(K, x, WY + 2.6, z, 0.85, 0.1, 12, 4);
  enamel(K, WHITE); K.cyl(x, WY + 3, z, 0.3, 0.25, 1.2, 8); enamel(K, RED); K.cyl(x, WY + 3.6, z, 0.3, 0.28, 0.4, 8, { top: false });
}

/**
 * Boarding way: a carpeted bridge from the pier end to a landing against the hull, then a
 * flight of stairs along the hull up to an open shell door.
 */
function gangway(C, gx) {
  const { K } = C, z0 = PIER.z1 - SHIP.z, y0 = TY - WY, hz = -HB; // pier end and hull side
  const ly = y0 + 0.9, lz0 = hz - 2.0, lz1 = hz + 0.1, dy = 4.6, run = 6.5;
  // bridge
  const bz1 = lz0 + 0.2;
  K.mat(TEAK, 'planks'); K.beam([gx, y0 - 0.12, z0 - 0.3], [gx, ly - 0.12, bz1], 3.2, 0.24);
  K.mat(0xb82a2a, 'cloth'); K.beam([gx, y0 + 0.02, z0 - 0.3], [gx, ly + 0.02, bz1], 2.0, 0.04, { b: 0 });
  // landing and stair
  K.mat(TEAK, 'planks'); K.box(gx, ly - 0.15, (lz0 + lz1) / 2, 3.6, 0.3, lz1 - lz0, { b: 0.03 });
  K.mat(0xb82a2a, 'cloth'); K.box(gx, ly + 0.01, (lz0 + lz1) / 2, 3.2, 0.03, 1.7, { b: 0 });
  const sx0 = gx + 1.8, sx1 = sx0 + run, n = 14;
  for (let i = 0; i < n; i++) {
    const t = (i + 1) / n, x = lerp(sx0, sx1, (i + 0.5) / n), y = lerp(ly, dy, t);
    K.mat(TEAK, 'wood'); K.box(x, y - 0.1, hz - 1.0, run / n + 0.02, 0.2, 1.9, { b: 0 });
    K.mat(0xb82a2a, 'cloth'); K.box(x, y + 0.01, hz - 1.0, run / n, 0.03, 1.3, { b: 0 });
  }
  enamel(K, WHITE);
  for (const z of [hz - 2.0, hz - 0.1]) K.beam([sx0, ly - 0.3, z], [sx1, dy - 0.3, z], 0.12, 0.5);
  K.box(gx, ly - 0.3, lz0, 3.7, 0.4, 0.12, { b: 0 });
  // upper landing
  const ux = sx1 + 1.6;
  K.mat(TEAK, 'planks'); K.box(ux, dy - 0.15, hz - 1.0, 3.2, 0.3, 2.1, { b: 0.03 });
  K.mat(0xb82a2a, 'cloth'); K.box(ux, dy + 0.01, hz - 1.0, 3.0, 0.03, 1.9, { b: 0 });
  enamel(K, WHITE);
  for (const [x, y] of [[gx - 1.5, ly], [gx + 1.5, ly], [ux - 1.3, dy], [ux + 1.3, dy]]) K.beam([x, y - 2.2, hz + 0.3], [x, y - 0.3, hz - 1.9], 0.18, 0.18);
  // rails
  const R = (pts) => rail(K, pts, 1.05, 1.3);
  R([[gx - 1.6, y0, z0], [gx - 1.6, ly, bz1], [gx - 1.75, ly, hz]]);
  R([[gx + 1.6, y0, z0], [gx + 1.6, ly, bz1], [sx0, ly, hz - 2.0], [sx1, dy, hz - 2.0], [ux + 1.6, dy, hz - 2.0], [ux + 1.6, dy, hz]]);
  // shell door, lit from inside
  K.push(ux, dy, hz - 0.02, Math.PI);
  enamel(K, WHITE); K.extrude(roundRect(3.0, 3.0, 0.5, 4).map(([a, b]) => [a, b + 1.4]), -0.3, 0.12, { b: 0.05 });
  c.backdrop(K, parts.hole(0, 1.3, 2.3, 2.5), 0.14, 0xffc878);
  K.mat(0xc88a50, 'plain', CFX.room); K.box(0, 0.5, 0.15, 2.3, 0.9, 0.02, { b: 0 });
  K.mat(GOLD, 'plain', FX.gloss); K.box(0, 2.6, 0.18, 2.6, 0.12, 0.1, { b: 0 });
  for (const s of [-1, 1]) { K.mat(0xffc070, 'plain', FX.glow); K.ball(s * 1.85, 2.0, 0.3, 0.18, 0.24, 0.18, 8, 6); }
  // canopy
  K.mat(RED, 'cloth'); K.cells(8, 1, (u, v) => [(u - 0.5) * 3.6, 3.3 - v * 0.5, v * 2.3], (i) => (i % 2 ? WHITE : RED), { two: true });
  K.cells(8, 1, (u, v) => [(u - 0.5) * 3.6, 2.8 - v * 0.3, 2.3], (i) => (i % 2 ? WHITE : RED), { two: true });
  K.pop();
  // welcome arch over the foot of the bridge
  for (const s of [-1, 1]) {
    enamel(K, WHITE); K.cyl(gx + s * 2.1, y0 - 3, z0 + 0.1, 0.22, 0.18, 7.6, 10);
    enamel(K, HULL); K.cyl(gx + s * 2.1, y0 - 0.2, z0 + 0.1, 0.26, 0.25, 1.2, 10);
    K.mat(GOLD, 'plain', FX.gloss); K.ball(gx + s * 2.1, y0 + 4.8, z0 + 0.1, 0.3, 0.3, 0.3, 10, 7);
  }
  K.push(gx, y0 + 4.0, z0 + 0.1, Math.PI);
  enamel(K, HULL); K.extrude([[-2.6, -0.5], [2.6, -0.5], [2.6, 0.5], [0, 1.0], [-2.6, 0.5]], -0.15, 0.15, { b: 0.05 });
  c.sign(C, 'WELCOME ABOARD', 0, 0, 0.15, 4.6, 0.8, { bg: '#22365e', fg: '#ffd060', edge: '#f2b83c', f: 0, style: 'serif', size: 0.8, px: 128 });
  K.pop();
  cp.gull(K, gx - 2.1, y0 + 5.05, z0 + 0.1, 2.5, 1.4);
}
