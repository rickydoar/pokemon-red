import { lerp } from '../../../../core.js';
import { curve, archPts, circlePts } from '../../../town/kit.js';
import { S, K_, PAL, gold, glow, gem, seg, Q, TAU, mix } from './mat.js';

// Architectural vocabulary for the Pokémon League.

export { curve, archPts, circlePts };

// Azimuth convention: a = 0 looks toward +Z, a = PI/2 toward +X.
export const at = (a, r, y = 0) => [Math.sin(a) * r, y, Math.cos(a) * r];
/** Push a frame at azimuth a and radius r whose +Z faces the origin. */
export const place = (K, a, r, y = 0) => K.push(Math.sin(a) * r, y, Math.cos(a) * r, a + Math.PI);
/** Revolve a profile listed from the inner foot up and outward, facing the origin. */
export function revolve(K, prof, a0, a1, n, crease = 0.7) { K.lathe(0, 0, 0, prof.slice().reverse(), n, { a0: Math.PI / 2 - a1, arc: a1 - a0, crease, swap: false }); }
export const yawOf = (K) => { const e = K.M.elements; return Math.atan2(e[8], e[10]); };
export const W = (K, x, y, z) => K.world(x, y, z).toArray();

/** Fluted shaft with entasis. */
function flutes(K, y0, y1, r0, r1, n = 16, depth = 0.07) {
  const per = Q < 0.6 ? 2 : 3, rows = [[0, 0.78, 0], [0.04, 0.9, 1], [0.35, 1, 1], [0.7, 1, 1], [0.96, 0.95, 1], [1, 0.85, 0]];
  const nu = n * per;
  K.grid(nu, rows.length - 1, (u, v) => {
    const [t, k, d] = rows[Math.round(v * (rows.length - 1))];
    const i = Math.round(u * nu) % per, a = u * TAU;
    const g = per === 3 ? (i === 0 ? 0 : 1) : i;
    const r = lerp(r0, r1, t) * (1 + 0.035 * Math.sin(t * Math.PI)) * (1 - depth * g * d);
    return [Math.cos(a) * r, lerp(y0, y1, t), -Math.sin(a) * r, k * (1 - 0.2 * g * d)];
  }, { su: r0 * 6, sv: y1 - y0 });
}

/** Leaf-shaped blade from the origin along +Y, curling toward +Z. */
function leaf(K, len, w, curl = 0.3, n = 4) {
  K.grid(2, n, (u, v) => {
    const x = (u - 0.5) * 2, wd = w * Math.sin(Math.min(1, v * 0.9 + 0.1) * Math.PI) * (1 - v * 0.3);
    return [x * wd, v * len, curl * len * v * v + (1 - Math.abs(x)) * w * 0.35, 0.7 + 0.35 * v];
  }, { two: true });
}

