import { K, lerp, ss, TAU, add, mad, norm, mix3, prof1, tint, col, mixc, spline } from './geo.js';
import { B } from './rig.js';
import { HC, makeHeadShape } from './head.js';
import { scalp, out, SC, SR } from './hair.js';

const PI = Math.PI;
const C = (x, y, z) => [x, HC[1] + y, HC[2] + z];
const both = (f) => { f(1); f(-1); };
const lowM = prof1([[0, 0.42], [0.7, 0.3], [1.05, -0.05], [1.25, -0.35], [1.4, -0.1], [1.75, -0.12], [2.1, -0.55], [2.6, -0.78], [3.15, -0.82]]);
const lowF = prof1([[0, 0.45], [0.7, 0.3], [1.1, -0.2], [1.5, -0.45], [2.2, -0.8], [3.15, -0.9]]);
const lowHigh = prof1([[0, 0.46], [0.5, 0.46], [0.9, 0.28], [1.15, -0.3], [1.4, -0.1], [1.75, -0.2], [2.1, -0.7], [2.6, -0.95], [3.15, -1.0]]);

// Hair styles for the wider cast. Returns false when `st` is not one of them.
export function buildStyle(b, L, H, st, capped) {
  const fn = L.heroHair || STYLES[st];
  if (!fn) return false;
  const R = H.R, j = (a) => (R() - 0.5) * 2 * a, lo = b.q < 0.8;
  const tie = L.tie ?? 0x3060c0;
  const S = {
    b, L, H, R, j, lo, capped, tie,
    // Layered locks over the sides and back.
    back({ n = 11, a0 = 1.3, el = 1.15, end = -0.95, r = 1.1, w = 0.052, th = 0.03, lift = 0.12, sharp = 1, sweep = 0, shade = 0.95, layer = true, sway = 0.5 } = {}) {
      if (lo) { n = Math.round(n * 0.8); w *= 1.15; }
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), az = lerp(a0, TAU - a0, t);
        const e2 = lerp(-0.35, end, ss(0, 0.35, Math.min(t, 1 - t))) + j(0.06);
        H.flow(az, capped ? 0.2 : el, az + sweep + j(0.06), e2, r, w, th, { lift, sharp, sway, shade: shade * (0.94 + 0.08 * R()) });
      }
      if (layer && !capped) {
        const m = n - 2;
        for (let i = 0; i < m; i++) {
          const az = lerp(a0 - 0.05, TAU - a0 + 0.05, (i + 0.5) / m);
          H.flow(az, 1.4, az + sweep * 1.3 + 0.08, -0.05 + j(0.12), r + 0.1, w * 1.05, th, { lift: lift + 0.05, sharp, sway: sway * 1.1, shade: 1.02 + 0.08 * R() });
        }
      }
    },
    burns(len = -0.55, w = 0.03) { both((s) => H.flow(s * 1.14, 0.35, s * 1.1, len, 1.03, w, 0.02, { lift: 0.08, sharp: 1.2 })); },
    // Fringe. list of [root az, tip az, tip el, width]
    bangs(list, o = {}) {
      for (const [a, a2, e2, w] of list) H.flow(a, capped ? 0.6 : (o.el ?? 1.15), a2, e2, capped ? Math.min(o.r ?? 1.12, 1.07) : (o.r ?? 1.12), w, o.th ?? 0.023, { lift: capped ? 0.08 : (o.lift ?? 0.15), sharp: o.sharp ?? 1.05, bone: B.hairF, sway: 0.5, shade: 1 + j(0.05), ...o });
    },
    fringe({ n = 7, span = 0.9, e = 0.02, drift = 0.1, w = 0.042, vary = 0.06, ...o } = {}) {
      const list = [];
      for (let i = 0; i < n; i++) { const a = lerp(-span, span, i / (n - 1)); list.push([a * 0.5 + (o.from ?? 0), a + drift, e - 0.2 * a * a + j(vary), w * (0.9 + 0.2 * R())]); }
      S.bangs(list, o);
    },
    // A sculpted lock from the scalp to a point relative to the head centre.
    lock(az, el, tip, w, th, o = {}) {
      const p0 = scalp(az, el, o.r0 ?? 0.88), p3 = C(...tip), n = out(p0), bend = o.bend ?? [0, 0.03, 0];
      H.clump(p0, mad(mad(p0, n, o.push ?? 0.06), bend, 0.6), mad(mix3(p0, p3, 0.68), bend, 1), p3, w, th, { sharp: 1.4, full: 0.3, up: o.up ?? norm(add(n, [0, 0.2, 0.5])), bone: B.hairT, nb: 0.35, ...o });
    },
    // A lock combed from the forehead (angle a0) over the crown (a1 ~ 1.57) to the back (a1 ~ 3).
    // x is the sideways offset, drift carries it across, r0/r1/r2 set the volume.
    sweep(x, a0, a1, drift, r0, r1, r2, w, th, o = {}) {
      const path = (t) => {
        const a = lerp(a0, a1, t), lx = x + drift * t, c = Math.sqrt(Math.max(0.1, 1 - Math.min(0.95, Math.abs(lx)) ** 2));
        const r = t < 0.3 ? lerp(r0, r1, ss(0, 0.3, t)) : lerp(r1, r2, ss(0.3, 1, t));
        return [SC[0] + lx * SR[0] * r, SC[1] + Math.sin(a) * c * SR[1] * r, SC[2] + Math.cos(a) * c * (Math.cos(a) > 0 ? 0.162 : SR[2]) * r];
      };
      H.clump(path(0), path(0), path(0), path(1), w, th, { path, nv: lo ? 9 : 12, ...o });
    },
    // Locks framing the face.
    frame(endY = 1.28, o = {}) {
      both((s) => {
        const bone = s > 0 ? B.hairL : B.hairR, z = o.z ?? 0.07, x = o.x ?? 0.118;
        H.clump(scalp(s * 0.8, capped ? 0.4 : 0.9, 0.95), scalp(s * 1.15, capped ? 0.0 : 0.35, capped ? 1.12 : 1.28), [s * 0.155, lerp(1.4, endY, 0.4), z], [s * x, endY, z + (o.dz ?? 0)], o.w ?? 0.034, 0.022, { sharp: o.sharp ?? 1, full: 0.35, nv: 10, bone });
        if (o.two) H.clump(scalp(s * 1.0, capped ? 0.4 : 0.9, 0.95), scalp(s * 1.35, capped ? 0.0 : 0.35, capped ? 1.12 : 1.3), [s * 0.165, lerp(1.4, endY, 0.5), z - 0.04], [s * (x + 0.03), endY + 0.03, z - 0.04], 0.03, 0.02, { sharp: 1, full: 0.35, nv: 10, bone, shade: 0.92 });
      });
    },
    // Hanging curtain of hair.
    curtain(endY, o = {}) {
      const n = o.n ?? (lo ? 11 : 14), rad = o.rad ?? 0.14, long = endY < 1.22, flare = o.flare ?? 0.185;
      const wfn = (v) => { const f = ss(0.35, 1, v); return [[B.head, 1 - f], [B.hairX, f * 0.75], [long ? B.chest : B.hairB, f * 0.25]]; };
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), az = lerp(o.a0 ?? 1.15, TAU - (o.a0 ?? 1.15), t), sx = Math.sin(az), cz = Math.cos(az);
        const ey = endY + (o.rise ?? 0.03) * Math.abs(t - 0.5) * 2 + j(0.015);
        const p3 = [sx * rad * 1.08, ey, Math.min(cz, 0.2) * rad - (long ? 0.06 : 0.02)];
        H.clump(scalp(az, capped ? 0.3 : 1.2, 0.95), scalp(az, capped ? -0.05 : 0.55, capped ? 1.12 : 1.32), [sx * flare, lerp(1.4, ey, 0.55), cz * flare - 0.03], p3, 0.055 * (13 / n), 0.035,
          { sharp: o.sharp ?? 0.85, full: 0.4, nv: lo ? 10 : 14, up: (tt, p) => norm([p[0], Math.max(0, p[1] - 1.42) * 1.5, p[2] + 0.01]), wfn, shade: 0.94 + 0.1 * R() });
      }
      b.sweep((t) => [0, lerp(1.45, endY + 0.04, t), lerp(-0.06, -0.1, t)], (t) => [0.13 * (1 - 0.5 * t * t * t) * (t > 0.99 ? 0 : 1), 0.07 * (1 - 0.6 * t) * (t > 0.99 ? 0 : 1)],
        { nu: 14, nv: 8, up: [0, 0, -1], c: tint(L.hair, 0.75), k: K.hair, f: 1, fn: (u, v, q) => { q.w = wfn(v); q.ao = 0.6; } });
    },
    // Smooth combed-back cap for tied styles.
    combed(to = [PI, 0.5]) {
      const n = lo ? 10 : 12;
      for (let i = 0; i < n; i++) {
        const az = lerp(1.2, TAU - 1.2, i / (n - 1));
        H.flow(az, -0.7 + 0.4 * (1 - Math.sin((i / (n - 1)) * PI)), lerp(az, to[0], 0.8), to[1], 1.05, 0.05, 0.026, { lift: 0.1, sharp: 0.6, sway: 0.1, r0: 0.95 });
      }
      for (let i = 0; i < 7; i++) {
        const a = lerp(-1.1, 1.1, i / 6);
        const p0 = scalp(a, 0.45 - 0.3 * Math.abs(a), 0.97), p3 = scalp(to[0], to[1], 1.05);
        H.clump(p0, scalp(a, 1.0, 1.2), add(mix3(scalp(a, 1.3, 1.2), p3, 0.5), [0, 0.07, -0.03]), p3, 0.05, 0.026, { lift: 0.1, sharp: 0.6, sway: 0.1, root: 0.6 });
      }
    },
    // A tied tail of several locks.
    tail(r0, c1, c2, end, { n = 7, w = 0.045, spread = 0.05, bone = B.hairX, sharp = 1.1, up = [0, 0.6, -1], tieR = 0.026 } = {}) {
      if (tieR) b.blob(r0, [tieR, tieR, tieR], { c: tie, k: K.gloss, w: B.head, nu: 10, nv: 8 });
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + 0.4, o = [Math.cos(a) * spread, Math.sin(a * 2) * spread * 0.5, Math.sin(a) * spread];
        H.clump(r0, add(r0, mad(c1, o, 0.5)), add(r0, mad(c2, o, 1.2)), add(r0, mad(end, o, 1.3)), w, w * 0.7, { bone, sharp, full: 0.4, root: 0.5, nv: 12, up, nb: 0.25, shade: 0.92 + 0.14 * R() });
      }
    },
    bun(c, r, bone = B.hairX) {
      b.blob(c, [r, r * 0.92, r * 0.9], { c: tint(L.hair, 0.9), c2: L.hair2, k: K.hair, w: bone, nu: 14, nv: 10, f: 1 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * TAU, d = [Math.cos(a), Math.sin(a), 0], e = [-d[1], d[0], 0];
        H.clump(mad(c, d, r * 0.5), add(mad(mad(c, d, r * 1.3), e, r * 0.3), [0, 0, -r * 0.6]), add(mad(mad(c, e, r * 1.1), d, -r * 0.2), [0, 0, -r * 1.1]), add(mad(c, d, -r * 0.6), [0, 0, -r * 0.7]), r * 0.45, r * 0.3, { bone, sway: 0.6, sharp: 0.8, up: (t, p) => norm([p[0] - c[0], p[1] - c[1], p[2] - c[2] - 0.001]), nb: 0.3 });
      }
    },
    braid(r0, s, len = 0.24, bone = B.hairL) {
      const n = 7;
      for (let i = 0; i < n; i++) {
        const t = i / n, k = i % 2 ? 1 : -1, y = r0[1] - t * len, r = 0.03 * (1 - t * 0.4), x = r0[0] + s * 0.02 * t, z = r0[2] + 0.05 * t;
        H.clump([x + k * r * 0.8, y + 0.01, z], [x + k * r, y - 0.01, z + 0.01], [x, y - 0.03, z + 0.012], [x - k * r * 0.6, y - len / n - 0.02, z], r, r * 0.8, { bone, sway: t, sharp: 0.7, full: 0.4, up: [s * 0.5, 0, 1], nb: 0.2, nv: 5 });
      }
      const e = [r0[0] + s * 0.02, r0[1] - len - 0.01, r0[2] + 0.05];
      b.blob(e, [0.018, 0.014, 0.018], { c: tie, k: K.gloss, w: [[B.head, 0.1], [bone, 0.9]], nu: 8, nv: 6 });
      for (let i = 0; i < 3; i++) H.clump(e, add(e, [0, -0.02, 0]), add(e, [(i - 1) * 0.015, -0.04, 0]), add(e, [(i - 1) * 0.025, -0.07, 0.005]), 0.018, 0.014, { bone, wfn: () => [[B.head, 0.1], [bone, 0.9]], up: [0, 0, 1], nb: 0.2, nv: 5 });
    },
  };
  fn(S);
  return true;
}

