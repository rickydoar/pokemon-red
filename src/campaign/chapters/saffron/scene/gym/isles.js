import { GYM } from '../../layout/gym.js';
import { C, S, seg, count, curve, mix, arc, rim, inward, themeOf, lipOf, PI, TAU } from './core.js';
import { underside, column, brazier, obelisk, monolith, crescent, rail, banner, cloud, islet, lotus } from './props.js';

// The floating islands and the dressing that gives each its character.

const ang = (deg) => (deg * PI) / 180 - PI / 2; // compass degrees -> atan2(z, x)
const degOf = (o, x, z) => ((Math.atan2(x - o.x, -(z - o.z)) * 180) / PI + 360) % 360;
const near = (a, b, w) => Math.abs(((a - b + 540) % 360) - 180) < w;

/** Shared platform: gilded rim, moulded skirt and underside. */
export function platform(B, o) {
  const { K, G } = B, T = themeOf(o), R = o.rad + lipOf(o), n = seg(o.rad > 10 ? 96 : 64, 32), { x, z } = o;
  const big = o.rad > 10 ? 1.5 : 1;
  // gilded lip
  K.gold(); K.lathe(x, 0, z, [[R + 0.04, -0.2], [R + 0.14, -0.16], [R + 0.16, -0.06], [R + 0.12, 0.05], [R + 0.04, 0.09], [R - 0.08, 0.08], [R - 0.14, 0.0]], n, { crease: 0.3 });
  // skirt
  K.marble(T.stone); K.lathe(x, 0, z, [[R - 0.7, -1.5 * big, 0.6], [R - 0.35, -1.25 * big, 0.75], [R - 0.3, -1.0 * big, 0.8], [R - 0.05, -0.9 * big, 0.85], [R - 0.02, -0.18, 1], [R + 0.05, -0.18]], n);
  K.m(C.ink, S.marble); K.lathe(x, 0, z, [[R - 0.005, -0.8 * big], [R + 0.005, -0.36]], n);
  K.rune(T.glow, 1.5); K.lathe(x, 0, z, [[R + 0.02, -0.66 * big], [R + 0.02, -0.58 * big]], n);
  K.gold(C.goldD); K.ring(x, -0.95 * big, z, R - 0.12, 0.05, n, 5);
  // brackets and studs around the rim
  const m = Math.round((R * TAU) / 3.4);
  for (let i = 0; i < m; i++) {
    const deg = (i / m) * 360;
    if (o.sigil === 'gate' && near(deg, 180, 14)) continue;
    const [px, pz] = rim(o, deg, lipOf(o));
    K.push(px, 0, pz, inward(deg));
    K.gold(); K.box(0, -0.06, -0.02, 0.3, 0.34, 0.42, { b: 0.05 });
    K.spindle(0, -0.25, -0.1, 0.13, 0.05, 0.8 * big, 4);
    K.glow(i % 2 ? T.glow : T.glow2, 1.8); K.ball(0, -0.06, -0.24, 0.09, 0.1, 0.05, 8, 4);
    K.pop();
  }
  const depth = o.rad * (T.under === 'cloud' ? 0.8 : 1.35);
  underside(K, x, -1.45 * big, z, R - 0.65, depth, mix(C.rock, T.stone, 0.2));
  // crystals breaking out of the rock
  const nc = count(T.under === 'crystal' ? 11 : 5, 3);
  for (let i = 0; i < nc; i++) {
    const a = (i / nc) * TAU + K.R() * 0.4, t = 0.05 + K.R() * 0.45, rr = (R - 0.65) * Math.pow(1 - t, 0.85) * 0.92;
    const ca = Math.cos(a), sa = Math.sin(a), len = (T.under === 'crystal' ? 2.0 : 1.3) * (0.7 + K.R() * 0.8) * big;
    const p = [x + ca * rr, -1.5 * big - depth * t, z + sa * rr], col = i % 3 ? T.glow : T.glow2;
    K.gem(p, [ca * 0.7, -0.8 - K.R() * 0.8, sa * 0.7], len, len * 0.2, col);
    K.gem(p, [ca - sa * 0.6, -0.3 - K.R() * 0.6, sa + ca * 0.6], len * 0.6, len * 0.14, col);
  }
  K.gem([x, -1.2 * big - depth * 0.7, z], [0, -1, 0], depth * 0.75, o.rad * 0.16, T.glow);
  G.halo(x, -depth - 1.5, z, o.rad * 1.3, T.glow, 0.22, { pull: 0 });
  // a slow ring of light circling beneath
  if (o.sigil !== 'sun') G.ribbon(arc(x, -3 * big, z, R + 0.8, 0, TAU, 64), 0.25, T.glow, 0.3, { loop: true, speed: 1.2 });
  for (let i = 0; i < count(6, 3); i++) G.orbit(x, -1 - K.R() * 3, z, R + 1 + K.R() * 1.5, 0.07, i % 2 ? T.glow : T.glow2, 2.2, { speed: 0.12, h: 1.2 });
  for (let i = 0; i < count(10, 5); i++) { const a = K.R() * TAU, d = Math.sqrt(K.R()) * o.rad; G.mote(x + Math.cos(a) * d, 1.2 + K.R() * 2.5, z + Math.sin(a) * d, 0.05, i % 3 ? T.glow2 : C.goldL, 1.8, { star: i % 4 === 0, rise: 1.2 }); }
}

