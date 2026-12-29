import { C, CFX, FX, Q, HP, TAU, seg, gold, glow, mul, chamferRect, curve, sag, finial, lamp, nugget, ring, sunburst } from './kit.js';
import { coneRoof, archWindow, bush, tuft, flower, stone } from '../../../town/parts.js';
import { roundRect } from '../../../town/kit.js';

const BLOOM = [0xffc93a, 0xfff6dc, 0xff8a3a];
const BLOOM2 = [0x6aa8ff, 0xfff8e8, 0xffd84a];

/** Nugget Bridge. Built in a frame centered on the deck; local +Z points south. */
export function buildBridge(B) {
  const { G } = B, N = G.NUGGET, cz = (N.z0 + N.z1) / 2, hl = (N.z0 - N.z1) / 2, hw = N.hw, wy = B.wy;
  const Y = (z) => G.nuggetY(z + cz);
  const W = (x, y, z) => [N.x + x, y, cz + z];
  const along = (x, dy, z0, z1, n = 36, f = Y) => Array.from({ length: n + 1 }, (_, i) => { const z = z0 + ((z1 - z0) * i) / n; return [x, f(z) + dy, z]; });
  const GATE = 25.2, TX = 6.5, PYL = 9, PX = 5.75, RX = 4.62;

  B.chunk((K) => {
    K.push(N.x, 0, cz);
    // ---- deck: every vertex on nuggetY ----
    K.mat(0xffffff, 'stone', CFX.deck);
    const nd = 108;
    for (let i = 0; i <= nd; i++) {
      const z = -hl + (2 * hl * i) / nd, y = Y(z), sl = (Y(z + 0.05) - Y(z - 0.05)) / 0.1;
      const a = K.v(-hw, y, z, 0, 1, -sl, -hw, z), b = K.v(hw, y, z, 0, 1, -sl, hw, z);
      if (i) K.quad(a - 2, b - 2, b, a);
    }

    // ---- body ----
    const OX = 5.0, spans = [[-19, -PYL - 1.1], [-PYL + 1.1, PYL - 1.1], [PYL + 1.1, 19]];
    const spring = wy - 0.15;
    const under = (z) => {
      for (const [a, b] of spans) if (z > a && z < b) {
        const m = (a + b) / 2, r = (b - a) / 2, u = (z - m) / r, top = Y(m) - 0.75;
        return Math.min(Y(z) - 0.6, spring + (top - spring) * Math.sqrt(Math.max(0, 1 - u * u)));
      }
      return -3.2;
    };
    // side walls as vertical strips
    const zs = [];
    for (let z = -hl; z <= hl + 1e-6; z += 1) zs.push(z);
    for (const [a, b] of spans) { zs.push(a - 0.001, b + 0.001); for (let i = 0; i <= 24; i++) zs.push((a + b) / 2 - ((b - a) / 2) * Math.cos((i / 24) * Math.PI) * 0.9995); }
    zs.sort((p, q) => p - q);
    for (const s of [-1, 1]) {
      K.mat(C.ivory2, 'masonry');
      let pa, pb;
      for (const z of zs) {
        const lo = under(z), hi = Y(z) - 0.3;
        const a = K.v(s * OX, lo, z, s, 0, 0, z, lo, lo < 0 ? 0.72 : 0.9), b = K.v(s * OX, hi, z, s, 0, 0, z, hi, 0.95);
        if (pa !== undefined) K.quad(pa, a, b, pb);
        pa = a; pb = b;
      }
    }
    // arch soffits, voussoir rings and gilded trim
    for (const [a, b] of spans) {
      const m = (a + b) / 2, r = (b - a) / 2;
      const zz = (t) => m - r * Math.cos(t * Math.PI) * 0.9995;
      K.mat(C.sand, 'masonry');
      K.grid(24, 1, (u, v) => { const z = zz(u); return [(v * 2 - 1) * OX, under(z), z, 0.7]; }, { su: r * 3, sv: 10, n: (p) => [0, -(p[1] - spring) - 0.3, -(p[2] - m) * 0.3] });
      for (const s of [-1, 1]) {
        const arc = (off, x) => Array.from({ length: 25 }, (_, i) => { const z = zz(0.02 + (0.96 * i) / 24); return [s * x, under(z) + off, z]; });
        K.mat(C.marble, 'stone'); K.sweep(arc(0.16, OX + 0.05), chamferRect(0.24, 0.4, 0.06));
        gold(K); K.tube(arc(0.42, OX + 0.06), 0.06, 5);
        // keystone
        const ky = under(m);
        gold(K); K.push(s * (OX + 0.1), ky + 0.2, m, s * HP);
        K.extrude([[-0.22, -0.3], [0.22, -0.3], [0.36, 0.38], [-0.36, 0.38]], -0.1, 0.18, { b: 0.05 });
        K.pop();
      }
    }
    // cornice, frieze and curb
    for (const s of [-1, 1]) {
      K.mat(C.marble, 'stone');
      K.sweep(along(s * 4.82, -0.12, -hl, hl), chamferRect(0.78, 0.3, 0.07));
      K.mat(C.blue, 'plain', FX.gloss); K.sweep(along(s * 5.02, -0.42, -hl, hl), chamferRect(0.1, 0.3, 0.03));
      gold(K); K.sweep(along(s * 5.06, -0.6, -hl, hl), chamferRect(0.12, 0.08, 0.03));
      K.sweep(along(s * 5.21, -0.12, -hl, hl), chamferRect(0.05, 0.1, 0.02));
      // gold studs along the frieze
      for (let z = -hl + 0.75; z < hl; z += 1.5) K.rbox(s * 5.08, Y(z) - 0.42, z, 0.06, 0.16, 0.16, Math.PI / 4, 0, 0, { b: 0 });
      K.mat(C.ivory, 'stone'); K.sweep(along(s * RX, 0.1, -hl, hl), chamferRect(0.5, 0.24, 0.05));
      B.rect(N.x + s * (RX + 0.1), cz, 0.3, hl);
    }
    // end faces and approach steps
    for (const e of [-1, 1]) {
      K.mat(C.ivory2, 'stone'); K.box(0, Y(e * hl) - 0.6, e * (hl - 0.1), OX * 2, 1.19, 0.2, { b: 0.01 });
      for (let i = 0; i < 3; i++) {
        const z = e * (hl + 0.3 + i * 0.6), top = N.y - 0.08 - i * 0.07, w = 9.4 - i * 0.6, n = 6 - (i % 2);
        for (let k = 0; k < n; k++) { K.mat(K.vary(0xe2d0b0, 0.06), 'stone'); K.box(-w / 2 + ((k + 0.5) * w) / n, top - 0.25, z, w / n - 0.03, 0.5, 0.58, { b: 0.04, skip: 'y' }); }
      }
      B.mow(N.x, cz + e * (hl + 1), 4.8, 1.2);
    }
    B.mow(N.x, cz, 5.4, hl);

    // ---- balustrade ----
    const posts = [-22.5, -18, -13.5, -4.5, 0, 4.5, 13.5, 18, 22.5];
    const stops = [-GATE + 1.2, -22.5, -18, -13.5, -PYL, -4.5, 0, 4.5, PYL, 13.5, 18, 22.5, GATE - 1.2];
    const bal = [[0.09, 0], [0.1, 0.06], [0.06, 0.12], [0.1, 0.28], [0.09, 0.38], [0.05, 0.52], [0.06, 0.62], [0.1, 0.66], [0.1, 0.72]];
    for (const s of [-1, 1]) {
      const x = s * RX;
      K.mat(C.marble, 'stone'); K.sweep(along(x, 1.0, -GATE, GATE), chamferRect(0.36, 0.16, 0.05));
      gold(K); K.sweep(along(x, 1.1, -GATE, GATE), chamferRect(0.2, 0.06, 0.025));
      for (let i = 0; i < stops.length - 1; i++) {
        const a = stops[i] + (Math.abs(stops[i]) === PYL ? 0.9 : 0.3), b = stops[i + 1] - (Math.abs(stops[i + 1]) === PYL ? 0.9 : 0.3);
        const n = Math.max(2, Math.round((b - a) / (Q < 0.6 ? 0.6 : 0.42)));
        K.mat(C.ivory, 'stone');
        for (let k = 0; k < n; k++) {
          const z = a + ((k + 0.5) * (b - a)) / n;
          K.col(K.vary(C.ivory, 0.03));
          K.lathe(x, Y(z) + 0.2, z, Q < 0.6 ? [[0.09, 0], [0.1, 0.3], [0.05, 0.55], [0.09, 0.74]] : bal, Q < 0.6 ? 5 : 7);
        }
      }
      for (const z of posts) {
        const y = Y(z);
        K.mat(C.ivory2, 'stone'); K.box(x + s * 0.05, y + 0.65, z, 0.56, 1.3, 0.56, { b: 0.05, ao: 0.2 });
        K.mat(C.marble, 'stone'); K.box(x + s * 0.05, y + 1.34, z, 0.68, 0.14, 0.68, { b: 0.04 });
        K.mat(C.blue, 'plain', FX.gloss); K.box(x + s * 0.05, y + 0.7, z, 0.59, 0.5, 0.3, { b: 0.02 });
        gold(K); K.rbox(x + s * 0.05, y + 0.7, z, 0.63, 0.2, 0.2, Math.PI / 4, 0, 0, { b: 0.02 });
        const tall = Math.abs(z) === 18 || Math.abs(z) === 4.5;
        if (tall) standard(K, B, W, x + s * 0.1, y + 1.4, z, s, Math.abs(z) === 18 ? 'red' : 'blue');
        else if (z === 0 || Math.abs(z) === 13.5) {
          // gilded urn of flowers
          gold(K); K.lathe(x + s * 0.05, y + 1.4, z, [[0.2, 0], [0.12, 0.1], [0.1, 0.18], [0.3, 0.36], [0.36, 0.55], [0.4, 0.6], [0.3, 0.6]], seg(12, 8));
          bush(K, x + s * 0.08, y + 2.15, z, 0.42, { flowers: z === 0 ? BLOOM : BLOOM2, nf: 12, fs: 0.11 });
        } else {
          gold(K); K.lathe(x + s * 0.05, y + 1.4, z, [[0.2, 0], [0.2, 0.08], [0.08, 0.2], [0.07, 0.5]], 8);
          lamp(K, x + s * 0.05, y + 2.35, z, 1.5);
        }
      }
    }

    // ---- pylons ----
    const top = {};
    for (const e of [-1, 1]) for (const s of [-1, 1]) top[s + ',' + e] = pylon(K, B, W, s, e * PYL, PX, Y(e * PYL), wy);

    // ---- gateways ----
    for (const e of [-1, 1]) gateway(K, B, W, e, e * GATE, TX);

    // ---- gilded catenaries strung with lanterns ----
    for (const s of [-1, 1]) {
      const runs = [[[s * TX, 9.2, -GATE + 1.0], top[s + ',-1'], 3.2], [top[s + ',-1'], top[s + ',1'], 4.2], [top[s + ',1'], [s * TX, 9.2, GATE - 1.0], 3.2]];
      for (const [a, b, drop] of runs) {
        const pts = sag(a, b, drop, 24);
        gold(K); K.tube(pts, 0.09, 6);
        const low = sag([a[0], a[1] - 1.6, a[2]], [b[0], b[1] - 1.6, b[2]], drop * 0.55, 24);
        gold(K, C.goldDeep); K.tube(low, 0.05, 5);
        const n = 7;
        for (let i = 1; i < n; i++) {
          const t = i / n, p = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t); p[1] -= drop * 4 * t * (1 - t);
          const q = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t); q[1] -= 1.6 + drop * 0.55 * 4 * t * (1 - t);
          gold(K, C.goldDeep); K.rod(p, q, 0.025, 0.025, 4, { top: false });
          K.rod(q, [q[0], q[1] - 0.35, q[2]], 0.02, 0.02, 4, { top: false });
          lamp(K, q[0], q[1] - 0.75, q[2], 1.35, { half: true, col: i % 2 ? 0xffb45a : 0xffd27a });
        }
      }
    }
    K.pop();
  }, { far: 600 });

  for (let z = -hl; z <= hl; z += 4) B.take(N.x, cz + z, 7);
  for (const e of [-1, 1]) for (const s of [-1, 1]) B.take(N.x + s * TX, cz + e * GATE, 3.5);
}

