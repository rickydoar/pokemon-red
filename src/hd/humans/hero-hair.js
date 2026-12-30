import { K, clamp, lerp, ss, gauss, TAU, spow, add, norm, mix3, prof1, tint, spline, rrect, rotX } from './geo.js';
import { B } from './rig.js';
import { HC, makeHeadShape } from './head.js';
import { scalp, SC } from './hair.js';
import { flower } from './hats.js';

const PI = Math.PI;
const C = (x, y, z) => [x, HC[1] + y, HC[2] + z];
const both = (f) => { f(1); f(-1); };
const lowM = prof1([[0, 0.42], [0.7, 0.3], [1.05, -0.05], [1.25, -0.35], [1.4, -0.1], [1.75, -0.12], [2.1, -0.55], [2.6, -0.78], [3.15, -0.82]]);
const lowF = prof1([[0, 0.45], [0.7, 0.3], [1.1, -0.2], [1.5, -0.45], [2.2, -0.8], [3.15, -0.9]]);
const lowHigh = prof1([[0, 0.46], [0.5, 0.46], [0.9, 0.28], [1.15, -0.3], [1.4, -0.1], [1.75, -0.2], [2.1, -0.7], [2.6, -0.95], [3.15, -1.0]]);
const side = (s) => (s > 0 ? B.hairL : B.hairR);
const radialUp = (t, p) => norm([p[0], Math.max(0, p[1] - 1.42) * 1.5, p[2] + 0.02]);
// Blunt-cut section for hime and bob locks.
const blunt = (w, th, cut = 0.9) => (t) => { const g = lerp(0.7, 1, ss(0, 0.35, t)) * (t > cut ? Math.sqrt(Math.max(0.02, 1 - ((t - cut) / (1 - cut)) ** 2)) : 1); return [w * g, th * g]; };

// Long hair follows the head at the root and the back lower down.
const longW = (k = 0.6) => (v) => { const f = ss(0.25, 0.7, v), c = ss(0.4, 0.95, v) * k; return [[B.head, 1 - f], [B.hairX, Math.max(0, f - c)], [B.chest, c]]; };

// A curtain of long locks that clears the shoulders and back.
function mane({ H, b, L, R, j, lo }, o) {
  const n = lo ? 11 : 15, end = o.end, a0 = o.a0 ?? 1.25, wfn = longW(0.65);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), c = t * 2 - 1, az = lerp(a0, TAU - a0, t), sx = Math.sin(az), cz = Math.cos(az);
    const ey = end + (o.rise ?? 0.08) * c * c + j(o.vary ?? 0.02);
    const W = o.w ?? 0.17, Z = o.z ?? -0.17;
    const x1 = sx * W * (o.spread ?? 1), z1 = Z + (cz + 0.5) * 0.08;
    const path = spline([scalp(az, 1.2, 0.95), scalp(az, 0.6, 1.2), [sx * 0.165, 1.4, Math.min(cz, 0.1) * 0.17 - 0.02], [sx * 0.16 * (o.mid ?? 1), 1.25, Math.min(Z + 0.02, cz * 0.17) + (cz + 0.6) * 0.06], [x1, lerp(1.25, ey, 0.6), z1 - 0.01], [x1, ey, z1]]);
    const w = 0.055 * (15 / n);
    H.clump(path(0), path(0), path(0), path(1), w, 0.034, { path, nv: lo ? 12 : 18, sharp: o.sharp ?? 0.9, full: 0.45, up: radialUp, wfn, shade: 0.93 + 0.12 * R() });
  }
  b.sweep((t) => [0, lerp(1.45, end + 0.06, t), lerp(-0.07, (o.z ?? -0.17) + 0.03, ss(0, 0.4, t))], (t) => { const e = t > 0.99 ? 0 : 1 - 0.4 * ss(0.6, 1, t); return [(o.w ?? 0.17) * 0.8 * e, 0.05 * e]; },
    { nu: 14, nv: 10, up: [0, 0, -1], c: tint(L.hair, 0.75), k: K.hair, f: 1, fn: (u, v, q) => { q.w = wfn(0.2 + v * 0.8); q.ao = 0.6; } });
}

// Horseshoe of hair around a bald crown, combed back from the temples.
function horseshoe({ b, L, H, R, j }, o = {}) {
  const a0 = o.a0 ?? 1.25, top = o.top ?? 0.3, vol = o.vol ?? 0.12;
  const edge = (az) => ss(0, 0.7, Math.min(az - a0, TAU - a0 - az));
  b.grid(b.seg(30, 16), 8, (u, v, q) => {
    const az = lerp(a0, TAU - a0, u), e = edge(az);
    q.p = scalp(az, lerp(lerp(-0.4, -0.8, e), lerp(-0.3, top - 0.05, e), v), 0.96 + 0.08 * Math.sin(v * PI) * e);
    q.u = az; q.v = 0.3 + 0.4 * (1 - v);
  }, { c: tint(L.hair, 0.9), c2: L.hair, k: K.hair, w: B.head, in: SC, f: 1 });
  both((s) => {
    for (let i = 0; i < 6; i++) {
      const az = a0 + 0.05 + i * 0.3, el = lerp(-0.1, top, ss(0, 2, i)) + j(0.04);
      H.flow(s * az, el, s * (az + 0.55), el - 0.45 - 0.2 * (i / 5), 1.08 + vol * 0.6, 0.05, 0.032, { lift: vol + 0.04, sharp: o.sharp ?? 0.8, sway: 0.3, r0: 0.97, root: 0.5, shade: 0.97 + 0.08 * R() });
      H.flow(s * (az + 0.15), el - 0.3, s * (az + 0.5), lerp(-0.55, -1.0, i / 5), 1.06 + vol * 0.4, 0.048, 0.03, { lift: vol, sharp: o.sharp ?? 0.8, sway: 0.3, shade: 0.9 + 0.06 * R() });
    }
  });
  H.flow(PI, top, PI, -0.4, 1.1 + vol * 0.5, 0.055, 0.032, { lift: vol + 0.04, sharp: o.sharp ?? 0.8, sway: 0.3 });
}

