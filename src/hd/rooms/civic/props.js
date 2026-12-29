import { bush, tuft, flower, leaf, PAL } from '../../town/parts.js';
import { F, PI, TAU, Q, seg, mix, mul, rgb, archPts, roundRect, curve, part } from './kit.js';

export const C = { white: 0xf8f2ea, cream: 0xf6e8d0, red: 0xe4503f, redDark: 0xb83a3a, pink: 0xf7a8b0, ink: 0x3c3a4c, steel: 0xb8c0cc, brass: 0xe8b04e, wood: 0xc98c58, woodDark: 0x9a6240, blue: 0x3a7ad8, blueDark: 0x2c56a8 };

/** Poké Ball centered at the origin, button facing +Z. */
export function ballGeo(top = 0xe8483c, r = 0.14, hi = false) {
  return part(`ball${top}${r}${hi}`, (K) => {
    const n = hi ? 24 : seg(10, 8), rows = hi ? 7 : 3;
    const half = (s) => { const p = []; for (let i = 0; i <= rows; i++) { const a = (i / rows) * (PI / 2 - 0.1); p.push([Math.cos(a) * r, s * (r * 0.1 + Math.sin(a) * r * 0.98 * 0.92)]); } p[rows][0] = 0; return s > 0 ? p : p.reverse(); };
    K.m(0xfaf6f0, F.gloss); K.lathe(0, 0, 0, half(-1), n, { crease: -1 });
    K.m(top, F.gloss); K.lathe(0, 0, 0, half(1), n, { crease: -1 });
    K.m(C.ink); K.lathe(0, 0, 0, [[r * 0.99, -r * 0.1], [r * 1.01, 0], [r * 0.99, r * 0.1]], n, { crease: -1 });
    K.push(0, 0, r * 0.9, 0, PI / 2);
    K.cyl(0, 0, 0, r * 0.36, r * 0.34, r * 0.16, hi ? 16 : 8, { b: 0 });
    K.m(0xffffff, F.gloss); K.cyl(0, r * 0.1, 0, r * 0.22, r * 0.2, r * 0.12, hi ? 12 : 6, { b: 0 });
    K.pop();
  });
}
export function ball(K, x, y, z, r = 0.14, top, ry = 0) { K.push(x, y, z, ry, 0, 0, r / 0.14); K.stamp(ballGeo(top)); K.pop(); }

/** Flat emblem in XY. */
export function emblem(K, x, y, z, r, d = 0.08, top = C.red) {
  const half = (s) => Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * PI; return [x + Math.cos(a) * r, y + s * Math.max(r * 0.07, Math.sin(a) * r)]; });
  K.m(C.ink); K.disc(x, y, z, r * 1.1, d * 0.6, 32);
  K.m(top, F.gloss); K.extrude(half(1), z, z + d, { back: false, b: d * 0.3 });
  K.m(C.white, F.gloss); K.extrude(half(-1), z, z + d, { back: false, b: d * 0.3 });
  K.m(C.ink); K.disc(x, y, z, r * 0.36, d * 1.4, 20);
  K.m(0xffffff, F.gloss); K.disc(x, y, z, r * 0.22, d * 1.8, 16);
}