/** Tall lamp standard carrying a lantern and a banner that flies outward. */
function standard(K, B, W, x, y, z, s, col) {
  K.mat(C.blueDeep, 'plain', FX.gloss);
  K.lathe(x, y, z, [[0.24, 0], [0.24, 0.12], [0.14, 0.3], [0.12, 0.7], [0.08, 0.85], [0.065, 3.6]], 8);
  gold(K);
  for (const h of [0.3, 0.85, 2.0]) ring(K, x, y + h, z, 0.05, h < 1 ? 0.17 : 0.11, 0.1, 8);
  finial(K, x, y + 3.55, z, 0.6);
  // lantern arm reaching over the rail, kept outside the walkway
  gold(K);
  K.tube(curve([[x, y + 2.3, z], [x - s * 0.05, y + 2.75, z + 0.35], [x - s * 0.05, y + 2.8, z + 0.75], [x - s * 0.05, y + 2.65, z + 0.85]], 8), 0.035, 5);
  K.tube(curve([[x, y + 2.3, z], [x - s * 0.05, y + 2.75, z - 0.35], [x - s * 0.05, y + 2.8, z - 0.75], [x - s * 0.05, y + 2.65, z - 0.85]], 8), 0.035, 5);
  for (const d of [-1, 1]) lamp(K, x - s * 0.05, y + 2.25, z + d * 0.85, 1.3, { half: true });
  // banner arm outward
  gold(K); K.rod([x, y + 3.3, z], [x + s * 1.35, y + 3.3, z], 0.04, 0.04, 6);
  K.ball(x + s * 1.38, y + 3.3, z, 0.08, 0.08, 0.08, 6, 4);
  B.banners.banner(col, W(x + s * 0.72, y + 3.28, z), 0, 1.05, 2.3, 0.4);
}

