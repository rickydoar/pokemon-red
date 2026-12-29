import { K, lerp, ss, TAU, spow, add, mad, norm, mix3, tint, spline, rrect, rotX, rotY, rotZ } from './geo.js';
import { B } from './rig.js';
import { HC } from './head.js';

const PI = Math.PI;
const C = (x, y, z) => [x, HC[1] + y, HC[2] + z];

// Seating of each full-coverage hat: centre height, tilt, crown radius, crown height.
const SEAT = {
  straw: [0.065, -0.14, 0.15, 0.13], sun: [0.07, -0.2, 0.15, 0.13], bucket: [0.06, -0.12, 0.152, 0.13],
  peaked: [0.06, -0.16, 0.15, 0.12], ranger: [0.07, -0.12, 0.15, 0.13], fedora: [0.07, -0.1, 0.15, 0.12],
  helmet: [0.05, -0.15, 0.16, 0.15], hardhat: [0.06, -0.12, 0.158, 0.14], beanie: [0.045, -0.18, 0.155, 0.15], swimcap: [0.02, -0.35, 0.15, 0.16],
};
const seat = (L) => { const s = SEAT[L.hatStyle]; return s && { c: C(0, s[0], -0.01), tilt: s[1], r: s[2], h: s[3], R: rotX(s[1]) }; };

export function hatClip(L) {
  const s = seat(L); if (!s) return null;
  const ca = Math.cos(s.tilt), sa = Math.sin(s.tilt);
  return (p) => {
    const y = p[1] - s.c[1], z = p[2] - s.c[2], ly = y * ca + z * sa, lz = -y * sa + z * ca;
    if (ly < -0.03) return p;
    const k = ss(-0.03, 0.005, ly), r = Math.hypot(p[0] / s.r, Math.max(0, ly) / s.h, lz / (s.r * 1.06)), lim = lerp(1.8, 0.95, k);
    if (r <= lim) return p;
    const f = lim / r, ny = ly > 0 ? ly * f : ly, nz = lz * f;
    return [p[0] * f, s.c[1] + ny * ca - nz * sa, s.c[2] + ny * sa + nz * ca];
  };
}

// Lathe around the hat axis. pts: [[r, y], ...] from the crown outward and back under.
function lathe(b, s, pts, o = {}) {
  const P = spline(pts.map(([r, y]) => [r, y, 0])), zs = o.zs ?? 1.07;
  b.grid(o.nu ?? b.seg(40, 24), o.nv ?? b.seg(20, 12), (u, v, q) => {
    const p = P(v), a = (u - 0.5) * TAU;
    let l = [Math.sin(a) * Math.max(0, p[0]), p[1], Math.cos(a) * Math.max(0, p[0]) * zs];
    if (o.warp) l = o.warp(l, a, v, p);
    q.p = add(s.c, s.R(l)); q.u = a; q.v = p[0] + (0.15 - p[1]);
    if (o.fn) o.fn(q, a, v, p, l);
  }, { w: B.head, wrap: true, in: add(s.c, [0, 0.01, 0]), ...o, fn: undefined });
}
const band = (b, s, r0, r1, y0, y1, c, o = {}) => b.grid(b.seg(36, 22), 3, (u, v, q) => {
  const a = u * TAU, r = lerp(r0, r1, v) + 0.003 * Math.sin(v * PI);
  q.p = add(s.c, s.R([Math.sin(a) * r, lerp(y0, y1, v), Math.cos(a) * r * (o.zs ?? 1.07)]));
}, { c, w: B.head, wrap: true, in: add(s.c, [0, y0, 0]), line: 0.6, ...o });

