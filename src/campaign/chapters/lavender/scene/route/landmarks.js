import { lerp, smooth, noise } from '../../../../../core.js';
import { QUALITY } from '../../../../../hd/shared.js';
import { ROUTE } from '../../layout/route.js';
import { ARCH } from './plan.js';
import { lin, SAND } from './rock.js';

// Rock stacks in the clearings and the natural arch over the road.

const FORMS = [
  // a broad-shouldered tower with a pine on its crown
  (W, G, x, y, z, r) => {
    const t = G.stack(x - 0.3, y, z, r * 0.72, 8.5, { prof: (u) => 1.1 - 0.35 * u + 0.12 * smooth(0.7, 0.9, u), beds: 5, turf: 0.6, lean: [0.5, -0.3], sides: 10, step: 0.08 });
    G.stack(x + r * 0.45, y, z + r * 0.3, r * 0.45, 4.2, { beds: 3, turf: 0.55 });
    G.stack(x - r * 0.4, y, z + r * 0.4, r * 0.42, 2.4, { beds: 2, turf: 0.6 });
    G.stack(x - r * 0.1, y, z - r * 0.5, r * 0.42, 5.6, { beds: 3, turf: 0.5 });
    W.add('pine', t[0], t[2], 0.6, { y: t[1] - 0.3 });
    return 9;
  },
  // a balanced boulder on a waisted pillar
  (W, G, x, y, z, r) => {
    G.stack(x, y, z, r * 0.85, 2.6, { beds: 2, turf: 0.5, sides: 10, prof: (u) => 1.05 - 0.2 * u });
    const t = G.stack(x, y + 2, z, r * 0.55, 5.2, { prof: (u) => 1.15 - 0.6 * Math.sin(u * 2.4), beds: 4, turf: 0.2, g: y, sides: 9, step: 0.07, sink: 0.5 });
    G.chunk(t[0] + 0.2, t[1] + 1.3, t[2], r * 0.95, 1.9, r * 0.75, { g: t[1] - 2.5, turf: 0.55, ay: 0.6, az: 0.08, tilt: 0.12 });
    G.stack(x + r * 0.55, y, z - r * 0.35, r * 0.36, 4.4, { beds: 3 });
    W.add('autumnbush', x - r * 0.55, z + r * 0.4, 0.8, { y: y + 2.5 });
    return 11;
  },
  // twin leaning needles
  (W, G, x, y, z, r) => {
    G.stack(x - 0.4, y, z, r * 0.62, 9.5, { prof: (u) => 1.15 - 0.7 * u, beds: 5, lean: [0.9, 0.3], turf: 0.3, tilt: 0.25 });
    G.stack(x + r * 0.4, y, z + r * 0.25, r * 0.45, 6, { prof: (u) => 1.1 - 0.6 * u, beds: 3, lean: [0.8, 0.4], turf: 0.3, tilt: 0.25 });
    G.stack(x - r * 0.3, y, z + r * 0.5, r * 0.4, 2.2, { beds: 2, turf: 0.55 });
    return 10;
  },
];

export function buildOutcrops(W) {
  ROUTE.outcrops.forEach(([x, z, r], i) => {
    const G = W.rocks(x, z), y = W.F.height(x, z);
    const h = FORMS[i % FORMS.length](W, G, x, y, z, r);
    for (let k = 0; k < 9; k++) {
      const a = k * 0.7 + W.V() * 0.5, d = r * (0.85 + W.V() * 0.2), s = 0.3 + W.V() * 0.45;
      G.rock(x + Math.cos(a) * d, W.F.height(x + Math.cos(a) * d, z + Math.sin(a) * d), z + Math.sin(a) * d, s);
    }
    for (let k = 0; k < 4; k++) { const a = k * 1.6 + i; W.add(k % 2 ? 'pebbles' : 'autumnbush', x + Math.cos(a) * (r + (k % 2 ? 1.6 : -0.2)), z + Math.sin(a) * (r + (k % 2 ? 1.6 : -0.2)), k % 2 ? 1.3 : 0.7, k % 2 ? { tint: 0xd8c0a8 } : {}); }
    W.A.circ(x, z, r, h);
    W.ctx.take(x, z, r + 0.8);
  });
}

/** Distance from the arch centre to the edge of the floor on side sd. */
function reach(W, sd) {
  let best = 0;
  for (const b of [-2.5, 0, 2.5]) { let a = 4; while (a < 16 && W.walk(...ARCH.at(sd * a, b)) < 0) a += 0.25; best = Math.max(best, a); }
  return best;
}