const STYLES = {
  // ---- heroes ----
  brock({ H, lock, burns, j }) {
    H.cap((a) => lowHigh(a), 1.08);
    // tall, slightly swept-back crown of broad spikes
    const crown = [[0, 1.2, [0.01, 0.35, -0.04], 0.078], [0.75, 1.05, [0.12, 0.32, -0.05], 0.074], [-0.75, 1.05, [-0.11, 0.325, -0.06], 0.074], [1.35, 0.9, [0.2, 0.25, -0.08], 0.07], [-1.35, 0.9, [-0.2, 0.255, -0.08], 0.07],
      [2.3, 1.1, [0.09, 0.29, -0.18], 0.074], [-2.3, 1.1, [-0.09, 0.29, -0.18], 0.074], [PI, 0.8, [0, 0.22, -0.27], 0.076], [2.2, 0.75, [0.17, 0.19, -0.21], 0.07], [-2.2, 0.75, [-0.17, 0.195, -0.21], 0.07]];
    crown.forEach(([az, el, tip, w], i) => lock(az, el, tip, w, w * 0.68, { bend: [tip[0] * 0.12, 0.03, 0.02], shade: 0.96 + (i % 3) * 0.06, up: norm([tip[0] * 2, 0.3, tip[2] > -0.1 ? 0.4 : -0.4]), sharp: 1.45, nv: 10 }));
    // front row rising from the hairline and leaning back
    for (const [az, tip, w] of [[0.05, [0.03, 0.3, 0.07], 0.07], [0.5, [0.135, 0.26, 0.05], 0.066], [-0.45, [-0.12, 0.27, 0.06], 0.066], [0.95, [0.205, 0.18, 0.0], 0.06], [-0.95, [-0.205, 0.185, 0.0], 0.06]])
      lock(az, 0.46 - 0.12 * Math.abs(az), tip, w, 0.042, { bend: [0, 0.0, 0.06], bone: B.hairF, sway: 0.6, up: [tip[0] * 2, 0.3, 1], shade: 1.08, push: 0.035, r0: 0.97, root: 0.55, nv: 10 });
    // widow's peak and temple points break up the hairline
    H.flow(0.03, 0.85, 0.0, 0.2, 1.08, 0.042, 0.022, { lift: 0.1, sharp: 1.3, bone: B.hairF, sway: 0.3, shade: 1.05 });
    both((s) => {
      H.flow(s * 0.3, 0.8, s * 0.36, 0.34, 1.07, 0.034, 0.02, { lift: 0.1, sharp: 1.2, bone: B.hairF, sway: 0.2 });
      H.flow(s * 0.62, 0.75, s * 0.72, 0.26, 1.07, 0.034, 0.02, { lift: 0.1, sharp: 1.2, bone: B.hairF, sway: 0.2 });
      lock(s * 1.45, 0.55, [s * 0.23, 0.12, -0.09], 0.062, 0.04, { bone: s > 0 ? B.hairL : B.hairR, bend: [0, 0.02, 0.02] });
      lock(s * 1.65, 0.25, [s * 0.205, 0.02, -0.12], 0.056, 0.036, { bone: s > 0 ? B.hairL : B.hairR, bend: [0, 0.02, 0], shade: 0.95 });
      lock(s * 2.1, 0.45, [s * 0.19, 0.09, -0.23], 0.064, 0.04, { bone: B.hairB, up: [s * 0.3, 1, 0] });
      lock(s * 2.7, 0.45, [s * 0.08, 0.1, -0.29], 0.066, 0.04, { bone: B.hairB, up: [0, 1, 0] });
    });
    for (let i = 0; i < 7; i++) { const a = lerp(-1.2, 1.2, i / 6); H.spike(PI + a, 0.1, [0.6, -0.6, a * 0.3], 0.12 + j(0.01), 0.062, 0.036, { bend: [0.25, 0.1, 0], shade: 0.92, upY: 0.5 }); }
    for (let i = 0; i < 7; i++) { const a = lerp(-1.1, 1.1, i / 6); H.spike(PI + a, -0.45, [0.3, -1, a * 0.3], 0.1, 0.056, 0.03, { bend: [0.25, 0, 0], shade: 0.85, upY: 0.2 }); }
    burns(-0.6, 0.034);
  },
  misty({ H, b, tie, back, bangs }) {
    H.cap((a) => lowF(a), 1.07);
    back({ n: 13, end: -0.9, r: 1.14, w: 0.058, sharp: 1.05, sweep: 0.15, lift: 0.14 });
    // swept asymmetric fringe
    bangs([[0.5, -0.78, -0.14, 0.054], [0.55, -0.45, -0.1, 0.054], [0.6, -0.12, -0.12, 0.05], [0.7, 0.2, 0.0, 0.046], [0.75, 0.55, 0.03, 0.044], [0.8, 0.86, -0.12, 0.044], [0.3, -1.0, -0.3, 0.044]], { lift: 0.18, r: 1.15, sharp: 1.15, el: 1.2, nv: 10 });
    const r0 = scalp(1.55, 0.72, 1.13);
    both((s) => {
      const bone = s > 0 ? B.hairL : B.hairR;
      H.clump(scalp(s * 0.95, 0.8, 0.95), scalp(s * 1.2, 0.35, 1.28), [s * 0.15, 1.37, 0.07], [s * 0.122, 1.285, 0.075], 0.037, 0.022, { sharp: 1.2, full: 0.35, nv: 10, bone });
      H.clump(scalp(s * 1.1, 0.8, 0.95), scalp(s * 1.4, 0.35, 1.3), [s * 0.168, 1.38, 0.02], [s * 0.16, 1.31, 0.02], 0.036, 0.022, { sharp: 1.2, full: 0.35, nv: 10, bone, shade: 0.93 });
    });
    // side ponytail: a full plume that arcs up and out
    b.blob(r0, [0.026, 0.04, 0.04], { c: tie, k: K.gloss, w: B.head, nu: 12, nv: 8 });
    const plume = [[0.21, 0.05, 0.0, 0.066], [0.17, 0.13, -0.015, 0.056], [0.19, -0.03, 0.015, 0.056], [0.17, 0.06, 0.06, 0.052], [0.17, 0.07, -0.065, 0.052], [0.12, 0.16, 0.02, 0.044], [0.14, -0.06, -0.03, 0.044]];
    plume.forEach(([x, y, z, w], i) => H.clump(r0, add(r0, [0.05, 0.08 + y * 0.3, z * 0.4]), add(r0, [x * 0.78, y + 0.07, z * 0.9]), add(r0, [x, y, z]), w, w * 0.8, { sharp: 1.05, full: 0.45, root: 0.45, bone: B.hairL, up: norm([0.1, 0.5, z < 0 ? -1 : 1]), nb: 0.3, nv: 12, shade: 0.95 + (i % 3) * 0.06 }));
  },
  oak({ H, back, burns, j, sweep, lock }) {
    H.cap((a) => lowHigh(a), 1.08);
    back({ n: 13, end: -0.95, r: 1.12, w: 0.06, sharp: 1.05, lift: 0.14, layer: false });
    // broad locks swept up off the forehead, across to one side and back over the crown
    for (let i = 0; i < 9; i++) {
      const x = lerp(-0.8, 0.8, i / 8), k = Math.abs(x);
      sweep(x, 0.5 - 0.2 * k * k, 3.4 + j(0.15), 0.3, 1.0, 1.2 + 0.12 * (1 - k), 1.24, 0.062, 0.036, { sharp: 1.15, full: 0.25, root: 0.6, bone: B.hairT, sway: 0.5, shade: 0.95 + 0.06 * (i % 3), nv: 14 });
    }
    // lifted forelocks sweeping to one side break the silhouette
    for (const [az, tip, w] of [[-0.7, [-0.08, 0.215, -0.02], 0.06], [-0.35, [0.01, 0.24, -0.02], 0.066], [0.0, [0.1, 0.235, -0.03], 0.066], [0.35, [0.17, 0.2, -0.04], 0.062], [0.7, [0.2, 0.14, -0.07], 0.056]])
      lock(az, 0.5, tip, w, 0.038, { bend: [-0.01, 0.06, 0.08], bone: B.hairF, sway: 0.6, up: [tip[0] * 2, 0.7, 1], shade: 1.08, push: 0.04, r0: 0.97, root: 0.6, sharp: 1.15, nv: 12 });
    for (const [az, tip] of [[-0.8, [-0.08, 0.2, -0.17]], [0.2, [0.07, 0.21, -0.18]], [1.1, [0.17, 0.16, -0.15]]])
      lock(az, 1.0, tip, 0.058, 0.036, { bend: [0, 0.04, 0.02], sharp: 1.25, sway: 0.6, nv: 10, shade: 1.02 });
    both((s) => {
      for (let i = 0; i < 4; i++) H.flow(s * (0.95 + i * 0.1), 0.45 - i * 0.2, s * (2.4 + i * 0.15), 0.45 - i * 0.3 + j(0.05), 1.26, 0.054, 0.032, { lift: 0.18, sharp: 1.15, nv: 10 });
      H.spike(s * 1.8, 0.3, [0.4, -0.2, -s * 1], 0.09, 0.05, 0.03, { bend: [0.2, 0.1, 0], sharp: 1.2 });
      H.spike(s * 2.2, 0.0, [0.4, -0.6, -s * 0.7], 0.09, 0.05, 0.03, { bend: [0.3, 0.1, 0], sharp: 1.2, shade: 0.95 });
    });
    for (let i = 0; i < 8; i++) { const a = lerp(-1.2, 1.2, i / 7); H.flow(PI + a * 0.6, 1.0, PI + a, -0.3 + j(0.1), 1.3, 0.06, 0.034, { lift: 0.24, sharp: 1.15, nv: 10 }); }
    burns(-0.5, 0.034);
  },
  mom({ H, back, bangs, frame, tail, b, tie }) {
    H.cap((a) => lowF(a), 1.07);
    back({ n: 13, end: -0.9, r: 1.12, w: 0.058, sharp: 0.8, lift: 0.16 });
    // side-parted soft sweep with volume
    bangs([[-0.45, 0.95, -0.3, 0.06], [-0.4, 0.7, -0.1, 0.06], [-0.35, 0.42, 0.0, 0.058], [-0.35, 0.12, 0.08, 0.054], [-0.4, -0.15, 0.16, 0.048], [-0.55, -0.72, 0.0, 0.054], [-0.6, -0.98, -0.28, 0.056]], { lift: 0.24, lift2: 0.07, r: 1.16, sharp: 0.9, th: 0.032, nv: 11 });
    H.flow(-0.3, 1.3, 0.6, 0.12, 1.25, 0.05, 0.03, { lift: 0.28, sharp: 1, bone: B.hairF, sway: 0.5, shade: 1.08, nv: 10 });
    frame(1.265, { two: true, sharp: 0.85, x: 0.108 });
    // low ponytail drifting toward one shoulder
    const r0 = scalp(2.95, -0.55, 1.14);
    b.blob(r0, [0.04, 0.034, 0.036], { c: tie, k: K.cloth, w: B.head, nu: 12, nv: 8 });
    tail(r0, [0.02, -0.01, -0.08], [0.09, -0.14, -0.06], [0.11, -0.3, 0.01], { n: 10, w: 0.056, spread: 0.042, sharp: 0.9, tieR: 0, up: [0.5, 0.4, -0.9] });
  },
  joy({ H, b, back, bangs }) {
    H.cap((a) => lowF(a), 1.07);
    back({ n: 13, end: -0.85, r: 1.1, w: 0.058, sharp: 0.75, lift: 0.14 });
    bangs([[0.1, -0.9, -0.2, 0.048], [0.1, -0.62, -0.06, 0.052], [0.12, -0.32, 0.0, 0.052], [0.15, -0.02, -0.1, 0.048], [0.2, 0.3, 0.0, 0.052], [0.25, 0.6, -0.05, 0.052], [0.3, 0.9, -0.2, 0.048]], { lift: 0.18, r: 1.15, sharp: 0.95, th: 0.026, nv: 10 });
    both((s) => {
      const bone = s > 0 ? B.hairL : B.hairR;
      H.clump(scalp(s * 0.85, 0.9, 0.95), scalp(s * 1.15, 0.4, 1.3), [s * 0.155, 1.37, 0.07], [s * 0.115, 1.3, 0.08], 0.037, 0.022, { sharp: 0.9, full: 0.35, nv: 10, bone });
      // looped side tails: each lock leaves the tie, swings out and down, and tucks back in
      const r0 = [s * 0.125, 1.345, -0.055];
      const wfn = (v) => { const f = Math.sin(v * PI) * 0.85; return [[B.head, 1 - f], [bone, f]]; };
      const loop = (k, dz, w, th, o) => {
        const at = (x, y, z = 0) => [r0[0] + s * x * k, r0[1] + y * k, r0[2] + dz + z - 0.02 * x * 5 * k];
        const path = spline([at(0, 0), at(0.055, 0.005), at(0.1, -0.03), at(0.1, -0.08), at(0.062, -0.105), at(0.025, -0.08), at(0.005, -0.025)]);
        H.clump(r0, r0, r0, r0, w, th, { path, wfn, nv: 22, nu: 10, nb: 0.15, up: [0.3 * s, 0.2, 1], sec: (t) => { const g = 0.45 + 0.75 * Math.sin(Math.min(1, t * 1.05) * PI); return [w * g, th * g]; }, ...o });
      };
      loop(1, 0, 0.04, 0.036, { shade: 0.97 });
      loop(1.14, -0.022, 0.028, 0.022, { shade: 0.92, nv: 18, nu: 8 });
      loop(0.9, 0.026, 0.022, 0.016, { shade: 1.08, nv: 18, nu: 8, line: 0.4 });
      loop(1.08, 0.024, 0.018, 0.014, { shade: 1.04, nv: 18, nu: 8, line: 0.4 });
      b.blob(add(r0, [s * 0.012, -0.008, 0]), [0.02, 0.036, 0.038], { c: 0xfbf4f6, w: B.head, nu: 10, nv: 8 });
    });
  },
  bill({ H, back, bangs, burns }) {
    H.cap((a) => lowM(a), 1.07);
    back({ n: 13, end: -0.95, r: 1.16, w: 0.058, sharp: 1.15, lift: 0.17 });
    bangs([[-0.3, -0.95, -0.25, 0.048], [-0.25, -0.65, -0.1, 0.054], [-0.2, -0.35, 0.0, 0.052], [-0.15, -0.05, -0.15, 0.05], [-0.1, 0.28, -0.02, 0.054], [0.0, 0.6, -0.08, 0.054], [0.1, 0.92, -0.22, 0.05]], { lift: 0.22, r: 1.17, sharp: 1.2, th: 0.03, nv: 10 });
    both((s) => {
      H.spike(s * 1.6, 0.25, [0.6, -0.7, 0.2 * s], 0.11, 0.054, 0.032, { bend: [0.2, 0.2, 0] });
      H.spike(s * 2.2, 0.5, [0.6, -0.6, 0], 0.11, 0.058, 0.034, { bend: [0.15, 0.25, 0] });
      H.spike(s * 2.0, -0.2, [0.5, -0.85, 0], 0.1, 0.052, 0.03, { bend: [0.25, 0, 0], upY: 0.3, shade: 0.9 });
      H.spike(PI + s * 0.3, 0.3, [0.6, -0.7, s * 0.2], 0.1, 0.058, 0.032, { bend: [0.2, 0.2, 0] });
    });
    burns(-0.6);
  },

  // ---- cast ----
  messy({ H, back, fringe, burns, capped }) {
    H.cap((a) => lowM(a), 1.06, capped ? { top: 0.8 } : {});
    back({ n: 11, r: 1.16, sharp: 1.2, lift: 0.15 });
    fringe({ n: 7, e: 0.0, drift: 0.14, w: 0.044, vary: 0.09, sharp: 1.2, r: capped ? 1.08 : 1.15 });
    both((s) => { H.spike(s * 1.6, 0.1, [0.75, -0.5, s * 0.5], 0.1, 0.045, 0.028, { bend: [0.3, 0.1, 0], r0: 0.9 }); H.spike(PI + s * 0.6, -0.05, [0.8, -0.5, s * 0.3], 0.12, 0.055, 0.034, { bend: [0.25, 0.05, 0], r0: 0.9 }); });
    burns();
  },
  bowl({ H, back, fringe, capped }) {
    H.cap((a) => lowM(a), 1.06, capped ? { top: 0.8 } : {});
    back({ n: 13, end: -0.7, r: 1.08, sharp: 0.55, lift: 0.16, sway: 0.3 });
    fringe({ n: 9, span: 1.15, e: 0.08, drift: 0.0, w: 0.045, vary: 0.015, sharp: 0.55, r: 1.14, lift: 0.18 });
  },
  parted({ H, back, bangs, burns, capped }) {
    H.cap((a) => lowM(a), 1.06, capped ? { top: 0.8 } : {});
    back({ n: 11, end: -0.85, r: 1.08, sharp: 0.85, lift: 0.12 });
    bangs([[-0.45, 0.9, -0.05, 0.055], [-0.4, 0.6, 0.08, 0.055], [-0.35, 0.3, 0.14, 0.05], [-0.4, 0.0, 0.16, 0.048], [-0.55, -0.75, 0.1, 0.05], [-0.6, -1.0, -0.1, 0.048]], { lift: 0.2, r: 1.15, sharp: 0.9, th: 0.028 });
    burns(-0.5);
  },
  swept({ H, back, burns, j, capped, sweep }) {
    H.cap((a) => lowHigh(a), 1.06, capped ? { top: 0.8 } : {});
    back({ n: 11, end: -0.85, r: 1.08, sharp: 1, lift: 0.1, layer: false });
    if (!capped) for (let i = 0; i < 8; i++) {
      const x = lerp(-0.8, 0.8, i / 7), k = Math.abs(x);
      sweep(x, 0.5 - 0.2 * k * k, 3.3 + j(0.15), 0.1, 1.0, 1.16 + 0.1 * (1 - k), 1.22, 0.058, 0.032, { sharp: 1.15, bone: B.hairT, sway: 0.5, shade: 0.95 + 0.06 * (i % 3) });
    }
    both((s) => { for (let i = 0; i < 3; i++) H.flow(s * (1.0 + i * 0.15), 0.4 - i * 0.2, s * 2.3, 0.3 - i * 0.3, 1.18, 0.045, 0.03, { lift: 0.12, sharp: 1.1 }); });
    burns(-0.5);
  },
  crop({ H, back, fringe, burns, capped }) {
    H.cap((a) => lowM(a), 1.05, capped ? { top: 0.8 } : {});
    back({ n: 12, end: -0.85, r: 1.07, sharp: 1.1, lift: 0.07, sway: 0.2 });
    fringe({ n: 8, e: 0.2, drift: 0.05, w: 0.04, vary: 0.05, sharp: 1.2, r: 1.1, lift: 0.1 });
    burns(-0.45);
  },
  quiff({ H, back, burns, lock }) {
    H.cap((a) => lowHigh(a), 1.06);
    back({ n: 11, end: -0.85, r: 1.08, sharp: 1.1, lift: 0.1 });
    for (const [az, tip, w] of [[0, [0.04, 0.27, 0.1], 0.065], [0.45, [0.14, 0.23, 0.08], 0.06], [-0.45, [-0.1, 0.24, 0.09], 0.06], [0.9, [0.19, 0.16, 0.02], 0.052], [-0.9, [-0.18, 0.17, 0.02], 0.052]])
      lock(az, 0.55, [tip[0], tip[1] - 0.03, tip[2] - 0.06], w, 0.04, { bend: [0.01, 0.02, 0.06], bone: B.hairF, sway: 0.6, up: [tip[0] * 2, 0.4, 1], push: 0.04, sharp: 1.3 });
    lock(0.3, 1.1, [0.08, 0.27, -0.1], 0.06, 0.04); lock(-0.6, 1.1, [-0.08, 0.26, -0.12], 0.06, 0.04);
    burns(-0.5);
  },
  curly({ H, R, capped, lo, fringe }) {
    H.cap((a) => lowM(a), 1.08, capped ? { top: 0.8 } : {});
    fringe({ n: 9, span: 1.1, e: 0.16, drift: 0.2, w: 0.045, vary: 0.06, sharp: 0.7, r: 1.16, lift: 0.2, th: 0.035 });
    const n = lo ? 26 : 34;
    for (let i = 0; i < n; i++) {
      const az = i * 2.39996, el = lerp(-0.6, 1.45, (i + 0.5) / n);
      const aw = Math.abs(((az + PI) % TAU) - PI);
      if (el < lowM(aw) + 0.05 || (capped && el > 0.3)) continue;
      const d = (R() - 0.5) * 1.2;
      H.flow(az, el + 0.2, az + d, el - 0.35, 1.2 + R() * 0.08, 0.05, 0.04, { lift: 0.22, lift2: 0.12, sharp: 0.7, full: 0.4, sway: 0.4, nv: 6, shade: 0.92 + 0.16 * R() });
    }
  },
  elder({ b, L, H }) {
    b.grid(b.seg(30, 16), 8, (u, v, q) => {
      const az = lerp(1.25, TAU - 1.25, u), edge = Math.sin(u * Math.PI);
      q.p = scalp(az, lerp(-0.7, lerp(-0.3, 0.3, ss(0, 0.5, edge)), v), 0.95 + 0.12 * Math.sin(v * Math.PI) * ss(0, 0.3, edge));
      q.u = az; q.v = 0.3 + 0.4 * (1 - v);
    }, { c: L.hair, c2: L.hair, k: K.hair, w: B.head, in: SC, f: 1 });
    for (let i = 0; i < 13; i++) { const az = lerp(1.35, TAU - 1.35, i / 12); H.flow(az, 0.15, az, -0.5 - 0.35 * Math.sin((i / 12) * PI), 1.12, 0.048, 0.03, { lift: 0.1, sharp: 0.8, sway: 0.3 }); }
    both((s) => { for (let i = 0; i < 3; i++) H.spike(s * (1.5 + i * 0.3), 0.05 - i * 0.1, [0.9, -0.1 - i * 0.3, -s * 0.4], 0.09, 0.04, 0.03, { bend: [0.1, 0.3, 0], sharp: 0.9 }); });
    H.clump(C(-0.03, 0.15, 0.06), C(-0.02, 0.19, 0.1), C(0.03, 0.19, 0.12), C(0.05, 0.15, 0.12), 0.012, 0.008, { bone: B.hairT, up: [0, 1, 0.3] });
  },
  pixie({ H, back, bangs, capped }) {
    H.cap((a) => lowF(a), 1.07, capped ? { top: 0.8 } : {});
    back({ n: 12, end: -0.9, r: 1.12, sharp: 1.1, lift: 0.14 });
    bangs([[0.4, -0.85, -0.15, 0.05], [0.45, -0.5, -0.08, 0.05], [0.5, -0.15, -0.06, 0.048], [0.55, 0.2, 0.02, 0.045], [0.6, 0.6, 0.0, 0.045], [0.7, 0.9, -0.15, 0.042]], { r: capped ? 1.08 : 1.14, sharp: 1.1 });
    both((s) => H.flow(s * 1.1, 0.4, s * 1.05, -0.75, 1.06, 0.035, 0.022, { lift: 0.1, sharp: 1.1 }));
  },
  bobcut({ H, curtain, fringe, frame, capped, L }) {
    H.cap((a) => lowF(a), 1.07, capped ? { top: 0.8 } : {});
    curtain(L.hairLen ?? 1.28, { rad: 0.125, flare: 0.2 });
    frame(1.29, { x: 0.11 });
    fringe({ n: 8, span: 0.95, e: 0.03, drift: 0.1, from: 0.1, w: 0.044, vary: 0.04, sharp: 0.9 });
  },
  flowing({ H, curtain, bangs, frame, capped, L }) {
    H.cap((a) => lowF(a), 1.07, capped ? { top: 0.8 } : {});
    curtain(L.hairLen ?? 1.1, { rad: 0.15 });
    frame(1.2, { two: true, dz: 0.03 });
    bangs([[0.3, -0.9, -0.2, 0.048], [0.3, -0.6, -0.06, 0.05], [0.35, -0.28, -0.04, 0.048], [0.4, 0.05, 0.02, 0.046], [0.45, 0.5, 0.0, 0.048], [0.5, 0.85, -0.18, 0.048]], { r: capped ? 1.08 : 1.14 });
  },
  ponytail({ H, combed, back, fringe, frame, tail, capped, L }) {
    H.cap((a) => lowF(a), 1.07, capped ? { top: 0.8 } : {});
    if (capped) back({ n: 10, end: -0.8, r: 1.07, sharp: 0.7, sway: 0.2 }); else combed([PI, 0.45]);
    fringe({ n: 7, span: 0.9, e: 0.03, drift: 0.16, from: -0.2, w: 0.045, vary: 0.05, sharp: 1.05 });
    frame(1.3);
    const clip = H.clip; H.clip = null;
    const r0 = scalp(PI, capped ? -0.15 : 0.45, 1.08), len = L.tailLen ?? 0.24;
    tail(r0, [0, capped ? 0.0 : 0.08, -0.1], [0, -len * 0.4, -0.16], [0, -len, -0.1], { n: 8, w: 0.048, spread: 0.045 });
    H.clip = clip;
  },
  twintails({ H, back, fringe, frame, tail, capped, L }) {
    H.cap((a) => lowF(a), 1.07, capped ? { top: 0.8 } : {});
    back({ n: 11, end: -0.8, r: 1.07, sharp: 0.8, sway: 0.2 });
    fringe({ n: 8, span: 0.9, e: 0.02, drift: 0.0, w: 0.042, vary: 0.04, sharp: 1 });
    frame(1.31);
    const clip = H.clip; H.clip = null;
    const len = L.tailLen ?? 0.2;
    both((s) => tail(scalp(s * 2.0, capped ? -0.3 : 0.1, 1.05), [s * 0.09, capped ? 0.0 : 0.06, -0.02], [s * 0.12, -len * 0.5, -0.02], [s * 0.09, -len, 0.0], { n: 6, w: 0.042, spread: 0.035, bone: s > 0 ? B.hairL : B.hairR, up: [s * 0.5, 0.3, 0.6] }));
    H.clip = clip;
  },
  braids({ H, back, fringe, frame, braid, capped }) {
    H.cap((a) => lowF(a), 1.07, capped ? { top: 0.8 } : {});
    back({ n: 11, end: -0.85, r: 1.07, sharp: 0.7, sway: 0.2 });
    fringe({ n: 8, span: 0.9, e: 0.04, drift: 0.08, w: 0.042, vary: 0.04, sharp: 0.9 });
    frame(1.32);
    both((s) => braid([s * 0.12, 1.32, -0.0], s, 0.2, s > 0 ? B.hairL : B.hairR));
  },
  topbun({ H, combed, back, bangs, frame, bun, capped, b, tie }) {
    H.cap((a) => lowF(a), 1.07, capped ? { top: 0.8 } : {});
    if (capped) back({ n: 10, end: -0.8, r: 1.07, sharp: 0.7, sway: 0.2 }); else combed([PI, 0.6]);
    bangs([[-0.3, 0.9, -0.18, 0.05], [-0.25, 0.55, -0.02, 0.05], [-0.2, 0.2, 0.06, 0.048], [-0.4, -0.6, 0.02, 0.05], [-0.45, -0.92, -0.18, 0.05]], { r: capped ? 1.08 : 1.14, sharp: 0.9 });
    frame(1.31, { w: 0.028 });
    const c = capped ? C(0, -0.06, -0.17) : C(0, 0.12, -0.15);
    b.blob(mix3(c, C(0, 0, 0), 0.2), [0.045, 0.045, 0.03], { c: tie, w: B.head, nu: 10, nv: 6 });
    bun(c, 0.062);
  },
};