// Scalp cap with a clean hairline for slicked styles.
function sleek({ b, L }, low, r = 1.07) {
  b.grid(b.seg(48, 32), b.seg(10, 7), (u, v, q) => {
    const az = (u - 0.5) * TAU, el = lerp(low(Math.abs(az)), 1.5707, v);
    q.p = scalp(az, el, r * lerp(0.96, 1, ss(0, 0.15, v)));
    q.u = 0.25; q.v = 0.25; q.ao = 0.8;
  }, { c: tint(L.hair, 0.9), c2: L.hair, k: K.hair, w: B.head, wrap: true, in: SC, f: 1 });
}

// Fitted moustache: `pts` are offsets from the philtrum for the left half.
function stache({ H, L }, pts, w, th, o = {}) {
  const y = (L.face.my ?? -0.106) + 0.022, c = o.c ?? L.hair, c2 = o.c2 ?? L.hair2;
  both((s) => {
    const path = spline(pts.map(([x, dy, z]) => C(s * x, y + dy, z)));
    H.clump(path(0), path(0), path(0), path(1), w, th, { path, c, c2, nb: 0.2, sway: 0, bone: B.head, up: [s * 0.3, 0.4, 1], sharp: o.sharp ?? 0.9, full: o.full ?? 0.35, root: 0.7, nv: 10, shade: o.shade ?? 1 });
  });
}
// Sculpted eyebrows that stand off the face.
function brows({ H, L }, o = {}) {
  const F = L.face, y = (F.ey ?? -0.04) + (F.by ?? 0.035) + (o.dy ?? 0), S = makeHeadShape(L);
  const on = (x, yy, e) => { const p = S.at(yy, Math.asin(clamp(x / 0.13, -0.95, 0.95))); return [x, p[1], p[2] + e]; };
  both((s) => {
    const tilt = o.tilt ?? 0.01, len = o.len ?? 0.075;
    const path = spline([on(s * 0.024, y - tilt, 0.004), on(s * 0.05, y + 0.004, 0.01), on(s * (0.03 + len * 0.7), y + tilt * 0.6, 0.012), on(s * (0.03 + len), y + tilt + (o.drop ?? -0.01), 0.02)]);
    H.clump(path(0), path(0), path(0), path(1), o.w ?? 0.011, 0.009, { path, c: o.c ?? L.hair, c2: o.c2 ?? L.hair2, nb: 0.1, sway: 0, bone: B.head, up: [s * 0.3, 0.3, 1], sharp: 0.9, full: 0.3, nv: 8, line: 0.6 });
  });
}

// Hair under a full hat: short locks below the rim.
function underHat({ H, back, burns }, o = {}) {
  H.cap((a) => lowM(a), 1.05, { top: 0.5 });
  back({ n: 13, end: -0.9, r: 1.1, w: 0.056, sharp: o.sharp ?? 0.9, lift: 0.12, el: 0.25, layer: false, sway: 0.3 });
  burns(o.burn ?? -0.6, 0.034);
  both((s) => H.spike(s * 1.75, 0.05, [0.6, -0.6, -s * 0.5], 0.08, 0.045, 0.028, { bend: [0.2, 0.1, 0], sharp: 1 }));
}