// ---------------------------------------------------------------- plants
export function planter(K, x, z, s = 1, pot = C.white, kind = 0, leafCol = PAL.leaf) {
  K.push(x, 0, z, K.R() * 6, 0, 0, s);
  K.m(pot, F.gloss);
  K.lathe(0, 0, 0, [[0.24, 0, 0.7], [0.3, 0.05, 0.8], [0.36, 0.4], [0.37, 0.62], [0.39, 0.64], [0.39, 0.7, 1.05], [0.33, 0.71], [0.32, 0.64, 0.6]], seg(18));
  K.m(PAL.soil, 0, 'soil'); K.lathe(0, 0.64, 0, [[0.33, 0], [0, 0.02]], 10);
  K.phase = K.R();
  if (kind === 0) {
    const n = Math.round(13 * Math.max(0.6, Q));
    for (let i = 0; i < n; i++) {
      const t = i / n, a = i * 2.4;
      leaf(K, Math.cos(a) * 0.08, 0.62 + t * 0.25, Math.sin(a) * 0.08, a, 0.75 + t * 0.35, 0.34, 0.9 + t * 0.9, 0.9 - t * 0.4, mix(PAL.leafDark, mix(leafCol, PAL.leafLight, 0.6), t), 0.035);
    }
  } else if (kind === 1) {
    K.m(0x8a5a40, 0, 'wood'); K.tube(curve([[0, 0.6, 0], [0.06, 1.1, 0], [-0.04, 1.6, 0.03], [0, 2.0, 0]], 6), (t) => 0.06 - t * 0.03, 6);
    bush(K, 0, 2.05, 0, 0.55, { n: 5, col: leafCol }); bush(K, 0.25, 1.6, 0.1, 0.3, { n: 2, col: leafCol });
  } else bush(K, 0, 1.0, 0, 0.48, { n: 4, col: leafCol, flowers: Array.isArray(kind) ? kind : null, nf: 10, fs: 0.1 });
  K.pop();
}
export function vase(K, x, y, z, flowers = [0xff7a8a, 0xfff4e0, 0xffc93a], col = 0x7ab8d8, s = 1) {
  K.push(x, y, z, 0, 0, 0, s);
  K.m(col, F.gloss); K.lathe(0, 0, 0, [[0.07, 0, 0.8], [0.11, 0.08], [0.1, 0.16], [0.05, 0.24], [0.07, 0.28], [0.04, 0.27, 0.5], [0, 0.25, 0.4]], 12, { crease: 0.3 });
  for (let i = 0; i < 6; i++) leaf(K, 0, 0.26, 0, i * 1.05, 0.22, 0.09, 0.8, 0.6, PAL.leaf, 0.01);
  for (let i = 0; i < 7; i++) { const a = i * 2.4, d = i ? 0.12 : 0, fy = 0.5 - d * 0.5; K.m(PAL.leafDark); K.rod([0, 0.26, 0], [Math.cos(a) * d, fy, Math.sin(a) * d], 0.008, 0.008, 3, { top: false }); flower(K, Math.cos(a) * d, fy, Math.sin(a) * d, 0.075, flowers[i % flowers.length], [Math.cos(a) * d * 5, 1, Math.sin(a) * d * 5]); }
  K.pop();
}
export function vine(K, x, y, z, len, col = PAL.leaf) {
  const n = Math.round(len / 0.16); K.phase = K.R();
  let px = x;
  for (let i = 0; i < n; i++) { const t = i / n; px += K.rnd(-0.04, 0.04); K.sway = 0; leaf(K, px, y - t * len, z + 0.03, i % 2 ? 0.5 : 2.6, 0.2 - t * 0.07, 0.15, 0.2, 0.9, mix(col, PAL.leafLight, K.R() * 0.5), 0.01 + t * 0.03); }
}