/** Grand Corinthian-style marble column with gilded capital. */
export function column(K, x, y, z, r, h, o = {}) {
  const col = o.col || PAL.marble, trim = o.trim || PAL.marbleWarm, base = o.base || PAL.lapis;
  const sg = seg(20, 12);
  K.push(x, y, z, o.ry || 0);
  const ph = o.plinth ?? r * 1.1;
  if (ph > 0) {
    S(K, base); K.box(0, ph / 2, 0, r * 2.9, ph, r * 2.9, { b: r * 0.08, ao: 0.3, skip: 'y' });
    S(K, trim); K.box(0, ph, 0, r * 3.1, r * 0.22, r * 3.1, { b: r * 0.06 });
    gold(K); K.box(0, ph * 0.72, 0, r * 2.96, r * 0.1, r * 2.96, { b: 0, skip: 'yY' });
  }
  S(K, trim);
  K.lathe(0, ph, 0, [[r * 1.42, 0, 0.8], [r * 1.45, r * 0.14], [r * 1.36, r * 0.28], [r * 1.18, r * 0.34, 0.75], [r * 1.16, r * 0.44, 0.8], [r * 1.24, r * 0.52], [r * 1.16, r * 0.64], [r * 1.0, r * 0.7]], sg);
  const y0 = ph + r * 0.68, capH = r * 1.7, y1 = h - capH;
  S(K, col);
  if (o.plain) K.lathe(0, 0, 0, [[r, y0, 0.8], [r * 1.02, lerp(y0, y1, 0.3)], [r * 0.86, y1]], sg);
  else flutes(K, y0, y1, r, r * 0.86, o.n || (Q < 0.6 ? 12 : 16));
  gold(K);
  K.lathe(0, y0, 0, [[r, 0], [r * 1.07, r * 0.05], [r * 1.07, r * 0.16], [r, r * 0.2]], sg);
  K.lathe(0, y1 - r * 0.1, 0, [[r * 0.86, 0], [r * 0.98, r * 0.06], [r * 0.98, r * 0.2], [r * 0.86, r * 0.26]], sg);
  for (const t of o.bands || []) {
    const yy = lerp(y0, y1, t), rr = lerp(r, r * 0.86, t) * 1.03;
    K.lathe(0, yy, 0, [[rr * 0.97, -r * 0.16], [rr * 1.08, -r * 0.1], [rr * 1.08, r * 0.1], [rr * 0.97, r * 0.16]], sg);
  }
  // capital
  S(K, trim); K.lathe(0, y1, 0, [[r * 0.86, 0, 0.75], [r * 0.92, capH * 0.4, 0.85], [r * 1.25, capH * 0.78], [r * 1.3, capH * 0.8]], sg);
  if (!o.plain && Q >= 0.6) {
    gold(K);
    const nl = 8;
    for (let i = 0; i < nl; i++) {
      K.push(0, y1 + r * 0.1, 0, (i / nl) * TAU); K.push(0, 0, r * 0.88);
      leaf(K, capH * (i % 2 ? 0.5 : 0.72), r * 0.3, 0.32, 3); K.pop(); K.pop();
    }
    for (let i = 0; i < 4; i++) {
      K.push(0, y1 + capH * 0.66, 0, (i / 4) * TAU + Math.PI / 4);
      K.push(0, 0, r * 1.3, Math.PI / 2); K.torus(0, 0, 0, r * 0.17, r * 0.08, 8, 4); K.pop(); K.pop();
    }
  } else { gold(K); K.lathe(0, y1, 0, [[r * 0.95, capH * 0.3], [r * 1.28, capH * 0.75]], sg); }
  S(K, trim); K.box(0, h - capH * 0.11, 0, r * 2.9, capH * 0.22, r * 2.9, { b: r * 0.06 });
  K.pop();
}

/** Ceremonial brazier. Returns the flame anchor in world space. */
export function brazier(K, x, y, z, s = 1, h = 1.4, o = {}) {
  const sg = seg(16, 10);
  K.push(x, y, z, o.ry || 0, 0, 0, s);
  if (h > 0.6) {
    S(K, o.base || PAL.lapis); K.lathe(0, 0, 0, [[0.62, 0, 0.7], [0.62, 0.18], [0.52, 0.26], [0.4, 0.28]], 8, { crease: 0.9, a0: 0.39 });
    S(K, o.col || PAL.marble); K.lathe(0, 0, 0, [[0.38, 0.26, 0.8], [0.3, 0.4], [0.2, h * 0.6], [0.24, h * 0.85], [0.36, h]], sg);
    gold(K); K.lathe(0, h * 0.6, 0, [[0.2, -0.08], [0.28, 0], [0.2, 0.08]], sg);
    K.lathe(0, 0.26, 0, [[0.42, 0], [0.42, 0.06], [0.36, 0.1]], sg);
  } else { gold(K); K.lathe(0, 0, 0, [[0.45, 0], [0.3, h * 0.5], [0.3, h]], sg); }
  S(K, o.bowl || 0x4a3a6a, K_.metal);
  K.lathe(0, h, 0, [[0.2, -0.02, 0.7], [0.45, 0.05], [0.68, 0.2], [0.78, 0.4], [0.7, 0.42], [0.58, 0.28, 0.6]], sg);
  gold(K); K.lathe(0, h, 0, [[0.72, 0.3], [0.83, 0.36], [0.83, 0.45], [0.74, 0.46]], sg);
  for (let i = 0; i < 6; i++) {
    K.push(0, h, 0, (i / 6) * TAU);
    K.tube([[0, 0.0, 0.3], [0, 0.1, 0.62], [0, 0.36, 0.86], [0, 0.62, 0.86], [0, 0.78, 0.76]], (t) => 0.06 - t * 0.045, 4);
    K.pop();
  }
  S(K, o.coal || 0xff7a20, K_.coal); K.lathe(0, h, 0, [[0.66, 0.32], [0.4, 0.46], [0, 0.5]], sg);
  const w = K.world(0, h + 0.4, 0);
  K.pop();
  return { x: w.x, y: w.y, z: w.z, s: s * 1.05, tall: o.tall ?? 1.15 };
}