// Flat emblem facing +Z (or along `yaw`).
export function emblem(b, c, r, kind, col1, col2, o = {}) {
  const ry = rotY(o.yaw ?? 0), rx = rotX(o.pitch ?? 0), sq = o.sq ?? 0;
  b.blob(c, [r, r * (o.tall ?? 1), o.d ?? r * 0.25], { c: col1, c2: col2, k: K.decal, e: kind, w: o.w ?? B.head, nu: o.nu ?? 16, nv: o.nv ?? 10, e1: sq ? 0.3 : 1, e2: sq ? 0.3 : 1, ph: PI / 2, line: o.line ?? 0.5,
    rot: (p) => ry(rx(p)), fn: (u, v, q, l) => { q.u = l[0] / r; q.v = l[1] / (r * (o.tall ?? 1)); } });
}
export function bow(b, c, size, col1, o = {}) {
  const R = o.rot ?? ((p) => p), w = o.w ?? B.head;
  b.blob(c, [size * 0.25, size * 0.25, size * 0.2], { c: tint(col1, 0.9), w, nu: 8, nv: 6 });
  for (const s of [1, -1]) {
    b.sweep((t) => add(c, R([s * t * size, size * 0.15 * t, -size * 0.1 * t])), (t) => [size * (0.12 + 0.36 * Math.sin(t * 2.7)), size * 0.14 * (1 - t * 0.5)], { nu: 8, nv: 8, up: R([0, 0, 1]), c: col1, w });
    if (o.tails) b.sweep((t) => add(c, R([s * size * (0.1 + 0.5 * t), -size * o.tails * t, -size * 0.1])), (t) => [size * 0.16 * (t > 0.95 ? 0.3 : 1), size * 0.05], { nu: 6, nv: 6, up: R([0, 0, 1]), c: col1, w });
  }
}
export function flower(b, c, r, col1, n = [0, 0, 1], w = B.head) {
  const N = norm(n), X = norm([N[2], 0, -N[0] + 1e-3]), Y = [N[1] * X[2] - N[2] * X[1], N[2] * X[0] - N[0] * X[2], N[0] * X[1] - N[1] * X[0]];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, d = mad(mad([0, 0, 0], X, Math.cos(a)), Y, Math.sin(a));
    b.sweep((t) => mad(mad(c, d, t * r), N, r * 0.2 * t), (t) => [r * 0.38 * Math.sin(Math.min(1, t * 0.95 + 0.05) * PI) + 0.001, r * 0.1], { nu: 6, nv: 5, up: N, c: col1, w, line: 0.5 });
  }
  b.blob(mad(c, N, r * 0.15), [r * 0.3, r * 0.3, r * 0.3], { c: 0xf8c030, w, nu: 8, nv: 6, line: 0.4 });
}

const under = (q, a, v) => { if (v > 0.7) { q.ao = 0.7; } };