export function buildArch(W) {
  const { x, z, ry } = ARCH, G = W.rocks(x, z), y0 = W.F.height(x, z);
  const L = reach(W, -1) + 2.2, Rr = reach(W, 1) + 2.2, mid = (Rr - L) / 2, span = (L + Rr) / 2, H = 12.5;
  const gy = (a, b) => W.F.height(...ARCH.at(a, b)) - y0;
  G.frame(x, y0, z, ry);
  const st = G.stone(0, 0), col = lin(SAND[2]);

  // centreline from the left foot over the crown to the right foot, a little lopsided
  const spine = (t) => {
    const a = Math.PI * (1 - t), c = Math.cos(a), s = Math.sin(a);
    const sq = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
    return [mid + sq(c, 0.8) * span + s * 1.2, -2 + Math.pow(Math.max(s, 0), 0.75) * (H + 2) + (t - 0.5) * 1.5 * s];
  };
  const thick = (t) => 2.1 + 2.8 * Math.pow(Math.abs(t - 0.55) * 2, 2.0) + (t < 0.5 ? 0.5 : 0);
  const deep = (t) => 2.8 + 1.8 * Math.pow(Math.abs(t - 0.5) * 2, 1.6);
  const nu = QUALITY.low ? 26 : 44, nv = QUALITY.low ? 10 : 14;
  const rows = [], C = [];
  const facet = Array.from({ length: nv }, () => 0.9 + G.R() * 0.2);
  for (let i = 0; i <= nu; i++) {
    const t = i / nu, [cx, cy] = spine(t), [ax, ay] = spine(Math.max(0, t - 0.01)), [bx, by] = spine(Math.min(1, t + 0.01));
    const l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l, ny = (bx - ax) / l; // outward
    C.push([cx, cy]);
    const th = thick(t), dp = deep(t), row = [];
    // bedding steps along the span
    const bed = Math.floor(t * 13), bk = 0.9 + ((bed * 0.618) % 1) * 0.2;
    for (let j = 0; j < nv; j++) {
      const a = (j / nv) * 6.2832, ca = Math.cos(a), sa = Math.sin(a);
      const u = Math.sign(ca) * Math.pow(Math.abs(ca), 0.7), v = Math.sign(sa) * Math.pow(Math.abs(sa), 0.7);
      const n = (noise(t * 9 + j * 0.7, j * 1.3) - 0.5) * 0.3;
      const k = facet[j] * bk + n;
      // the underside stays smoother and the mass sits outward of the spine
      const off = u * th * (u < 0 ? lerp(1, k, 0.4) : k) + th * 0.35;
      const px = cx + nx * off, py = cy + ny * off, pz = v * dp * k + Math.sin(t * 5) * 0.5;
      row.push([px, py, pz, lerp(0.55, 1, smooth(-0.8, 0.3, u)) * lerp(0.6, 1, smooth(0, 4, py)), u > 0.5 ? 0.5 : u > 0 ? 0.15 : 0, u > 0.3 && u < 0.9 ? 0.6 : 0.1, 0.95 + ((bed * 0.37) % 1) * 0.1]);
    }
    rows.push(row);
  }
  G.sheet(rows, true, col, st.w, (p, j, i) => [p[0] - C[i][0], p[1] - C[i][1], p[2]], 0.6);

  // buttresses rooting each leg into the canyon wall
  for (const [sd, d] of [[-1, L], [1, Rr]]) {
    const a = sd * d;
    G.stack(a + sd * 1.5, gy(a + sd * 1.5, 0) - 0.5, 0, 4.2, 7 + (sd < 0 ? 3 : 0), { beds: 4, turf: 0.5, sx: 1, sz: 1.2, ry: 0, g: 0, sink: 4, col: SAND[0] });
    G.stack(a + sd * 1.2, -0.5, 4, 2.6, 4.5, { beds: 2, turf: 0.55, g: 0, sink: 3 });
    G.stack(a + sd * 1.0, -0.5, -4, 2.8, 5.5, { beds: 3, turf: 0.5, g: 0, sink: 3 });
    G.stack(a + sd * 5, gy(a + sd * 5, 0) - 1, 1, 4.5, 6, { beds: 3, turf: 0.5, sink: 5 });
    for (let k = 0; k < 6; k++) { const b = G.rnd(-6, 6), q = G.rnd(0.3, 0.8), aa = a - sd * G.rnd(2.4, 3.4); G.rock(aa, gy(aa, b), b, q); }
    W.A.circ(...ARCH.at(a + sd * 0.8, 0), 3.4, 12);
    for (const b of [-4, 0, 4]) W.ctx.take(...ARCH.at(a + sd, b), 4);
  }
  // slabs riding the crown
  for (let i = 0; i < 9; i++) {
    const t = 0.14 + i * 0.09, [cx, cy] = spine(t), [ax, ay] = spine(t - 0.01), [bx, by] = spine(t + 0.01), th = thick(t);
    const l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l, ny = (bx - ax) / l, s = 1.6 + G.R() * 0.8;
    G.block(cx + nx * th * 1.15, cy + ny * th * 1.15, G.rnd(-0.6, 0.6), s * 1.4, s * 0.55, deep(t) * G.rnd(0.8, 1.05), { g: 0, aoH: 5, turf: 0.5, ay: 0, az: Math.atan2(by - ay, bx - ax), tilt: 0.1, col: SAND[i % 4] });
    // ledges on both faces
    for (const sd of [-1, 1]) if (G.R() < 0.7) G.block(cx + nx * th * 0.5, cy + ny * th * 0.5, sd * deep(t) * 0.85, s * 1.2, th * 0.45, 0.9, { g: 0, aoH: 5, turf: 0.3, ay: 0, az: Math.atan2(by - ay, bx - ax) * 0.6, tilt: 0.1, col: SAND[(i + 1) % 4] });
  }
  G.xf = null;
  const [px, py] = spine(0.36), [wx, wz] = ARCH.at(px, 0.3);
  W.add('pine', wx, wz, 0.6, { y: y0 + py + thick(0.36) * 1.1 });
  const [qx, qy] = spine(0.6), [vx, vz] = ARCH.at(qx, -0.4);
  W.add('autumnbush', vx, vz, 1.1, { y: y0 + qy + thick(0.6) * 1.15 });
}