/** Pedestal for a statue. Returns its top height. */
export function pedestal(K, x, y, z, r, h, o = {}) {
  K.push(x, y, z, o.ry || 0);
  const n = o.n || 8, op = { a0: Math.PI / n, crease: 0.95 };
  S(K, o.base || PAL.lapis); K.lathe(0, 0, 0, [[r * 1.18, 0, 0.7], [r * 1.18, h * 0.16], [r * 1.08, h * 0.22], [r, h * 0.24]], n, op);
  S(K, o.col || PAL.marble); K.lathe(0, 0, 0, [[r, h * 0.22, 0.8], [r * 0.96, h * 0.8]], n, op);
  gold(K); K.lathe(0, 0, 0, [[r * 1.0, h * 0.26], [r * 1.03, h * 0.28], [r * 1.03, h * 0.32], [r * 0.99, h * 0.34]], n, op);
  K.lathe(0, 0, 0, [[r * 0.96, h * 0.72], [r * 1.0, h * 0.74], [r * 1.0, h * 0.78], [r * 0.96, h * 0.8]], n, op);
  S(K, o.trim || PAL.marbleWarm); K.lathe(0, 0, 0, [[r * 0.96, h * 0.8, 0.8], [r * 1.14, h * 0.88], [r * 1.14, h * 0.97], [r * 1.08, h], [0, h]], n, op);
  if (o.plaque !== false) {
    const f = r * 0.98 * Math.cos(Math.PI / n);
    K.push(0, h * 0.53, f);
    S(K, PAL.indigoDeep); K.extrude(circlePts(Math.min(h * 0.17, r * 0.3), 16), -0.05, 0.04, { b: 0, back: false });
    gold(K); K.torus(0, 0, 0.05, Math.min(h * 0.17, r * 0.3), r * 0.025, 16, 4);
    star(K, 0, 0, 0.04, Math.min(h * 0.12, r * 0.22));
    K.pop();
  }
  K.pop();
  return y + h;
}

/** Faceted four-point star in XY facing +Z. */
export function star(K, x, y, z, r, n = 4, inner = 0.32, d = r * 0.25) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + (i / (n * 2)) * TAU, rr = i % 2 ? r * inner : r; pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const ux = b[0] - a[0], uy = b[1] - a[1];
    const nx = uy * d, ny = -ux * d, nz = a[0] * uy - a[1] * ux;
    K.face([[x + a[0], y + a[1], z], [x + b[0], y + b[1], z], [x, y, z + d]], [nx, ny, Math.abs(nz) + 1e-6], i % 2 ? 0.85 : 1.1);
  }
}

/** Gilded Poké Ball medallion in XY facing +Z. */
export function ballCrest(K, r, { top = 0x6a50f0, bottom = PAL.ivory, d = r * 0.3 } = {}) {
  const sg = seg(28, 16);
  K.push(0, 0, 0, 0, Math.PI / 2);
  gold(K); K.lathe(0, 0, 0, [[r * 1.12, -d * 0.5], [r * 1.16, 0], [r * 1.08, d * 0.4], [r * 0.98, d * 0.3]], sg);
  S(K, PAL.night, K_.plain); K.lathe(0, 0, 0, [[r, d * 0.2], [r * 0.7, d * 0.5], [0, d * 0.62]], sg);
  K.pop();
  // two domed halves
  for (const [sgn, c, kind] of [[1, top, K_.gem], [-1, bottom, K_.marble]]) {
    S(K, c, kind);
    K.grid(seg(14, 8), 5, (u, v) => {
      const a = u * Math.PI, t = v * 1.5;
      const rr = r * 0.97 * Math.cos(t);
      return [Math.cos(a) * rr, sgn * (r * 0.09 + Math.sin(a) * rr * 0.91), d * 0.25 + Math.sin(t) * d * 0.8 + 0.02 * r];
    }, { n: (p) => [p[0] / r, p[1] / r, 0.8] });
  }
  K.push(0, 0, d * 0.8, 0, Math.PI / 2);
  S(K, PAL.night, K_.plain); K.cyl(0, -d * 0.3, 0, r * 0.36, r * 0.36, d * 0.4, 20);
  gold(K); K.lathe(0, d * 0.05, 0, [[r * 0.3, 0], [r * 0.3, d * 0.15], [r * 0.22, d * 0.2]], 20);
  glow(K, 0xfff0c8, 0.8); K.lathe(0, d * 0.1, 0, [[r * 0.2, 0], [r * 0.14, d * 0.2], [0, d * 0.26]], 16);
  K.pop();
}

