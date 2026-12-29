import { C, CFX, Q, HP, TAU, seg, gold, glow, enamel, ashlar, chamferRect, archPts, circlePts, curve, sag, finial, lamp, nugget, ring, prism, sunburst, roundel, lozenge, dome } from './kit.js';
import { archWindow } from '../../../town/parts.js';

const WARM = [0xffc93a, 0xfff6dc, 0xff8a3a];
const COOL = [0x6aa8ff, 0xfff8e8, 0xffd84a];
const ROSE = [0xff6a7a, 0xfff0e0, 0xffa0b4];

/** Nugget Bridge. Built in a frame centered on the deck; local +Z points south. */
export function buildBridge(B) {
  const { G } = B, N = G.NUGGET, cz = (N.z0 + N.z1) / 2, hl = (N.z0 - N.z1) / 2, hw = N.hw, wy = B.wy;
  const Y = (z) => G.nuggetY(z + cz);
  const W = (x, y, z) => [N.x + x, y, cz + z];
  const along = (x, dy, z0, z1, n = 20) => Array.from({ length: n + 1 }, (_, i) => { const z = z0 + ((z1 - z0) * i) / n; return [x, Y(z) + dy, z]; });
  const GATE = 25.2, TX = 6.6, PYL = 9, PX = 6.1, RX = 4.68;
  const S = { B, W, Y, wy, GATE, TX, PYL, PX };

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
    const OX = 5.0, spans = [[-19.5, -PYL - 1.0], [-PYL + 1.0, PYL - 1.0], [PYL + 1.0, 19.5]];
    const spring = wy - 0.1;
    const archAt = ([a, b], t, o = 0) => {
      const m = (a + b) / 2, r = (b - a) / 2, top = Y(m) - 0.85, an = t * Math.PI;
      const z = m - (r + o) * Math.cos(an);
      return [z, Math.min(Y(z) - 0.7 + o, spring + (top - spring + o) * Math.sin(an))];
    };
    const under = (z) => {
      for (const sp of spans) if (z > sp[0] && z < sp[1]) return archAt(sp, Math.acos(Math.max(-1, Math.min(1, ((sp[0] + sp[1]) / 2 - z) / ((sp[1] - sp[0]) / 2)))) / Math.PI)[1];
      return -3.2;
    };
    const zs = [];
    for (let z = -hl; z <= hl + 1e-6; z += 1.5) zs.push(z);
    for (const sp of spans) { zs.push(sp[0] - 0.001, sp[1] + 0.001); for (let i = 0; i <= 20; i++) zs.push(archAt(sp, 0.0005 + (0.999 * i) / 20)[0]); }
    zs.sort((p, q) => p - q);
    for (const s of [-1, 1]) {
      ashlar(K, C.ivory2);
      let pa, pb;
      for (const z of zs) {
        const lo = under(z), hi = Y(z) - 0.3;
        const a = K.v(s * OX, lo, z, s, 0, 0, z, lo, lo < 0 ? 0.7 : 0.95), b = K.v(s * OX, hi, z, s, 0, 0, z, hi, 0.85);
        if (pa !== undefined) K.quad(pa, a, b, pb);
        pa = a; pb = b;
      }
    }
    for (const sp of spans) {
      const m = (sp[0] + sp[1]) / 2, r = (sp[1] - sp[0]) / 2;
      K.mat(C.sand, 'stone');
      K.grid(20, 1, (u, v) => { const [z, y] = archAt(sp, u); return [(v * 2 - 1) * OX, y, z, 0.65]; }, { su: r * 3, sv: 10, n: (p) => [0, -1, (m - p[2]) / r] });
      for (const s of [-1, 1]) {
        // voussoirs
        const nv = r > 6 ? 17 : 11;
        K.push(s * OX, 0, 0, s * HP);
        const L = (t, o) => { const [z, y] = archAt(sp, t, o); return [-s * z, y]; };
        for (let i = 0; i < nv; i++) {
          const t0 = (i + 0.06) / nv, t1 = (i + 0.94) / nv, key = i === (nv - 1) / 2;
          if (key) gold(K); else K.mat(K.vary(C.marble, 0.05), 'stone');
          const o = key ? 0.62 : i % 2 ? 0.36 : 0.44;
          K.extrude([L(t0, -0.02), L(t1, -0.02), L(t1 + (key ? 0.006 : 0), o), L(t0 - (key ? 0.006 : 0), o)], -0.05, key ? 0.24 : 0.13, { b: 0.03, back: false, smooth: 0.99 });
        }
        gold(K); K.tube(Array.from({ length: 21 }, (_, i) => [...L(0.04 + (0.92 * i) / 20, 0.5), 0.04]), 0.05, 4);
        K.pop();
      }
    }
    // cornice, frieze and curb
    for (const s of [-1, 1]) {
      K.mat(C.marble, 'stone'); K.sweep(along(s * 4.85, -0.1, -hl, hl), chamferRect(0.8, 0.26, 0.07));
      enamel(K); K.sweep(along(s * 5.02, -0.4, -hl, hl), chamferRect(0.1, 0.34, 0.02));
      gold(K); K.sweep(along(s * 5.06, -0.6, -hl, hl), chamferRect(0.12, 0.08, 0.03));
      K.sweep(along(s * 5.25, -0.1, -hl, hl), chamferRect(0.06, 0.1, 0.02));
      for (let z = -hl + 0.6; z < hl; z += 1.2) { K.push(s * 5.07, Y(z) - 0.4, z, s * HP); lozenge(K, 0, 0, 0, 0.16, 0.12, 0.06); K.pop(); }
      K.mat(C.ivory, 'stone'); K.sweep(along(s * RX, 0.1, -hl, hl), chamferRect(0.46, 0.24, 0.05));
      B.rect(N.x + s * (RX + 0.12), cz, 0.3, hl);
    }
    // end faces and approach steps
    for (const e of [-1, 1]) {
      K.mat(C.ivory2, 'stone'); K.box(0, Y(e * hl) - 0.6, e * (hl - 0.1), OX * 2, 1.19, 0.2, { b: 0.01 });
      for (let i = 0; i < 4; i++) {
        const z = e * (hl + 0.3 + i * 0.62), top = N.y - 0.07 - i * 0.06, w = 9.6 - i * 0.9, n = 6 - i;
        for (let k = 0; k < n; k++) { K.mat(K.vary(0xdcc6a2, 0.07), 'stone'); K.rbox(-w / 2 + ((k + 0.5) * w) / n, top - 0.25, z, w / n - 0.04, 0.5, 0.58, 0, i ? K.rnd(-0.03, 0.03) : 0, 0, { b: 0.05, skip: 'y' }); }
      }
      B.mow(N.x, cz + e * (hl + 1.2), 4.6, 1.3);
    }
    B.mow(N.x, cz, 5.4, hl);

    // ---- balustrade; the middle bay stays open toward the falls ----
    const posts = [[-22.5, 'lamp'], [-18, 'red'], [-13.5, 'blue'], [-4.5, 'urn'], [4.5, 'urn'], [13.5, 'blue'], [18, 'red'], [22.5, 'lamp']];
    const stops = [-GATE + 1.0, -22.5, -18, -13.5, -PYL, -4.5, 4.5, PYL, 13.5, 18, 22.5, GATE - 1.0];
    const bal = Q < 0.6 ? [[0.1, 0], [0.1, 0.3], [0.05, 0.55], [0.09, 0.7]] : [[0.1, 0, 0.8], [0.07, 0.1], [0.115, 0.26], [0.1, 0.36], [0.055, 0.54], [0.1, 0.7, 0.85]];
    for (const s of [-1, 1]) {
      const x = s * RX;
      K.mat(C.marble, 'stone'); K.sweep(along(x, 0.98, -GATE, GATE), chamferRect(0.38, 0.16, 0.05));
      gold(K); K.sweep(along(x, 1.08, -GATE, GATE), chamferRect(0.2, 0.06, 0.025));
      for (let i = 0; i < stops.length - 1; i++) {
        const a = stops[i] + (Math.abs(stops[i]) === PYL ? 0.9 : 0.3), b = stops[i + 1] - (Math.abs(stops[i + 1]) === PYL ? 0.9 : 0.3);
        K.mat(C.ivory, 'stone');
        if (b - a > 6) {
          // open gilded grille in the middle bay
          const n = 9;
          for (let k = 0; k < n; k++) {
            const z = a + ((k + 0.5) * (b - a)) / n, y = Y(z);
            gold(K); K.push(x, y + 0.56, z, HP); K.torus(0, 0, 0, 0.3, 0.035, 10, 4);
            if (k === 4) sunburst(K, 0, 0, 0, 0.28, 8, 0.05);
            K.pop();
            if (k) { const zz = a + (k * (b - a)) / n; K.mat(C.ivory, 'stone'); K.lathe(x, Y(zz) + 0.2, zz, bal, 6); }
          }
          continue;
        }
        const n = Math.max(2, Math.round((b - a) / (Q < 0.6 ? 0.65 : 0.46)));
        for (let k = 0; k < n; k++) {
          const z = a + ((k + 0.5) * (b - a)) / n;
          K.col(K.vary(C.ivory, 0.03));
          K.lathe(x, Y(z) + 0.2, z, bal, Q < 0.6 ? 5 : 6);
        }
      }
      for (const [z, kind] of posts) {
        const y = Y(z), px = x + s * 0.06;
        K.mat(C.ivory2, 'stone'); K.box(px, y + 0.62, z, 0.56, 1.3, 0.56, { b: 0.05, ao: 0.25, skip: 'y' });
        K.mat(C.marble, 'stone'); K.box(px, y + 1.32, z, 0.7, 0.16, 0.7, { b: 0.05 });
        for (const f of [-1, 1]) {
          K.push(px + f * 0.28, y + 0.7, z, f * HP);
          enamel(K); K.box(0, 0, 0, 0.32, 0.62, 0.04, { b: 0, skip: 'z' });
          gold(K); lozenge(K, 0, 0, 0.02, 0.12, 0.2, 0.06);
          K.pop();
        }
        if (kind === 'red' || kind === 'blue') standard(K, S, px + s * 0.06, y + 1.4, z, s, kind);
        else if (kind === 'urn') urn(K, S, px + s * 0.04, y + 1.4, z, s);
        else {
          gold(K); K.lathe(px, y + 1.4, z, [[0.22, 0], [0.22, 0.08], [0.09, 0.2], [0.07, 0.45], [0.1, 0.55]], 8);
          lamp(K, px, y + 2.4, z, 1.55);
        }
      }
    }

    // ---- pylons ----
    const top = {};
    for (const e of [-1, 1]) for (const s of [-1, 1]) top[s + ',' + e] = pylon(K, S, s, e * PYL);

    // ---- gateways ----
    for (const e of [-1, 1]) gateway(K, S, e);

    // ---- gilded catenaries strung with lanterns, kept high over the view ----
    for (const s of [-1, 1]) {
      const g = (e) => [s * TX, 8.8, e * (GATE - 1.2)];
      for (const [a, b, drop, n] of [[g(-1), top[s + ',-1'], 1.6, 5], [top[s + ',-1'], top[s + ',1'], 2.2, 6], [top[s + ',1'], g(1), 1.6, 5]]) {
        const at = (t, d = drop, o = 0) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - o - d * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
        gold(K); K.tube(sag(a, b, drop, 20), 0.09, 6);
        gold(K, C.goldDeep); K.tube(Array.from({ length: 21 }, (_, i) => at(i / 20, drop * 0.6, 1.1)), 0.045, 4);
        for (let i = 1; i <= n; i++) {
          const t = i / (n + 1), p = at(t), q = at(t, drop * 0.6, 1.1);
          gold(K, C.goldDeep); K.tube([p, [q[0], q[1] - 0.3, q[2]]], 0.022, 3);
          lamp(K, q[0], q[1] - 0.7, q[2], 1.4, { lite: true, col: i % 2 ? 0xff9a38 : 0xffb848 });
        }
      }
    }
    K.pop();
  }, { far: 600 });

  for (let z = -hl; z <= hl; z += 4) B.take(N.x, cz + z, 7);
  for (const e of [-1, 1]) for (const s of [-1, 1]) B.take(N.x + s * TX, cz + e * GATE, 3.5);
}