export const HAIRSTYLES = {
  // Squared-off military flattop bristling with short spikes.
  surge({ H, b, L, j, R, burns, lo }) {
    const low = prof1([[0, 0.5], [0.5, 0.52], [0.9, 0.36], [1.15, -0.25], [1.4, -0.1], [1.75, -0.2], [2.1, -0.7], [2.6, -0.95], [3.15, -1.0]]);
    H.cap((a) => low(a), 1.04);
    const top = 0.19;
    b.grid(b.seg(32, 20), 10, (u, v, q) => {
      const a = u * TAU, ca = Math.cos(a), sa = Math.sin(a), aw = Math.abs(Math.atan2(sa, ca));
      const base = scalp(a, Math.max(low(aw), 0.0), 1.0), t = v;
      const k = t < 0.75 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.75) / 0.25) ** 2));
      const rim = C(spow(sa, 0.65) * 0.125 * k, top - 0.02 + 0.012 * ca + (t > 0.75 ? 0.015 * (t - 0.75) * 4 : 0), spow(ca, 0.65) * 0.135 * k - 0.005);
      const m = ss(0, 0.75, t);
      q.p = mix3(base, rim, m); q.p[0] += sa * 0.015 * Math.sin(m * PI); q.p[2] += ca * 0.015 * Math.sin(m * PI);
      q.u = 0.25; q.v = 0.3 + 0.4 * t; q.ao = 0.85;
    }, { c: tint(L.hair, 0.92), c2: L.hair2, k: K.hair, w: B.head, wrap: true, in: C(0, 0.1, 0), f: 1 });
    const n = lo ? 16 : 22;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + 0.07, ca = Math.cos(a), sa = Math.sin(a), aw = Math.abs(Math.atan2(sa, ca));
      const p0 = scalp(a, Math.max(low(aw) + 0.03, 0.0), 0.98);
      const ex = spow(sa, 0.65) * 0.13, ez = spow(ca, 0.65) * 0.14;
      const ty = top + 0.03 * ca + (i % 2 ? 0.04 : 0.015) + j(0.012);
      const p3 = C(ex * 1.25, ty, ez * 1.15 - 0.01);
      H.clump(p0, add(p0, [sa * 0.035, 0.05, ca * 0.04]), C(ex * 1.15, ty - 0.06, ez * 1.15), p3, 0.048, 0.034, { sharp: 1.35, full: 0.45, root: 0.6, up: norm([sa, 0.2, ca]), bone: B.hairT, sway: 0.4, nb: 0.25, shade: 0.95 + 0.1 * R(), nv: 9 });
    }
    for (let i = 0; i < 12; i++) {
      const a = i * 2.4, r = 0.09 * Math.sqrt((i + 0.5) / 12), x = Math.sin(a) * r, z = Math.cos(a) * r;
      H.clump(C(x, top - 0.07, z), C(x, top - 0.03, z), C(x * 1.2, top + 0.01, z * 1.2), C(x * 1.35, top + 0.04 + 0.1 * z + j(0.012), z * 1.3 - 0.02), 0.042, 0.034, { sharp: 1.35, up: norm([x + 0.01, 0.3, z + 0.05]), bone: B.hairT, sway: 0.4, nv: 6, shade: 1.05 });
    }
    for (let i = 0; i < 11; i++) { const az = lerp(1.4, TAU - 1.4, i / 10); H.flow(az, 0.4, az, lerp(-0.3, -1.0, ss(0, 0.4, Math.min(i, 10 - i) / 10)), 1.06, 0.045, 0.022, { lift: 0.06, sharp: 1.2, sway: 0.1, shade: 0.9 }); }
    burns(-0.5, 0.03);
  },

  // Glossy bob with a blunt fringe, a red headband and a flower.
  erika({ H, b, L, R, lo, tie }) {
    H.cap((a) => lowF(a), 1.07);
    const n = lo ? 13 : 18, wfn = (v) => { const f = ss(0.4, 1, v) * 0.8; return [[B.head, 1 - f], [B.hairX, f * 0.7], [B.hairB, f * 0.3]]; };
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), az = lerp(1.2, TAU - 1.2, t), sx = Math.sin(az), cz = Math.cos(az), w = 0.05 * (18 / n) * 1.1;
      const path = spline([scalp(az, 1.3, 0.95), scalp(az, 0.65, 1.2), [sx * 0.172, 1.4, cz * 0.178 - 0.012], [sx * 0.172, 1.32, cz * 0.175 - 0.015], [sx * 0.15, 1.275, cz * 0.155 - 0.015]]);
      H.clump(path(0), path(0), path(0), path(1), w, 0.032, { path, nv: lo ? 10 : 14, up: radialUp, wfn, sec: blunt(w, 0.032, 0.88), shade: 0.95 + 0.08 * R() });
    }
    b.sweep((t) => [0, lerp(1.45, 1.29, t), -0.07], (t) => { const e = t > 0.99 ? 0 : 1; return [0.14 * e, 0.08 * e]; }, { nu: 14, nv: 6, up: [0, 0, -1], c: tint(L.hair, 0.75), k: K.hair, f: 1, fn: (u, v, q) => { q.w = wfn(v); q.ao = 0.6; } });
    // blunt fringe
    for (let i = 0; i < 11; i++) {
      const a = lerp(-1.0, 1.0, i / 10), e2 = 0.02 - 0.12 * Math.max(0, Math.abs(a) - 0.6) * 2;
      const path = spline([scalp(a * 0.5, 1.3, 0.97), scalp(a * 0.8, 0.8, 1.17), scalp(a, 0.35, 1.16), scalp(a * 1.03, e2 + (i % 2) * 0.025, 1.12)]);
      H.clump(path(0), path(0), path(0), path(1), 0.034, 0.02, { path, nv: 10, bone: B.hairF, sway: 0.4, sec: blunt(0.034, 0.02, 0.85), shade: 1 + 0.08 * (i % 2) });
    }
    // cheek-length side locks
    both((s) => {
      const path = spline([scalp(s * 0.95, 0.9, 0.97), scalp(s * 1.12, 0.3, 1.2), [s * 0.148, 1.36, 0.065], [s * 0.138, 1.315, 0.07]]);
      H.clump(path(0), path(0), path(0), path(1), 0.036, 0.022, { path, nv: 10, bone: side(s), sway: 0.6, sec: blunt(0.036, 0.022, 0.88), shade: 1.05 });
    });
    // headband
    b.sweep((t) => { const a = lerp(-1.6, 1.6, t), k = 1 - 0.1 * ss(1.0, 1.6, Math.abs(a)); return C(Math.sin(a) * 0.18 * k, 0.0 + Math.cos(a) * 0.186, 0.075 - 0.03 * Math.cos(a)); }, () => [0.02, 0.011], { nu: 8, nv: 24, shape: rrect(0.6), up: (t, p) => norm([p[0], p[1] - HC[1], 0]), c: tie, w: B.head });
    flower(b, C(0.155, 0.1, 0.1), 0.048, 0xfff0f4, [0.8, 0.3, 0.5]);
    flower(b, C(0.178, 0.05, 0.07), 0.032, 0xf48aa8, [1, 0.1, 0.3]);
    for (const d of [[0.02, 0.06, -0.03], [0.03, -0.01, -0.07]]) b.sweep((t) => add(C(0.16, 0.09, 0.08), [d[0] * t, d[1] * t, d[2] * t]), (t) => [0.016 * Math.sin(t * PI) + 0.001, 0.004], { nu: 6, nv: 6, up: [1, 0.2, 0.3], c: 0x4a9a48, w: B.head, line: 0.5 });
  },

  // Wild swept-back spikes over a forehead guard.
  koga({ H, b, L, lock, burns, j, tie }) {
    H.cap((a) => lowHigh(a), 1.08);
    const fan = [[0, 1.0, [0, 0.27, -0.16], 0.075], [0.7, 0.9, [0.13, 0.25, -0.16], 0.072], [1.3, 0.7, [0.22, 0.17, -0.15], 0.068], [1.55, 0.4, [0.24, 0.07, -0.16], 0.062], [1.75, 0.1, [0.22, -0.03, -0.18], 0.056], [2.4, 0.9, [0.1, 0.2, -0.28], 0.07], [2.3, 0.5, [0.18, 0.1, -0.27], 0.066], [2.6, 0.2, [0.1, 0.0, -0.3], 0.062]];
    fan.forEach(([az, el, tip, w], i) => (az ? [1, -1] : [1]).forEach((s) => lock(s * az, el, [s * tip[0], tip[1] + (s < 0 ? 0.01 : 0), tip[2]], w, w * 0.62, { bend: [0, 0.06, 0.04], bone: el > 0.6 ? B.hairT : B.hairB, up: norm([s * tip[0] * 2, 0.8, 0.3]), shade: 0.95 + (i % 3) * 0.07, nv: 10 })));
    for (const [az, tip, w] of [[0.1, [0.04, 0.27, 0.02], 0.066], [0.55, [0.15, 0.24, 0.0], 0.062], [-0.4, [-0.1, 0.26, 0.01], 0.064], [1.0, [0.22, 0.16, -0.02], 0.056], [-0.9, [-0.21, 0.18, -0.01], 0.058]])
      lock(az, 0.62, tip, w, 0.04, { bend: [0, 0.03, 0.04], bone: B.hairF, sway: 0.6, up: [tip[0] * 2, 0.4, 1], shade: 1.1, push: 0.035, r0: 0.97, root: 0.55, nv: 10 });
    // two sharp strands over the brow
    H.flow(-0.45, 0.85, -0.3, -0.1, 1.16, 0.03, 0.02, { lift: 0.3, lift2: 0.1, sharp: 1.4, bone: B.hairF });
    H.flow(0.6, 0.85, 0.78, -0.08, 1.16, 0.03, 0.02, { lift: 0.3, lift2: 0.1, sharp: 1.4, bone: B.hairF });
    for (let i = 0; i < 7; i++) { const a = lerp(-1.1, 1.1, i / 6); H.spike(PI + a, -0.4, [0.4, -1, a * 0.3], 0.11 + j(0.01), 0.056, 0.03, { bend: [0.25, 0, 0], shade: 0.85, upY: 0.2 }); }
    burns(-0.7, 0.034);
    // forehead band with a metal plate
    const R = rotX(-0.2), c0 = C(0, 0.06, -0.01);
    b.sweep((t) => { const a = t * TAU; return add(c0, R([Math.sin(a) * 0.165, 0, Math.cos(a) * (Math.cos(a) > 0 ? 0.18 : 0.178)])); }, () => [0.02, 0.008], { nu: 8, nv: 36, shape: rrect(0.6), up: (t, p) => norm([p[0], 0, p[2]]), c: tie, w: B.head });
    b.blob(add(c0, R([0, 0, 0.188])), [0.05, 0.022, 0.008], { c: 0xc8ccd8, k: K.metal, w: B.head, e1: 0.4, nu: 12, nv: 6, rot: R });
    b.blob(add(c0, R([0, 0, 0.197])), [0.012, 0.012, 0.005], { c: L.acc, k: K.gloss, w: B.head, e1: 1.6, nu: 8, nv: 6, rot: R, line: 0.3 });
    for (const s of [1, -1]) b.sweep(spline([add(c0, R([0, 0, -0.17])), add(c0, [s * 0.05, -0.05, -0.27]), add(c0, [s * 0.1, -0.16, -0.32]), add(c0, [s * 0.13, -0.26, -0.3])]), (t) => [0.018 * (1 + 0.3 * t) * (t > 0.95 ? 0.3 : 1), 0.005], { nu: 6, nv: 12, shape: rrect(0.5), up: [0, 0.3, -1], c: tie, fn: (u, v, q) => (q.w = [[B.head, 1 - v], [B.hairX, v]]) });
  },

  // Waist-length straight hair, blunt fringe and long locks over the shoulders.
  sabrina(S) {
    const { H, R, lo } = S;
    H.cap((a) => lowF(a), 1.07);
    mane(S, { end: 0.84, w: 0.18, z: -0.16, rise: 0.14, vary: 0.03, sharp: 1.1, a0: 1.3, spread: 1.15, mid: 0.92 });
    // outer layer for depth
    for (let i = 0; i < 9; i++) {
      const c = lerp(-1, 1, i / 8), az = PI + c * 1.5, sx = Math.sin(az), cz = Math.cos(az), ey = 0.95 + 0.08 * c * c + (i % 2) * 0.05;
      const path = spline([scalp(az, 1.35, 0.97), scalp(az, 0.6, 1.24), [sx * 0.178, 1.4, cz * 0.188 - 0.02], [sx * 0.165, 1.24, -0.17 + (cz + 0.6) * 0.06], [sx * 0.22, ey - 0.04 * c * c, -0.19 + (cz + 0.5) * 0.08]]);
      H.clump(path(0), path(0), path(0), path(1), 0.05, 0.026, { path, nv: lo ? 10 : 16, sharp: 1.2, full: 0.4, up: radialUp, wfn: longW(0.65), shade: 1.04 + 0.1 * R() });
    }
    // parted fringe with a long centre point
    const fr = [[0.08, 0.1, -0.1, 0.03], [0.15, 0.32, 0.03, 0.036], [0.25, 0.55, 0.02, 0.038], [0.4, 0.78, -0.02, 0.04], [0.55, 0.98, -0.15, 0.04]];
    both((s) => { for (const [a, a2, e2, w] of fr) H.flow(s * a, 1.25, s * a2, e2, 1.13, w, 0.022, { lift: 0.15, sharp: 1.15, bone: B.hairF, sway: 0.4, nv: 10, shade: 1.02 + 0.06 * R() }); });
    both((s) => {
      // cheek locks
      let path = spline([scalp(s * 0.9, 0.95, 0.97), scalp(s * 1.08, 0.3, 1.2), [s * 0.14, 1.35, 0.075], [s * 0.128, 1.3, 0.08]]);
      H.clump(path(0), path(0), path(0), path(1), 0.034, 0.02, { path, nv: 10, bone: side(s), sway: 0.6, sec: blunt(0.034, 0.02, 0.85), shade: 1.08 });
      // long front locks resting on the chest
      const wfn = (v) => { const c = ss(0.35, 0.75, v); return [[B.head, (1 - c) * 0.7], [side(s), (1 - c) * 0.3], [B.chest, c]]; };
      for (const [dx, dz, e, w] of [[0, 0, 0.98, 0.034], [0.03, -0.035, 1.05, 0.03], [-0.018, 0.012, 1.08, 0.02]]) {
        path = spline([scalp(s * 1.1, 0.9, 0.97), scalp(s * 1.3, 0.3, 1.24), [s * (0.155 + dx * 0.5), 1.33, 0.04 + dz], [s * (0.13 + dx), 1.23, 0.08 + dz], [s * (0.105 + dx), 1.14, 0.125 + dz * 0.6], [s * (0.09 + dx * 1.3), e, 0.14 + dz * 0.4]]);
        H.clump(path(0), path(0), path(0), path(1), w, 0.022, { path, nv: 16, sharp: 1.3, full: 0.4, up: norm([s * 0.5, 0.1, 1]), wfn, shade: dx > 0 ? 0.93 : dx < 0 ? 1.12 : 1.03 });
      }
    });
  },

  // Bald, with bushy white tufts, heavy brows and a grand walrus moustache.
  blaine(S) {
    const { H } = S;
    horseshoe(S, { a0: 1.35, top: 0.28, vol: 0.14, sharp: 1 });
    both((s) => { for (let i = 0; i < 4; i++) H.spike(s * (1.6 + i * 0.3), 0.12 - i * 0.08, [1, 0.35 - i * 0.3, -s * 0.6], 0.11 - i * 0.008, 0.05, 0.036, { bend: [0.1, 0.3, 0], sharp: 1.1, bone: side(s) }); });
    stache(S, [[0.0, 0.012, 0.136], [0.025, 0.014, 0.15], [0.058, 0.0, 0.142], [0.09, -0.018, 0.122], [0.115, -0.024, 0.104]], 0.023, 0.018, { full: 0.4 });
    stache(S, [[0.01, 0.0, 0.134], [0.035, -0.004, 0.148], [0.06, -0.02, 0.138], [0.08, -0.042, 0.122]], 0.016, 0.014, { shade: 0.93 });
    stache(S, [[0.01, 0.01, 0.134], [0.04, 0.012, 0.146], [0.075, 0.004, 0.13], [0.1, 0.0, 0.11]], 0.011, 0.01, { shade: 1.05, sharp: 1.2 });
    brows(S, { w: 0.012, tilt: 0.008, len: 0.075, drop: 0.004, dy: 0.008 });
  },

  // Slicked straight back with a sharp widow's peak.
  giovanni(S) {
    const { H, sweep, burns, j } = S;
    const low = prof1([[0, 0.38], [0.2, 0.47], [0.55, 0.56], [0.9, 0.3], [1.15, -0.3], [1.4, -0.1], [1.75, -0.2], [2.1, -0.7], [2.6, -0.95], [3.15, -1.0]]);
    sleek(S, low);
    for (let i = 0; i < 11; i++) {
      const x = lerp(-0.85, 0.85, i / 10), k = Math.abs(x);
      sweep(x, 0.44 + 0.12 * gauss(k - 0.5, 0.25) - 0.3 * k * k * k, 3.75 + j(0.1), 0.04 * Math.sign(x), 1.02, 1.24 + 0.14 * (1 - k), 1.12, 0.054, 0.034, { sharp: 0.9, full: 0.2, root: 0.8, bone: B.hairT, sway: 0.2, shade: 0.94 + 0.08 * (i % 3), nv: 16 });
    }
    both((s) => {
      for (let i = 0; i < 4; i++) H.flow(s * (1.0 + i * 0.12), 0.42 - i * 0.2, s * (2.6 + i * 0.12), 0.4 - i * 0.32, 1.14, 0.05, 0.028, { lift: 0.12, sharp: 1, nv: 10, sway: 0.2 });
    });
    for (let i = 0; i < 9; i++) { const az = lerp(1.9, TAU - 1.9, i / 8); H.flow(az, 0.3, az, -1.05, 1.08, 0.05, 0.026, { lift: 0.1, sharp: 1, sway: 0.2, shade: 0.9 }); }
    burns(-0.55, 0.03);
  },

  // High, heavy ponytail with a side-swept fringe.
  lorelei({ H, b, combed, bangs, tie, R, lo }) {
    H.cap((a) => lowF(a), 1.07);
    combed([PI, 0.55]);
    bangs([[-0.4, 0.95, -0.3, 0.056], [-0.35, 0.68, -0.12, 0.058], [-0.3, 0.4, -0.04, 0.056], [-0.3, 0.1, 0.04, 0.052], [-0.35, -0.18, 0.1, 0.048], [-0.5, -0.7, -0.04, 0.054], [-0.55, -0.98, -0.3, 0.054]], { lift: 0.2, lift2: 0.06, r: 1.16, sharp: 1.1, th: 0.03, nv: 11 });
    both((s) => {
      H.clump(scalp(s * 0.9, 0.85, 0.95), scalp(s * 1.18, 0.35, 1.28), [s * 0.155, 1.34, 0.07], [s * 0.12, 1.24, 0.08], 0.036, 0.022, { sharp: 1.2, full: 0.35, nv: 12, bone: side(s) });
      H.clump(scalp(s * 1.05, 0.8, 0.95), scalp(s * 1.38, 0.3, 1.28), [s * 0.165, 1.36, 0.03], [s * 0.15, 1.29, 0.03], 0.03, 0.02, { sharp: 1.2, full: 0.35, nv: 10, bone: side(s), shade: 0.92 });
    });
    const r0 = scalp(PI, 0.55, 1.12);
    b.blob(r0, [0.045, 0.045, 0.035], { c: tie, k: K.gloss, w: B.head, nu: 12, nv: 8 });
    const wfn = (v) => { const f = ss(0.05, 0.6, v), c = ss(0.5, 1, v) * 0.4; return [[B.head, 1 - f], [B.hairX, f - c], [B.chest, c]]; };
    const n = lo ? 9 : 13;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, ox = Math.cos(a), oz = Math.sin(a), len = 0.56 + 0.08 * R() - 0.06 * Math.abs(ox);
      // drifts to one side so it shows from the front
      const path = spline([r0, add(r0, [ox * 0.03, 0.07 + oz * 0.02, -0.08]), add(r0, [0.03 + ox * 0.07, -0.04, -0.17 + oz * 0.04]), add(r0, [0.07 + ox * 0.08, -len * 0.55, -0.17 + oz * 0.045]), add(r0, [0.1 + ox * 0.07, -len, -0.13 + oz * 0.04])]);
      H.clump(r0, r0, r0, path(1), 0.06, 0.042, { path, nv: lo ? 12 : 18, sharp: 1, full: 0.35, root: 0.45, up: norm([ox, 0.3, oz - 0.3]), nb: 0.2, wfn, shade: 0.92 + 0.16 * R() });
    }
  },

  // Long wild mane bound in a high topknot, with a cloth headband.
  bruno({ H, b, L, lock, tie, R, j, lo }) {
    H.cap((a) => lowHigh(a), 1.08);
    for (let i = 0; i < 9; i++) {
      const x = lerp(-1.1, 1.1, i / 8), p0 = scalp(x, 0.45 - 0.3 * Math.abs(x), 0.97), p3 = scalp(PI, 0.9, 1.1);
      H.clump(p0, scalp(x, 1.0, 1.25), add(mix3(scalp(x, 1.3, 1.25), p3, 0.5), [0, 0.07, -0.02]), p3, 0.055, 0.03, { sharp: 0.7, sway: 0.1, root: 0.6, shade: 0.95 + 0.1 * R() });
    }
    for (let i = 0; i < 11; i++) { const az = lerp(1.3, TAU - 1.3, i / 10); H.flow(az, -0.8 + 0.4 * (1 - Math.sin((i / 10) * PI)), lerp(az, PI, 0.7), 0.85, 1.08, 0.055, 0.028, { lift: 0.12, sharp: 0.7, sway: 0.1 }); }
    // loose spikes at the temples and nape
    both((s) => {
      H.clump(scalp(s * 1.0, 0.5, 0.97), scalp(s * 1.15, 0.1, 1.2), [s * 0.16, 1.36, 0.07], [s * 0.15, 1.27, 0.06], 0.034, 0.022, { sharp: 1.3, nv: 10, bone: side(s) });
      lock(s * 1.9, -0.2, [s * 0.24, -0.12, -0.16], 0.055, 0.034, { bone: B.hairB, bend: [0, 0.03, 0] });
      lock(s * 2.5, -0.4, [s * 0.14, -0.22, -0.22], 0.058, 0.034, { bone: B.hairB, bend: [0, 0.02, -0.04], shade: 0.9 });
    });
    H.flow(0.2, 0.85, -0.1, -0.08, 1.16, 0.032, 0.02, { lift: 0.3, lift2: 0.1, sharp: 1.4, bone: B.hairF });
    H.flow(-0.45, 0.85, -0.65, 0.0, 1.16, 0.03, 0.02, { lift: 0.3, lift2: 0.1, sharp: 1.4, bone: B.hairF });
    // topknot bursting up and falling behind
    const r0 = scalp(PI, 0.95, 1.12);
    b.blob(r0, [0.05, 0.04, 0.05], { c: tie, w: B.head, nu: 12, nv: 8 });
    const wfn = (v) => { const f = ss(0.1, 0.7, v), c = ss(0.6, 1, v) * 0.35; return [[B.head, 1 - f], [B.hairX, f - c], [B.chest, c]]; };
    b.sweep(spline([r0, add(r0, [0, 0.08, -0.08]), add(r0, [0, 0.02, -0.18]), add(r0, [0, -0.2, -0.22]), add(r0, [0, -0.36, -0.23])]), (t) => { const g = Math.sin(Math.min(1, t * 1.05 + 0.1) * PI) * (t > 0.99 ? 0 : 1); return [0.03 * (1 - t) + 0.11 * g, 0.025 * (1 - t) + 0.035 * g]; },
      { nu: 14, nv: 12, up: [0, 0.3, -1], c: tint(L.hair, 0.8), k: K.hair, f: 1, fn: (u, v, q) => { q.w = wfn(v); q.ao = 0.7; } });
    const n = lo ? 11 : 15;
    for (let i = 0; i < n; i++) {
      const c = lerp(-1, 1, i / (n - 1)), lay = i % 3, len = [0.5, 0.36, 0.24][lay] + 0.06 * (1 - Math.abs(c)) + j(0.04), sp = [0.26, 0.32, 0.3][lay];
      const path = spline([r0, add(r0, [c * 0.07, 0.13 + lay * 0.03, -0.04]), add(r0, [c * 0.19, 0.1 + lay * 0.03, -0.16 - lay * 0.04]), add(r0, [c * sp * 0.85, -len * 0.45, -0.23 - lay * 0.04]), add(r0, [c * (sp + 0.06), -len, -0.25 - lay * 0.06])]);
      H.clump(r0, r0, r0, path(1), 0.08, 0.05, { path, nv: lo ? 10 : 14, sharp: 1.35, full: 0.35, root: 0.45, up: norm([c * 0.8, 0.4, -1]), nb: 0.2, wfn, shade: 0.92 + 0.08 * lay + 0.08 * R() });
    }
    for (let i = -2; i <= 2; i++) H.clump(r0, add(r0, [i * 0.04, 0.1, 0.0]), add(r0, [i * 0.09, 0.17, -0.08]), add(r0, [i * 0.13, 0.2 - Math.abs(i) * 0.03, -0.2]), 0.06, 0.04, { sharp: 1.4, full: 0.35, root: 0.5, up: [i * 0.3, 0.6, 1], nb: 0.2, bone: B.hairT, sway: 0.6, nv: 10, shade: 1.1 });
    const R2 = rotX(-0.2), c0 = C(0, 0.065, -0.01);
    b.sweep((t) => { const a = t * TAU; return add(c0, R2([Math.sin(a) * 0.166, 0, Math.cos(a) * (Math.cos(a) > 0 ? 0.18 : 0.178)])); }, () => [0.02, 0.009], { nu: 8, nv: 36, shape: rrect(0.6), up: (t, p) => norm([p[0], 0, p[2]]), c: tie, w: B.head });
  },

  // Tall swept-up bouffant with flicked ends.
  agatha({ H, b, L, sweep, lock, R, j }) {
    H.cap((a) => lowHigh(a), 1.08);
    b.blob(C(0, 0.11, -0.02), [0.14, 0.11, 0.14], { c: tint(L.hair, 0.88), c2: L.hair2, k: K.hair, w: B.head, nu: 18, nv: 12, f: 1 });
    for (let i = 0; i < 11; i++) {
      const x = lerp(-0.85, 0.85, i / 10), k = Math.abs(x);
      sweep(x, 0.48 - 0.25 * k * k, 3.5 + j(0.1), 0.12, 1.0, 1.5 + 0.3 * (1 - k), 1.3, 0.066, 0.045, { sharp: 0.9, full: 0.25, root: 0.6, bone: B.hairT, sway: 0.3, shade: 0.95 + 0.06 * (i % 3), nv: 14 });
    }
    for (const [az, tip, w] of [[-0.6, [-0.1, 0.3, 0.0], 0.07], [-0.2, [0.0, 0.33, 0.0], 0.075], [0.25, [0.1, 0.31, -0.01], 0.072], [0.7, [0.19, 0.25, -0.03], 0.066], [-0.95, [-0.2, 0.22, -0.04], 0.062]])
      lock(az, 0.5, tip, w, 0.045, { bend: [0, 0.05, 0.1], bone: B.hairF, sway: 0.4, up: [tip[0] * 2, 0.6, 1], shade: 1.06, push: 0.04, r0: 0.97, root: 0.6, sharp: 1.1, nv: 12 });
    both((s) => {
      for (let i = 0; i < 3; i++) lock(s * (1.2 + i * 0.3), 0.4 - i * 0.25, [s * (0.25 - i * 0.01), 0.14 - i * 0.1, -0.1 - i * 0.04], 0.064, 0.042, { bend: [s * 0.02, -0.04, 0.03], bone: side(s), sharp: 1.15, sway: 0.5, shade: 0.95 + 0.05 * i, nv: 10 });
      lock(s * 2.3, 0.6, [s * 0.16, 0.22, -0.24], 0.07, 0.045, { bend: [0, 0.05, 0], sharp: 1.1, up: [0, 1, -0.3] });
    });
    for (let i = 0; i < 9; i++) { const a = lerp(-1.3, 1.3, i / 8); H.spike(PI + a, -0.1 - 0.2 * (i % 2), [0.8, -0.5 + (i % 2) * -0.4, a * 0.3], 0.13, 0.064, 0.04, { bend: [0.3, -0.2, 0], sharp: 1.1, shade: 0.9 + 0.1 * R(), upY: 0.6 }); }
  },

  // Great swept-back blades of red hair.
  lance({ H, lock, burns, j }) {
    H.cap((a) => lowHigh(a), 1.08);
    const blade = (az, el, tip, w, o = {}) => lock(az, el, tip, w, w * 0.6, { bend: [tip[0] * 0.1, 0.08, 0.06], sharp: 1.5, up: norm([tip[0] * 2.5, 0.7, 0.4]), nv: 12, ...o });
    const fan = [[0, 1.05, [0, 0.36, -0.2], 0.085], [0.6, 0.95, [0.14, 0.33, -0.2], 0.082], [1.1, 0.8, [0.25, 0.26, -0.18], 0.078], [1.45, 0.55, [0.3, 0.15, -0.18], 0.072], [1.65, 0.25, [0.28, 0.04, -0.2], 0.064], [1.9, -0.05, [0.23, -0.07, -0.22], 0.058],
      [2.5, 1.0, [0.1, 0.27, -0.34], 0.08], [2.3, 0.6, [0.2, 0.16, -0.33], 0.075], [PI, 0.6, [0, 0.15, -0.38], 0.08], [2.7, 0.2, [0.1, 0.02, -0.35], 0.07]];
    fan.forEach(([az, el, tip, w], i) => (az && az < 3 ? [1, -1] : [1]).forEach((s) => blade(s * az, el, [s * tip[0], tip[1], tip[2]], w, { bone: el > 0.6 ? B.hairT : B.hairB, shade: 0.94 + (i % 3) * 0.07, bend: [s * tip[0] * 0.1, 0.08, 0.05] })));
    for (const [az, tip, w] of [[0, [0, 0.36, 0.0], 0.075], [0.45, [0.13, 0.33, -0.02], 0.072], [-0.45, [-0.13, 0.33, -0.02], 0.072], [0.9, [0.24, 0.25, -0.04], 0.066], [-0.9, [-0.24, 0.25, -0.04], 0.066]])
      blade(az, 0.48, tip, w, { bend: [0, 0.03, 0.1], bone: B.hairF, sway: 0.6, up: [tip[0] * 2, 0.4, 1], shade: 1.1, push: 0.035, r0: 0.97, root: 0.55 });
    // signature strands falling over the forehead
    for (const [a, a2, e2, w] of [[-0.15, 0.08, -0.2, 0.036], [0.1, 0.3, -0.06, 0.032], [-0.4, -0.55, -0.04, 0.032], [0.6, 0.85, -0.15, 0.034], [-0.65, -0.88, -0.15, 0.034]])
      H.flow(a, 0.85, a2, e2, 1.15, w, 0.022, { lift: 0.16, sharp: 1.4, bone: B.hairF, nv: 10 });
    for (let i = 0; i < 7; i++) { const a = lerp(-1.1, 1.1, i / 6); H.spike(PI + a, -0.4, [0.4, -1, a * 0.3], 0.12 + j(0.01), 0.058, 0.032, { bend: [0.25, 0, 0], shade: 0.85, upY: 0.2 }); }
    burns(-0.65, 0.034);
  },

  // Bald crown, soft white sides and long drooping brows.
  fuji(S) {
    const { H } = S;
    horseshoe(S, { a0: 1.3, top: 0.25, vol: 0.16, sharp: 0.65 });
    both((s) => { for (let i = 0; i < 3; i++) H.flow(s * (1.5 + i * 0.35), 0.1, s * (1.7 + i * 0.35), -0.5 - i * 0.15, 1.24, 0.05, 0.036, { lift: 0.22, lift2: 0.1, sharp: 0.6, sway: 0.3, shade: 1.04 }); });
    brows(S, { w: 0.011, tilt: -0.003, len: 0.08, drop: -0.025, dy: 0.002 });
    // small chin tuft
    for (let i = -1; i <= 1; i++) H.clump(C(i * 0.014, -0.132, 0.104), C(i * 0.016, -0.15, 0.122), C(i * 0.01, -0.175, 0.115), C(i * 0.005, -0.19 + Math.abs(i) * 0.012, 0.105), 0.016, 0.014, { sway: 0.2, bone: B.hairF, up: [0, 0, 1], nb: 0.2, nv: 6 });
  },

  captain(S) {
    underHat(S, { burn: -0.7 });
    stache(S, [[0.0, 0.004, 0.136], [0.03, 0.004, 0.15], [0.06, -0.01, 0.14], [0.085, -0.012, 0.124], [0.1, 0.004, 0.114]], 0.017, 0.015, { sharp: 1.1 });
    brows(S, { w: 0.012, tilt: 0.006, len: 0.075, drop: 0.0, dy: 0.004 });
  },

  // Neat side-parted grey hair.
  president(S) {
    const { H, back, burns, sweep, j } = S;
    const low = prof1([[0, 0.48], [0.3, 0.52], [0.6, 0.56], [0.95, 0.3], [1.15, -0.3], [1.4, -0.1], [1.75, -0.2], [2.1, -0.7], [2.6, -0.95], [3.15, -1.0]]);
    sleek(S, low);
    back({ n: 13, end: -0.95, r: 1.1, w: 0.058, sharp: 0.85, lift: 0.12, layer: false });
    for (let i = 0; i < 10; i++) {
      const x = lerp(-0.85, 0.7, i / 9), k = Math.abs(x);
      sweep(x, 0.52 + 0.06 * gauss(k - 0.5, 0.25) - 0.3 * k * k * k, 3.4 + j(0.1), 0.3, 1.02, 1.2 + 0.12 * ss(-0.6, 0.3, x), 1.2, 0.058, 0.034, { sharp: 0.95, root: 0.75, bone: B.hairT, sway: 0.3, shade: 0.95 + 0.06 * (i % 3), nv: 14 });
    }
    for (const [az, tip, w] of [[-0.5, [0.02, 0.21, 0.06], 0.055], [-0.2, [0.1, 0.21, 0.04], 0.058], [0.15, [0.16, 0.18, 0.02], 0.056], [0.5, [0.19, 0.13, -0.02], 0.05]])
      S.lock(az, 0.55, tip, w, 0.034, { bend: [0, 0.05, 0.06], bone: B.hairF, sway: 0.4, up: [tip[0] * 2, 0.8, 1], shade: 1.08, push: 0.03, r0: 0.98, root: 0.6, sharp: 1.1, nv: 10 });
    both((s) => { for (let i = 0; i < 3; i++) H.flow(s * (1.05 + i * 0.12), 0.4 - i * 0.2, s * 2.3, 0.35 - i * 0.3, 1.2, 0.05, 0.03, { lift: 0.15, sharp: 0.95 }); });
    burns(-0.5, 0.034);
    stache(S, [[0.0, 0.004, 0.136], [0.02, 0.005, 0.148], [0.042, -0.002, 0.14], [0.06, -0.012, 0.126]], 0.013, 0.012);
  },

  safariman(S) {
    underHat(S, { sharp: 1.1, burn: -0.65 });
    stache(S, [[0.0, 0.02, 0.138], [0.03, 0.02, 0.152], [0.065, 0.012, 0.142], [0.095, 0.02, 0.122], [0.11, 0.042, 0.112]], 0.015, 0.014, { sharp: 1.2 });
    stache(S, [[0.03, 0.012, 0.142], [0.05, 0.006, 0.144], [0.072, -0.002, 0.134], [0.09, -0.002, 0.122]], 0.01, 0.01, { shade: 0.92 });
    brows(S, { w: 0.011, tilt: 0.004, len: 0.07, drop: 0.0 });
  },
};