/** Helper bound to one island. */
function site(B, o) {
  const T = themeOf(o);
  const lip = lipOf(o);
  const I = {
    ...B, o, T, lip,
    at: (deg, out = lip * 0.5) => rim(o, deg, out),
    /** Build in a frame on the rim, +Z facing the centre. */
    on(deg, fn, out = lip * 0.45, K = B.K, y = 0) { const [x, z] = rim(o, deg, out); K.push(x, y, z, inward(deg)); fn(K, x, z); K.pop(); },
    lamp(deg, s = 1, col = T.glow) {
      const [x, z] = rim(o, deg, lip * 0.45), y = brazier(B.K, x, 0, z, s, col, mix(T.stone, C.pearl, 0.4));
      flame(B.G, x, y, z, s, col);
    },
    rail(d0, d1, h = 0.7) { rail(B.K, o.x, o.z, o.rad + lip * 0.5, ang(d0), ang(d1), h, mix(T.stone, C.pearl, 0.35)); },
    /** Hovering piece at a rim position. */
    hover(deg, out, y, opt, fn, face = true) {
      const [x, z] = rim(o, deg, out), ph = opt.phase ?? B.M.R() * TAU;
      B.M.push(x, y, z, face ? inward(deg) : 0, 0, 0, opt.s || 1);
      B.M.move([0, 0, 0], { spin: 0, bob: 0.25, ...opt, phase: ph }, () => fn(B.M));
      B.M.pop();
      return { x, y, z, halo: (r, col = T.glow, k = 0.35, dy = 0) => B.G.halo(x, y + dy, z, r, col, k, { bob: opt.bob ?? 0.25, phase: ph }) };
    },
    shards(n, d0, d1, out = [1.5, 4], y = [-1, 4], size = 1) {
      for (let i = 0; i < count(n, 3); i++) {
        const deg = d0 + ((d1 - d0) * (i + B.M.R() * 0.7)) / count(n, 3), l = size * (0.6 + B.M.R() * 0.8);
        const h = I.hover(deg, out[0] + B.M.R() * (out[1] - out[0]), y[0] + B.M.R() * (y[1] - y[0]), { spin: 0.4 + B.M.R() * 0.5, bob: 0.3 }, (M) => M.gem([0, 0, 0], [0.2, 1, 0.1], l, l * 0.22, i % 2 ? T.glow : T.glow2, true));
        if (i % 3 === 0) h.halo(l * 1.2, T.glow, 0.2);
      }
    },
  };
  return I;
}
export function flame(G, x, y, z, s, col, floor = 0.03) {
  G.halo(x, y, z, 1.5 * s, col, 0.4); G.pool(x, floor, z, 2.6 * s, col, 0.22);
  for (let i = 0; i < 3; i++) G.swirl(x, y - 0.2, z, 0.25 * s, 1.4 * s, 0.05, col, 2.5, { speed: 0.5 });
}