// Facial hair fitted to the jaw.
export function buildBeard(b, L, H) {
  const S = makeHeadShape(L), kind = L.beardStyle, c = col(L.hair), c2 = col(mixc(L.hair, L.hair2, 0.5));
  const o = { c, c2, nb: 0.2, sway: 0, bone: B.head };
  const my = L.face.my ?? -0.106;
  const stache = (k = 1, droop = 0) => both((s) => {
    const y = my + 0.022;
    H.clump(C(s * 0.002, y, 0.13), C(s * 0.02 * k, y + 0.004, 0.146), C(s * 0.04 * k, y - 0.004, 0.138), C(s * 0.058 * k, y - 0.014 - droop, 0.112), 0.012 * k, 0.011, { ...o, up: [0, 0.4, 1], sharp: 0.9, nv: 6 });
    if (k > 1) H.clump(C(s * 0.004, y - 0.004, 0.13), C(s * 0.02, y - 0.004, 0.148), C(s * 0.035, y - 0.012, 0.14), C(s * 0.05 * k, y - 0.022 - droop, 0.118), 0.01, 0.01, { ...o, up: [0, 0.4, 1], sharp: 0.9, nv: 6, shade: 0.92 });
  });
  if (kind === 'stache') return stache(1.15);
  if (kind === 'walrus') return stache(1.4, 0.012);
  if (kind === 'goatee') {
    stache(0.95);
    for (let i = -1; i <= 1; i++) H.clump(C(i * 0.014, -0.128, 0.108), C(i * 0.016, -0.145, 0.125), C(i * 0.01, -0.165, 0.115), C(i * 0.004, -0.19, 0.1), 0.018, 0.016, { ...o, up: [0, 0, 1], nv: 6 });
    return;
  }
  const [len, bulk] = kind === 'long' ? [0.1, 0.02] : kind === 'trim' ? [0.02, 0.013] : [0.055, 0.028];
  stache(kind === 'trim' ? 1 : 1.2);
  // One sculpted mass over the jaw, with soft ridges and pointed tufts along its lower edge.
  const tufts = 9, span = 1.5;
  const top = (a) => lerp(my - 0.02, -0.03, Math.pow(ss(0.3, 1.4, Math.abs(a)), 1.2));
  const tuft = (a) => { const f = ((a / span + 1) / 2) * tufts; return 1 - Math.abs((f % 1) * 2 - 1); };
  const beardP = (a, t) => {
    const aa = Math.abs(a), m = Math.max(0, 1 - (aa / 1.5) ** 1.6), edge = ss(1.62, 1.3, aa);
    const tf = tuft(a), drop = (len * (0.25 + 0.75 * m) + 0.012) * (kind === 'trim' ? 0.9 + 0.15 * tf : 0.8 + 0.3 * tf) * edge;
    // outer face down to the rim, then tuck back under the chin
    const o = Math.min(1, t / 0.7), k = Math.max(0, (t - 0.7) / 0.3);
    const y0 = top(a), y1 = lerp(-0.1, -0.146, Math.sqrt(m));
    const p = S.at(lerp(y0, y1, o), a), d = [Math.sin(a), 0, Math.cos(a)];
    const thick = bulk * (0.5 + 0.5 * m) * edge * ss(-0.05, 0.45, o) * (0.75 + 0.4 * tf) + 0.004;
    let q = mad(p, d, thick * (1 - 0.35 * ss(0.7, 1, o)));
    q = [q[0] * (1 - 0.25 * m * o * o * Math.min(1, len * 10)), q[1] - drop * o ** 1.7 - 0.012 * (1 - m) * o * edge, q[2] + 0.016 * m * o - 0.02 * (1 - m) * o];
    if (k > 0) { const c = C(0, -0.125, -0.01); q = mix3(q, [lerp(q[0], c[0], 0.7), Math.max(q[1] + 0.025, c[1] - 0.03), lerp(q[2], c[2], 0.7)], k); }
    return q;
  };
  b.grid(tufts * 4, 12, (u, v, q) => {
    const a = lerp(-span, span, u), tf = tuft(a);
    q.p = beardP(a, v); q.u = 0.25; q.v = 0.35 + 0.5 * Math.min(1, v / 0.7);
    q.c = tint(c, 0.9 + 0.12 * tf); q.ao = v > 0.72 ? 0.8 : 0.9 + 0.1 * tf;
    q.n = norm([Math.sin(a), 0.1 - 0.5 * v, Math.cos(a) + 0.2]); q.nb = 0.5;
    q.line = 0.8 * ss(0, 0.3, v);
  }, { c, c2, k: K.hair, w: B.head, in: C(0, -0.08, 0), f: 1 });
  if (kind !== 'trim') for (let i = -2; i <= 2; i++) {
    const a = i * 0.36, d = norm([Math.sin(a), 0, Math.cos(a)]), p0 = beardP(a, 0.15), p3 = add(beardP(a, 0.7), [0, -0.012, 0.004]);
    H.clump(p0, mad(mix3(p0, p3, 0.3), d, 0.012), mad(mix3(p0, p3, 0.7), d, 0.012), p3, 0.03, 0.012, { ...o, up: d, sharp: 1.1, nb: 0.5, line: 0.5, shade: i % 2 ? 0.96 : 1.04 });
  }
}
