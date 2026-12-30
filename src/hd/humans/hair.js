import { K, clamp, lerp, ss, TAU, add, mad, norm, mix3, bez, prof1, tint, col, rng } from './geo.js';
import { B } from './rig.js';
import { HC, CAP } from './head.js';
import { buildStyle, buildBeard } from './styles.js';
import { hatClip } from './hats.js';

// scalp ellipsoid
export const SC = [0, HC[1] + 0.012, HC[2] - 0.012], SR = [0.138, 0.152, 0.150];
export const scalp = (az, el, r = 1) => {
  const c = Math.cos(el);
  const cz = Math.cos(az);
  return [SC[0] + Math.sin(az) * c * SR[0] * r, SC[1] + Math.sin(el) * SR[1] * r, SC[2] + cz * c * (cz > 0 ? 0.162 : SR[2]) * r];
};
export const out = (p) => norm([(p[0] - SC[0]) / SR[0], (p[1] - SC[1]) / SR[1], (p[2] - SC[2]) / SR[2]]);

function hairBone(p) {
  const x = p[0], y = p[1] - SC[1], z = p[2] - SC[2];
  if (y > 0.12) return B.hairT;
  if (z > 0.08 && Math.abs(x) < 0.1) return B.hairF;
  if (Math.abs(x) > 0.09 && z > -0.08) return x > 0 ? B.hairL : B.hairR;
  return B.hairB;
}

export function hairKit(b, L) {
  const R = rng(L.seed ?? 7);
  const base = col(L.hair), tip = col(L.hair2 ?? L.hair);
  const lo = b.q < 0.8;
  // ridged lens section: outside (+y) has a soft crest
  const lens = (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s > 0 ? (1 - Math.pow(Math.abs(c), 1.5)) * 0.6 + s * 0.4 : s * 0.6]; };
  const kit = {
    R,
    clump(p0, p1, p2, p3, w, th, o = {}) {
      const seed = R();
      const bone = o.bone ?? hairBone(p3);
      const sway = o.sway ?? 1, sharp = o.sharp ?? 1, full = o.full ?? 0.25, shade = o.shade ?? 1;
      const upf = o.up ? (typeof o.up === 'function' ? o.up : () => o.up) : (t, p) => out(p);
      const clip = kit.clip;
      b.sweep(o.path || ((t) => bez(p0, p1, p2, p3, t)), (t) => {
        const grow = lerp(o.root ?? 0.75, 1, ss(0, full, t));
        const x = clamp((t - full * 0.7) / (1 - full * 0.7));
        const tp = Math.pow(Math.max(0, 1 - Math.pow(x, 1.5)), sharp);
        if (o.sec) return o.sec(t);
        return [w * grow * tp, th * grow * Math.pow(tp, 0.8)];
      }, {
        nu: o.nu ?? (lo ? 6 : 8), nv: o.nv ?? (lo ? 6 : 8), up: upf, shape: lens, twist: o.twist,
        c: tint(o.c ?? base, shade), c2: tint(o.c2 ?? tip, shade), k: K.hair, e: seed, line: o.line ?? 0.9,
        fn: (u, v, q, s) => {
          const f = ss(0.2, 1, v) * sway;
          q.w = o.wfn ? o.wfn(v, q.p) : [[B.head, 1 - f], [bone, f]];
          q.n = out(q.p); q.nb = o.nb ?? 0.4;
          q.ao = lerp(0.6, 1, ss(0, 0.4, v)) * (s[1] < -0.01 ? 0.7 : 1) * (o.ao ?? 1);
          if (clip) q.p = clip(q.p);
        },
      });
    },
    flow(az, el, az2, el2, r2, w, th, o = {}) {
      const r0 = o.r0 ?? 0.93, lift = o.lift ?? 0.12;
      const p0 = scalp(az, el, r0), p3 = o.tip ?? scalp(az2, el2, r2);
      const p1 = scalp(lerp(az, az2, 0.3), lerp(el, el2, 0.3), 1 + lift);
      const p2 = o.p2 ?? scalp(lerp(az, az2, 0.72), lerp(el, el2, 0.72), lerp(1 + lift, r2, 0.55) + (o.lift2 ?? 0.04));
      kit.clump(p0, p1, p2, p3, w, th, o);
    },
    // A spike leaving the scalp: starts at (az,el), travels ln along dir (in the local frame: [out, up, side]).
    spike(az, el, d, ln, w, th, o = {}) {
      const p0 = scalp(az, el, o.r0 ?? 0.95);
      const n = norm([Math.sin(az), 0, Math.cos(az)]), sd = [Math.cos(az), 0, -Math.sin(az)];
      const W = (v) => [n[0] * v[0] + sd[0] * v[2], v[1], n[2] * v[0] + sd[2] * v[2]];
      const dir = norm(W(d));
      const bend = W(o.bend ?? [0.3, 0.2, 0]);
      const p3 = mad(p0, dir, ln);
      const p1 = mad(mad(p0, dir, ln * 0.3), bend, ln);
      const p2 = mad(mad(p0, dir, ln * 0.68), bend, ln * 0.8);
      kit.clump(p0, p1, p2, p3, w, th, { sharp: 1.25, up: o.up ?? norm(add(n, [0, o.upY ?? 0.8, 0])), ...o });
    },
    cap(low, r = 1.03, o = {}) {
      b.grid(b.seg(48, 32), b.seg(10, 7), (u, v, q) => {
        const az = (u - 0.5) * TAU;
        const jag = Math.abs(az) < 1.1 ? 0.07 * Math.abs(((az * 4) % 1 + 1) % 1 - 0.5) * 2 : 0;
        const el = lerp(low(Math.abs(az)) - jag, o.top ?? 1.5707, v);
        q.p = scalp(az, el, r * lerp(0.93, 1, ss(0, 0.2, v)));
        if (kit.clip) q.p = kit.clip(q.p);
        q.u = 0.25; q.v = 0.2;
        q.ao = 0.65;
      }, { c: tint(base, 0.85), c2: tint(base, 0.85), k: K.hair, w: B.head, wrap: true, in: SC, e: 0.3, f: 1 });
    },
  };
  return kit;
}