// ---------------------------------------------------------------- furniture
/** Sofa facing +Z. set(k) chooses the upholstery material. */
export function sofa(K, w, set, pillow = C.cream, wood = C.wood) {
  K.m(wood, 0, 'wood');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.cyl(sx * (w / 2 - 0.15), 0, sz * 0.32, 0.04, 0.06, 0.16, 8, { top: false });
  set(0.82); K.puff(0, 0.3, 0, w, 0.34, 0.95, 0.3);
  set(0.9); K.puff(0, 0.72, -0.36, w - 0.1, 0.85, 0.3, 0.35);
  for (const s of [-1, 1]) { set(0.92); K.puff(s * (w / 2 - 0.13), 0.52, 0.02, 0.3, 0.62, 0.98, 0.4); }
  const n = Math.max(1, Math.round((w - 0.5) / 0.85)), cw = (w - 0.5) / n;
  for (let i = 0; i < n; i++) {
    const x = -((n - 1) * cw) / 2 + i * cw;
    set(1.05); K.puff(x, 0.52, 0.1, cw - 0.02, 0.22, 0.74, 0.4);
    set(1.0); K.push(x, 0.86, -0.16, 0, -0.15); K.puff(0, 0, 0, cw - 0.04, 0.56, 0.2, 0.45); K.pop();
  }
  for (const s of [-1, 1]) { if (n < 2 && s > 0) continue; K.m(pillow, F.cloth, 'cloth'); K.push(s * (w / 2 - 0.52), 0.8, 0.02, -s * 0.4, -0.25, s * 0.2); K.puff(0, 0, 0, 0.42, 0.4, 0.18, 0.5, 12); K.pop(); }
}
export function coffeeTable(K, r = 0.6, top = C.white, wood = C.wood) {
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; K.m(wood, 0, 'wood'); K.rod([Math.cos(a) * r * 0.75, 0, Math.sin(a) * r * 0.75], [Math.cos(a) * r * 0.55, 0.46, Math.sin(a) * r * 0.55], 0.03, 0.045, 6); }
  K.m(wood, 0, 'wood'); K.cyl(0, 0.42, 0, r * 0.95, r, 0.06, seg(24), { bottom: true });
  K.m(top, F.gloss); K.cyl(0, 0.47, 0, r, r, 0.06, seg(24), { b: 0.025 });
}
export function floorLamp(B, x, z, h = 1.8) {
  const K = B.K;
  K.m(C.brass, F.metal); K.cyl(x, 0, z, 0.22, 0.18, 0.06, 14); K.rod([x, 0, z], [x, h, z], 0.025, 0.025, 6, { top: false });
  K.e(0xffd9a0, 1.35, F.soft); K.lathe(x, h - 0.15, z, [[0.3, 0, 1.1], [0.2, 0.4, 0.85], [0, 0.4]], 16);
  K.m(C.brass, F.metal); K.ring(x, h - 0.15, z, 0.3, 0.015, 16, 4);
  B.pool(x, 0.02, z, 1.3, 1.3, 0xffb060, 0.22);
}
export function sconce(B, x, y, z) {
  const K = B.K;
  K.m(C.brass, F.metal); K.disc(x, y - 0.1, z, 0.1, 0.04, 12); K.tube(curve([[x, y - 0.1, z], [x, y - 0.15, z + 0.15], [x, y, z + 0.22]], 5), 0.02, 5);
  K.cyl(x, y - 0.04, z + 0.22, 0.05, 0.1, 0.08, 10);
  K.e(0xffc880, 1.25); K.ball(x, y + 0.16, z + 0.22, 0.14, 0.16, 0.14, 12, 8, { ao: 0 });
  B.halo(x, y + 0.15, z + 0.03, 1.1, 1.3, 0xffb060, 0.35);
}
export function books(K, x0, x1, y, z, cols = [0xd8584a, 0x4a80c0, 0xe8b04a, 0x5aa070, 0x9a70c0]) {
  for (let x = x0; x < x1 - 0.08;) { const w = K.rnd(0.06, 0.11), h = K.rnd(0.26, 0.36); K.m(K.vary(K.pick(cols), 0.1)); K.box(x + w / 2, y + h / 2, z, w - 0.008, h, 0.24, { b: 0.012, skip: 'yz', ao: 0.3 }); x += w; }
}