function urn(K, { B, W }, x, y, z, s) {
  gold(K); K.lathe(x, y, z, [[0.22, 0], [0.22, 0.06], [0.1, 0.16], [0.12, 0.24], [0.3, 0.38], [0.36, 0.56], [0.42, 0.62], [0.42, 0.68], [0.3, 0.68]], seg(12, 8));
  const [wx, wy, wz] = W(x + s * 0.05, y + 0.88, z);
  B.leaves.topiary(wx, wy, wz, 0.42, { h: 0.34, flowers: COOL, every: 2, bs: 0.26, pal: 7, size: 0.3 });
  for (const d of [-0.2, 0.2]) B.leaves.trail(wx + s * 0.42, wy - 0.15, wz + d, 0.7, s, 0, COOL, 0.16);
}

/** Tall standard carrying twin lanterns and a banner that flies outward. */
function standard(K, { B, W }, x, y, z, s, col) {
  enamel(K, C.blueDeep);
  K.lathe(x, y, z, [[0.25, 0], [0.25, 0.12], [0.15, 0.3], [0.12, 0.7], [0.08, 0.85], [0.065, 3.7]], 8);
  gold(K);
  for (const h of [0.3, 0.85, 2.0]) ring(K, x, y + h, z, 0.05, h < 1 ? 0.18 : 0.12, 0.1, 8);
  finial(K, x, y + 3.65, z, 0.65);
  gold(K);
  for (const d of [-1, 1]) {
    K.tube(curve([[x, y + 2.3, z], [x, y + 2.8, z + d * 0.35], [x, y + 2.9, z + d * 0.8], [x, y + 2.72, z + d * 0.95]], 7), 0.04, 4);
    K.tube(curve([[x, y + 2.1, z], [x, y + 2.35, z + d * 0.3], [x, y + 2.6, z + d * 0.25], [x, y + 2.55, z + d * 0.12]], 5), 0.025, 3);
    lamp(K, x, y + 2.3, z + d * 0.95, 1.3);
  }
  gold(K); K.rod([x, y + 3.4, z], [x + s * 1.45, y + 3.4, z], 0.045, 0.045, 6);
  K.ball(x + s * 1.48, y + 3.4, z, 0.09, 0.09, 0.09, 6, 4);
  B.banners.banner(col, W(x + s * 0.8, y + 3.38, z), 0, 1.1, 2.4, 0.4);
}