const lowStd = prof1([[0, 0.42], [0.7, 0.3], [1.05, -0.05], [1.25, -0.35], [1.4, -0.1], [1.75, -0.12], [2.1, -0.55], [2.6, -0.78], [3.15, -0.82]]);

export function buildHair(b, L) {
  const H = hairKit(b, L), R = H.R, j = (a) => (R() - 0.5) * 2 * a;
  const st = L.hairStyle;
  const both = (f) => { f(1); f(-1); };
  const PI = Math.PI;
  if (L.hatStyle === 'redcap' || L.hatStyle === 'cap') {
    // keep hair tucked inside the crown
    const ca = Math.cos(CAP.tilt), sa = Math.sin(CAP.tilt);
    H.clip = (p) => {
      const y = p[1] - CAP.c[1], z = p[2] - CAP.c[2];
      const ly = y * ca + z * sa, lz = -y * sa + z * ca;
      if (ly < -0.03) return p;
      const k = ss(-0.03, 0.005, ly);
      const r = Math.hypot(p[0] / (CAP.r[0] - 0.012), Math.max(0, ly) / (CAP.r[1] - 0.012), lz / (CAP.r[2] - 0.012));
      const lim = lerp(1.6, 1, k);
      if (r <= lim) return p;
      const s = lim / r, ny = ly > 0 ? ly * s : ly, nz = lz * s;
      return [p[0] * s, CAP.c[1] + ny * ca - nz * sa, CAP.c[2] + ny * sa + nz * ca];
    };
  } else if (L.cast) {
    H.clip = hatClip(L);
  } else if (L.hatStyle === 'straw') {
    H.clip = (p) => { const y = p[1] - (HC[1] + 0.07) + (p[2]) * 0.1; if (y < -0.01) return p; const r = Math.hypot(p[0], p[2] + 0.005); const lim = lerp(0.3, 0.14, ss(-0.01, 0.01, y)); return r > lim ? [(p[0] * lim) / r, p[1], (p[2] * lim) / r] : p; };
  }

  if (L.cast && (L.hairBuild?.(b, L, H) || buildStyle(b, L, H, st, !!H.clip))) { if (L.beardStyle) { H.clip = null; buildBeard(b, L, H); } return; }

  if (st === 'red') {
    const lowR = prof1([[0, 0.26], [0.7, 0.2], [1.05, -0.05], [1.25, -0.35], [1.4, -0.1], [1.75, -0.12], [2.1, -0.55], [2.6, -0.75], [3.15, -0.8]]);
    H.cap((a) => lowR(a), 1.04, { top: 0.8 });
    // nape
    for (const [a, ln] of [[0, 0.11], [0.45, 0.105], [0.9, 0.09]]) for (const s of a ? [1, -1] : [1])
      H.spike(PI + s * a, -0.35, [0.15, -1, s * 0.25], ln, 0.055, 0.032, { bend: [0.3, 0, 0], shade: 0.85, upY: 0.2, r0: 0.9 });
    // mid
    for (const [a, ln, o2] of [[0.24, 0.135, 0.5], [0.72, 0.14, 0.6], [1.18, 0.12, 0.55]]) both((s) =>
      H.spike(PI + s * a, -0.15, [o2, -0.85, s * 0.35], ln, 0.062, 0.036, { bend: [0.35, 0.1, 0], shade: 0.97, upY: 0.4, r0: 0.9 }));
    // flaring crown under the rim
    for (const [a, ln, up] of [[0, 0.13, -0.6], [0.5, 0.15, -0.42], [1.0, 0.15, -0.3]]) for (const s of a ? [1, -1] : [1])
      H.spike(PI + s * a, 0.0, [0.8, up, s * 0.3], ln, 0.066, 0.04, { bend: [0.25, 0.05, 0], shade: 1.12, upY: 0.9, r0: 0.85 });
    both((s) => {
      H.flow(s * 1.13, 0.35, s * 1.1, -0.62, 1.0, 0.032, 0.02, { lift: 0.07, sharp: 1.2 });
      H.flow(s * 1.3, 0.35, s * 1.34, -0.38, 1.1, 0.032, 0.02, { lift: 0.08 });
      H.spike(s * 1.55, 0.1, [0.75, -0.5, s * 0.55], 0.11, 0.045, 0.028, { bend: [0.3, 0.1, 0], r0: 0.88 });
      H.spike(s * 1.85, -0.2, [0.45, -0.9, 0], 0.11, 0.045, 0.028, { bend: [0.3, 0, 0], upY: 0.3 });
    });
    const bangs = [[-0.78, -0.92, -0.14, 0.04], [-0.5, -0.62, 0.0, 0.044], [-0.2, -0.32, -0.12, 0.042], [0.08, 0.1, -0.03, 0.042], [0.38, 0.52, 0.01, 0.044], [0.72, 0.9, -0.14, 0.04]];
    for (const [a, a2, e2, w] of bangs) H.flow(a, 0.65, a2, e2, 1.06, w, 0.022, { lift: 0.06, lift2: 0.03, r0: 0.95, root: 1, sharp: 1.0, sway: 0.5, bone: B.hairF });
    return;
  }

  if (st === 'blue') {
    H.cap((a) => lowStd(a), 1.06);
    // Big swept locks. [root az, el, tip offset from head centre, width]
    const C = (x, y, z) => [x, HC[1] + y, HC[2] + z];
    const lock = (az, el, tip, w, th, o = {}) => {
      const p0 = scalp(az, el, 0.85), p3 = mix3(p0, C(...tip), o.k ?? 0.86), n = out(p0);
      const bend = o.bend ?? [0, 0.03, 0.02];
      H.clump(p0, mad(mad(p0, n, 0.07), bend, 0.6), mad(mix3(p0, p3, 0.68), bend, 1), p3, w, th, { sharp: 1.5, full: 0.3, up: o.up ?? norm(add(n, [0, 0.2, 0.5])), bone: o.bone ?? B.hairT, nb: 0.35, ...o });
    };
    // crown fan, sweeping up, out and back
    const fan = [
      [0.0, 0.9, [0.03, 0.37, -0.04], 0.07], [0.5, 0.85, [0.14, 0.34, -0.04], 0.07], [-0.5, 0.85, [-0.13, 0.35, -0.06], 0.07],
      [1.0, 0.75, [0.23, 0.26, -0.05], 0.068], [-1.0, 0.75, [-0.23, 0.27, -0.04], 0.068],
      [1.35, 0.55, [0.25, 0.15, -0.07], 0.062], [-1.35, 0.55, [-0.25, 0.16, -0.08], 0.062],
      [1.6, 0.3, [0.23, 0.05, -0.10], 0.055], [-1.6, 0.3, [-0.23, 0.06, -0.10], 0.055],
      [2.4, 1.0, [0.10, 0.26, -0.22], 0.07], [-2.4, 1.0, [-0.10, 0.27, -0.21], 0.07],
      [3.14, 0.7, [0.0, 0.17, -0.30], 0.072], [2.3, 0.6, [0.18, 0.14, -0.24], 0.066], [-2.3, 0.6, [-0.18, 0.15, -0.24], 0.066],
      [2.7, 0.3, [0.09, 0.03, -0.30], 0.064], [-2.7, 0.3, [-0.09, 0.04, -0.30], 0.064],
      [2.0, 0.25, [0.21, 0.02, -0.20], 0.058], [-2.0, 0.25, [-0.21, 0.03, -0.20], 0.058],
    ];
    fan.forEach(([az, el, tip, w], i) => lock(az, el, tip, w, w * 0.62, { bend: [0, 0.03, Math.cos(az) * 0.02], bone: el > 0.6 ? B.hairT : B.hairB, shade: 0.95 + (i % 3) * 0.05, up: Math.cos(az) > -0.2 ? norm([tip[0] * 0.5, 0.1, 0.25]) : norm([-Math.sin(az) * 0.3 + 0.01, 1, 0.5]) }));
    // lower back
    for (let i = 0; i < 7; i++) { const a = lerp(-1.2, 1.2, i / 6); H.spike(PI + a, 0.0, [0.6, -0.7, a * 0.3], 0.13, 0.06, 0.036, { bend: [0.25, 0.1, 0], shade: 0.9, upY: 0.4 }); }
    for (let i = 0; i < 5; i++) { const a = lerp(-0.9, 0.9, i / 4); H.spike(PI + a, -0.35, [0.3, -1, a * 0.3], 0.11, 0.055, 0.03, { bend: [0.25, 0, 0], shade: 0.82, upY: 0.2 }); }
    // front: swept up forelock
    for (const [az, tip, w] of [[-0.1, [0.06, 0.27, 0.17], 0.06], [0.35, [0.16, 0.22, 0.15], 0.058], [-0.5, [-0.13, 0.24, 0.15], 0.058], [0.8, [0.21, 0.13, 0.11], 0.05], [-0.85, [-0.21, 0.14, 0.10], 0.05]])
      lock(az, 0.5, [tip[0] * 1.1, tip[1] + 0.02, tip[2] - 0.05], w, 0.036, { bend: [0, 0.01, 0.05], bone: B.hairF, up: [0, 0.5, 1], shade: 1.05, k: 0.9 });
    // hanging strands
    for (const [a, a2, e2, w] of [[-0.3, -0.12, -0.16, 0.034], [-0.05, 0.12, -0.02, 0.03], [0.5, 0.68, -0.08, 0.034], [-0.7, -0.85, -0.14, 0.034], [0.85, 0.98, -0.25, 0.03]])
      H.flow(a, 0.75, a2, e2, 1.13, w, 0.022, { lift: 0.14, sharp: 1.25, bone: B.hairF });
    both((s) => H.flow(s * 1.12, 0.35, s * 1.1, -0.62, 1.03, 0.032, 0.022, { lift: 0.1, sharp: 1.2 }));
    return;
  }
  if (st === 'spiky' || st === 'brock') {
    const br = st === 'brock';
    H.cap((a) => (br ? Math.max(lowStd(a), a < 1 ? 0.5 : -1) : lowStd(a)), 1.06);
    const ring = (n, a0, a1, el, d, ln, w, o) => { for (let i = 0; i < n; i++) { const az = lerp(a0, a1, (i + 0.5) / n) + j(0.08); H.spike(az, el + j(0.06), [d[0], d[1] + j(0.15), d[2]], ln * (0.85 + R() * 0.3), w, w * 0.65, { sharp: 1.3, ...o }); } };
    if (br) {
      ring(5, 0, TAU, 1.25, [0.4, 1, 0], 0.13, 0.06, { bone: B.hairT, bend: [0.1, 0.1, 0], upY: -0.2 });
      ring(10, 0, TAU, 0.85, [0.6, 1, 0], 0.14, 0.062, { bone: B.hairT, bend: [0.15, 0.1, 0], upY: 0 });
      ring(12, 0, TAU, 0.5, [0.8, 0.7, 0], 0.12, 0.058, { bend: [0.2, 0, 0], upY: 0.2 });
      ring(8, 1.5, TAU - 1.5, 0.1, [0.7, -0.2, 0], 0.1, 0.055, { shade: 0.9 });
      ring(6, 2.0, TAU - 2.0, -0.3, [0.3, -1, 0], 0.1, 0.055, { shade: 0.85, upY: 0.2 });
    } else {
      ring(6, 0, TAU, 1.1, [0.8, 0.35, 0], 0.13, 0.065, { bone: B.hairT, bend: [0, 0.2, 0], upY: 1.5 });
      ring(9, 1.1, TAU - 1.1, 0.6, [0.8, -0.3, 0], 0.13, 0.062, { bend: [0.15, 0.25, 0] });
      ring(8, 1.5, TAU - 1.5, 0.15, [0.7, -0.6, 0], 0.13, 0.06, { bend: [0.25, 0.1, 0], shade: 0.92, upY: 0.4 });
      ring(6, 2.0, TAU - 2.0, -0.3, [0.3, -1, 0], 0.11, 0.055, { shade: 0.85, upY: 0.2 });
      for (let i = 0; i < 6; i++) { const a = lerp(-0.85, 0.85, i / 5); H.flow(a * 0.7, 0.95, a + 0.15, 0.02 + j(0.08) - Math.abs(a) * 0.15, 1.16, 0.045, 0.026, { lift: 0.16, sharp: 1.2, bone: B.hairF }); }
    }
    both((s) => H.flow(s * 1.12, 0.3, s * 1.1, -0.55, 1.03, 0.032, 0.022, { lift: 0.1 }));
    return;
  }

  if (st === 'old') {
    // horseshoe of hair
    b.grid(b.seg(30, 16), 8, (u, v, q) => {
      const az = lerp(1.25, TAU - 1.25, u);
      const edge = Math.sin(u * Math.PI);
      const el = lerp(-0.7, lerp(-0.3, 0.35, ss(0, 0.5, edge)), v);
      q.p = scalp(az, el, 0.95 + 0.12 * Math.sin(v * Math.PI) * ss(0, 0.3, edge));
      q.u = az; q.v = 0.3 + 0.4 * (1 - v);
    }, { c: L.hair, c2: L.hair, k: K.hair, w: B.head, in: SC, f: 1 });
    for (let i = 0; i < 14; i++) { const az = lerp(1.35, TAU - 1.35, i / 13); H.flow(az, 0.15, az, -0.55 - 0.3 * Math.sin((i / 13) * Math.PI), 1.12, 0.045, 0.03, { lift: 0.1, sharp: 0.7, sway: 0.3 }); }
  } else if (st === 'long' || st === 'bob' || st === 'pony' || st === 'loops' || st === 'bun') {
    const lowL = prof1([[0, 0.45], [0.7, 0.3], [1.1, -0.2], [1.5, -0.45], [2.2, -0.8], [3.15, -0.9]]);
    H.cap((a) => lowL(a), 1.07);
    const long = st === 'long', lenY = L.hairLen ?? 1.12;
    if (long || st === 'bob') {
      const n = 13;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), az = lerp(1.15, TAU - 1.15, t);
        const sx = Math.sin(az), cz = Math.cos(az);
        const p0 = scalp(az, 1.2, 0.95);
        const p1 = scalp(az, 0.55, 1.32);
        const endY = (long ? lenY : 1.27) + 0.03 * Math.abs(t - 0.5) * 2 + j(0.015);
        const rad = long ? 0.15 : 0.135;
        const p3 = [sx * rad * (long ? 1.15 : 1.05), endY, Math.min(cz, 0.2) * rad - (long ? 0.05 : 0.02)];
        const p2 = [sx * 0.19, lerp(1.4, endY, 0.55), cz * 0.19 - 0.03];
        H.clump(p0, p1, p2, p3, 0.055, 0.035, { sharp: 0.8, full: 0.4, nv: 14, up: (tt, p) => norm([p[0], Math.max(0, p[1] - 1.42) * 1.5, p[2] + 0.01]), nb: 0.4,
          wfn: (v) => { const f = ss(0.35, 1, v); return [[B.head, 1 - f], [B.hairX, f * 0.75], [B.chest, long ? f * 0.25 : 0], [B.hairB, long ? 0 : f * 0.25]]; } });
      }
      // inner mass
      b.sweep((t) => [0, lerp(1.45, (long ? lenY : 1.27) + 0.04, t), lerp(-0.06, -0.1, t)], (t) => [0.13 * (1 - 0.5 * t * t * t) * (t > 0.99 ? 0 : 1), 0.07 * (1 - 0.6 * t) * (t > 0.99 ? 0 : 1)],
        { nu: 16, nv: 8, up: [0, 0, -1], c: tint(L.hair, 0.75), k: K.hair, f: 1, fn: (u, v, q) => { const f = ss(0.2, 1, v); q.w = [[B.head, 1 - f], [B.hairX, f * 0.75], [B.chest, long ? f * 0.25 : 0]]; q.ao = 0.6; } });
    } else {
      for (let i = 0; i < 12; i++) { const az = lerp(1.3, TAU - 1.3, i / 11); H.flow(az, 1.1, az, -0.75 + 0.4 * (1 - Math.sin((i / 11) * Math.PI)), 1.06, 0.05, 0.03, { lift: 0.12, sharp: 0.7, sway: 0.3 }); }
    }
    // side locks framing the face
    both((s) => {
      const endY = long ? 1.2 : 1.27;
      H.clump(scalp(s * 0.8, 0.9, 0.95), scalp(s * 1.15, 0.4, 1.3), [s * 0.15, 1.36, 0.07], [s * 0.115, endY, 0.07], 0.035, 0.022, { sharp: 0.9, full: 0.35, nv: 12, bone: s > 0 ? B.hairL : B.hairR });
    });
    // bangs
    for (let i = 0; i < 9; i++) {
      const a = lerp(-0.95, 0.95, i / 8);
      H.flow(a * 0.4 + 0.1, 1.25, a + 0.08, 0.02 - 0.25 * Math.abs(a) ** 2 + j(0.05), 1.13, 0.04, 0.022, { lift: 0.14, sharp: 0.9, bone: B.hairF, sway: 0.5 });
    }
    if (st === 'pony') {
      const r0 = scalp(1.5, 0.75, 1.0);
      b.blob(add(r0, [0.015, 0.01, 0]), [0.025, 0.025, 0.025], { c: L.tie ?? 0x3060c0, w: B.head, nu: 10, nv: 8 });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        const d = [0.12 + 0.03 * Math.cos(a), 0.06 + 0.06 * Math.sin(a), 0.05 * Math.cos(a * 1.0) - 0.02];
        H.clump(r0, add(r0, [0.05, 0.08, d[2] * 0.5]), add(r0, [d[0], d[1] + 0.06, d[2]]), add(r0, [d[0] + 0.03, d[1] - 0.04, d[2] * 1.3]), 0.04, 0.03, { sharp: 1.2, bone: B.hairL, up: [0.3, 1, 0] });
      }
    }
    if (st === 'loops') both((s) => {
      const bone = s > 0 ? B.hairL : B.hairR;
      for (let i = 0; i < 3; i++) {
        const r0 = [s * 0.12, 1.36 - i * 0.01, -0.06 - i * 0.015];
        H.clump(r0, [s * (0.27 - i * 0.02), 1.36 - i * 0.03, -0.09], [s * (0.25 - i * 0.02), 1.22, -0.09], [s * 0.14, 1.26 + i * 0.01, -0.08], 0.042, 0.032, { bone, up: [0, 0, 1], sharp: 0.7, full: 0.4, nv: 12, nb: 0.2 });
      }
    });
    if (st === 'bun') b.blob([0, 1.47, -0.17], [0.065, 0.06, 0.055], { c: L.hair, c2: L.hair2 ?? L.hair, k: K.hair, w: B.hairX, nu: 16, nv: 10 });
  } else {
    // short / neat / capped
    const capped = !!L.hatStyle && L.hatStyle !== 'none';
    const neat = st === 'neat';
    H.cap((a) => lowStd(a), 1.05, capped ? { top: 0.7 } : {});
    for (let i = 0; i < 13; i++) {
      const t = i / 12, az = lerp(1.35, TAU - 1.35, t);
      H.flow(az, capped ? 0.15 : 1.2, az + j(0.05), lerp(-0.3, -0.95, ss(0, 0.35, Math.min(t, 1 - t))) + j(0.05), 1.1, 0.05, 0.03, { lift: 0.12, sharp: neat ? 0.7 : 1, sway: 0.5 });
    }
    if (!capped) for (let i = 0; i < 11; i++) {
      const az = lerp(1.2, TAU - 1.2, i / 10);
      H.flow(az, 1.35, az + 0.1, 0.05 + j(0.1), 1.2, 0.055, 0.03, { lift: 0.16, sharp: neat ? 0.7 : 1.1, sway: 0.6 });
    }
    both((s) => H.flow(s * 1.15, 0.3, s * 1.12, -0.5, 1.03, 0.03, 0.02, { lift: 0.08 }));
    if (neat) {
      for (let i = 0; i < 8; i++) { const a = lerp(-0.9, 0.9, i / 7); H.flow(-0.3 + a * 0.3, 1.2, a + 0.25, 0.22 - 0.2 * Math.abs(a) + j(0.04), 1.16, 0.045, 0.026, { lift: 0.2, sharp: 0.8, bone: B.hairF, sway: 0.4 }); }
    } else {
      for (let i = 0; i < 8; i++) { const a = lerp(-0.9, 0.9, i / 7); H.flow(a * 0.6, capped ? 0.55 : 1.2, a + 0.1, 0.03 - 0.15 * a * a + j(0.06), 1.13, 0.04, 0.022, { lift: capped ? 0.1 : 0.16, sharp: 1.05, bone: B.hairF, sway: 0.5 }); }
    }
  }

  if (L.beard) {
    const y = HC[1];
    for (let i = 0; i < 11; i++) {
      const a = lerp(-1.3, 1.3, i / 10), m = 1 - Math.abs(a) / 1.3;
      const p0 = [Math.sin(a) * 0.115, y - 0.06 - 0.06 * m, Math.cos(a) * 0.1 + 0.0];
      const p3 = [Math.sin(a) * 0.07, y - 0.15 - 0.07 * m * (L.beard), Math.cos(a) * 0.1 + 0.01];
      H.clump(p0, add(p0, [Math.sin(a) * 0.03, -0.04, 0.03]), add(p3, [Math.sin(a) * 0.03, 0.04, 0.03]), p3, 0.04, 0.03, { sway: 0.3, bone: B.hairF, up: norm([Math.sin(a), 0, Math.cos(a)]), nb: 0.2, sharp: 0.9 });
    }
    both((s) => H.clump([s * 0.004, y - 0.088, 0.135], [s * 0.02, y - 0.088, 0.145], [s * 0.04, y - 0.1, 0.135], [s * 0.055, y - 0.125, 0.115], 0.014, 0.012, { sway: 0, up: [0, 0.3, 1], nb: 0.2 }));
  }
}