// ---------------------------------------------------------------- dressing per sigil
const DRESS = {
  gate(I) {
    const { K, M, G, o, T } = I;
    // twin pylons frame the view north toward the sanctum
    for (const s of [-1, 1]) {
      const deg = s * 36, [x, z] = rim(o, deg, 2.2);
      islet(K, x, 0, z, 1.7, C.lilac);
      K.push(x, 0, z, -s * 0.3);
      K.marble(C.indigo); K.block(0, 0, 0, 2.0, 0.6, 2.0, 0.2);
      K.gold(); K.block(0, 0.6, 0, 1.7, 0.15, 1.7, 0.15);
      K.marble(C.lilac); K.push(0, 0, 0, PI / 4); K.lathe(0, 0.75, 0, [[1.0, 0, 0.8], [0.72, 4.6]], 4, { crease: 2 }); K.pop();
      K.m(C.ink, S.marble); K.panel(0, 3.0, 0.52, 0.6, 3.4, 0.16, 0.25);
      K.rune(T.glow, 1.8); for (let i = 0; i < 5; i++) { K.push(0, 1.7 + i * 0.62, 0.7); K.star(4, 0.2, 0.08, 0.05); K.pop(); }
      K.gold(); K.block(0, 5.3, 0, 1.5, 0.25, 1.5, 0.1); K.lathe(0, 5.55, 0, [[0.6, 0], [0.75, 0.2], [0.3, 0.45], [0.12, 0.9], [0, 1.6]], 12);
      // half of a broken arch reaching inward
      const pts = curve([[-s * 0.4, 4.4, 0], [-s * 1.2, 5.8, 0], [-s * 2.0, 6.8, 0], [-s * 2.6, 7.3, 0]], 10);
      K.gold(); K.loft(pts, (t) => [0.22 - t * 0.14, 0.3 - t * 0.22], 8, { up: [0, 1, 0], cap: true });
      K.rune(T.glow2, 1.8); K.tube(pts.map(([a, b, c]) => [a - s * 0.15, b - 0.4, c]), (t) => 0.07 - t * 0.05, 5);
      banner(K, s * 1.35, 4.9, 0.2, 0.9, 2.8, 0x8a2c90);
      K.gold(); K.rod([s * 0.5, 4.9, 0.2], [s * 0.8, 4.9, 0.2], 0.05);
      K.pop();
      M.move([x, 7.9, z], { spin: 0.8, bob: 0.2, phase: s }, () => M.gem([x, 7.9, z], [0, 1, 0], 1.5, 0.35, T.glow, true));
      G.halo(x, 7.9, z, 2.4, T.glow, 0.4, { bob: 0.2, phase: s });
      G.halo(x, 3, z + 0.8, 1.8, T.glow, 0.15);
    }
    for (const d of [-18, 18, -98, 98]) I.lamp(d, Math.abs(d) < 60 ? 0.9 : 1.05, Math.abs(d) < 60 ? T.glow : T.glow2);
    I.rail(-88, -72); I.rail(72, 88);
    for (const s of [-1, 1]) {
      I.on(s * 80, (K) => obelisk(K, 0, 0, -0.1, 2.6, 0.55, C.violet, T.glow2));
      I.hover(s * 75, 4.5, 1.5, { spin: 0.25, bob: 0.4 }, (M) => monolith(M, 3.6, 1.0, C.indigo, T.glow, { gem: true })).halo(2.5, T.glow, 0.15);
    }
    I.shards(4, -100, -70, [2, 4], [-2, 1.2], 0.8); I.shards(4, 70, 100, [2, 4], [-2, 1.2], 0.8);
    exit(I);
  },

  moon(I) {
    const { K, M, G, o, T } = I;
    // great crescent cradling a star
    const h = I.hover(8, 3.0, 4.8, { swing: 0.08, spin: 0.5, axis: [0, 0, 1], bob: 0.35, s: 1.25 }, (M) => {
      M.push(0, 0, 0, 0, 0, 0.75); M.m(0xdfe8ff, S.moon); crescent(M, 2.9, 0.62, 0.45, 4.4);
      M.gold(); M.tube(Array.from({ length: 25 }, (_, i) => { const a = PI - 2.2 + (i / 24) * 4.4, r = 2.9 + 0.9 * Math.pow(Math.sin((i / 24) * PI), 0.8) + 0.15; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), 0.07, 5);
      M.pop();
      M.push(0.7, 0.5, 0); M.glow(0xbfe8ff, 2.2); M.star(4, 1.1, 0.25, 0.25); M.push(0, 0, 0, 0, 0, PI / 4); M.gold(); M.star(4, 0.7, 0.2, 0.2); M.pop(); M.pop();
    }, false);
    h.halo(8, T.glow, 0.3);
    G.ribbon(arc(h.x, h.y, h.z, 4.6, 0, TAU, 64, (t, a) => [h.x + Math.cos(a) * 5.4, h.y + Math.sin(a) * 1.5, h.z + Math.sin(a) * 3]), 0.22, T.glow2, 0.6, { loop: true });
    // lunar phases on an arc of pedestals
    [-75, -52, -8, 14, 36, 84].forEach((d, i) => {
      I.on(d, (K, x, z) => {
        const hh = 1.0 + (1 - Math.abs(d) / 90) * 1.2;
        column(K, 0, 0, 0, hh, 0.24, 0xc8d4f8);
        K.gold(); K.lathe(0, hh + 0.07, 0, [[0.15, 0], [0.3, 0.15], [0.25, 0.18]], 10);
        const ph = i * 1.3;
        M.move([x, hh + 0.75, z], { spin: 0.3, bob: 0.12, phase: ph }, () => {
          M.m(0xe8f0ff, S.moon); M.ball(x, hh + 0.75, z, 0.36, 0.36, 0.36, seg(16, 10), seg(12, 8), { ao: 0 });
          const cover = Math.abs(i - 2.5) / 2.5;
          if (cover > 0.3) { M.m(0x1c2458, S.marble); M.ball(x + (i < 3 ? -1 : 1) * (0.5 - cover * 0.35), hh + 0.77, z + 0.06, 0.35, 0.35, 0.35, seg(14, 8), seg(10, 6)); }
        });
        G.halo(x, hh + 0.75, z, 1.2, T.glow, 0.35, { bob: 0.12, phase: ph });
      });
    });
    I.rail(-70, -57); I.rail(-3, 9); I.rail(19, 31);
    for (const d of [-100, 105]) { const [x, z] = I.at(d); K.cluster([x, 0, z], [Math.sign(d) * 0.5, 1, 0], 1.6, T.glow, 6, T.glow2); G.halo(x, 0.8, z, 1.8, T.glow, 0.25); }
    // silver lotuses drifting below the rim
    for (let i = 0; i < count(7, 4); i++) {
      const d = 110 + i * (140 / 7) + 10, [x, z] = rim(o, d, 2.2 + (i % 3) * 1.1), y = -1.2 - (i % 2) * 0.8;
      M.move([x, y, z], { spin: 0.15, bob: 0.25, phase: i }, () => lotus(M, x, y, z, 0.8 + (i % 3) * 0.2, 0xc8d8ff, T.glow));
      G.halo(x, y + 0.3, z, 1.3, T.glow, 0.3, { bob: 0.25, phase: i });
    }
    I.shards(6, -90, 90, [3, 6], [-1, 4], 0.9);
  },

  comet(I) {
    const { K, M, G, o, T } = I;
    // the comet hangs off the north-west; its tail sweeps east
    const hx = o.x - 8, hy = 4.2, hz = o.z - 11;
    M.move([hx, hy, hz], { spin: 0.5, axis: [0.4, 1, 0.2], bob: 0.2, phase: 1 }, () => {
      M.rock(0x6a78b8); M.lump(hx, hy, hz, 1.6, 1.5, 1.6, 9, 6);
      for (let i = 0; i < 9; i++) { const a = i * 2.4, b = (i / 9 - 0.5) * 2; M.gem([hx, hy, hz], [Math.cos(a), b, Math.sin(a)], 2.6, 0.5, i % 2 ? T.glow : 0x90e8ff); }
    });
    G.halo(hx, hy, hz, 3.4, 0xc0f4ff, 0.8, { pull: 0.8 }); G.halo(hx, hy, hz, 8, T.glow, 0.4, { pull: 0.3 });
    const tail = (off, up, len) => Array.from({ length: 33 }, (_, i) => { const t = i / 32; return [hx + t * len, hy + t * up * 1.5 + Math.sin(t * PI) * 0.8 + off * t, hz - t * 2 + off * t]; });
    G.ribbon(tail(0, 5, 12), (t) => 1.7 + t * 1.2, T.glow, 0.9, { kind: 1, col2: T.glow2 });
    G.ribbon(tail(0, 4, 9), (t) => 0.9 + t * 0.5, 0xa0f0ff, 0.9, { kind: 1, col2: T.glow, speed: 1.5 });
    for (let i = 0; i < 4; i++) G.ribbon(tail((i - 1.5) * 1.3, 4 + i * 0.8, 11 + i), (t) => 0.3 + t * 0.4, i % 2 ? C.purple : T.glow, 0.9, { kind: 1, speed: 1.3 });
    for (let i = 0; i < count(30, 12); i++) { const t = M.R(), p = tail(0, 5, 12)[Math.floor(t * 32)]; G.mote(p[0], p[1] + (M.R() - 0.5) * (1 + t * 3), p[2] + (M.R() - 0.5) * 2, 0.07, i % 2 ? T.glow : 0xffffff, 2.2, { star: i % 3 === 0, rise: 0.6, drift: 1 }); }
    for (let i = 0; i < count(7, 4); i++) { const p = tail(0, 5, 11)[5 + i * 3]; const s = 0.45 - i * 0.04; M.move(p, { spin: 0.6, axis: [1, 0.5, 0.3], bob: 0.4 }, () => { M.rock(0x6a78b8); M.lump(p[0], p[1] - 1.4 - (i % 3) * 0.5, p[2] + 0.8, s, s, s); }); }

    // swept crystal fins leaning east, as if blown by the comet's wake
    for (const [d, s] of [[-100, 1.5], [-84, 2.0], [-26, 2.4], [-6, 3.0], [16, 2.4], [94, 1.6]]) {
      const [x, z] = I.at(d, 0.5);
      K.rock(0x5a6498); K.lump(x, 0.1, z, 0.8, 0.5, 0.8);
      for (let i = 0; i < 4; i++) K.gem([x + (K.R() - 0.5) * 0.6, 0, z + (K.R() - 0.5) * 0.6], [0.55 + i * 0.15, 1, -0.2 + (K.R() - 0.5) * 0.5], s * (1 - i * 0.2), s * 0.17 * (1 - i * 0.15), i % 2 ? T.glow2 : T.glow);
      G.halo(x + s * 0.3, s * 0.5, z, s, T.glow, 0.25);
    }
    // brass telescope aimed at the comet
    I.on(-42, (K) => {
      K.gold(); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; K.rod([Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], [0, 1.2, 0], 0.04); }
      K.push(0, 1.3, 0, 0, 0.6);
      K.rod([0, 0, 0.7], [0, 0, -1.0], 0.1, 0.2, 12, { bottom: true });
      K.m(C.indigo, S.marble); K.rod([0, 0, 0.2], [0, 0, -0.5], 0.15, 0.19, 12);
      K.glow(T.glow, 2); K.rod([0, 0, -1.0], [0, 0, -1.03], 0.17, 0.17, 12);
      K.pop();
    });
  },

  eye(I) {
    const { K, M, G, o, T } = I;
    // the watching eye floats low and wide so the sanctum still shows above it
    const ex = o.x + 1.0, ey = 3.6, ez = o.z - o.rad - 2.4;
    const lid = (sg, w, h, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const t = (i / n) * 2 - 1; return [t * w, sg * h * (1 - t * t), 0]; });
    const W = 3.6, H = 1.6;
    M.push(ex, ey, ez);
    M.move([0, 0, 0], { spin: 0, bob: 0.2, phase: 0.5, sink: true }, () => {
      M.gold(); for (const sg of [1, -1]) M.tube(lid(sg, W, H), (t) => 0.08 + 0.16 * Math.sin(t * PI), 8);
      M.m(0xf0e0ff, S.cloud);
      M.grid(seg(20, 10), 8, (u, v) => { const t = u * 2 - 1, hh = H * (1 - t * t); return [t * W, (v * 2 - 1) * hh, 0.5 * (1 - t * t) * Math.sin(v * PI) - 0.1]; }, { two: true });
      // lashes of gold
      for (let i = -5; i <= 5; i++) {
        const t = i / 6.5, x = t * W, y = H * (1 - t * t), l = 1.1 - Math.abs(t) * 0.8;
        M.push(x, y, 0, 0, 0, -t * 0.9); M.gold(); M.spindle(0, l * 0.3 + 0.2, 0, 0.13, l * 0.8, l * 0.3, 4); M.pop();
      }
      for (const s of [-1, 1]) { M.gold(); M.tube(curve([[s * W, 0, 0], [s * (W + 0.8), 0.2, 0], [s * (W + 1.2), 0.9, 0], [s * (W + 0.8), 1.2, 0]], 10), (t) => 0.14 - t * 0.1, 6); }
      M.rune(T.glow, 1.8); M.tube(lid(1, W * 1.15, H * 1.5).map(([a, b]) => [a, b + 0.1, -0.3]), 0.05, 5);
    });
    // iris follows the player
    M.move([0, 0, -1.6], { look: true, spin: 0.45, bob: 0.2, phase: 0.5, sink: true }, () => {
      M.push(0, 0, 0.42, 0, PI / 2, 0, [1.2, 1, 1.2]);
      M.m(T.glow, S.orb); M.lathe(0, 0, 0, [[1.15, -0.1], [1.1, 0.05], [0.7, 0.2], [0, 0.26]], 32);
      M.gold(); M.ring(0, 0.04, 0, 1.13, 0.07, 32, 6);
      M.glow(C.pink, 2.2); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; M.rod([Math.cos(a) * 0.55, 0.24, Math.sin(a) * 0.55], [Math.cos(a) * 0.98, 0.12, Math.sin(a) * 0.98], 0.03, 0.02, 4); }
      M.m(0x12062a, S.marble); M.lathe(0, 0.2, 0, [[0.5, 0], [0.45, 0.08], [0, 0.12]], 24);
      M.glow(0xffffff, 2.5); M.ball(-0.3, 0.32, -0.3, 0.14, 0.05, 0.14, 8, 4);
      M.pop();
    });
    M.pop();
    G.halo(ex, ey, ez - 0.5, 6.5, T.glow, 0.4, { bob: 0.2, phase: 0.5, pull: 0, sink: true });
    G.halo(ex, ey, ez + 0.8, 2.2, T.glow, 0.35, { bob: 0.2, phase: 0.5, sink: true });
    // lesser eyes on either flank
    for (const s of [-1, 1]) {
      I.hover(s * 88, 3.5, 2.6, { bob: 0.3, swing: 0.2, spin: 0.6 }, (M) => {
        M.gold(); for (const sg of [1, -1]) M.tube(lid(sg, 1.2, 0.6, 14), 0.08, 6);
        M.m(T.glow2, S.orb); M.ball(0, 0, 0, 0.55, 0.55, 0.55, 16, 12);
        M.m(0x12062a, S.marble); M.ball(0, 0, 0.5, 0.14, 0.32, 0.1, 10, 8);
      }, true).halo(2.4, T.glow2, 0.35);
    }
    // scrying pillars
    for (const d of [-75, -14, 14, 32, 92]) {
      I.on(d, (K, x, z) => {
        column(K, 0, 0, 0, 1.3, 0.26, 0xd0b8f0, { glow: T.glow });
        K.gold(); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; K.tube(curve([[0, 1.35, 0], [Math.cos(a) * 0.35, 1.55, Math.sin(a) * 0.35], [Math.cos(a) * 0.3, 1.95, Math.sin(a) * 0.3]], 6), 0.04, 5); }
        M.move([x, 1.85, z], { spin: 0.5, bob: 0.06, phase: d }, () => { M.m(d % 4 ? T.glow2 : T.glow, S.orb); M.ball(x, 1.85, z, 0.3, 0.3, 0.3, 14, 10); });
        G.halo(x, 1.85, z, 1.3, T.glow, 0.35);
      });
    }
    I.rail(-9, 9, 0.6); I.rail(-100, -80, 0.6);
    for (const d of [-62, 105, -140]) { const [x, z] = I.at(d, 0.6); const a = ang(d); K.cluster([x, -0.1, z], [Math.cos(a) * 0.8, Math.abs(d) > 120 ? 0.2 : 1, Math.sin(a) * 0.8], 1.5, T.glow, 6, T.glow2); }
  },

  star(I) {
    const { K, M, G, o, T } = I;
    // armillary sphere around a blazing star
    const sx = o.x + 2.4, sy = 5, sz = o.z - o.rad - 3.4;
    M.move([sx, sy, sz], { spin: 0.5, bob: 0.2, phase: 0 }, () => { M.push(sx, sy, sz); M.glow(0xffc860, 2.0); M.star(8, 2.0, 0.65, 0.8, PI / 2, 0.6); M.pop(); });
    [[2.7, [1, 0.3, 0], 0.5], [3.3, [0.2, 1, 0.5], -0.35], [3.9, [0.6, -0.5, 0.6], 0.25]].forEach(([r, ax, sp], i) => {
      M.move([sx, sy, sz], { axis: ax, spin: sp, bob: 0.2, phase: i * 2 }, () => {
        M.push(sx, sy, sz, i, 0.6 + i * 0.7); M.gold(); M.band(0, 0, 0, r, 0.1, 0.22, seg(56, 28));
        M.m(i % 2 ? T.glow : C.magenta, S.orb); M.ball(r, 0, 0, 0.3, 0.3, 0.3, 12, 8);
        M.gold(); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; M.ball(Math.cos(a) * r, 0.13, Math.sin(a) * r, 0.07, 0.07, 0.07, 6, 4); }
        M.pop();
      });
    });
    G.halo(sx, sy, sz, 3.5, 0xffd890, 0.5); G.halo(sx, sy, sz, 7, T.glow, 0.3, { pull: 0 });
    // constellations strung across the sky behind
    const cons = [[[-11, 3], [-9.5, 5.5], [-7, 5], [-6, 7.5], [-3.5, 7]], [[8.5, 2.5], [10, 5], [12.5, 4.5], [13, 7.5], [10.5, 8.2], [10, 5]]];
    for (const c of cons) {
      const pts = c.map(([a, b]) => [o.x + a, b, o.z - o.rad - 5 - Math.abs(a) * 0.1]);
      for (let i = 0; i < pts.length - 1; i++) G.ribbon([pts[i], pts[i].map((v, k) => (v + pts[i + 1][k]) / 2), pts[i + 1]], 0.09, T.glow, 1.4, { kind: 3, loop: true });
      for (const p of pts) { K.push(...p); K.glow(0xd0e8ff, 2.6); K.star(4, 0.6, 0.14, 0.14); K.pop(); G.halo(...p, 1.3, T.glow, 0.5); }
    }
    // star-crowned posts
    for (const d of [-62, -5, 20, 45, 70, 92]) I.on(d, (K, x, z) => {
      const h = 1.6 + (1 - Math.abs(d - 20) / 100) * 1.4;
      K.marble(0xc0c4f4); K.lathe(0, 0, 0, [[0.35, 0, 0.7], [0.35, 0.2], [0.14, 0.4], [0.08, h]], 8);
      K.gold(); K.ring(0, 0.45, 0, 0.15, 0.05, 10, 4); K.lathe(0, h - 0.1, 0, [[0.08, 0], [0.2, 0.1], [0, 0.2]], 8);
      M.move([x, h + 0.6, z], { spin: 1, bob: 0.1, phase: d }, () => { M.push(x, h + 0.6, z); M.gold(C.goldL); M.star(5, 0.45, 0.19, 0.14); M.pop(); });
      G.halo(x, h + 0.6, z, 1.1, C.goldL, 0.4, { bob: 0.1, phase: d });
    });
    I.rail(0, 15); I.rail(25, 40); I.rail(50, 65);
    for (let i = 0; i < count(8, 4); i++) {
      const d = -110 + i * (220 / 8) + 5, s = 0.25 + M.R() * 0.3;
      I.hover(d, 2 + M.R() * 3, 0.5 + M.R() * 3, { spin: 0.8, bob: 0.3 }, (M) => { M.glow(i % 2 ? T.glow : C.goldL, 2); M.star(4, s, s * 0.3, s * 0.3); });
    }
  },

  mirror(I) {
    const { K, M, G, o, T } = I;
    const mirror = (K, w, h, grand) => {
      const ov = (k, n = seg(32, 16)) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [Math.cos(a) * w * k, Math.sin(a) * h * k]; });
      K.m(0xd8e8ff, S.mirror); K.extrude(ov(1), -0.04, 0.06, { b: 0 });
      K.m(C.indigo, S.marble); K.extrude(ov(1.05), -0.16, -0.04, { b: 0.03 });
      K.gold(); const fr = ov(1.04); K.tube([...fr, fr[0], fr[1]].map(([a, b]) => [a, b, 0.05]), Math.max(0.07, w * 0.1), 8);
      K.rune(T.glow, 1.5); const f2 = ov(0.93); K.tube([...f2, f2[0]].map(([a, b]) => [a, b, 0.08]), 0.025, 4);
      K.push(0, h * 1.12, 0.05); K.gold(); K.star(grand ? 8 : 4, w * 0.4, w * 0.15, 0.12); K.glow(T.glow2, 2.2); K.ball(0, 0, 0.1, w * 0.1, w * 0.1, 0.06, 8, 6); K.pop();
      for (const s of [-1, 1]) { K.gold(); K.tube(curve([[s * w, -h * 0.3, 0], [s * w * 1.3, 0, 0], [s * w * 1.15, h * 0.35, 0]], 8), (t) => 0.03 + 0.06 * Math.sin(t * PI), 5); }
    };
    // grand mirror
    I.on(15, (K, x, z) => {
      K.marble(C.lilac); K.block(0, 0, 0, 3.4, 0.35, 1.0, 0.3);
      K.gold(); for (const s of [-1, 1]) K.tube(curve([[s * 1.3, 0.3, 0], [s * 1.9, 1.4, 0], [s * 1.75, 3.0, 0]], 10), 0.1, 8);
      K.push(0, 3.1, 0, 0, -0.08); mirror(K, 1.6, 2.5, true); K.pop();
      G.halo(x, 3.1, z, 4.5, T.glow, 0.25, { pull: 0.2 });
    }, 0.9);
    for (const d of [-62, -88, 50, 80]) I.on(d, (K) => {
      K.gold(); K.lathe(0, 0, 0, [[0.4, 0], [0.4, 0.1], [0.1, 0.25], [0.07, 0.9]], 10);
      K.push(0, 2.0, 0, 0, -0.1); mirror(K, 0.7, 1.15, false); K.pop();
    });
    // a shattered mirror hanging in the air
    const cx = o.x - 7.5, cy = 4.5, cz = o.z - 8;
    for (let i = 0; i < count(16, 8); i++) {
      const a = i * 2.4, d = 0.4 + (i / 16) * 2.8, p = [cx + Math.cos(a) * d, cy + Math.sin(a) * d, cz + (M.R() - 0.5)], s = 0.75 - d * 0.13;
      M.move(p, { axis: [Math.cos(a), 1, 0.3], swing: 0.5, spin: 0.7, bob: 0.15 }, () => {
        M.push(...p, 0, 0, a); M.m(0xe0f0ff, S.mirror); M.extrude([[-s, -s * 0.6], [s * 0.9, -s * 0.3], [s * 0.1, s * 1.1]], -0.03, 0.03, { b: 0 });
        M.glow(T.glow, 1.6); M.extrude([[-s * 1.08, -s * 0.66], [s * 0.98, -s * 0.33], [s * 0.1, s * 1.2]], -0.015, 0.015, { b: 0 }); M.pop();
      });
    }
    G.halo(cx, cy, cz, 4.5, T.glow2, 0.3, { pull: 0 });
    I.hover(62, 4.5, 3.5, { swing: 0.4, spin: 0.4, bob: 0.3 }, (M) => mirror(M, 0.9, 1.4, false)).halo(2.5, T.glow, 0.2);
    I.shards(6, -110, 110, [1.8, 4], [-1, 3], 1.0);
  },

  dream(I) {
    const { K, M, G, o, T } = I;
    // the island rests in a bed of cloud
    const nc = count(14, 8);
    for (let i = 0; i < nc; i++) {
      const a = (i / nc) * TAU, r = o.rad + 0.6;
      K.push(o.x + Math.cos(a) * r, -1.9 - (i % 2) * 0.5, o.z + Math.sin(a) * r, -a + PI / 2); cloud(K, 0, -0.4, 0, 1.5, i % 2 ? 0xd0b0f0 : 0xb8a8f0, 6); K.pop();
    }
    cloud(K, o.x, -5, o.z, 3, 0xc0a8f8, 8);
    // sleeping moon on a cloud
    const h = I.hover(-12, 3.0, 4.4, { swing: 0.1, spin: 0.5, axis: [0, 0, 1], bob: 0.35, s: 1.3 }, (M) => {
      M.push(0, 0.6, 0, 0, 0, 1.2); M.m(0xffe0f4, S.moon); crescent(M, 1.9, 0.75, 0.5, 4.2); M.pop();
      M.m(0x6a3c90, S.marble); M.tube(Array.from({ length: 7 }, (_, i) => { const a = PI * (1.15 + (0.7 * i) / 6); return [-0.55 + Math.cos(a) * 0.3, -0.95 + Math.sin(a) * 0.2, 0.56]; }), 0.05, 5);
      M.glow(C.pink, 1.2); M.ball(-1.1, -1.15, 0.5, 0.2, 0.12, 0.08, 8, 6);
      cloud(M, 0.2, -1.9, 0.3, 1.5, 0xf4dcff, 8);
    }, false);
    h.halo(6, T.glow, 0.35);
    // drifting Zs
    for (let i = 0; i < 3; i++) {
      const p = [h.x + 3 + i * 1.0, h.y + 1.5 + i * 1.2, h.z], s = 0.35 + i * 0.14;
      M.move(p, { swing: 0.2, spin: 1, axis: [0, 0, 1], bob: 0.25, phase: i }, () => { M.glow(0xffc0f0, 1.8); M.tube([[p[0] - s, p[1] + s, p[2]], [p[0] + s, p[1] + s, p[2]], [p[0] - s, p[1] - s, p[2]], [p[0] + s, p[1] - s, p[2]]], s * 0.18, 6, { cap: true }); });
    }
    // dreamcatcher
    I.hover(-75, 3, 3.4, { swing: 0.3, spin: 0.5, bob: 0.25 }, (M) => {
      M.gold(); M.torus(0, 0, 0, 1.5, 0.08, 40, 6);
      M.glow(0xffd0f8, 1.2);
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, b = a + TAU * 0.3; M.rod([Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0], [Math.cos(b) * 1.5, Math.sin(b) * 1.5, 0], 0.015, 0.015, 3); }
      M.glow(T.glow, 2.2); M.ball(0, 0, 0, 0.2, 0.2, 0.2, 10, 8);
      for (let i = -1; i <= 1; i++) {
        const x = i * 0.9, y = -Math.sqrt(2.25 - x * x), l = 1.2 + (i ? 0 : 0.6);
        M.gold(); M.rod([x, y, 0], [x, y - l, 0], 0.015, 0.015, 3);
        M.glow(T.glow2, 2); M.ball(x, y - l * 0.6, 0, 0.09, 0.09, 0.09, 6, 4);
        M.cloud(i ? 0xc8b0ff : 0xffb0e8); M.loft([[x, y - l, 0], [x, y - l - 0.3, 0], [x + 0.05, y - l - 0.7, 0], [x + 0.1, y - l - 1, 0]], (t) => [0.02 + Math.sin(t * PI) * 0.16, 0.03], 6, { up: [0, 0, 1] });
      }
    }).halo(3, T.glow2, 0.25);
    // cushions and toadstools along the rim
    for (const [d, c] of [[-100, 0xff90d0], [-88, 0xa890ff], [15, 0xffb0e0], [100, 0x90b0ff], [112, 0xff90d0]]) I.on(d, (K) => {
      K.cloth(c); K.push(0, 0.2, 0, 0.4); K.puff(0, 0, 0, 1.1, 0.42, 1.1, 0.4, 12); K.gold(); K.ball(0, 0.21, 0, 0.07, 0.04, 0.07, 6, 4); K.pop();
    }, 0.35);
    for (const [d, s] of [[-30, 1.3], [-22, 0.8], [28, 1.1], [-125, 0.6], [130, 0.6]]) I.on(d, (K, x, z) => {
      K.marble(0xf0e0ff); K.tube(curve([[0, 0, 0], [0.1, s * 0.6, 0], [0, s * 1.2, 0]], 5), (t) => s * (0.16 - t * 0.06), 8);
      K.m(d < 0 ? 0xff80d0 : 0xa888ff, S.cloud); K.lathe(0, s * 1.1, 0, [[0.1, 0], [s * 0.7, -0.05, 0.8], [s * 0.72, 0.05], [s * 0.5, s * 0.35], [0, s * 0.5]], 16, { crease: 0.3 });
      K.glow(0xfff0ff, 1.6); for (let i = 0; i < 6; i++) { const a = i * 1.05; K.ball(Math.cos(a) * s * 0.45, s * 1.1 + s * 0.36, Math.sin(a) * s * 0.45, s * 0.08, s * 0.04, s * 0.08, 6, 4); }
      G.halo(x, s * 1.1, z, s * 1.4, T.glow, 0.3);
    });
    // a wisp of cloud half covers the secret tile
    const sp = GYM.pads.find((p) => p.from === o.id && p.secret);
    if (sp) {
      const d = degOf(o, ...sp.at), [x, z] = rim(o, d + 4, -0.9);
      K.push(x, -0.05, z, inward(d)); cloud(K, 0.2, 0, 0, 0.55, 0xc8a8f0, 6); cloud(K, -0.9, -0.05, 0.5, 0.35, 0xc8a8f0, 5); K.pop();
      G.mist(sp.at[0], 0.5, sp.at[1], 1.8, T.glow2, 0.25, { flat: 0.5 });
    }
    for (let i = 0; i < count(22, 10); i++) { const a = M.R() * TAU, r = o.rad + M.R() * 4 - 1; G.bubble(o.x + Math.cos(a) * r, 1 + M.R() * 4, o.z + Math.sin(a) * r, 0.12 + M.R() * 0.25, i % 2 ? T.glow : 0xa0c0ff, 0.9); }
    for (const [d, y] of [[-105, 0.5], [150, -2.5]]) I.hover(d, 4, y, { bob: 0.4, drift: 0.8 }, (M) => cloud(M, 0, 0, 0, 1.1, 0xe0c8ff, 6), false);
  },

  secret(I) {
    const { K, M, G, o, T } = I;
    // ruined ring of stones around a veiled lantern
    for (const [d, h] of [[-80, 2.2], [-50, 3.4], [-15, 1.6], [75, 2.6], [105, 1.2]]) I.on(d, (K) => column(K, 0, 0, 0, h, 0.3, 0x7c94b8, { broken: true }));
    // broken pieces hang above the stumps
    for (const [d, h] of [[-15, 2.6], [-80, 3.2], [75, 3.6]]) for (let i = 0; i < 2; i++) I.hover(d, 0.4, h + i * 0.9, { spin: 0.3 + i * 0.2, bob: 0.12 }, (M) => { M.marble(0x7c94b8); M.push(0, 0, 0, 0, 0.2 * (i + 1)); M.cyl(0, -0.3, 0, 0.28, 0.27, 0.6, 10, { bottom: true }); M.pop(); });
    const h = I.hover(5, 3.2, 4.4, { spin: 0.4, bob: 0.3, s: 1.35 }, (M) => {
      M.gold(0xc8a060);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; M.tube(curve([[0, -1.8, 0], [Math.cos(a) * 1.0, -0.6, Math.sin(a) * 1.0], [Math.cos(a) * 1.0, 0.6, Math.sin(a) * 1.0], [0, 1.8, 0]], 10), 0.06, 5); }
      M.ring(0, 0, 0, 1.12, 0.06, 24, 5); M.spindle(0, 2.1, 0, 0.2, 0.8, 0.4); M.spindle(0, -2.1, 0, 0.2, 0.4, 0.8);
      M.m(T.glow, S.orb); M.ball(0, 0, 0, 0.6, 0.8, 0.6, 16, 12);
    });
    h.halo(5, T.glow, 0.4); h.halo(2, T.glow, 0.5);
    for (let i = 0; i < 3; i++) G.ribbon(arc(h.x, h.y, h.z, 2, 0, TAU * 1.5, 60, (t, a) => [h.x + Math.cos(a + i * 2) * (2.2 + t), h.y - 3.5 + t * 7, h.z + Math.sin(a + i * 2) * (2.2 + t)]), 0.3, i % 2 ? T.glow2 : T.glow, 0.9);
    for (const d of [-100, -35, 90, 140]) { const [x, z] = I.at(d, 0.5), a = ang(d); K.cluster([x, -0.1, z], [Math.cos(a) * 0.7, d > 120 ? 0.1 : 1, Math.sin(a) * 0.7], 1.7, T.glow, 6, T.glow2); G.halo(x, 0.6, z, 1.8, T.glow, 0.25); }
    // glowcaps
    for (let i = 0; i < count(16, 8); i++) {
      const d = -110 + K.R() * 230, [x, z] = I.at(d, 0.1 + K.R() * 0.5), s = 0.15 + K.R() * 0.25;
      K.marble(0xc0d0e0); K.cyl(x, 0, z, s * 0.15, s * 0.1, s * 1.4, 5, { top: false });
      K.glow(i % 3 ? T.glow : T.glow2, 1.5); K.lathe(x, s * 1.3, z, [[s * 0.6, 0, 1.2], [s * 0.45, s * 0.3, 0.8], [0, s * 0.45, 0.7]], 8);
    }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; G.mist(o.x + Math.cos(a) * 6, -0.5, o.z + Math.sin(a) * 6, 5, T.glow, 0.12); }
    I.shards(6, -120, 120, [2, 5], [-1, 4], 0.9);
  },
};