const HATS = {
  straw(b, L, s) {
    const c = L.hat ?? 0xeac878, w = L.brimW ?? 0.28;
    lathe(b, s, [[0, 0.14], [0.09, 0.132], [0.145, 0.09], [0.162, 0.025], [0.172, 0], [w * 0.85, -0.006], [w, -0.022], [w + 0.003, -0.03], [w * 0.85, -0.016], [0.15, -0.01], [0.13, 0.03]],
      { c, c2: tint(c, 0.82), k: K.straw, fn: under, warp: (l, a, v, p) => [l[0], l[1] + 0.007 * Math.sin(a * 3) * ss(0.17, w, p[0]), l[2]] });
    band(b, s, 0.168, 0.158, 0.004, 0.042, L.hat2 ?? 0x3a6ab0);
    if (L.hatBow) bow(b, add(s.c, s.R([0.12, 0.03, -0.12])), 0.06, L.hat2, { rot: rotY(2.4), tails: 1.6 });
    if (L.hatFlower) { flower(b, add(s.c, s.R([0.15, 0.035, 0.09])), 0.035, L.hatFlower, [0.8, 0.3, 0.5]); flower(b, add(s.c, s.R([0.172, 0.025, 0.03])), 0.026, 0xffffff, [1, 0.3, 0.1]); }
  },
  sun(b, L, s) {
    const c = L.hat ?? 0xf0dca0;
    lathe(b, s, [[0, 0.14], [0.1, 0.13], [0.15, 0.085], [0.163, 0.02], [0.18, 0], [0.26, -0.01], [0.32, -0.045], [0.322, -0.052], [0.26, -0.02], [0.15, -0.01], [0.13, 0.03]],
      { c, c2: tint(c, 0.85), k: K.straw, fn: under, warp: (l, a, v, p) => [l[0], l[1] + 0.01 * Math.sin(a * 4) * ss(0.17, 0.32, p[0]) + 0.03 * Math.max(0, Math.cos(a)) * ss(0.17, 0.32, p[0]), l[2]] });
    band(b, s, 0.17, 0.16, 0.004, 0.045, L.hat2);
    bow(b, add(s.c, s.R([-0.13, 0.03, -0.11])), 0.07, L.hat2, { rot: rotY(-2.3), tails: 2 });
    flower(b, add(s.c, s.R([0.14, 0.04, 0.1])), 0.04, L.hatFlower ?? 0xf06a80, [0.8, 0.3, 0.6]);
    flower(b, add(s.c, s.R([0.17, 0.03, 0.04])), 0.03, 0xfff4e0, [1, 0.3, 0.2]);
  },
  bucket(b, L, s) {
    const c = L.hat;
    lathe(b, s, [[0, 0.135], [0.1, 0.132], [0.145, 0.11], [0.165, 0.02], [0.172, 0], [0.21, -0.02], [0.235, -0.05], [0.232, -0.057], [0.2, -0.03], [0.15, -0.01], [0.13, 0.03]],
      { c, fn: (q, a, v) => { under(q, a, v); if (v > 0.5 && v < 0.62 && L.hat3) q.c = L.hat3; } });
    band(b, s, 0.172, 0.166, 0.006, 0.036, L.hat2 ?? tint(c, 0.75));
    if (L.lure) { emblem(b, add(s.c, s.R([0.13, 0.025, 0.115])), 0.016, 12, 0xe84040, 0xffffff, { yaw: 0.85 }); emblem(b, add(s.c, s.R([0.165, 0.025, 0.05])), 0.013, 12, 0xf0c030, 0x40a060, { yaw: 1.3 }); }
  },
  ranger(b, L, s) {
    const c = L.hat;
    lathe(b, s, [[0, 0.15], [0.08, 0.14], [0.13, 0.1], [0.163, 0.02], [0.175, 0], [0.26, 0.0], [0.275, 0.004], [0.275, -0.006], [0.25, -0.01], [0.15, -0.01], [0.13, 0.03]],
      { c, fn: under, warp: (l, a, v, p) => { const k = ss(0.05, 0.15, p[1]) * (0.06 * Math.cos(a * 4)); return [l[0] * (1 + k), l[1], l[2] * (1 + k)]; } });
    band(b, s, 0.17, 0.16, 0.005, 0.035, L.hat2 ?? 0x6a4028, { k: K.leather });
    emblem(b, add(s.c, s.R([0, 0.06, 0.165])), 0.022, 3, 0xe8b840, 0xfff0a0, { pitch: -0.3 });
  },
  fedora(b, L, s) {
    const c = L.hat;
    lathe(b, s, [[0, 0.115], [0.07, 0.14], [0.13, 0.12], [0.163, 0.02], [0.175, 0], [0.23, -0.005], [0.25, 0.005], [0.25, -0.004], [0.22, -0.014], [0.15, -0.01], [0.13, 0.03]],
      { c, fn: under, warp: (l, a, v, p) => { const k = ss(0.04, 0.13, p[1]) * 0.12 * Math.exp(-(((Math.abs(a) - 0.7) / 0.3) ** 2)); const dip = -0.02 * Math.max(0, Math.cos(a)) * ss(0.17, 0.25, p[0]); return [l[0] * (1 - k), l[1] + dip, l[2] * (1 - k)]; } });
    band(b, s, 0.17, 0.162, 0.005, 0.038, L.hat2 ?? 0x222222);
  },
  peaked(b, L, s) {
    const c = L.hat, c2 = L.hat2 ?? 0x22242e;
    lathe(b, s, [[0, 0.115], [0.12, 0.118], [0.19, 0.105], [0.198, 0.09], [0.165, 0.045], [0.16, 0.0], [0.14, 0.0], [0.13, 0.03]],
      { c, warp: (l, a, v, p) => [l[0], l[1] + 0.035 * Math.cos(a) * ss(0.03, 0.11, p[1]) * ss(0.02, 0.18, p[0]), l[2]] });
    band(b, s, 0.166, 0.17, 0.0, 0.045, c2);
    band(b, s, 0.172, 0.173, 0.04, 0.05, L.acc ?? 0xe8b840, { k: K.metal });
    // visor
    const rows = [[0, 1], [0.5, 1], [1, 1], [1.04, 0], [1, -1], [0.5, -1], [0, -1]];
    b.grid(16, rows.length - 1, (u, v, q, i, j) => {
      const x = u * 2 - 1, a = x * 1.15, [t, sd] = rows[j], reach = 0.085 * Math.pow(Math.max(0, Math.cos(x * PI / 2)), 0.6) * t;
      q.p = add(s.c, s.R([Math.sin(a) * (0.16 + reach * 0.4), 0.005 - reach * 0.45 + sd * 0.005, Math.cos(a) * 0.17 + reach]));
    }, { c: 0x23252e, k: K.gloss, w: B.head, flip: true });
    emblem(b, add(s.c, s.R([0, 0.085, 0.2])), 0.026, L.hatEmblem ?? 3, L.acc ?? 0xe8b840, 0xfff2b0, { pitch: 0.5, tall: 1.15 });
  },
  helmet(b, L, s) {
    const c = L.hat;
    lathe(b, s, [[0, 0.165], [0.1, 0.15], [0.16, 0.09], [0.178, 0.02], [0.172, -0.01], [0.15, -0.012], [0.13, 0.04]], {
      c, k: K.gloss, zs: 1.18, nv: 16,
      warp: (l, a, v, p) => { const back = Math.max(0, -Math.cos(a)); return [l[0] * (1 - 0.25 * back * ss(0.1, 0.18, p[0])), l[1] - 0.03 * back * ss(0.1, 0.18, p[0]) + 0.01 * back, l[2] * (1 + 0.25 * back)]; },
      fn: (q, a, v) => { if (v > 0.62) q.c = 0x3a3a44; },
    });
    b.sweep((t) => { const a = lerp(0.12, PI - 0.1, t), back = Math.max(0, -Math.cos(a)); return add(s.c, s.R([0, Math.sin(a) * 0.166 - 0.02 * back, Math.cos(a) * 0.178 * 1.18 * (1 + 0.25 * back)])); }, () => [0.024, 0.006], { nu: 8, nv: 16, shape: rrect(0.6), up: (t, p) => norm([0, p[1] - s.c[1], p[2] - s.c[2]]), c: L.hat2, k: K.gloss, w: B.head, line: 0.4 });
    for (const sx of [1, -1]) for (const k of [0, 1]) b.sweep((t) => { const a = sx * (0.5 + k * 0.6), e2 = lerp(0.35, 1.0, t); return add(s.c, s.R([Math.sin(a) * Math.cos(e2) * 0.18, Math.sin(e2) * 0.165, Math.cos(a) * Math.cos(e2) * 0.21])); }, (t) => [0.012 * Math.sin(t * PI) + 0.002, 0.004], { nu: 6, nv: 6, up: (t, p) => norm([p[0], p[1] - s.c[1], p[2]]), c: 0x2a2c36, w: B.head, line: 0 });
    for (const sx of [1, -1]) b.sweep(spline([add(s.c, [sx * 0.16, 0, 0.04]), C(sx * 0.135, -0.07, 0.04), C(sx * 0.07, -0.14, 0.06), C(0, -0.158, 0.07)]), () => [0.006, 0.003], { nu: 4, nv: 8, up: [sx, -0.5, 0], c: 0x2a2c36, w: B.head, line: 0.3 });
  },
  hardhat(b, L, s) {
    const c = L.hat;
    lathe(b, s, [[0, 0.155], [0.1, 0.14], [0.155, 0.08], [0.17, 0.01], [0.2, -0.005], [0.2, -0.014], [0.15, -0.008], [0.13, 0.03]],
      { c, k: K.gloss, warp: (l, a, v, p) => { const f = 1 + 0.2 * Math.max(0, Math.cos(a)) * ss(0.17, 0.2, p[0]); return [l[0], l[1], l[2] * f]; } });
    b.sweep((t) => { const a = lerp(0.15, PI - 0.15, t); return add(s.c, s.R([0, Math.sin(a) * 0.158, Math.cos(a) * 0.183])); }, () => [0.02, 0.01], { nu: 8, nv: 12, shape: rrect(0.6), up: (t, p) => norm([0, p[1] - s.c[1], p[2] - s.c[2]]), c, k: K.gloss, w: B.head });
    if (L.lamp) {
      const p = add(s.c, s.R([0, 0.07, 0.17]));
      b.blob(p, [0.035, 0.035, 0.025], { c: 0x4a4a55, k: K.metal, w: B.head, nu: 12, nv: 8 });
      b.blob(add(p, [0, 0.004, 0.02]), [0.026, 0.026, 0.01], { c: 0xffe8a0, k: K.glow, w: B.head, nu: 12, nv: 6, line: 0 });
    }
  },
  beanie(b, L, s) {
    const c = L.hat;
    lathe(b, s, [[0, 0.17], [0.1, 0.155], [0.155, 0.09], [0.168, 0.0], [0.14, 0.0], [0.13, 0.03]], { c, k: K.knit, fn: (q, a, v, p) => { q.v = 0.8; } });
    band(b, s, 0.176, 0.176, -0.005, 0.045, L.hat2 ?? c, { k: K.knit });
    b.blob(add(s.c, s.R([0, 0.185, -0.01])), [0.042, 0.04, 0.042], { c: L.hat2 ?? 0xffffff, w: B.head, nu: 10, nv: 8 });
  },
  swimcap(b, L, s) {
    lathe(b, s, [[0, 0.17], [0.1, 0.15], [0.15, 0.08], [0.158, 0.0], [0.14, 0.0]], { c: L.hat, k: K.gloss, zs: 1.1, fn: (q, a, v, p, l) => { if (Math.abs(l[0]) < 0.03) q.c = L.hat2; } });
  },
  nurse(b, L) {
    const c0 = C(0, 0.15, 0.03), R = rotX(0.22);
    // rounded crown behind the folded front
    b.blob(add(c0, R([0, 0.02, -0.03])), [0.1, 0.045, 0.06], { c: 0xf4f0f0, w: B.head, nu: 18, nv: 10, e1: 0.7, rot: R });
    // folded front panel, taller in the middle
    b.grid(32, 12, (u, v, o) => {
      const x = u * 2 - 1, a = v * TAU, h = 0.052 * (1 - 0.35 * x * x);
      const yy = spow(Math.sin(a), 0.45) * h, zz = spow(Math.cos(a), 0.45) * 0.016 * (1 - 0.8 * x ** 6) - 0.075 * x * x;
      o.p = add(c0, R([x * 0.12, yy + 0.03 - 0.025 * x * x, zz + 0.02]));
      o.u = x * 0.085; o.v = Math.cos(a) > 0 ? yy * 0.72 : 1;
    }, { c: 0xfbf8f6, c2: 0xe8405a, k: K.decal, e: 2, w: B.head, in: add(c0, R([0, 0.03, 0.0])) });
    b.sweep((t) => { const x = t * 2 - 1; return add(c0, R([x * 0.115, -0.012 - 0.012 * x * x, 0.036 - 0.075 * x * x])); }, () => [0.007, 0.005], { nu: 6, nv: 16, up: [0, 0, 1], c: L.hat2 ?? 0xf08aa8, w: B.head, line: 0.4 });
  },
};