/** Obelisk pylon rising from the pier. Returns the cable anchor. */
function pylon(K, B, W, s, z, PX, y, wy) {
  const x = s * PX;
  // pier with rounded cutwater
  K.push(x, 0, z, 0, 0, 0, [1.25, 1, 1]);
  K.mat(C.base, 'masonry'); K.lathe(0, 0, 0, [[1.75, -4, 0.6], [1.6, wy + 0.3, 0.75], [1.45, wy + 1.2, 0.95], [1.4, y - 0.2]], seg(16, 10));
  K.pop();
  K.push(x, 0, z, 0, 0, 0, [1.25, 1, 1]);
  K.mat(C.marble, 'stone'); K.lathe(0, y - 0.4, 0, [[1.4, 0], [1.6, 0.15], [1.6, 0.45], [1.5, 0.55], [0, 0.55]], seg(16, 10));
  gold(K); ring(K, 0, y - 0.1, 0, 1.5, 1.64, 0.1, seg(16, 10));
  K.pop();
  // plinth
  const b = y + 0.15;
  K.mat(C.ivory2, 'stone'); K.box(x, b + 0.8, z, 1.9, 1.6, 1.9, { b: 0.08, ao: 0.2 });
  K.mat(C.marble, 'stone'); K.box(x, b + 1.7, z, 2.15, 0.25, 2.15, { b: 0.06 });
  // shaft
  const H = 7.5;
  K.push(x, b + 1.8, z, Math.PI / 4);
  K.mat(C.ivory, 'plaster'); K.lathe(0, 0, 0, [[1.15, 0, 0.85], [1.1, 0.5], [0.82, H, 1.02]], 4, { crease: 2 });
  K.pop();
  // flat faces need crisp normals: overlay pilaster panels
  for (let i = 0; i < 4; i++) {
    K.push(x, b + 1.8, z, i * HP);
    const r0 = 0.8, r1 = 0.6, tilt = -Math.atan((r0 - r1) / H);
    K.push(0, 0, r0 + 0.01, 0, tilt);
    K.mat(C.blue, 'plain', FX.gloss); K.extrude([[-0.36, 0.8], [0.36, 0.8], [0.26, 6.2], [0, 6.6], [-0.26, 6.2]], -0.1, 0.03, { b: 0.02, back: false });
    gold(K); for (let k = 0; k < 5; k++) K.rbox(0, 1.4 + k * 1.1, 0.05, 0.2, 0.2, 0.06, 0, 0, Math.PI / 4, { b: 0.02 });
    K.pop(); K.pop();
  }
  gold(K);
  for (const [h, w] of [[0.5, 1.72], [H - 0.6, 1.36]]) K.box(x, b + 1.8 + h, z, w, 0.18, w, { b: 0.05 });
  const cy = b + 1.8 + H;
  K.mat(C.marble, 'stone'); K.box(x, cy + 0.15, z, 1.6, 0.35, 1.6, { b: 0.08 });
  K.box(x, cy + 0.45, z, 1.9, 0.25, 1.9, { b: 0.08 });
  // gilded pyramidion and nugget
  gold(K); K.push(x, cy + 0.55, z, Math.PI / 4);
  K.lathe(0, 0, 0, [[1.0, 0], [0.95, 0.15], [0.35, 1.3], [0.2, 1.6], [0.4, 1.8], [0, 1.9]], 4, { crease: 2 });
  K.pop();
  nugget(K, x, cy + 2.85, z, 0.6);
  // lamps on the plinth corners
  for (const d of [-1, 1]) {
    gold(K); K.tube(curve([[x, b + 4.2, z + d * 0.7], [x, b + 4.6, z + d * 1.2], [x, b + 4.5, z + d * 1.6]], 6), 0.05, 5);
    lamp(K, x, b + 3.95, z + d * 1.6, 1.7);
  }
  // outward medallion
  K.push(x + s * 0.97, b + 0.85, z, s * HP);
  K.mat(C.blueDeep, 'plain', FX.gloss); K.push(0, 0, 0, 0, HP); K.cyl(0, -0.05, 0, 0.6, 0.6, 0.12, 20); K.pop();
  gold(K); K.torus(0, 0, 0.08, 0.6, 0.07, 20, 6); sunburst(K, 0, 0, 0.12, 0.5, 12, 0.08); K.ball(0, 0, 0.14, 0.16, 0.16, 0.1, 10, 6);
  K.pop();
  const [wx, , wz] = W(x, 0, z); B.rect(wx, wz, 1.2, 1.1, 0, 10);
  return [x, cy - 0.6, z];
}