/** One stylized feather in XY from a to b. */
export function feather(K, a, b, w, z, d, bend = 0) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L;
  const n = 6, L1 = [], L2 = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, off = Math.sin(t * Math.PI) * bend * L;
    const cx = a[0] + dx * t + nx * off, cy = a[1] + dy * t + ny * off;
    const ww = w * (t < 0.6 ? lerp(0.55, 1, t / 0.6) : Math.sqrt(Math.max(0, 1 - ((t - 0.6) / 0.4) ** 2)) * 0.98 + 0.02);
    L1.push([cx + nx * ww, cy + ny * ww]); L2.push([cx - nx * ww, cy - ny * ww]);
  }
  K.extrude([...L1, ...L2.reverse().slice(1)], z, z + d, { b: Math.min(d * 0.4, w * 0.3), back: false });
}

/** The League crest: winged ball under a crown, about 2*s wide. */
export function crest(K, s, o = {}) {
  const r = s * 0.27, gc = o.gem || 0x6a50f0;
  for (const sd of [-1, 1]) {
    const spine = (t) => [sd * lerp(r * 0.7, s * 0.62, t), lerp(0, s * 0.36, Math.sin(t * 1.6))];
    for (let i = 0; i < 6; i++) {
      const t = i / 5, a = spine(1 - t * 0.85), an = lerp(0.62, -0.75, t), L = s * lerp(0.55, 0.36, t);
      const b = [a[0] + sd * Math.cos(an) * L, a[1] + Math.sin(an) * L];
      if (i % 2) S(K, o.feather || PAL.ivory); else gold(K);
      feather(K, a, b, s * 0.075, -r * 0.5 + i * r * 0.06, r * 0.14, sd * 0.07);
    }
    for (let i = 0; i < 5; i++) {
      const t = i / 4, a = spine(0.95 - t * 0.85), an = lerp(0.3, -0.9, t), L = s * 0.24;
      S(K, o.feather2 || o.feather || PAL.ivory);
      feather(K, a, [a[0] + sd * Math.cos(an) * L, a[1] + Math.sin(an) * L], s * 0.06, -r * 0.12 + i * r * 0.03, r * 0.12, sd * 0.05);
    }
    gold(K);
    K.tube(Array.from({ length: 9 }, (_, i) => [...spine(i / 8), r * 0.12]), (t) => s * (0.045 - t * 0.025), 6);
    K.ball(...spine(1), r * 0.12, s * 0.035, s * 0.035, s * 0.035, 8, 6);
  }
  gold(K);
  const cy = r * 1.22, cw = r * 0.7;
  K.extrude([[-cw, cy], [cw, cy], [cw * 1.15, cy + r * 0.8], [cw * 0.5, cy + r * 0.42], [0, cy + r * 1.05], [-cw * 0.5, cy + r * 0.42], [-cw * 1.15, cy + r * 0.8]], -r * 0.1, r * 0.14, { b: r * 0.04 });
  for (const [x, y] of [[-1.15, 0.8], [0, 1.05], [1.15, 0.8]]) K.ball(x * cw, cy + y * r, 0, r * 0.1, r * 0.1, r * 0.1, 8, 6);
  gem(K, o.gem2 || gc); K.ball(0, cy + r * 0.25, r * 0.16, r * 0.13, r * 0.15, r * 0.08, 8, 6);
  gold(K); star(K, 0, -r * 1.6, 0, r * 0.55, 4, 0.3);
  ballCrest(K, r, { top: gc });
}

/** Radiating sunburst behind a crest. */
export function sunburst(K, r0, r1, n = 16, d = 0.15) {
  for (let i = 0; i < n; i++) {
    const L = i % 2 ? lerp(r0, r1, 0.65) : r1, w = (TAU * r0) / n * 0.4;
    K.push(0, 0, 0, 0, 0, (i / n) * TAU);
    gold(K, i % 2 ? PAL.goldDeep : PAL.gold);
    K.face([[r0, -w, 0], [L, 0, 0], [r0, 0, d]], [0.1, -0.6, 1], 0.85);
    K.face([[r0, w, 0], [L, 0, 0], [r0, 0, d]], [0.1, 0.6, 1], 1.1);
    K.pop();
  }
}

