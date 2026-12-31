import { FX, mix, mul, archPts, circlePts } from '../../../../hd/town/kit.js';
import { hole, tiles } from '../../../../hd/town/parts.js';
import { CFX } from '../../../../hd/world/civic/mat.js';
import * as c from '../../../../hd/world/civic/common.js';
import { TAU, HP, Q, count, boulder } from './town-kit.js';
import { hooks } from './town-world.js';

// The Pokémon Mansion after the fire: scorched plaster, a caved-in roof and a dead garden.

const PLASTER = 0xa89480, SOOT = 0x2a2424, CHAR = 0x3a2e2a, CHAR2 = 0x4e3e36, STONE = 0x7a706a, ROOF = 0x5a4440, BRICK = [0x7a4a3c, 0x6a4036, 0x5a3a34];

/** Wall with soot gradients. burn(x, y) -> 0..1. */
function burntWall(K, x0, x1, y0, y1, holes, burn, top) {
  const xs = [x0, x1], ys = [y0, y1];
  for (let x = x0 + 0.8; x < x1 - 0.3; x += 0.8) xs.push(x);
  for (let y = y0 + 0.8; y < y1 - 0.3; y += 0.8) ys.push(y);
  for (const h of holes) { xs.push(h.x0, h.x1); ys.push(h.y0, h.y1); }
  const X = [...new Set(xs.filter((v) => v >= x0 && v <= x1))].sort((a, b) => a - b), Y = [...new Set(ys.filter((v) => v >= y0 && v <= y1))].sort((a, b) => a - b);
  K.mat(PLASTER, 'plaster');
  const ids = new Map();
  const V = (i, j) => {
    const k = i * 1000 + j; let id = ids.get(k);
    if (id === undefined) {
      const x = X[i], y = top ? Math.min(Y[j], top(x)) : Y[j], b = Math.min(1, Math.max(0, burn(x, y)));
      K.c = mix(PLASTER, SOOT, b);
      ids.set(k, (id = K.v(x, y, 0, 0, 0, 1, x, y, 0.85 + 0.15 * Math.min(1, y / 2))));
    }
    return id;
  };
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) {
    if (X[i + 1] - X[i] < 1e-3 || Y[j + 1] - Y[j] < 1e-3) continue;
    const mx = (X[i] + X[i + 1]) / 2, my = (Y[j] + Y[j + 1]) / 2;
    if (holes.some((h) => mx > h.x0 && mx < h.x1 && my > h.y0 && my < h.y1)) continue;
    if (top && Y[j] >= Math.max(top(X[i]), top(X[i + 1]))) continue;
    K.quad(V(i, j), V(i + 1, j), V(i + 1, j + 1), V(i, j + 1));
  }
}

