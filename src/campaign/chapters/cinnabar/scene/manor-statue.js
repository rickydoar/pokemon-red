import { smin, smax, ell, cap, sculpt } from '../../../../hd/rooms/civic/sculpt.js';
import { part } from '../../../../hd/rooms/civic/kit.js';
import { QUALITY } from '../../../../hd/shared.js';
import { F, mix, mul, rgb, seg, TAU } from './manor-kit.js';

// Stone guardians whose eyes carry the colour of the doors that stand open.

const H = QUALITY.low ? 0.075 : 0.055;
const M = (x) => Math.abs(x);

// Each figure stands on y = 0 facing +Z, about 1.8 m tall. eyes: [x, y, z, r, tilt]
const FIGS = {
  // horned, armoured guardian in the manner of the old mansion statues
  horn: {
    eyes: [0.19, 1.4, 0.36, 0.075, 0.3],
    sdf(x, y, z) {
      const ax = M(x);
      let d = ell(x, y, z, 0, 0.62, 0, 0.46, 0.5, 0.4);
      d = smin(d, ell(x, y, z, 0, 0.95, 0.02, 0.36, 0.3, 0.32), 0.15);
      d = smin(d, ell(x, y, z, 0, 1.36, 0.08, 0.32, 0.28, 0.32), 0.1);
      d = smin(d, cap(x, y, z, 0, 1.3, 0.2, 0, 1.24, 0.55, 0.22, 0.15), 0.1);
      d = smin(d, cap(x, y, z, 0, 1.34, 0.56, 0, 1.56, 0.7, 0.08, 0.02), 0.04);
      d = smin(d, cap(ax, y, z, 0.2, 1.52, 0, 0.34, 1.86, -0.08, 0.11, 0.025), 0.05);
      d = smin(d, cap(ax, y, z, 0.1, 1.53, 0.3, 0.28, 1.56, 0.2, 0.045, 0.045), 0.03);
      d = smin(d, ell(ax, y, z, 0.3, 0.3, 0.02, 0.22, 0.3, 0.26), 0.1);
      d = smin(d, ell(ax, y, z, 0.3, 0.1, 0.22, 0.18, 0.12, 0.24), 0.06);
      d = smin(d, ell(ax, y, z, 0.4, 0.98, 0, 0.17, 0.17, 0.17), 0.08);
      d = smin(d, cap(ax, y, z, 0.42, 0.95, 0.02, 0.42, 0.72, 0.36, 0.13, 0.11), 0.06);
      d = smin(d, ell(ax, y, z, 0.4, 0.7, 0.42, 0.13, 0.12, 0.13), 0.05);
      d = smin(d, cap(x, y, z, 0, 0.4, -0.3, 0.35, 0.12, -0.62, 0.22, 0.08), 0.1);
      d = smin(d, cap(x, y, z, 0, 1.1, -0.25, 0, 1.25, -0.5, 0.1, 0.02), 0.04);
      d = smin(d, cap(x, y, z, 0, 0.8, -0.35, 0, 0.9, -0.6, 0.1, 0.02), 0.04);
      // belly plates and mouth
      if (z > 0.15 && y > 0.3 && y < 0.95 && ax < 0.28) d += 0.018 * Math.pow(Math.abs(Math.sin(y * 16)), 8);
      d = smax(d, -ell(x, y, z, 0, 1.17, 0.6, 0.16, 0.018, 0.2), 0.02);
      return d;
    },
  },
  // seated hound with a heavy mane
  hound: {
    eyes: [0.15, 1.5, 0.37, 0.07, 0.3],
    sdf(x, y, z) {
      const ax = M(x);
      let d = ell(x, y, z, 0, 0.42, -0.15, 0.36, 0.4, 0.42);
      d = smin(d, cap(x, y, z, 0, 0.5, -0.1, 0, 1.05, 0.1, 0.3, 0.27), 0.15);
      d = smin(d, ell(x, y, z, 0, 1.08, 0.12, 0.44, 0.34, 0.36), 0.1);
      for (let i = 0; i < 5; i++) { const a = (i / 4) * 2.6; d = smin(d, cap(ax, y, z, Math.sin(a) * 0.3, 1.05, 0.1 + Math.cos(a) * 0.25, Math.sin(a) * 0.5, 0.78 - (i % 2) * 0.1, 0.1 + Math.cos(a) * 0.4, 0.14, 0.03), 0.06); }
      d = smin(d, ell(x, y, z, 0, 1.5, 0.14, 0.29, 0.26, 0.28), 0.08);
      d = smin(d, cap(x, y, z, 0, 1.44, 0.3, 0, 1.4, 0.6, 0.15, 0.1), 0.08);
      d = smin(d, cap(x, y, z, 0, 1.68, 0.15, 0, 1.9, -0.2, 0.16, 0.04), 0.06);
      d = smin(d, cap(ax, y, z, 0.18, 1.66, 0.05, 0.3, 1.95, -0.02, 0.1, 0.02), 0.04);
      d = smin(d, cap(ax, y, z, 0.22, 1.45, 0.05, 0.42, 1.35, -0.15, 0.12, 0.03), 0.05);
      d = smin(d, cap(ax, y, z, 0.18, 0.95, 0.22, 0.2, 0.1, 0.32, 0.12, 0.1), 0.06);
      d = smin(d, ell(ax, y, z, 0.2, 0.08, 0.4, 0.13, 0.09, 0.16), 0.04);
      d = smin(d, ell(ax, y, z, 0.2, 0.32, 0.3, 0.15, 0.12, 0.15), 0.05);
      d = smin(d, ell(ax, y, z, 0.32, 0.28, -0.15, 0.16, 0.26, 0.32), 0.08);
      d = smin(d, ell(ax, y, z, 0.36, 0.07, 0.12, 0.12, 0.08, 0.18), 0.04);
      d = smin(d, cap(x, y, z, 0, 0.3, -0.5, 0.3, 0.75, -0.62, 0.14, 0.2), 0.08);
      d = smin(d, cap(x, y, z, 0.3, 0.75, -0.62, 0.45, 1.2, -0.45, 0.2, 0.04), 0.08);
      return d;
    },
  },
  // slender fox with a fan of tails
  fox: {
    eyes: [0.13, 1.42, 0.36, 0.065, 0.45],
    sdf(x, y, z) {
      const ax = M(x);
      let d = ell(x, y, z, 0, 0.38, -0.1, 0.28, 0.36, 0.34);
      d = smin(d, cap(x, y, z, 0, 0.45, -0.05, 0, 1.15, 0.12, 0.24, 0.15), 0.12);
      d = smin(d, cap(x, y, z, 0, 0.95, 0.22, 0, 0.62, 0.3, 0.16, 0.03), 0.06);
      d = smin(d, ell(x, y, z, 0, 1.42, 0.16, 0.24, 0.21, 0.24), 0.08);
      d = smin(d, cap(x, y, z, 0, 1.38, 0.3, 0, 1.33, 0.62, 0.12, 0.05), 0.07);
      d = smin(d, cap(x, y, z, 0, 1.58, 0.2, 0, 1.72, -0.3, 0.13, 0.03), 0.06);
      d = smin(d, cap(ax, y, z, 0.14, 1.55, 0.1, 0.28, 1.95, 0.02, 0.1, 0.02), 0.04);
      d = smin(d, cap(ax, y, z, 0.13, 0.9, 0.18, 0.14, 0.06, 0.3, 0.09, 0.07), 0.05);
      d = smin(d, ell(ax, y, z, 0.26, 0.25, -0.1, 0.13, 0.24, 0.28), 0.07);
      if (z < 0.1) for (let i = -2; i <= 2; i++) {
        const a = i * 0.42, tx = Math.sin(a) * 0.75, ty = 0.5 + Math.cos(a) * 1.0;
        d = smin(d, cap(x, y, z, 0, 0.3, -0.35, tx * 0.8, ty * 0.7, -0.6, 0.08, 0.16), 0.05);
        d = smin(d, cap(x, y, z, tx * 0.8, ty * 0.7, -0.6, tx, ty, -0.5, 0.16, 0.03), 0.05);
      }
      return d;
    },
  },
  // tall psychic figure with a heavy tail
  psy: {
    eyes: [0.12, 1.66, 0.25, 0.06, 0.4],
    sdf(x, y, z) {
      const ax = M(x);
      let d = ell(x, y, z, 0, 0.78, 0, 0.24, 0.24, 0.2);
      d = smin(d, cap(x, y, z, 0, 0.85, 0, 0, 1.2, 0.02, 0.13, 0.15), 0.1);
      d = smin(d, ell(x, y, z, 0, 1.25, 0.03, 0.24, 0.17, 0.17), 0.08);
      d = smin(d, cap(x, y, z, 0, 1.3, 0, 0, 1.55, 0.04, 0.08, 0.08), 0.05);
      d = smin(d, cap(x, y, z, 0, 1.7, -0.15, 0, 1.3, -0.18, 0.06, 0.06), 0.04);
      d = smin(d, ell(x, y, z, 0, 1.68, 0.06, 0.22, 0.21, 0.23), 0.06);
      d = smin(d, ell(x, y, z, 0, 1.58, 0.2, 0.12, 0.09, 0.12), 0.07);
      d = smin(d, cap(ax, y, z, 0.13, 1.82, 0, 0.2, 2.02, -0.06, 0.07, 0.05), 0.04);
      d = smin(d, ell(ax, y, z, 0.27, 1.3, 0, 0.1, 0.1, 0.1), 0.04);
      d = smin(d, cap(ax, y, z, 0.3, 1.27, 0, 0.45, 1.0, 0.08, 0.06, 0.05), 0.04);
      d = smin(d, cap(ax, y, z, 0.45, 1.0, 0.08, 0.42, 1.02, 0.38, 0.05, 0.06), 0.03);
      d = smin(d, ell(ax, y, z, 0.42, 1.03, 0.45, 0.1, 0.08, 0.1), 0.03);
      d = smin(d, ell(ax, y, z, 0.22, 0.62, 0.04, 0.16, 0.26, 0.18), 0.08);
      d = smin(d, cap(ax, y, z, 0.24, 0.45, 0.06, 0.26, 0.08, 0, 0.1, 0.07), 0.05);
      d = smin(d, ell(ax, y, z, 0.27, 0.06, 0.12, 0.1, 0.07, 0.2), 0.04);
      d = smin(d, cap(x, y, z, 0, 0.72, -0.12, 0.1, 0.35, -0.5, 0.1, 0.13), 0.08);
      d = smin(d, cap(x, y, z, 0.1, 0.35, -0.5, 0.5, 0.2, -0.45, 0.13, 0.17), 0.08);
      d = smin(d, cap(x, y, z, 0.5, 0.2, -0.45, 0.68, 0.45, -0.15, 0.17, 0.12), 0.08);
      return d;
    },
  },
  // small floating cat, curled over its tail
  cat: {
    eyes: [0.17, 1.42, 0.3, 0.065, 0.2],
    sdf(x, y, z) {
      const ax = M(x);
      let d = ell(x, y, z, 0, 0.95, 0, 0.22, 0.3, 0.2);
      d = smin(d, ell(x, y, z, 0, 1.42, 0.05, 0.38, 0.31, 0.31), 0.1);
      d = smin(d, cap(ax, y, z, 0.22, 1.6, 0, 0.42, 1.85, -0.02, 0.13, 0.03), 0.05);
      d = smin(d, cap(ax, y, z, 0.18, 1.08, 0.05, 0.36, 0.98, 0.25, 0.07, 0.07), 0.05);
      d = smin(d, ell(ax, y, z, 0.17, 0.72, 0.05, 0.14, 0.17, 0.16), 0.07);
      d = smin(d, cap(ax, y, z, 0.2, 0.62, 0.1, 0.24, 0.4, 0.3, 0.09, 0.1), 0.05);
      d = smin(d, cap(x, y, z, 0, 0.75, -0.15, 0.1, 0.3, -0.35, 0.05, 0.05), 0.05);
      d = smin(d, cap(x, y, z, 0.1, 0.3, -0.35, 0.5, 0.25, -0.2, 0.05, 0.05), 0.03);
      d = smin(d, cap(x, y, z, 0.5, 0.25, -0.2, 0.65, 0.7, 0.05, 0.05, 0.05), 0.03);
      d = smin(d, ell(x, y, z, 0.66, 0.82, 0.08, 0.09, 0.14, 0.09), 0.04);
      d = smin(d, cap(x, y, z, 0, 0, -0.1, 0, 0.75, -0.08, 0.2, 0.1), 0.1);
      return d;
    },
  },
};