// ---------------------------------------------------------------- architecture
/** Arched or rounded window on the XY plane at z=0, facing +Z. */
export function windowFrame(B, x, y0, w, h, view, { frame = C.white, arch = true, bars = 2, curtain } = {}) {
  const K = B.K;
  const pts = (ww, hh, dy = 0) => (arch ? archPts(ww, hh, ww / 2, 12).map(([a, b]) => [x + a, y0 + b + dy]) : roundRect(ww, hh, 0.18, 4).map(([a, b]) => [x + a, y0 + hh / 2 + b + dy]));
  K.m(frame, F.gloss); K.extrude(pts(w + 0.3, h + 0.3, -0.15), 0, 0.1, { back: false, b: 0.04 });
  B.decalPoly(view, pts(w, h), 0.105, 2, 1.15);
  K.m(frame, F.gloss);
  K.box(x, y0 + h / 2, 0.13, 0.07, h, 0.06, { b: 0.015 });
  for (let i = 1; i <= bars; i++) K.box(x, y0 + (h * i) / (bars + 1.3), 0.13, w, 0.07, 0.06, { b: 0.015 });
  K.box(x, y0 - 0.16, 0.14, w + 0.5, 0.12, 0.3, { b: 0.03 });
  if (curtain) {
    K.m(C.brass, F.metal); K.rod([x - w / 2 - 0.5, y0 + h + 0.25, 0.28], [x + w / 2 + 0.5, y0 + h + 0.25, 0.28], 0.03, 0.03, 6);
    for (const s of [-1, 1]) {
      K.ball(x + s * (w / 2 + 0.52), y0 + h + 0.25, 0.28, 0.06);
      K.m(curtain, F.cloth, 'cloth');
      const prev = K.swayFn; K.swayFn = (a, b) => Math.max(0, (y0 + h - b) / h) * 0.012;
      K.grid(10, 8, (u, v) => {
        const pinch = 1 - 0.55 * Math.exp(-(((v - 0.35) / 0.18) ** 2));
        const ww = 0.55 * pinch, cx = x + s * (w / 2 + 0.4 - ww / 2 - (1 - pinch) * -0.05);
        const fold = Math.sin(u * TAU * 2.5);
        return [cx + (u - 0.5) * ww, y0 - 0.35 + v * (h + 0.6), 0.28 + fold * 0.05, 0.85 + fold * 0.15];
      }, { su: 0.6, sv: h });
      K.swayFn = prev;
      K.m(C.brass, F.metal); K.box(x + s * (w / 2 + 0.3), y0 - 0.35 + 0.35 * (h + 0.6), 0.3, 0.3, 0.06, 0.14);
      K.m(C.brass, F.metal);
    }
  }
}
/** Sunlight falling from a back-wall window. */
export function sunbeam(B, x, y0, w, h, z, col = 0xffe0a8, k = 0.16, dx = 1.2, len = 3.2) {
  const fy = 0.025, z1 = z + len * 0.55, z2 = z + len * 0.55 + h * 0.9;
  B.card([[x - w / 2 + dx, fy, z1], [x + w / 2 + dx, fy, z1], [x + w / 2 + dx * 1.6, fy, z2], [x - w / 2 + dx * 1.6, fy, z2]], col, 2, k);
  for (const o of [-0.25, 0.2]) B.card([[x + o * w - w * 0.3, y0 + h, z + 0.1], [x + o * w + w * 0.3, y0 + h, z + 0.1], [x + o * w + w * 0.35 + dx * 1.4, 0, (z1 + z2) / 2], [x + o * w - w * 0.35 + dx * 1.4, 0, (z1 + z2) / 2]], col, 1, k * 0.7);
}
export function frame(B, x, y, w, h, pic, col = C.wood, mode = 0, k = 1) {
  B.K.m(col, F.gloss); B.K.panel(x, y, 0, w + 0.18, h + 0.18, 0.08, 0.05);
  B.decal(pic, x, y, 0.085, w, h, mode, k);
}

/**
 * Cutaway shell. sideH(z) gives side wall height so the front can step down.
 */