export function buildHat(b, L) {
  const f = HATS[L.hatStyle];
  if (f) f(b, L, seat(L));
  // headwear worn over hair
  if (L.headband) {
    const R = rotX(-0.22), c0 = C(0, 0.075, -0.01);
    b.sweep((t) => { const a = t * TAU; return add(c0, R([Math.sin(a) * 0.162, 0, Math.cos(a) * (Math.cos(a) > 0 ? 0.185 : 0.172)])); }, () => [L.bandW ?? 0.02, 0.008], { nu: 8, nv: 36, shape: rrect(0.6), up: (t, p) => norm([p[0], 0, p[2]]), c: L.headband, w: B.head });
    if (L.bandTails) for (const s of [1, -1]) b.sweep((t) => add(c0, R([s * (0.01 + 0.06 * t), -0.12 * t, -0.17 - 0.08 * t])), (t) => [0.016 * (1 - 0.5 * t), 0.004], { nu: 6, nv: 6, up: [0, 0.3, -1], c: L.headband, fn: (u, v, q) => (q.w = [[B.head, 1 - v], [B.hairX, v]]) });
  }
  if (L.alice) b.sweep((t) => { const a = lerp(-1.75, 1.75, t); return C(Math.sin(a) * 0.165, 0.01 + Math.cos(a) * 0.178, 0.04); }, () => [0.014, 0.008], { nu: 8, nv: 20, shape: rrect(0.6), up: (t, p) => norm([p[0], p[1] - HC[1], 0]), c: L.alice, w: B.head });
  if (L.hairBow) bow(b, C(...(L.bowAt ?? [0, 0.185, 0.0])), L.bowSize ?? 0.1, L.hairBow, { rot: rotZ(L.bowAt ? -0.6 * Math.sign(L.bowAt[0]) : 0), tails: 0.9 });
  if (L.hairFlower) flower(b, C(0.15, 0.09, 0.07), 0.04, L.hairFlower, [0.8, 0.3, 0.5]);
  if (L.clipC) for (const i of [0, 1]) b.blob(C(-0.1, 0.06 - i * 0.025, 0.135 - i * 0.0), [0.022, 0.006, 0.008], { c: L.clipC, k: K.gloss, w: B.head, nu: 8, nv: 6, rot: (p) => rotY(-0.6)(rotZ(0.4)(p)) });
  if (L.goggles) {
    const R = rotX(-0.25), c0 = C(0, 0.08, -0.01), g = L.goggleFit ?? 1;
    b.sweep((t) => { const a = t * TAU; return add(c0, R([Math.sin(a) * 0.158 * g, 0, Math.cos(a) * (Math.cos(a) > 0 ? 0.178 : 0.168) * g])); }, () => [0.01, 0.005], { nu: 6, nv: 32, up: (t, p) => norm([p[0], 0, p[2]]), c: L.goggleStrap ?? 0x303848, w: B.head });
    for (const s of [1, -1]) {
      const p = add(c0, R([s * 0.052, 0.005, 0.176 * g]));
      b.blob(p, [0.04, 0.03, 0.02], { c: L.goggles, k: K.gloss, w: B.head, nu: 12, nv: 8, rot: (q) => R(rotY(s * 0.3)(q)) });
      emblem(b, add(p, R([s * 0.005, 0, 0.014])), 0.028, 8, L.lens ?? 0x2a6aa8, 0x8ae0f0, { yaw: s * 0.3, pitch: -0.25, tall: 0.75, line: 0 });
    }
  }
  if (L.shades) {
    const y = L.shadesUp ? 0.1 : -0.04, z = L.shadesUp ? 0.185 : 0.145;
    for (const s of [1, -1]) {
      emblem(b, C(s * 0.055, y, z), 0.034, 8, L.shades, L.lens ?? 0x6a80a0, { yaw: s * 0.25, pitch: L.shadesUp ? -0.5 : 0, tall: 0.7, sq: 1, line: 0.6 });
      if (!L.shadesUp) b.sweep((t) => mix3(C(s * 0.088, y + 0.01, z - 0.01), C(s * 0.135, y + 0.01, 0), t), () => [0.004, 0.004], { nu: 4, nv: 2, c: 0x2a2a30, w: B.head, line: 0 });
    }
    b.sweep((t) => C(lerp(-0.025, 0.025, t), y + 0.01, z), () => [0.004, 0.004], { nu: 4, nv: 2, c: 0x2a2a30, w: B.head, line: 0 });
  }
  if (L.specs) {
    const y = L.face.ey ?? -0.04, z = 0.145, c = L.specs === 1 ? 0x2e2a30 : L.specs, e = L.specsSq ? 0.45 : 1, r = L.specsR ?? 0.033;
    b.sweep((t) => { const a = t * TAU, cx = spow(Math.cos(a), e); return C(0.056 + cx * r, y + spow(Math.sin(a), e) * r * 0.85, z - 0.014 * Math.max(0, cx)); }, () => [0.0042, 0.0042], { nu: 5, nv: 20, up: [0, 0, 1], c, w: B.head, mirror: {}, line: 0.3 });
    b.sweep((t) => mix3(C(0.056 + r, y + 0.006, z - 0.014), C(0.134, y + 0.006, 0), t), () => [0.0035, 0.0035], { nu: 4, nv: 2, c, w: B.head, mirror: {}, line: 0 });
    b.sweep((t) => C(lerp(-0.025, 0.025, t), y + 0.006 + 0.004 * Math.sin(t * PI), z), () => [0.0035, 0.0035], { nu: 4, nv: 4, c, w: B.head, line: 0 });
  }
  if (L.earrings) b.blob(C(0.132, -0.085, -0.01), [0.009, 0.012, 0.009], { c: L.earrings, k: K.metal, w: B.head, nu: 8, nv: 6, mirror: {} });
}