/** Broken window in hole h. kind: 0 shattered, 1 boarded, 2 gaping, 3 eerie glow. */
function brokenWindow(K, h, kind) {
  const d = 0.3;
  K.mat(CHAR, 'wood'); c.reveal(K, h, d);
  if (kind === 3) c.backdrop(K, h, -d, 0x5a3a80);
  else { K.mat(0x141012); K.face([[h.x0, h.y0, -d], [h.x1, h.y0, -d], [h.x1, h.y1, -d], [h.x0, h.y1, -d]], [0, 0, 1]); }
  const z = -0.18;
  if (kind !== 2) {
    // shards clinging to the frame
    K.mat(kind === 3 ? 0x9a80c0 : 0x6a7a8a, 'plain', FX.gloss);
    const n = 7;
    for (let i = 0; i < n; i++) {
      const side = i % 4, t = K.rnd(0.1, 0.8), w = K.rnd(0.15, 0.35), l = K.rnd(0.25, 0.6);
      let A, B, T;
      if (side === 0) { const x = h.x0 + t * h.w; A = [x, h.y0]; B = [Math.min(h.x1, x + w), h.y0]; T = [x + w * 0.4, h.y0 + l]; }
      else if (side === 1) { const x = h.x0 + t * h.w; A = [x, h.y1]; B = [Math.min(h.x1, x + w), h.y1]; T = [x + w * 0.5, h.y1 - l]; }
      else { const x = side === 2 ? h.x0 : h.x1, s = side === 2 ? 1 : -1, y = h.y0 + t * h.h; A = [x, y]; B = [x, Math.min(h.y1, y + w)]; T = [x + s * l * 0.7, y + w * 0.5]; }
      K.face([[...A, z], [...B, z], [...T, z]], [0, 0, 1]);
    }
    K.mat(CHAR2, 'wood');
    K.beam([h.x, h.y0, z], [h.x + 0.05, h.y0 + h.h * K.rnd(0.4, 1), z], 0.07, 0.06, { up: [0, 0, 1], b: 0 });
    K.beam([h.x0, h.y + 0.2, z], [h.x1, h.y + K.rnd(-0.3, 0.2), z], 0.07, 0.06, { up: [0, 0, 1], b: 0 });
  }
  if (kind === 1) for (let i = 0; i < 3; i++) {
    K.mat(K.vary(0x7a6450, 0.12), 'wood');
    K.rbox(h.x, h.y0 + 0.4 + i * (h.h - 0.8) / 2, 0.14 + i * 0.02, h.w + 0.5, 0.24, 0.05, 0, 0, K.rnd(-0.35, 0.35), { b: 0.01 });
  }
  // scorched casing and stone sill
  K.mat(CHAR2, 'wood');
  for (const s of [-1, 1]) K.box(h.x + s * (h.w / 2 + 0.08), h.y, 0.05, 0.16, h.h, 0.12, { b: 0.02, skip: 'z' });
  K.mat(STONE, 'stone'); K.box(h.x, h.y1 + 0.14, 0.1, h.w + 0.6, 0.28, 0.24, { b: 0.04, skip: 'z' });
  K.box(h.x, h.y0 - 0.1, 0.12, h.w + 0.5, 0.2, 0.3, { b: 0.04, skip: 'z' });
  if (kind === 0 || kind === 3) {
    K.mat(mix(STONE, SOOT, 0.3), 'stone');
    K.extrude([[h.x - h.w / 2 - 0.35, h.y1 + 0.28], [h.x + h.w / 2 + 0.35, h.y1 + 0.28], [h.x, h.y1 + 0.75]], 0, 0.22, { b: 0.03, back: false });
  }
  // a shutter hanging off one hinge
  if (kind === 0 && K.R() < 0.6) {
    K.push(h.x1 + 0.2, h.y1 - 0.1, 0.15, -0.5, 0, 0.25);
    K.mat(0x4a4a44, 'planks'); K.box(0.28, -h.h / 2, 0, 0.55, h.h * 0.9, 0.05, { b: 0.01, grain: 1 });
    K.pop();
  }
}

function sootAt(holes, seed, extra) {
  return (x, y) => {
    let b = 0.3 + 0.25 * Math.sin(x * 1.3 + seed) * Math.sin(y * 0.9 + seed * 2) + 0.15 * Math.sin(x * 3.1 + y * 2.3) + Math.max(0, (y - 3.5) / 4) * 0.7 + (extra ? extra(x, y) : 0);
    for (const h of holes) {
      const dy = y - h.y1 + 0.3; if (dy < 0 || dy > 3.6) continue;
      const w = h.w * 0.55 + dy * 0.25, dx = Math.abs(x - h.x);
      if (dx < w) b = Math.max(b, (1 - dx / w) * 1.8 * (1 - dy / 3.6));
    }
    return b;
  };
}

/** Leafless, charred tree. */
export function deadTree(K, x, y, z, h = 5, col = CHAR2, s = 1) {
  K.mat(K.vary(col, 0.1), 'wood');
  const branch = (p, dir, len, r, depth) => {
    const mid = [p[0] + dir[0] * len * 0.5 + K.rnd(-0.15, 0.15) * len, p[1] + dir[1] * len * 0.5, p[2] + dir[2] * len * 0.5 + K.rnd(-0.15, 0.15) * len];
    const e = [p[0] + dir[0] * len, p[1] + dir[1] * len, p[2] + dir[2] * len];
    K.tube([p, mid, e], (t) => r * (1 - t * 0.45), depth ? 4 : 6, { k: (t) => 0.8 + t * 0.3 });
    if (depth >= (Q < 0.6 ? 1 : 2)) { K.rod(e, [e[0] + dir[0] * len * 0.4, e[1] + len * 0.3, e[2] + dir[2] * len * 0.4], r * 0.55, 0.01, 3); return; }
    const n = depth ? 2 : 3;
    for (let i = 0; i < n; i++) {
      const a = K.R() * TAU + i * 2.1, sp = 0.6 + K.R() * 0.5;
      let d = [dir[0] + Math.cos(a) * sp, dir[1] * 0.8 + 0.1, dir[2] + Math.sin(a) * sp]; const l = Math.hypot(...d); d = d.map((v) => v / l);
      branch(i === 2 ? mid : e, d, len * K.rnd(0.5, 0.7), r * 0.55, depth + 1);
    }
  };
  K.cyl(x, y - 0.4, z, h * 0.07 * s, h * 0.045 * s, 0.9, 6, { top: false, k0: 0.7 });
  branch([x, y + 0.3, z], [K.rnd(-0.15, 0.15), 1, K.rnd(-0.15, 0.15)], h * 0.5, h * 0.05 * s, 0);
}