export function shell(B, H, { wall, wallSlot = 0, cap = C.ink, thick = 0.4, layer = 'plaster', front = 0.35, step = null, curb = cap, curbTop = C.white }) {
  const { S, hw, hd } = B;
  const setWall = (k = 1) => (wallSlot ? S.p(wallSlot, k, 0, layer) : S.m(wall, 0, layer));
  setWall();
  S.grid(8, 6, (u, v) => { const x = -hw + u * hw * 2, y = v * H; const e = Math.min(hw - Math.abs(x), 2) / 2; return [x, y, -hd, (0.78 + 0.22 * Math.min(1, y / 1.5)) * (0.85 + 0.15 * e)]; }, { su: hw * 2, sv: H });
  const zEnd = step ? step[0] : hd, h2 = step ? step[1] : H;
  for (const s of [-1, 1]) {
    const seg1 = (z0, z1, h) => {
      setWall();
      S.grid(6, 4, (u, v) => { const z = s < 0 ? z1 - u * (z1 - z0) : z0 + u * (z1 - z0), y = v * h; return [s * hw, y, z, (0.78 + 0.22 * Math.min(1, y / 1.5)) * (0.85 + 0.15 * Math.min(1, (z + hd) / 2))]; }, { su: z1 - z0, sv: h });
      S.m(cap); S.box(s * (hw + thick / 2 + 0.005), h / 2 - 0.3, (z0 + z1) / 2, thick, h + 0.6 + 0.02, z1 - z0, { b: 0.03, skip: 'y' });
    };
    seg1(-hd, zEnd, H); if (step) seg1(zEnd, hd, h2);
  }
  S.m(cap); S.box(0, H / 2 - 0.3, -hd - thick / 2 - 0.005, hw * 2 + thick * 2, H + 0.62, thick, { b: 0.03, skip: 'y' });
  // foundation and low front curb
  S.box(0, -0.32, 0, hw * 2 + 0.02, 0.62, hd * 2, { b: 0, skip: 'yY' });
  const gap = 1.7, len = hw + thick - gap;
  for (const s of [-1, 1]) { S.m(curb); S.box(s * (gap + len / 2), front / 2 - 0.3, hd + thick / 2, len, front + 0.6, thick, { b: 0.04, skip: 'y' }); S.m(curbTop, F.gloss); S.box(s * (gap + len / 2), front + 0.03, hd + thick / 2, len + 0.06, 0.1, thick + 0.1, { b: 0.03 }); S.block(s * (gap + 0.15), -0.4, hd + thick / 2, 0.5, front + 1.0, 0.55, 0.1); S.m(curb, F.gloss); S.ball(s * (gap + 0.15), front + 0.72, hd + thick / 2, 0.17, 0.17, 0.17, 12, 8); }
  S.m(0xd8c8b8); S.box(0, -0.31, hd + thick / 2, gap * 2, 0.6, thick, { b: 0.02 });
}