/** Smooth moulded arch ring in XY. */
export function archBand(K, x, y, z, r, th, depth, n = 20, a0 = 0, a1 = Math.PI) {
  const path = []; for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); path.push([x + Math.cos(a) * (r + th / 2), y + Math.sin(a) * (r + th / 2), z]); }
  const h = th / 2, d = depth / 2, c = Math.min(h, d) * 0.3;
  // s runs along the radial direction when up is +Z
  K.sweep(path, [[-h + c, -d, 0.8], [h - c, -d, 0.8], [h, -d + c], [h, d - c], [h - c, d], [-h + c, d], [-h, d - c], [-h, -d + c]], { up: [0, 0, 1] });
}

/** Wall slab in XY with a round-headed opening. */
export function archWall(K, w, h, ow, oh, z0, z1, b = 0.05, n = 16) {
  const r = ow / 2, pts = [[-w / 2, 0], [-r, 0]];
  for (let i = 0; i <= n; i++) { const a = Math.PI - (i / n) * Math.PI; pts.push([Math.cos(a) * r, oh - r + Math.sin(a) * r]); }
  pts.push([r, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]);
  K.extrude(pts, z0, z1, { b });
}

/** Frame around an arched opening. */
export function archFrame(K, ow, oh, th, depth, z = 0) {
  const r = ow / 2, sy = oh - r;
  archBand(K, 0, sy, z, r, th, depth, seg(20, 12));
  for (const s of [-1, 1]) K.box(s * (r + th / 2), sy / 2, z, th, sy, depth, { b: th * 0.12, skip: 'yY', ao: 0.2 });
}

/** Flight of steps rising toward -Z from z=0. */
export function stairs(K, w, n, rise, run, depth, { col = PAL.marble, carpet = PAL.indigo, cw = w * 0.3 } = {}) {
  for (let i = 0; i < n; i++) {
    const h = rise * (i + 1), f = -i * run, d = depth + f, ww = w - i * 0.3;
    S(K, i % 2 ? col : mix(col, PAL.marbleCool, 0.25)); K.box(0, h / 2, f - d / 2, ww, h, d, { b: 0.05, skip: 'yz' });
    if (cw > 0) {
      S(K, carpet, K_.plain); K.box(0, h / 2 + 0.015, f - d / 2 + 0.02, cw, h + 0.01, d, { b: 0, skip: 'yz' });
      gold(K); for (const s of [-1, 1]) K.box(s * (cw / 2 - 0.25), h / 2 + 0.025, f - d / 2 + 0.03, 0.16, h + 0.01, d, { b: 0, skip: 'yz' });
    }
  }
  return n * rise;
}

/** Balustrade between two points on the ground plane. */
export function balustrade(K, a, b, h = 1.1, col = PAL.marble) {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(2, Math.round(L / (Q < 0.6 ? 1.2 : 0.7)));
  S(K, col);
  K.beam([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.4, 0.18, { b: 0.04 });
  K.beam([a[0], a[1] + 0.1, a[2]], [b[0], b[1] + 0.1, b[2]], 0.4, 0.2, { b: 0 });
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    K.lathe(lerp(a[0], b[0], t), lerp(a[1], b[1], t) + 0.2, lerp(a[2], b[2], t), [[0.1, 0, 0.7], [0.15, h * 0.25], [0.07, h * 0.55], [0.11, h - 0.28]], 6);
  }
}

/** Finial spire. */
export function spire(K, x, y, z, r, h) {
  gold(K);
  K.lathe(x, y, z, [[r, 0], [r * 0.6, h * 0.12], [r * 0.9, h * 0.22], [r * 0.5, h * 0.32], [r * 0.25, h * 0.4], [0, h]], 8);
}

/** Faceted floating crystal. */
export function crystal(K, x, y, z, r, h, col) {
  gem(K, col);
  K.lathe(x, y, z, [[0, -h * 0.5, 0.6], [r, 0, 1], [0, h * 0.6, 1.3]], 6, { crease: 1.1 });
}