/** Dry bramble. */
export function bramble(K, x, y, z, r = 0.6, col = 0x6a5440) {
  K.mat(K.vary(col, 0.12), 'wood');
  const n = count(7, 4);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + K.R(), ca = Math.cos(a), sa = Math.sin(a), l = r * K.rnd(0.8, 1.3);
    K.tube([[x, y - 0.05, z], [x + ca * l * 0.4, y + l * 0.7, z + sa * l * 0.4], [x + ca * l, y + l * 0.6 + K.rnd(-0.2, 0.3), z + sa * l]], (t) => 0.03 * (1 - t * 0.8) + 0.005, 3);
    K.rod([x + ca * l * 0.4, y + l * 0.7, z + sa * l * 0.4], [x + ca * l * 0.5 - sa * 0.3, y + l * 1.15, z + sa * l * 0.5 + ca * 0.3], 0.018, 0.005, 3);
  }
  K.mat(mul(col, 0.8), 'thatch'); K.ball(x, y + r * 0.2, z, r * 0.5, r * 0.35, r * 0.5, 6, 4, { wob: 0.3 });
}

export function mansion(C, b) {
  const { K } = C, H = hooks(C), hw = b.w / 2 - 0.3, hd = b.d / 2 - 1.2, cz = -0.9, F0 = 0.8, M = 4.4, T = 8.0;
  // The right wing (local +X) has collapsed.
  const ruin = (x, z) => Math.min(1, Math.max(0, (x - 1.5) / 4.5 + 0.25 * Math.sin(z * 0.8 + x)));
  K.push(0, 0, cz);
  c.plinth(K, hw, hd, F0, { gap: 1.5, col: 0x6e6662, cols: [0x6e6662, 0x7a706a, 0x625c5a], cap: STONE, dressed: true, row: 0.4 });
  // dark core so gaps never show sky through the ground floor
  K.mat(0x1e1818, 'stone'); K.box(0, 2.2, 0, hw * 2 - 0.8, 4.4, hd * 2 - 0.8, { b: 0, skip: 'y' });
  K.box((-hw + 0.4 + 1.5) / 2, 6.1, 0, hw - 0.4 + 1.5, 3.6, hd * 2 - 0.8, { b: 0, skip: 'y' });

  const D = hole(0, 0.1 + 1.7, 2.6, 3.4);
  c.allSides(K, hw, hd, (w, i) => {
    // map facade x to building x,z
    const toB = (u) => (i === 0 ? [u, hd] : i === 1 ? [hw, -u] : i === 2 ? [-u, -hd] : [-hw, u]);
    const xs = i === 0 ? [-7.6, -4.6, 4.6, 7.6] : i === 2 ? [-7.2, -3.6, 0, 3.6, 7.2] : [-2.6, 2.6];
    const top = (u) => { const [x, z] = toB(u); const r = ruin(x, z); return T - r * (2.6 + 1.2 * Math.abs(Math.sin(u * 1.7 + i)) + 0.5 * Math.sin(u * 4.1)); };
    const lo = xs.map((x) => hole(x, 2.6, 1.3, 2.2));
    const up = (i === 0 ? [...xs, 0] : xs).map((x) => hole(x, 6.1, 1.2, 2.0)).filter((h) => Math.min(top(h.x0 - 0.3), top(h.x1 + 0.3)) > h.y1 + 0.5);
    const all = [...lo, ...up, ...(i === 0 ? [D] : [])];
    const burn = sootAt(all, i * 3.1, (u, y) => { const [x, z] = toB(u); return ruin(x, z) * 0.55 + (y > top(u) - 1 ? 0.3 : 0); });
    burntWall(K, -w, w, i === 0 ? 0 : F0, T, all, burn, top);
    // inner face and broken top edge
    K.mat(0x3a302c, 'masonry');
    const n = Math.round(w * 2.5);
    for (let k = 0; k < n; k++) {
      const a = -w + (k * 2 * w) / n, e = a + (2 * w) / n, ta = top(a), te = top(e);
      if (ta > T - 0.01 && te > T - 0.01) continue;
      K.face([[a, 4.3, -0.4], [e, 4.3, -0.4], [e, te, -0.4], [a, ta, -0.4]], [0, 0, -1], 0.8);
      K.face([[a, ta, 0], [e, te, 0], [e, te, -0.4], [a, ta, -0.4]], [0, 1, 0], 1.2);
      if (k % 2 === 0) { K.mat(K.pick(BRICK), 'stone'); K.rbox(a + 0.3, ta, -0.2, 0.5, 0.25, 0.42, 0, K.rnd(-0.2, 0.2), K.rnd(-0.2, 0.2), { b: 0 }); K.mat(0x3a302c, 'masonry'); }
    }
    lo.forEach((h, k) => brokenWindow(K, h, [0, 1, 2, 0, 1][(k + i) % 5]));
    up.forEach((h, k) => brokenWindow(K, h, i === 0 && k === 1 ? 3 : [2, 0, 0, 1][(k + i * 2) % 4]));
    if (i === 0) H.glow(-4.6, 6.1, 0.5, 1.8, [0.3, 0.12, 0.5]);
    // patches where plaster fell away
    for (let k = 0; k < 3; k++) {
      const px = K.rnd(-w + 1.5, w - 1.5), py = K.rnd(1.3, 4.2);
      if (all.some((h) => Math.abs(h.x - px) < h.w / 2 + 1.1 && Math.abs(h.y - py) < h.h / 2 + 0.8)) continue;
      for (let r = 0; r < 4; r++) for (let q = 0; q < 4 - Math.abs(r - 1.5); q++) {
        K.mat(K.pick(BRICK), 'stone'); K.box(px + (q - 1.5 + Math.abs(r - 1.5) / 2) * 0.42, py + r * 0.22, 0.02, 0.39, 0.19, 0.05, { b: 0, skip: 'z' });
      }
    }
    // string course, interrupted over the ruin
    for (let u = -w; u < w - 0.01; u += 1.0) {
      const e = Math.min(w, u + 1.0);
      if (i === 0 && Math.abs(u + 0.5) < 1.6) continue;
      K.mat(mix(STONE, SOOT, Math.min(0.8, burn(u, M))), 'stone'); K.box((u + e) / 2, M, 0.08, e - u + 0.01, 0.24, 0.2, { b: 0, skip: 'z' });
      if (top(u) > T - 0.05 && top(e) > T - 0.05) K.box((u + e) / 2, T - 0.1, 0.15, e - u + 0.01, 0.35, 0.4, { b: 0, skip: 'z' });
    }
    // pilasters
    for (const u of i % 2 ? [0] : [-6.1, 6.1, -3.0, 3.0]) {
      if (i === 2 && Math.abs(u) > 5) continue;
      const t = Math.min(T, top(u)) - 0.2;
      K.mat(mix(STONE, SOOT, 0.35 + ruin(...toB(u)) * 0.4), 'stone'); K.box(u, (F0 + t) / 2, 0.08, 0.5, t - F0, 0.18, { b: 0.03, skip: 'z', ao: 0.2 });
    }
  });

  // ---- roof: intact over the left wing, caved in over the right ----
  const rise = 3.4, E = hd + 0.6, x0 = -hw - 0.5, x1 = 0.0;
  const Y = (zz) => T + rise * (1 - zz / E);
  for (const s of [-1, 1]) {
    const S = (u, t) => { const zz = E * (1 - t); return [u, Y(zz) + 0.15 - Math.max(0, u + 1) * 0.25 * t, s * zz]; };
    const edgeAt = (t) => x1 + 1.2 * Math.sin(t * 7 + s) - t * 1.5;
    K.mat(CHAR, 'planks');
    K.grid(8, 6, (u, v) => S(x0 + (edgeAt(v) - x0) * u, v), { two: true, su: 10, sv: 7 });
    tiles(K, S, Math.hypot(E, rise), (t) => [x0, edgeAt(t)], { col: b.roof ?? ROOF, alt: 0x6a524a, lite: true, tw: 0.7, step: 0.5, vary: 0.15, skip: (p) => Math.sin(p[0] * 1.7 + p[2] * 2.3) + Math.sin(p[0] * 0.7 - p[2] * 1.1) > 1.35 });
    K.mat(CHAR2, 'wood'); K.box((x0 + x1) / 2, T + 0.05, s * E, x1 - x0, 0.3, 0.16);
    // bare rafters over the ruin, some snapped and fallen
    for (let x = x1 + 0.6; x < hw; x += 1.3) {
      K.mat(K.vary(CHAR2, 0.15), 'wood');
      const r = K.R(), len = r < 0.4 ? 1 : K.rnd(0.3, 0.7), sagY = (x - x1) * 0.3;
      const a = [x, T - ruin(x, s * hd) * 2.2, s * (hd - 0.1)], e = [x + K.rnd(-0.3, 0.3), T + rise * len - sagY, s * E * (1 - len)];
      K.beam(a, e, 0.2, 0.26, { b: 0.02 });
    }
  }
  // gable end on the left
  K.push(-hw, 0, 0, -HP);
  K.mat(mix(PLASTER, SOOT, 0.45), 'plaster'); K.face([[-hd, T, 0], [hd, T, 0], [0, T + rise, 0]], [0, 0, 1]);
  K.face([[-hd, T - 0.05, 0], [hd, T - 0.05, 0], [hd, T + 0.35, 0], [-hd, T + 0.35, 0]], [0, 0, 1]);
  K.mat(0x141012); K.face(circlePts(0.7, 14).map(([x, y]) => [x, y + T + 1.3, 0.03]), [0, 0, 1]);
  K.mat(STONE, 'stone'); K.torus(0, T + 1.3, 0.06, 0.75, 0.12, 16, 5);
  K.mat(CHAR2, 'wood'); for (const s of [-1, 1]) K.beam([s * E, T + 0.1, 0.5], [0, T + rise + 0.15, 0.5], 0.16, 0.35);
  K.pop();
  K.mat(CHAR, 'wood'); K.beam([x0, T + rise + 0.2, 0], [0, T + rise - 0.1, 0], 0.3, 0.3);
  K.beam([0, T + rise - 0.1, 0], [6.5, 5.0, 1.0], 0.3, 0.3);
  // fallen roof slabs and debris inside the ruin
  for (let i = 0; i < 6; i++) {
    K.push(K.rnd(3, 8), 4.8 + K.rnd(0, 0.8), K.rnd(-3.5, 3.5), K.R() * 3, K.rnd(-0.6, 0.6), K.rnd(-0.5, 0.5));
    K.mat(i % 2 ? ROOF : CHAR2, i % 2 ? 'shingle' : 'planks'); K.box(0, 0, 0, K.rnd(2, 3.5), 0.15, K.rnd(1.5, 2.5), { b: 0 });
    K.pop();
  }
  for (let i = 0; i < 8; i++) { K.mat(CHAR2, 'wood'); K.beam([K.rnd(2, 9), 4.4, K.rnd(-5, 5)], [K.rnd(2, 9), K.rnd(5.5, 8), K.rnd(-5, 5)], 0.22, 0.22, { b: 0 }); }
  // one whole slope of roof has slid into the hall
  K.push(4.6, 6.4, 2.2, 0.25, 0.75, -0.3);
  K.mat(CHAR, 'planks'); K.box(0, 0, 0, 5, 0.16, 4, { b: 0 });
  tiles(K, (u, t) => [u, 0.1, 2 - t * 4], 4, (t) => [-2.5, 2.5 - t * 1.5], { col: b.roof ?? ROOF, alt: 0x6a524a, lite: true, tw: 0.7, step: 0.5 });
  K.pop();
  K.mat(0xff5a1a, 'plain', CFX.pulse); for (let i = 0; i < 6; i++) K.ball(K.rnd(4, 8), 4.45, K.rnd(-3, 3), 0.5, 0.12, 0.4, 6, 3);
  H.smoke(6, 5.5, 0.5, { n: 12, rise: 14, drift: 10, r0: 1.0, r1: 4, spread: 1.5, speed: 0.07, alpha: 0.45, col: 0x6a6266, hard: 0.5, far: 300 });
  H.embers(6, 4.8, 0, { n: 12, spread: 2.5, rise: 6, size: 0.06 });
  H.glow(6, 5.5, 0, 4, [0.35, 0.1, 0.03]);

  // chimneys, one snapped
  const chim = (x, z, y1, broken) => {
    K.mat(BRICK[1], 'masonry'); K.box(x, (4 + y1) / 2, z, 1.3, y1 - 4, 1.1, { b: 0.04, ao: 0.4 });
    K.mat(STONE, 'stone');
    if (broken) for (let i = 0; i < 5; i++) { K.mat(K.pick(BRICK), 'stone'); K.rbox(x + K.rnd(-0.4, 0.4), y1 + K.rnd(0, 0.3), z + K.rnd(-0.3, 0.3), 0.5, 0.4, 0.4, 0.1, K.R(), 0.2, { b: 0 }); }
    else { K.box(x, y1, z, 1.6, 0.3, 1.4, { b: 0.05 }); K.mat(0x8a5040, 'clay'); for (const s of [-0.3, 0.3]) K.cyl(x + s, y1 + 0.1, z, 0.18, 0.14, 0.6, 8); }
  };
  chim(-6.5, -2, T + rise + 1.6); chim(8.6, -3.5, T + 2.6, true);

  // corner tower on the intact front corner
  const tx = -hw + 0.6, tz = hd - 0.6, tr = 2.0;
  K.mat(mix(PLASTER, SOOT, 0.4), 'plaster'); K.lathe(tx, -0.3, tz, [[tr, 0, 0.9], [tr, 3.5, 1], [tr, 5, 0.7], [tr, 7.5, 0.85], [tr, 10.3, 0.5]], 16);
  K.mat(0x6e6662, 'stone'); K.cyl(tx, -0.3, tz, tr + 0.12, tr + 0.1, 1.3, 16);
  K.mat(STONE, 'stone'); for (const y of [M, T, 9.9]) K.lathe(tx, y - 0.15, tz, [[tr, 0], [tr + 0.18, 0.08], [tr + 0.18, 0.3], [tr, 0.36]], 16);
  for (const a of [-1.6, -0.8, 0, 0.8]) for (const y of [1.8, 5.3, 8.4]) {
    if (a === 0.8 && y < 8) continue;
    K.push(tx, 0, tz, a);
    const hh = y > 8 ? 1.1 : 1.8;
    K.mat(0x141012); K.face(archPts(0.7, hh, 0.35, 6).map(([x, yy]) => [x, y + yy, tr + 0.02]), [0, 0, 1]);
    K.mat(STONE, 'stone'); K.tube(archPts(0.8, hh + 0.05, 0.4, 6).slice(2).map(([x, yy]) => [x, y + yy, tr + 0.05]), 0.08, 4);
    K.box(0, y - 0.05, tr + 0.05, 1.0, 0.14, 0.25, { b: 0 });
    K.pop();
  }
  // tower cap, torn open on one side
  K.mat(CHAR, 'wood');
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; K.rod([tx + Math.cos(a) * (tr + 0.4), 10.1, tz + Math.sin(a) * (tr + 0.4)], [tx + 0.2, 14.6, tz], 0.08, 0.05, 4); }
  K.mat(ROOF, 'shingle'); K.lathe(tx, 10.1, tz, [[tr + 0.5, 0, 0.8], [tr * 0.7, 1.4], [tr * 0.3, 3.0], [0.05, 4.6, 0.7]], 12, { a0: 2.2, arc: 4.4 });
  K.mat(CHAR, 'planks'); K.lathe(tx, 10.1, tz, [[0.05, 4.5], [tr * 0.3 - 0.05, 3.0], [tr * 0.7 - 0.05, 1.4], [tr + 0.45, 0]], 12, { a0: 2.2, arc: 4.4 });
  K.mat(0x2a2a30, 'plain'); K.rod([tx, 14.4, tz], [tx + 0.5, 15.8, tz], 0.05, 0.02, 4);
  C.circ(tx, tz + cz, tr + 0.1, 10);

  // ---- entrance portico ----
  K.push(0, 0, hd);
  K.mat(CHAR, 'wood'); c.reveal(K, D, 0.9);
  K.mat(0x100c0c); K.face([[D.x0, D.y0, -0.42], [D.x1, D.y0, -0.42], [D.x1, D.y1, -0.42], [D.x0, D.y1, -0.42]], [0, 0, 1]);
  // one leaf ajar, one fallen inward
  K.push(D.x0, 0.1, -0.3, 0.35); K.mat(0x5a3a2c, 'planks'); K.box(0.62, 1.65, 0, 1.24, 3.3, 0.1, { grain: 1 }); K.mat(CHAR, 'wood'); for (const y of [0.8, 2.4]) K.box(0.62, y, 0.06, 0.8, 1.0, 0.04, { b: 0 }); K.pop();
  K.push(D.x1 - 0.1, 0.1, -0.35, -0.2, 0, 0.12); K.mat(0x4e3228, 'planks'); K.box(-0.6, 1.5, 0, 1.2, 3.0, 0.1, { grain: 1 }); K.pop();
  K.mat(STONE, 'stone');
  for (const s of [-1, 1]) K.box(s * 1.5, 1.8, 0.1, 0.4, 3.6, 0.3, { b: 0.04 });
  K.box(0, 3.75, 0.12, 3.6, 0.45, 0.36, { b: 0.05 });
  // columns: one snapped
  const pz = 1.7;
  for (const x of [-2.6, 2.6]) {
    if (x < 0) c.column(K, x, 0, pz, 0.3, 4.3, mix(STONE, PLASTER, 0.4), { ionic: false });
    else {
      c.column(K, x, 0, pz, 0.3, 2.4, mix(STONE, SOOT, 0.3), { ionic: false });
      K.mat(STONE, 'stone'); K.rod([x + 0.6, 0.28, pz + 0.3], [x + 2.0, 0.25, pz + 0.9], 0.28, 0.26, 10, { bottom: true });
      C.circ(x + 1.3, pz + cz + hd + 0.6, 0.6);
    }
    C.circ(x, pz + cz + hd, 0.42);
  }
  // tilted entablature and pediment
  K.push(-0.2, 4.6, 0, 0, 0, -0.06);
  K.mat(mix(STONE, SOOT, 0.25), 'stone'); K.box(-0.3, 0, 1.0, 5.6, 0.6, 2.3, { b: 0.05 });
  K.extrude([[-3.2, 0.3], [1.2, 0.3], [1.5, 0.8], [0.6, 1.2], [0.2, 1.75]], 1.7, 2.15, { b: 0.04 });
  K.mat(CHAR2, 'wood'); K.beam([-3.3, 0.35, 2.2], [0.2, 1.85, 2.2], 0.25, 0.25, { up: [0, 0, 1] });
  K.mat(ROOF, 'shingle'); K.face([[-3.3, 0.4, 0], [-3.3, 0.4, 2.2], [0.2, 1.9, 2.2], [0.2, 1.9, 0]], [-0.4, 1, 0]);
  K.mat(CHAR, 'planks'); K.face([[-3.3, 0.35, 0], [-3.3, 0.35, 2.2], [0.2, 1.85, 2.2], [0.2, 1.85, 0]], [0.4, -1, 0]);
  for (let i = 0; i < 3; i++) { K.mat(CHAR2, 'wood'); K.beam([0.2, 1.8, 0.5 + i * 0.7], [2.0 + i * 0.4, 0.9 - i * 0.3, 0.5 + i * 0.7], 0.14, 0.16, { b: 0 }); }
  K.pop();
  K.pop();
  K.pop();
  const fz = cz + hd;
  c.steps(K, fz, 3.0, STONE, { flare: 0.6 });
  K.mat(0x7a726c, 'stone'); K.box(0, -0.12, fz + 1.4, 6.4, 0.3, 2.8, { b: 0.03 });

  // ---- dead garden ----
  const gz = b.d / 2;
  for (const s of [-1, 1]) {
    // beds along the front
    const bx = s * 6.6;
    K.mat(0x3e322c, 'soil'); K.box(bx, 0.05, fz + 1.0, 5.2, 0.3, 1.6, { b: 0.05 });
    for (let i = 0; i < 9; i++) { if (i === 4 && s > 0) continue; K.mat(K.vary(0x7a726c, 0.1), 'stone'); K.rbox(bx - 2.6 + i * 0.65, 0.15, fz + 1.9, 0.6, 0.4, 0.3, 0, K.rnd(-0.1, 0.1), K.rnd(-0.08, 0.08), { b: 0.04 }); }
    for (let i = 0; i < 5; i++) bramble(K, bx - 2.1 + i * 1.05, 0.2, fz + 1.0 + K.rnd(-0.3, 0.3), K.rnd(0.5, 0.8));
    C.rect(bx, fz + 1.1, 2.7, 0.9);
    // wrought iron fence, bent and gappy
    const fzz = gz + 3.2;
    K.mat(STONE, 'stone'); K.box(s * 3.0, 0.8, fzz, 0.7, 2.0, 0.7, { b: 0.05, ao: 0.3 }); K.box(s * 3.0, 1.85, fzz, 0.9, 0.18, 0.9, { b: 0.04 });
    if (s < 0) K.ball(s * 3.0, 2.2, fzz, 0.28, 0.28, 0.28, 8, 6); else K.ball(s * 3.9, 0.25, fzz + 0.8, 0.28, 0.28, 0.28, 8, 6);
    C.circ(s * 3.0, fzz, 0.45);
    const len = s < 0 ? 4.2 : 6.5;
    K.mat(0x6e6662, 'stone'); K.box(s * (3.3 + len / 2), 0.15, fzz, len, 0.6, 0.4, { b: 0.04, ao: 0.3 });
    K.mat(0x2e2a2e, 'plain', FX.gloss);
    const n = Math.round(len / (Q < 0.6 ? 0.5 : 0.32));
    for (let i = 0; i <= n; i++) {
      const x = s * (3.4 + (i / n) * (len - 0.2));
      if (s > 0 && i > n * 0.4 && i < n * 0.65) continue;
      const bend = s > 0 ? Math.sin(i * 0.5) * 0.25 : 0.03 * Math.sin(i), hh = 1.5 - (K.R() < 0.15 ? 0.5 : 0);
      K.rod([x, 0.4, fzz], [x + bend * 0.5, hh, fzz + bend], 0.025, 0.025, 3, { top: false });
      K.rod([x + bend * 0.5, hh, fzz + bend], [x + bend * 0.55, hh + 0.15, fzz + bend * 1.1], 0.05, 0.005, 4);
    }
    if (s < 0) K.box(s * (3.3 + len / 2), 1.3, fzz, len, 0.05, 0.05, { b: 0 });
    else { K.box(s * 4.6, 1.3, fzz, 2.5, 0.05, 0.05, { b: 0 }); K.rbox(s * 8.7, 1.2, fzz, 2.2, 0.05, 0.05, 0, 0, 0.1, { b: 0 }); }
    C.rect(s * (3.3 + len / 2), fzz, len / 2, 0.2);
    // gate leaf hanging open
    K.push(s * 2.65, 0.1, fzz, s < 0 ? -1.9 : 1.2, 0, s > 0 ? 0.15 : 0);
    K.mat(0x2e2a2e, 'plain', FX.gloss);
    const dir = -s;
    for (let i = 0; i <= 6; i++) K.rod([dir * i * 0.3, 0.1, 0], [dir * i * 0.3, 1.6 + i * 0.06, 0], 0.025, 0.025, 3);
    for (const y of [0.3, 1.4]) K.box(dir * 0.9, y, 0, 1.8, 0.05, 0.05, { b: 0 });
    K.pop();
    for (let i = 0; i < len; i += 2) H.take(s * (4 + i), fzz, 1.3);
  }
  // dry fountain in the left garden
  const fx = -6.0, fzc = gz + 1.4;
  K.mat(STONE, 'stone'); K.lathe(fx, -0.2, fzc, [[1.0, 0, 0.7], [1.0, 0.65], [0.85, 0.65], [0.85, 0.35, 0.5]], 12);
  K.mat(0x5a4a38, 'soil'); K.lathe(fx, 0.2, fzc, [[0.86, 0], [0, 0.05]], 12);
  K.mat(STONE, 'stone'); K.lathe(fx, 0.2, fzc, [[0.2, 0], [0.12, 0.8], [0.5, 1.0], [0.55, 1.1], [0, 1.05, 0.6]], 10);
  C.circ(fx, fzc, 1.0);
  // rubble spilling from the ruined wing
  for (let i = 0; i < count(16, 10); i++) {
    const x = K.rnd(4.5, 10.5), z = K.rnd(fz + 0.3, gz + 2.4), r = K.rnd(0.2, 0.5);
    boulder(K, x, 0, z, r, r * 0.8, r, K.pick([...BRICK, STONE, CHAR2]), { n: 5 });
  }
  for (const [a, e] of [[[5.5, 0.1, gz + 2.2], [6.8, 2.6, fz + 0.1]], [[9.2, 0.1, gz + 1.0], [8.2, 1.8, fz + 0.2]], [[5.2, 0.15, gz + 1.8], [8.8, 0.3, gz + 0.9]]]) { K.mat(CHAR2, 'wood'); K.beam(a, e, 0.24, 0.24, { b: 0 }); }
  C.rect(7.4, gz + 1.2, 2.6, 1.0);
  // charred trees flanking the house
  for (const [x, z, h] of [[-hw - 1.8, -4, 6.5], [hw + 2.4, -2.5, 6], [hw + 2.2, 3.5, 4.5], [-hw - 1.6, 1.5, 5]]) {
    deadTree(K, x, 0, z, h); C.circ(x, z, 0.4); H.take(x, z, 1.5);
  }
  for (let i = 0; i < 10; i++) { const s = i % 2 ? 1 : -1; bramble(K, s * (hw + K.rnd(0.6, 1.6)), 0, K.rnd(-6, 4), K.rnd(0.5, 0.9)); }
  return 10;
}