/** The way out: a short bridge running south to a landing bathed in daylight. */
function exit(I) {
  const { K, G, o, D } = I;
  const p = Object.values(D.portals)[0]; if (!p) return;
  const x = p.x, z0 = o.z + o.rad - 0.5, warm = 0xffc070;
  // threshold
  K.m(0x7a2c80, S.cloth); K.box(x, 0.02, p.z - 0.4, 2.6, 0.04, 3.4, { b: 0 });
  K.gold(); for (const s of [-1, 1]) K.box(x + s * 1.35, 0.04, p.z - 0.4, 0.12, 0.08, 3.5, { b: 0.02 });
  // chevrons pointing out
  for (let i = 0; i < 3; i++) {
    const z = p.z - 1.5 + i * 0.75;
    K.glow(warm, 1.3 + i * 0.25);
    for (const s of [-1, 1]) K.slab([[x, z + 0.35], [x + s * 0.75, z - 0.15], [x + s * 0.75, z + 0.1], [x, z + 0.6]], 0.04, 0.06, { b: 0 });
  }
  const zb = z0 + 1.0, len = 2.2, zEnd = zb + len;
  K.marble(0xb8a8e8); K.box(x, -0.3, zb + len / 2, 3.4, 0.6, len, { b: 0.05 });
  K.cloth(0x7a2c80); K.box(x, 0.01, zb + len / 2, 2.4, 0.03, len, { b: 0 });
  K.marble(C.indigo); K.box(x, -0.8, zb + len / 2, 2.6, 0.5, len, { b: 0.1 });
  for (const s of [-1, 1]) {
    K.gold(); K.box(x + s * 1.7, -0.02, zb + len / 2, 0.16, 0.2, len, { b: 0.04 }); K.box(x + s * 1.22, 0.02, zb + len / 2, 0.08, 0.05, len, { b: 0 });
    K.gold(); K.rod([x + s * 1.7, 0.75, zb + 0.2], [x + s * 1.7, 0.75, zEnd - 0.3], 0.05);
    K.marble(C.lilac); for (let k = 1; k < 4; k++) K.lathe(x + s * 1.7, 0.05, zb + k * 0.5, [[0.07, 0], [0.09, 0.25], [0.05, 0.55], [0.07, 0.7]], 6);
  }
  K.glow(warm, 1.5);
  for (const s of [-1, 1]) { const z = zb + 0.8; K.slab([[x, z + 0.3], [x + s * 0.6, z - 0.12], [x + s * 0.6, z + 0.08], [x, z + 0.5]], 0.02, 0.04, { b: 0 }); }
  // landing with a well of daylight, ringed by low posts so it never hides the player
  const lz = zEnd + 1.1;
  islet(K, x, 0, lz, 2.2, C.lilac);
  K.m(C.ink, S.marble); K.lathe(x, 0.04, lz, [[1.95, 0.01], [0, 0.01]], 32);
  K.gold(); K.ring(x, 0.08, lz, 1.6, 0.08, 32, 6); K.ring(x, 0.08, lz, 0.75, 0.05, 24, 5);
  K.glow(warm, 1.1); K.lathe(x, 0.06, lz, [[0.7, 0, 0.8], [0, 0, 1.3]], 24);
  K.glow(warm, 1.2); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.push(x + Math.cos(a) * 1.17, 0.07, lz + Math.sin(a) * 1.17, -a); K.box(0, 0, 0, i % 2 ? 0.35 : 0.6, 0.03, 0.1, { b: 0 }); K.pop(); }
  for (let i = 0; i < 7; i++) {
    const a = PI * (-0.1 + i * 0.2), px = x + Math.cos(a) * 1.95, pz = lz + Math.sin(a) * 1.95, h = 0.6 + Math.sin((i / 6) * PI) * 0.7;
    K.marble(C.pearl); K.cyl(px, 0, pz, 0.2, 0.16, h, 8);
    K.gold(); K.cyl(px, h, pz, 0.24, 0.24, 0.1, 8);
    K.glow(warm, 2); K.ball(px, h + 0.3, pz, 0.16, 0.2, 0.16, 8, 6);
  }
  // gateposts with warm lanterns flank the threshold
  for (const s of [-1, 1]) {
    const px = x + s * 2.1, pz = z0 + 0.8;
    K.marble(C.indigo); K.block(px, -0.6, pz, 0.9, 1.0, 0.9, 0.12);
    K.gold(); K.block(px, 0.4, pz, 1.0, 0.12, 1.0, 0.12);
    K.marble(C.pearl); K.lathe(px, 0.5, pz, [[0.32, 0], [0.24, 0.2], [0.2, 0.8], [0.3, 0.9]], 12);
    K.gold(); K.lathe(px, 1.4, pz, [[0.3, 0], [0.38, 0.1], [0.2, 0.16]], 12);
    K.glow(warm, 2.2); K.ball(px, 1.85, pz, 0.28, 0.34, 0.28, 12, 8);
    K.gold(); K.lathe(px, 2.12, pz, [[0.3, 0], [0.1, 0.2], [0, 0.45]], 10);
    G.halo(px, 1.85, pz, 1.6, warm, 0.4);
  }
  G.halo(x, 0.8, lz, 3, warm, 0.35, { pull: 0.3 });
  G.ribbon(arc(x, 1.2, lz, 1.55, 0, TAU, 32), 1.2, warm, 0.4, { kind: 2, side: [0, 1, 0], loop: true });
  G.pool(x, 0.08, p.z - 0.3, 3, warm, 0.35);
  G.pool(x, 0.08, zb + 1.3, 2.4, warm, 0.3);
  for (let i = 0; i < 10; i++) G.swirl(x, 0.1, p.z, 1.2, 1.8, 0.05, warm, 2.2, { speed: 0.35 });
  for (let i = 0; i < 10; i++) G.swirl(x, 0.1, lz, 1.6, 2.2, 0.06, warm, 2.2, { speed: 0.3 });
}

export function dress(B, o) {
  const f = DRESS[o.sigil];
  if (f) f(site(B, o));
}