function figure(kind, col, moss) {
  return part(`manor-fig-${kind}-${col}`, (K) => {
    const f = FIGS[kind], [ex, ey, ez, er] = f.eyes;
    const sdf = (x, y, z) => smax(f.sdf(x, y, z), -ell(M(x), y, z, ex, ey, ez + er * 0.3, er * 1.35, er * 1.15, er * 1.2), 0.02);
    K.mat(col, 'stone');
    const base = rgb(col), dark = mul(col, 0.55), green = rgb(0x6f8a3c);
    sculpt(K, sdf, [-0.95, -0.05, -0.95], [0.95, 2.15, 0.85], H, (x, y, z, ao, ny) => {
      let c = mix(dark, base, 0.35 + 0.65 * ao);
      if (moss && ny > 0.55) { const n = Math.sin(x * 9 + z * 5) * Math.sin(z * 8 - y * 6); if (n > 0.25) c = mix(c, green, 0.6); }
      K.c = c;
      return 0.7 + 0.35 * ao + 0.08 * Math.min(1, y / 2);
    });
  });
}

/** Where the surface of a figure lies in front of (x, y). */
function front(f, x, y) { let z = 0.9; while (z > -0.2 && f.sdf(x, y, z) > 0) z -= 0.01; return z; }

/** A switch statue on its plinth, facing +Z. */
export function statue(R, kind, o = {}) {
  const K = R.K, col = o.col || 0xb4aca4, base = o.base || 0x8a8288, trim = o.trim || 0xc8a050, lab = !!o.lab;
  const n = 8, top = 0.85;
  K.push(0, 0, 0, Math.PI / 8);
  K.s(mul(base, 0.8), 'stone'); K.lathe(0, 0, 0, [[0.86, 0, 0.7], [0.86, 0.18], [0.8, 0.24], [0.7, 0.24]], n);
  K.s(base, 'stone'); K.lathe(0, 0.24, 0, [[0.66, 0, 0.8], [0.62, 0.42]], n);
  K.lit([0.6, 0.6, 0.6], 1, F.eye); K.lathe(0, 0.42, 0, [[0.655, 0], [0.652, 0.06]], n);
  K.s(mul(base, 1.15), 'stone'); K.lathe(0, 0.64, 0, [[0.62, 0, 0.8], [0.78, 0.1], [0.78, 0.18], [0.73, top - 0.64], [0, top - 0.64]], n);
  K.pop();
  // switch plate
  K.s(trim, 'plain', F.metal); K.box(0, 0.45, 0.62, 0.42, 0.3, 0.06, { b: 0.02 });
  K.lit(0xffffff, 1, F.eye); K.push(0, 0.45, 0.66, 0, Math.PI / 2); K.cyl(0, 0, 0, 0.09, 0.08, 0.04, 12); K.pop();
  // ring inlaid in the floor
  K.lit([0.4, 0.4, 0.4], 1, F.eye);
  for (let i = 0; i < 12; i++) K.lathe(0, 0.025, 0, [[1.32, 0], [1.22, 0]], 3, { a0: (i / 12) * TAU, arc: TAU / 16 });
  K.s(mul(base, 0.6), 'stone'); K.lathe(0, 0.015, 0, [[1.42, 0], [1.12, 0]], 32);

  const f = FIGS[kind], s = o.s || 1.2;
  K.push(0, top, 0, 0, 0, 0, s);
  K.stamp(figure(kind, col, !lab));
  const [ex, ey, , er0, tilt] = f.eyes, er = Math.min(0.1, er0 * 1.4), ez = front(f, ex, ey);
  for (const sd of [-1, 1]) {
    K.push(sd * ex * 1.08, ey + 0.01, ez, sd * 0.5, -0.3, sd * tilt);
    K.s(0x1a1820); K.ball(0, 0, -0.02, er * 1.45, er * 1.15, er * 0.6, seg(10), 6, { ao: 0 });
    K.lit(0xffffff, 1, F.eye); K.ball(0, 0, 0.01, er * 1.2, er * 0.9, er * 0.7, seg(10), 6, { ao: 0 });
    K.pop();
  }
  K.pop();
  const wy = top + ey * s, wz = (ez + 0.12) * s;
  for (const sd of [-1, 1]) R.glow(sd * ex * s, wy, wz, 0xffffff, 0.5, 1.0, 0.05, 1);
  R.glow(0, wy, wz + 0.1, 0xffffff, 1.6, 0.22, 0.05, 1);
  R.glow(0, 0.3, 0, 0xffffff, 2.0, 0.16, 0.05, 1);
  R.fx(3, 8, 0, 0.2, 0, 0xffffff, 0.07, { a: 2.4, b: 1.1, k: 1.8, grp: 1 });
}