/** Garden diorama around the cutaway room. */
export function surroundings(B, { grass = 0x6aa84a, grass2 = 0x8cc050, path = 0xe0d0b0, trees = [PAL.leaf, 0x5aa648], flowers = [0xff7a8a, 0xfff4e0, 0xffc93a], rocks = false, water = false, hedge = true }) {
  const { O, hw, hd } = B, y = -0.45, R = 34;
  O.m(grass, 0, 'plain');
  const n = seg(36, 20);
  O.grid(n, n, (u, v) => { const x = (u - 0.5) * 2 * R, z = (v - 0.5) * 2 * R; const d = Math.max(Math.abs(x) - hw, Math.abs(z) - hd, 0); return [x, y + Math.max(0, d - 6) * 0.12 * (0.6 + 0.4 * Math.sin(x * 0.2 + z * 0.3)), z]; }, {
    flip: true, col: (u, v) => { const x = (u - 0.5) * 2 * R, z = (v - 0.5) * 2 * R; const d = Math.max(Math.abs(x) - hw, Math.abs(z) - hd, 0); return mul(mix(grass, grass2, 0.5 + 0.5 * Math.sin(x * 0.35 + Math.sin(z * 0.27) * 2)), 0.7 + 0.3 * Math.min(1, d / 3)); },
  });
  // paved apron and path
  O.m(mul(path, 0.85), 0, 'stone'); O.box(0, y, 0, hw * 2 + 3.2, 0.12, hd * 2 + 3.2, { b: 0.04, skip: 'y' });
  O.m(path, 0, 'stone');
  for (let i = 0; i < 2; i++) O.box(0, -0.15 - i * 0.15 - 0.1, hd + 0.6 + i * 0.4, 3.6 + i * 0.4, 0.2, 0.42, { b: 0.03 });
  O.m(mul(path, 0.8), 0, 'stone'); O.box(0, y + 0.03, hd + 12, 3.4, 0.1, 22, { b: 0, skip: 'y' });
  for (let j = 0; j < 16; j++) for (let i = 0; i < 3; i++) { O.m(O.vary(path, 0.06), 0, 'stone'); O.box((i - 1) * 1.1, y + 0.08, hd + 2.2 + j * 1.1, 1.02, 0.06, 1.02, { b: 0.02, skip: 'y' }); }
  if (water) {
    O.m(0x4ab0d8, F.gloss); for (const s of [-1, 1]) { O.box(s * (hw + 9), y + 0.06, 0, 8, 0.06, 60, { b: 0 }); O.m(path, 0, 'stone'); O.box(s * (hw + 5), y + 0.1, 0, 0.5, 0.3, 60, { b: 0.05 }); O.m(0x4ab0d8, F.gloss); }
  }
  if (hedge) {
    const run = (x0, z0, x1, z1) => {
      const L = Math.hypot(x1 - x0, z1 - z0), m = Math.round(L / 0.9);
      for (let i = 0; i <= m; i++) {
        const x = x0 + ((x1 - x0) * i) / m, z = z0 + ((z1 - z0) * i) / m;
        O.m(O.vary(mix(PAL.leaf, PAL.leafDark, 0.3), 0.1), F.leaf, 'leaf'); const fz = z > hd + 1 ? 0.7 : 1; tuft(O, x, y + 0.45 * fz, z, 0.62 * fz + 0.1, 0.5 * fz, 0.62 * fz, Math.round(8 * Q));
        if (i % 2 === 0) for (let k = 0; k < 3; k++) flower(O, x + O.rnd(-0.35, 0.35), y + 0.93 * fz, z + O.rnd(-0.2, 0.3) * fz, 0.13, O.pick(flowers), [0, 1, 0.5]);
      }
    };
    for (const s of [-1, 1]) { run(s * 3.0, hd + 1.5, s * (hw + 1.3), hd + 1.5); run(s * (hw + 1.3), hd + 0.6, s * (hw + 1.3), -hd); }
  }
  const count = Math.round(26 * Math.max(0.6, Q));
  for (let i = 0; i < count; i++) {
    const s = i % 2 ? 1 : -1, x = s * (hw + 3.6 + O.rnd(0, 11)), z = -hd - 8 + ((i >> 1) / (count / 2)) * (hd * 2 + 16) + O.rnd(-1, 1);
    if (water && Math.abs(x) > hw + 4.5 && Math.abs(x) < hw + 13.5) continue;
    if (rocks && O.R() < 0.45) { O.m(O.vary(0xb0a498, 0.1), 0, 'stone'); const r = O.rnd(0.8, 1.8); O.ball(x, y + r * 0.2, z, r * 1.2, r, r, 9, 6, { wob: 0.18, ao: 0.5 }); continue; }
    tree(O, x, y, z, O.rnd(0.9, 1.4), O.pick(trees));
  }
  for (let i = 0; i < 8; i++) tree(O, -hw - 4 + (i / 7) * (hw * 2 + 8), y, -hd - 4 - O.rnd(0, 4), O.rnd(1.3, 1.8), O.pick(trees));
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { O.push(s * (3.2 + i * 2.4), y, hd + 4 + (i % 2) * 2.5); bush(O, 0, 0.4, 0, 0.7, { flowers, nf: 8, fs: 0.13 }); O.pop(); }
}
export function tree(K, x, y, z, s, col) {
  K.m(0x8a5c44, 0, 'wood'); K.cyl(x, y - 0.2, z, 0.28 * s, 0.18 * s, 2.4 * s, 7, { top: false, k0: 0.7 });
  K.phase = K.R();
  for (let i = 0; i < 5; i++) {
    const a = i * 1.7 + x, d = i ? 0.9 * s : 0, r = (i ? 1.05 : 1.4) * s;
    K.m(K.vary(i ? col : mix(col, 0xfff0c0, 0.15), 0.08), F.leaf, 'leaf');
    K.ball(x + Math.cos(a) * d, y + (i ? 2.7 : 3.5) * s, z + Math.sin(a) * d, r, r * 0.85, r, 10, 7, { ao: 0.55, wob: 0.12, top: 0.12 });
  }
}
export { bush, tuft, flower, leaf, PAL, rgb };