/** Obelisk pylon rising from the pier. Returns the cable anchor. */
function pylon(K, { B, W, Y, wy, PX }, s, z) {
  const x = s * PX, y = Y(z), b = y + 0.12;
  // pier with a pointed cutwater; nothing rises above the deck inside the walkway
  K.push(s * 5.9, 0, z, 0, 0, 0, [1.0, 1, 0.8]);
  ashlar(K, C.base); prism(K, 0, 0, 0, [[1.75, -4, 0.6], [1.6, wy + 0.4, 0.75], [1.45, y - 0.3, 1]], { n: 8, ch: 0.15, cap: false });
  K.pop();
  K.push(s * 6.0, 0, z, 0, 0, 0, [1.0, 1, 0.85]);
  K.mat(C.marble, 'stone'); prism(K, 0, y - 0.4, 0, [[1.4, 0, 0.8], [1.62, 0.15], [1.62, 0.42], [1.52, 0.52]], { n: 8, ch: 0.15 });
  gold(K); prism(K, 0, y - 0.16, 0, [[1.6, 0], [1.66, 0.04], [1.66, 0.12], [1.6, 0.16]], { n: 8, ch: 0.15, cap: false });
  K.pop();
  // plinth
  ashlar(K, C.ivory2); prism(K, x, b, z, [[1.05, 0, 0.8], [1.05, 0.25], [0.95, 0.35, 0.9], [0.95, 1.6]], { cap: false });
  K.mat(C.marble, 'stone'); prism(K, x, b + 1.6, z, [[0.95, 0, 0.8], [1.12, 0.12], [1.12, 0.3], [1.0, 0.38]]);
  for (const f of [-1, 1]) { K.push(x + f * 0.95, b + 0.98, z, f * HP); roundel(K, 0, 0, 0, 0.52); K.pop(); }
  for (const f of [-1, 1]) { K.push(x, b + 0.98, z + f * 0.95, f > 0 ? 0 : Math.PI); enamel(K); K.box(0, 0, 0, 1.2, 0.8, 0.04, { b: 0, skip: 'z' }); gold(K); for (const d of [-0.35, 0, 0.35]) lozenge(K, d, 0, 0.02, 0.14, d ? 0.2 : 0.3); K.pop(); }
  // shaft
  const H = 8.2, y0 = b + 1.95, r0 = 0.82, r1 = 0.58, R = (h) => r0 + ((r1 - r0) * h) / H;
  K.mat(C.ivory, 'stone'); prism(K, x, y0, z, [[r0, 0, 0.85], [R(1), 1], [R(H - 1), H - 1], [r1, H, 0.85]], { ch: 0.14, cap: false });
  for (let i = 0; i < 4; i++) {
    K.push(x, y0, z, i * HP);
    K.push(0, 0, r0, 0, -Math.atan((r0 - r1) / H));
    gold(K); K.extrude([[-0.46, 0.9], [0.46, 0.9], [0.33, 6.7], [0, 7.3], [-0.33, 6.7]], -0.1, 0.04, { b: 0.02, back: false });
    enamel(K); K.extrude([[-0.37, 1.0], [0.37, 1.0], [0.25, 6.66], [0, 7.12], [-0.25, 6.66]], 0, 0.07, { b: 0, back: false });
    gold(K); for (let k = 0; k < 6; k++) lozenge(K, 0, 1.6 + k * 0.95, 0.07, 0.16 - k * 0.01, 0.28, 0.08);
    K.pop();
    // gilded corner strips
    K.push(0, 0, 0, Math.PI / 4);
    const c0 = r0 * 1.3, c1 = r1 * 1.3;
    K.tube([[0, 0.1, c0], [0, H, c1]], 0.06, 4);
    K.pop(); K.pop();
  }
  gold(K);
  for (const h of [0.45, H - 0.5]) prism(K, x, y0 + h, z, [[R(h), -0.14], [R(h) + 0.1, -0.08], [R(h) + 0.1, 0.08], [R(h), 0.14]], { ch: 0.14, cap: false });
  const cy = y0 + H;
  K.mat(C.marble, 'stone'); prism(K, x, cy, z, [[r1, 0, 0.8], [0.8, 0.25], [0.8, 0.4], [1.0, 0.55], [1.0, 0.75], [0.9, 0.82]]);
  // crown: four gilded claws holding a nugget
  gold(K); prism(K, x, cy + 0.8, z, [[0.7, 0], [0.7, 0.15], [0.3, 0.9], [0.45, 1.2], [0.5, 1.3]], { ch: 0.2 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4, c = Math.cos(a), d = Math.sin(a);
    K.tube(curve([[0.3, 0.9], [0.85, 1.3], [0.95, 1.9], [0.7, 2.4]].map(([r, h]) => [x + c * r, cy + 0.8 + h, z + d * r]), 7), (t) => 0.1 - t * 0.07, 5);
  }
  nugget(K, x, cy + 2.75, z, 0.68, 1, 2);
  // lamps
  for (const d of [-1, 1]) {
    gold(K); K.tube(curve([[x, y0 + 3.0, z + d * 0.7], [x, y0 + 3.5, z + d * 1.2], [x, y0 + 3.4, z + d * 1.7]], 6), 0.055, 5);
    lamp(K, x, y0 + 2.85, z + d * 1.7, 1.7);
  }
  // long banner on the river face
  gold(K); K.rod([x + s * 1.1, y0 + 7.2, z - 0.8], [x + s * 1.1, y0 + 7.2, z + 0.8], 0.05, 0.05, 5, { bottom: true });
  K.rod([x + s * 0.5, y0 + 7.2, z], [x + s * 1.1, y0 + 7.2, z], 0.05, 0.05, 4);
  B.banners.banner('white', W(x + s * 1.12, y0 + 7.18, z), HP, 1.3, 3.6, 0.25);
  const [wx, , wz] = W(x, 0, z); B.rect(wx, wz, 1.2, 1.1, 0, 10);
  B.foam.ellipse(wx, wz, 1.65, 1.35, 1.3);
  return [x, cy - 0.5, z];
}

/** Square-based tower with an octagonal belfry and a ribbed spire. */
function tower(K, { B, W, GATE, TX }, s, e) {
  const x = s * TX, z = e * GATE, [wx, , wz] = W(x, 0, z);
  if (!B.G.clear(wx, wz, 1.5)) B.skipped.push([wx, wz]);
  B.rect(wx, wz, 1.65, 1.65, 0, 12); B.mow(wx, wz, 1.8, 1.8);
  // stepped plinth
  ashlar(K, C.base); prism(K, x, 0, z, [[1.75, -1.5, 0.7], [1.7, 0.5, 0.85], [1.6, 0.6, 0.9], [1.58, 1.3]], { ch: 0.1, cap: false });
  K.mat(C.marble, 'stone'); prism(K, x, 1.3, z, [[1.58, 0, 0.8], [1.72, 0.1], [1.72, 0.3], [1.6, 0.4]], { ch: 0.1 });
  // shaft
  const top = 8.4;
  ashlar(K, C.ivory); prism(K, x, 1.7, z, [[1.4, 0, 0.85], [1.38, 1.2], [1.32, top - 2.5], [1.32, top - 1.7, 0.85]], { ch: 0.1, cap: false });
  // corner columns
  for (const a of [-1, 1]) for (const c of [-1, 1]) {
    const cx = x + a * 1.3, cz = z + c * 1.3;
    K.mat(C.marble, 'stone'); K.lathe(cx, 1.7, cz, [[0.26, 0, 0.85], [0.27, 2.2], [0.22, 5.6]], 10);
    gold(K); K.lathe(cx, 7.2, cz, [[0.22, 0], [0.27, 0.1], [0.25, 0.2], [0.38, 0.5], [0.4, 0.65], [0, 0.65]], 10);
    K.lathe(cx, 1.7, cz, [[0.36, 0], [0.36, 0.14], [0.26, 0.3]], 10);
    K.mat(C.marble, 'stone'); K.box(cx, 7.95, cz, 0.85, 0.22, 0.85, { b: 0.05 });
  }
  // frieze, cornice, belfry and spire
  K.push(0, -1, 0);
  enamel(K); prism(K, x, 8.9, z, [[1.45, 0], [1.45, 0.7]], { ch: 0.1, cap: false });
  gold(K); prism(K, x, 8.82, z, [[1.4, 0], [1.52, 0.05], [1.52, 0.15], [1.4, 0.2]], { ch: 0.1, cap: false });
  for (let i = 0; i < 4; i++) { K.push(x, 9.3, z, i * HP); for (const d of [-0.6, 0, 0.6]) lozenge(K, d, 0, 1.45, 0.16, 0.2, 0.08); K.pop(); }
  K.mat(C.marble, 'stone'); prism(K, x, 9.6, z, [[1.45, 0, 0.8], [1.8, 0.25], [1.85, 0.5], [1.7, 0.6]], { ch: 0.1 });
  for (const a of [-1, 1]) for (const c of [-1, 1]) finial(K, x + a * 1.5, 10.2, z + c * 1.5, 0.8);
  // octagonal belfry
  K.mat(C.ivory, 'plaster'); prism(K, x, 10.2, z, [[1.2, 0, 0.85], [1.15, 2.5, 0.95]], { n: 8, ch: 0.08, cap: false });
  for (let i = 0; i < 8; i++) {
    K.push(x, 10.55, z, (i / 8) * TAU);
    gold(K); K.extrude(archPts(0.66, 1.9, 0.33, 6), 1.0, 1.22, { b: 0.02, back: false });
    glow(K, 0xffa040); K.extrude(archPts(0.46, 1.65, 0.23, 6).map(([u, v]) => [u, v + 0.1]), 1.1, 1.24, { b: 0, back: false, k: 0.75 });
    gold(K, C.goldDeep); K.box(0, 0.9, 1.25, 0.05, 1.6, 0.04, { b: 0, skip: 'z' }); K.box(0, 1.0, 1.25, 0.46, 0.05, 0.04, { b: 0, skip: 'z' });
    K.pop();
  }
  K.mat(C.marble, 'stone'); prism(K, x, 12.6, z, [[1.15, 0, 0.8], [1.45, 0.25], [1.45, 0.45]], { n: 8, ch: 0.08 });
  // onion spire
  dome(K, x, 13.05, z, 1.7, 4.6, { shape: (t) => (t < 0.3 ? 0.82 + 0.2 * Math.sin((t / 0.3) * HP) : 1.02 * Math.pow(1 - (t - 0.3) / 0.7, 1.5) * (1 + 0.25 * Math.sin(((t - 0.3) / 0.7) * Math.PI)) + 0.02), rows: 10 });
  finial(K, x, 17.2, z, 1.5);
  gold(K); K.rod([x, 19, z], [x, 21, z], 0.05, 0.04, 6);
  K.pop();
  B.banners.pennant(s < 0 ? 'f1' : 'f3', W(x, 19.55, z), 3.4, 1.0, 0.45);

  for (const f of [-1, 1]) {
    K.push(x, 0, z + f * 1.36, f > 0 ? 0 : Math.PI);
    // niche with a window and a flower box
    K.mat(C.ivory2, 'stone'); K.extrude(archPts(1.5, 2.3, 0.75).map(([u, v]) => [u, v + 2.2]), -0.1, 0.06, { b: 0.03, back: false, k: 0.85 });
    K.push(0, 0, 0.06); archWindow(K, 0, 2.5, 0.95, 1.75, { trim: C.marble, key: C.gold, lit: true, bars: 1 }); K.pop();
    gold(K); K.box(0, 2.25, 0.25, 1.5, 0.3, 0.4, { b: 0.06, skip: 'z' });
    K.rod([-0.85, 7.6, 0.45], [0.85, 7.6, 0.45], 0.055, 0.055, 6, { bottom: true });
    for (const d of [-0.6, 0.6]) K.rod([d, 7.6, -0.1], [d, 7.6, 0.45], 0.04, 0.04, 4);
    for (const d of [-0.9, 0.9]) K.ball(d, 7.6, 0.45, 0.1, 0.1, 0.1, 6, 4);
    K.pop();
    const fl = f === e ? WARM : COOL;
    B.leaves.topiary(...W(x, 2.5, z + f * 1.65), 0.72, { h: 0.2, rz: 0.2, flowers: fl, every: 2, bs: 0.26, pal: 7, size: 0.3 });
    for (const d of [-0.5, 0.1, 0.55]) B.leaves.trail(...W(x + d, 2.4, z + f * 1.85), 0.6 + Math.abs(d), 0, f, fl, 0.17);
    B.banners.banner(f === e ? 'red' : 'blue', W(x, 7.58, z + f * 1.84), 0, 1.4, 2.9, 0.1);
  }
  // outer face: lamp and roundel
  K.push(x + s * 1.35, 0, z, s * HP); roundel(K, 0, 6.5, 0, 0.7); K.pop();
  gold(K); K.tube(curve([[x + s * 1.3, 4.6, z], [x + s * 2.1, 5.2, z], [x + s * 2.7, 5.0, z]], 6), 0.07, 5);
  lamp(K, x + s * 2.7, 4.35, z, 2.0);
  // flowering shrubs at the foot
  for (const [a, c, r] of [[1.9, 1.9, 0.9], [2.5, 0.9, 0.7], [2.1, -1.6, 0.8]]) {
    const [px, , pz] = W(x + s * a, 0, z + e * c);
    B.leaves.topiary(px, B.h(px, pz) + r * 0.5, pz, r, { h: r * 0.8, flowers: c > 0 ? ROSE : WARM, every: 4, pal: 7 });
    if (c > 1) B.circ(px, pz, r * 0.8);
  }
  // ivy climbing the outer face
  for (let i = 0; i < 16; i++) {
    const t = i / 15, w = 1.3 * (1 - t) + 0.2;
    for (let j = 0; j < (t < 0.5 ? 2 : 1); j++) {
      const [px, py, pz] = W(x + s * 1.62, 0.6 + t * 4.6 + Math.sin(i * 3.1 + j) * 0.2, z + e * (1.2 - w * (j ? 0.9 : 0.2) - Math.sin(t * 6) * 0.3));
      B.leaves.clump(px, py, pz, 0.62 - t * 0.3, ROSE, { n: 5, nb: 2 });
    }
  }
}

function gateway(K, S, e) {
  const { B, W, GATE } = S, z = e * GATE;
  for (const s of [-1, 1]) tower(K, S, s, e);

  // ---- arch spanning the walkway ----
  const R0 = 5.4, spring = 4.6, rise = 2.0, topY = 9.0, D = 0.65;
  const P = (t, o = 0) => { const a = t * Math.PI; return [-(R0 + o) * Math.cos(a), spring + (rise + o) * Math.sin(a)]; };
  const arcY = (x) => spring + rise * Math.sqrt(Math.max(0, 1 - (x / R0) ** 2));
  const outline = [[-R0 - 0.5, spring - 0.6]];
  for (let i = 0; i <= 24; i++) outline.push(P(i / 24));
  outline.push([R0 + 0.5, spring - 0.6], [R0 + 0.5, topY], [-R0 - 0.5, topY]);
  ashlar(K, C.ivory); K.extrude(outline, z - D, z + D, { b: 0.05 });
  const arc = (o, zz, a = 0, b = 1) => Array.from({ length: 25 }, (_, i) => [...P(a + ((b - a) * i) / 24, o), zz]);
  K.mat(C.marble, 'stone'); K.sweep(arc(0.22, z), chamferRect(0.5, 1.6, 0.08), { up: [0, 0, 1] });
  // coffered soffit
  enamel(K, C.blueDeep); K.sweep(arc(-0.04, z, 0.08, 0.92), chamferRect(0.06, 0.9, 0.02), { up: [0, 0, 1] });

  const SY = 7.9, SW = 6.4, SH = 1.25;
  for (const f of [-1, 1]) {
    gold(K); K.tube(arc(0.52, z + f * 0.72), 0.1, 6); K.tube(arc(-0.02, z + f * 0.82), 0.08, 5);
    K.push(0, 0, z + f * D, f > 0 ? 0 : Math.PI);
    // spandrel panels
    for (const s of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 8; i++) { const [px, py] = P(0.2 + (0.1 * i) / 8, 0.72); pts.push([-s * px, py]); }
      pts.push([s * 3.9, topY - 0.4], [s * 5.1, topY - 0.4], [s * 5.1, pts[0][1]]);
      enamel(K); K.extrude(pts, -0.05, 0.04, { b: 0, back: false });
      roundel(K, s * 4.5, 7.95, 0.04, 0.52);
    }
    // name board set into the face
    gold(K); K.extrude([[-SW / 2 - 0.5, SY], [-SW / 2 - 0.15, SY - SH / 2 - 0.16], [SW / 2 + 0.15, SY - SH / 2 - 0.16], [SW / 2 + 0.5, SY], [SW / 2 + 0.15, SY + SH / 2 + 0.16], [-SW / 2 - 0.15, SY + SH / 2 + 0.16]], 0, 0.3, { b: 0.06, back: false, smooth: 0.99 });
    enamel(K, C.blueDeep); K.box(0, SY, 0.3, SW + 0.1, SH + 0.1, 0.04, { b: 0, skip: 'z' });
    // keystone under the board
    gold(K); K.extrude([[-0.3, spring + rise - 0.25], [0.3, spring + rise - 0.25], [0.5, SY - SH / 2 - 0.1], [-0.5, SY - SH / 2 - 0.1]], 0, 0.32, { b: 0.06, back: false });
    K.pop();
    B.banners.sign(W(0, SY, z + f * (D + 0.33)), f > 0 ? 0 : Math.PI, SW, SH);
  }
  // cornice
  gold(K); K.box(0, topY, z, 11.2, 0.18, 1.6, { b: 0.05 });
  K.mat(C.marble, 'stone'); K.box(0, topY + 0.28, z, 11.2, 0.4, 2.0, { b: 0.1 });
  for (let i = -8; i <= 8; i++) K.box(i * 0.6, topY - 0.2, z, 0.26, 0.24, 1.6, { b: 0, skip: 'Y' });

  // ---- crest: a great nugget held in a rising sun ----
  const cy = topY + 2.5;
  K.mat(C.ivory, 'stone');
  const ped = [[-3.6, topY + 0.45]];
  for (let i = 0; i <= 12; i++) { const t = i / 12; ped.push([-3.6 + 7.2 * t, topY + 0.7 + 1.5 * Math.pow(Math.sin(t * Math.PI), 1.6)]); }
  ped.push([3.6, topY + 0.45]);
  K.extrude(ped, z - 0.5, z + 0.5, { b: 0.06 });
  gold(K); K.tube(ped.slice(1, -1).map(([px, py]) => [px, py + 0.03, z]), 0.14, 6);
  for (const s of [-1, 1]) {
    K.tube(curve([[s * 1.5, cy - 0.6, z], [s * 2.4, topY + 1.7, z], [s * 3.3, topY + 1.1, z], [s * 3.9, topY + 1.2, z], [s * 3.9, topY + 1.6, z], [s * 3.6, topY + 1.55, z]], 12), (t) => 0.16 - t * 0.08, 6);
    finial(K, s * 4.5, topY + 0.48, z, 1.0);
  }
  enamel(K, C.blueDeep); K.push(0, cy, z); K.extrude(circlePts(1.6, 28), -0.55, 0.55, { b: 0.05 }); K.pop();
  gold(K);
  for (const f of [-1, 1]) { K.torus(0, cy, z + f * 0.58, 1.6, 0.14, seg(32, 20), 6); K.torus(0, cy, z + f * 0.57, 1.25, 0.05, seg(28, 16), 4); }
  K.push(0, cy, z, 0, 0, 0, [1, 1, 2.5]); sunburst(K, 0, 0, 0, 3.0, 16, 0.12); K.pop();
  nugget(K, 0, cy + 0.05, z, 0.9, 1.3, 4);

  // lanterns hung beneath the arch, well above head height
  for (const x of [-3.0, 3.0]) {
    gold(K); K.rod([x, arcY(x), z], [x, 5.6, z], 0.03, 0.03, 4);
    lamp(K, x, 5.2, z, 1.4);
  }
}