function dome(K, x, y, z, r, h) {
  coneRoof(K, x, y, z, r, h, { col: C.roof, alt: C.roof2, seg: 16, flare: 0.5, tw: 0.6, step: 0.5, lite: true, under: C.ivory2, finial: C.gold });
  gold(K); ring(K, x, y + 0.02, z, r - 0.1, r + 0.12, 0.2, 20);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, R = (t) => r * (1 - t) * (1 - 0.5 * Math.sin(t * Math.PI) * 0.45) + 0.12;
    K.tube([0, 0.2, 0.4, 0.6, 0.8, 0.92].map((t) => [x + Math.cos(a) * R(t), y + h * t + 0.03, z + Math.sin(a) * R(t)]), (t) => 0.09 - t * 0.05, 5);
  }
}

function gateway(K, B, W, e, z, TX) {
  const n = seg(20, 12);
  for (const s of [-1, 1]) {
    const x = s * TX, [wx, , wz] = W(x, 0, z);
    if (!B.G.clear(wx, wz, 1.5)) B.skipped.push([wx, wz]);
    B.circ(wx, wz, 1.75, 12); B.mow(wx, wz, 1.8, 1.8);
    // stepped plinth
    K.mat(C.base, 'masonry'); K.lathe(x, -1, z, [[1.85, 0, 0.7], [1.8, 1.6, 0.9], [1.7, 2.6]], n);
    K.mat(C.marble, 'stone'); ring(K, x, 1.7, z, 1.3, 1.85, 0.3, n);
    // shaft
    K.mat(C.ivory, 'masonry'); K.lathe(x, 1.8, z, [[1.5, 0, 0.85], [1.45, 2], [1.38, 7.4, 0.95]], n);
    // engaged columns
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + Math.PI / 8, cx = x + Math.cos(a) * 1.45, cz = z + Math.sin(a) * 1.45;
      K.mat(C.marble, 'stone'); K.cyl(cx, 1.85, cz, 0.2, 0.17, 5.6, 8, { top: false, k0: 0.85 });
      gold(K); K.lathe(cx, 7.3, cz, [[0.17, 0], [0.28, 0.2], [0.3, 0.35], [0, 0.35]], 8);
      K.lathe(cx, 1.85, cz, [[0.27, 0], [0.27, 0.12], [0.19, 0.25]], 8);
    }
    K.mat(C.blue, 'plain', FX.gloss); ring(K, x, 8.3, z, 1.3, 1.5, 0.9, n);
    gold(K); ring(K, x, 7.75, z, 1.3, 1.78, 0.22, n); ring(K, x, 8.8, z, 1.3, 1.6, 0.16, n);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.rbox(x + Math.cos(a) * 1.52, 8.3, z + Math.sin(a) * 1.52, 0.26, 0.26, 0.08, 0, HP - a, Math.PI / 4, { b: 0.02 }); }
    K.mat(C.marble, 'stone'); K.lathe(x, 9.1, z, [[1.4, 0], [1.9, 0.35], [1.95, 0.6], [1.6, 0.7], [0, 0.7]], n);
    // lantern stage
    K.mat(C.ivory, 'plaster'); K.cyl(x, 9.8, z, 1.25, 1.2, 2.4, n, { top: false });
    for (let i = 0; i < 6; i++) { K.push(x, 10.1, z, (i / 6) * TAU); K.push(0, 0, 1.2); archWindow(K, 0, 0, 0.6, 1.6, { trim: C.gold, lit: true, bars: 1 }); K.pop(); K.pop(); }
    K.mat(C.marble, 'stone'); ring(K, x, 12.25, z, 1.1, 1.5, 0.3, n);
    dome(K, x, 12.45, z, 1.75, 4.2);
    finial(K, x, 16.3, z, 1.6);
    gold(K); K.rod([x, 18, z], [x, 20, z], 0.05, 0.04, 6);
    B.banners.pennant(s < 0 ? 'f1' : 'f2', W(x, 19.6, z), 3.2, 0.9, 0.4);
    // windows and banners on the shaft faces
    for (const f of [-1, 1]) {
      K.push(x, 0, z + f * 1.42, f > 0 ? 0 : Math.PI);
      archWindow(K, 0, 2.6, 0.8, 1.8, { trim: C.marble, key: C.gold, lit: f === e, bars: 1 });
      K.pop();
      gold(K); K.rod([x - 0.8, 7.5, z + f * 1.85], [x + 0.8, 7.5, z + f * 1.85], 0.05, 0.05, 6, { bottom: true });
      for (const d of [-0.6, 0.6]) K.rod([x + d, 7.5, z + f * 1.3], [x + d, 7.5, z + f * 1.85], 0.04, 0.04, 4);
      B.banners.banner(f === e ? 'red' : 'blue', W(x, 7.48, z + f * 1.88), 0, 1.3, 2.9, 0.12);
    }
    // outer lamp
    gold(K); K.tube(curve([[x + s * 1.4, 4.6, z], [x + s * 2.1, 5.1, z], [x + s * 2.6, 4.9, z]], 6), 0.06, 5);
    lamp(K, x + s * 2.6, 4.3, z, 1.9);
    // planters at the foot
    for (const f of [-1, 1]) bush(K, x + s * 1.5, 0.45, z + f * 1.7, 0.85, { flowers: f === e ? BLOOM : BLOOM2, nf: 12, fs: 0.14 });
  }

  // ---- arch spanning the walkway ----
  const R0 = 5.2, spring = 5.6, rise = 3.0, topY = 10.6;
  const arcY = (x) => spring + rise * Math.sqrt(Math.max(0, 1 - (x / R0) ** 2));
  const outline = [[-R0 - 0.6, spring - 0.5]];
  for (let i = 0; i <= 24; i++) { const x = -R0 * Math.cos((i / 24) * Math.PI); outline.push([x, arcY(x)]); }
  outline.push([R0 + 0.6, spring - 0.5], [R0 + 0.6, topY], [-R0 - 0.6, topY]);
  K.mat(C.ivory, 'masonry'); K.extrude(outline, z - 0.7, z + 0.7, { b: 0.05 });
  const arc = (o, zz) => Array.from({ length: 29 }, (_, i) => { const a = (i / 28) * Math.PI; return [-(R0 + o) * Math.cos(a), spring + (rise + o) * Math.sin(a), zz]; });
  K.mat(C.marble, 'stone'); K.sweep(arc(0.2, z), chamferRect(0.5, 1.7, 0.08), { up: [0, 0, 1] });
  for (const f of [-1, 1]) {
    gold(K); K.tube(arc(0.5, z + f * 0.78), 0.1, 6); K.tube(arc(-0.02, z + f * 0.86), 0.08, 6);
    // spandrel roundels
    for (const s of [-1, 1]) {
      K.push(s * 4.1, 9.3, z + f * 0.7, f > 0 ? 0 : Math.PI);
      K.mat(C.blueDeep, 'plain', FX.gloss); K.push(0, 0, 0, 0, HP); K.cyl(0, 0, 0, 0.62, 0.62, 0.08, 20); K.pop();
      gold(K); K.torus(0, 0, 0.1, 0.62, 0.08, 20, 6); sunburst(K, 0, 0, 0.14, 0.52, 12, 0.08); K.ball(0, 0, 0.16, 0.17, 0.17, 0.1, 10, 6);
      K.pop();
    }
  }
  // entablature
  K.mat(C.blue, 'plain', FX.gloss); K.box(0, topY + 0.3, z, 11.6, 0.7, 1.6, { b: 0.05 });
  gold(K); K.box(0, topY - 0.08, z, 11.6, 0.16, 1.8, { b: 0.05 });
  for (let i = -6; i <= 6; i++) K.rbox(i * 0.8, topY + 0.3, z, 0.3, 0.3, 1.68, 0, 0, Math.PI / 4, { b: 0.02 });
  K.mat(C.marble, 'stone'); K.box(0, topY + 0.8, z, 11.8, 0.35, 2.1, { b: 0.1 });
  // attic carrying the name
  K.mat(C.ivory, 'stone'); K.box(0, topY + 1.75, z, 7.4, 1.6, 1.3, { b: 0.08 });
  gold(K); K.box(0, topY + 2.6, z, 7.8, 0.2, 1.6, { b: 0.06 });
  for (const f of [-1, 1]) {
    gold(K); K.box(0, topY + 1.75, z + f * 0.66, 6.9, 1.3, 0.08, { b: 0.03 });
    B.banners.sign(W(0, topY + 1.75, z + f * 0.71), f > 0 ? 0 : Math.PI, 6.6, 1.03);
  }
  for (const s of [-1, 1]) {
    finial(K, s * 4.3, topY + 0.95, z, 1.1);
    // gilded scrolls flanking the attic
    gold(K); K.tube(curve([[s * 3.6, topY + 2.4, z], [s * 4.0, topY + 1.9, z], [s * 4.0, topY + 1.2, z], [s * 4.6, topY + 1.05, z]], 8), 0.12, 6);
  }
  // crest: the great nugget in a sunburst
  const cy = topY + 4.6;
  gold(K); K.lathe(0, topY + 2.65, z, [[1.3, 0], [1.2, 0.2], [0.5, 0.5], [0.35, 0.9], [0.8, 1.2], [0.9, 1.35], [0, 1.3]], 16);
  K.torus(0, cy, z, 1.75, 0.13, 36, 8);
  sunburst(K, 0, cy, z, 3.1, 16, 0.18);
  K.mat(C.blueDeep, 'plain', FX.gloss); K.push(0, cy, z, 0, HP); K.cyl(0, -0.12, 0, 1.7, 1.7, 0.24, 32, { bottom: true }); K.pop();
  nugget(K, 0, cy, z, 1.05, 0.75);
  // lanterns hung beneath the arch, high above the walkway
  for (const x of [-2.6, 0, 2.6]) {
    const y0 = arcY(x), y1 = x ? 6.6 : 7.2;
    gold(K); K.rod([x, y0, z], [x, y1 + 0.5, z], 0.03, 0.03, 4);
    lamp(K, x, y1, z, x ? 1.8 : 2.4);
  }
}
