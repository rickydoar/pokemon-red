import { clamp, lerp, smooth } from '../../../../core.js';
import { FX, chamferRect, mul } from '../../../town/kit.js';
import { C, BLOOM, TAU, HP, QK, spline, urn, globe, finial, drop } from './common.js';

const WALL = 0.38, LIP = 0.2;

/** Footbridge centered on (x,z); local +Z crosses the water. */
export function footbridge(X, Cc, x, z, ry, { half, hw = 1.3, top, style = 'wood', walk = true }) {
  const { K } = Cc, c = Math.cos(ry), s = Math.sin(ry);
  const W = (a, b) => [x + a * c + b * s, z - a * s + b * c];
  const g0 = X.h(...W(0, -half)), g1 = X.h(...W(0, half));
  const Y = (b) => { const t = clamp(b / half, -1, 1), base = lerp(g0, g1, t * 0.5 + 0.5); return base + (top - base) * Math.pow(Math.max(0, 1 - t * t), 0.75) + 0.03 * (1 - Math.abs(t)); };
  const path = (a, dy, e = half, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const b = -e + (2 * e * i) / n; return [a, Y(b) + dy, b]; });
  K.push(x, 0, z, ry);
  const stoneB = style === 'stone';
  if (stoneB) {
    // paved deck
    K.mat(C.marble2, 'masonry');
    K.grid(1, 16, (u, v) => { const b = -half + 2 * half * v; return [(u * 2 - 1) * hw, Y(b), b]; }, { flip: true, su: hw * 2, sv: half * 2 });
    for (const sx of [-1, 1]) {
      // spandrel with an arch cut beneath
      const under = (b) => { const t = b / (half * 0.62); return Math.abs(t) < 1 ? lerp(top - 0.75, top - 0.22, Math.sqrt(1 - t * t)) : Math.min(g0, g1) - 0.3; };
      const pts = []; for (let i = 0; i <= 20; i++) { const b = -half + (2 * half * i) / 20; pts.push([b, Y(b) + 0.02]); }
      for (let i = 20; i >= 0; i--) { const b = -half + (2 * half * i) / 20; pts.push([b, Math.min(Y(b) - 0.05, under(b))]); }
      K.push(sx * hw, 0, 0, -HP); K.mat(C.stone, 'masonry'); K.extrude(pts, -0.15, 0.15, { b: 0.03 }); K.pop();
      K.mat(C.marble, 'stone');
      K.sweep(Array.from({ length: 13 }, (_, i) => { const b = (-1 + i / 6) * half * 0.6; return [sx * (hw + 0.14), under(b) + 0.06, b]; }), chamferRect(0.1, 0.16, 0.03));
      K.sweep(path(sx * hw, 0.62, half - 0.3), chamferRect(0.3, 0.12, 0.04));
      K.mat(C.blue, 'plain', FX.gloss); K.sweep(path(sx * (hw + 0.16), -0.06, half * 0.8), chamferRect(0.04, 0.08, 0.01));
      K.mat(C.marble, 'plain');
      const n = Math.round(half * 5);
      for (let i = 1; i < n; i++) { const b = -half + 0.3 + ((2 * half - 0.6) * i) / n; K.lathe(sx * hw, Y(b), b, [[0.08, 0, 0.8], [0.1, 0.18], [0.05, 0.42], [0.08, 0.58]], 6, { crease: -1 }); }
      for (const e of [-1, 1]) {
        const b = e * (half - 0.3), y = Y(b);
        K.mat(C.marble2, 'stone'); K.box(sx * hw, y + 0.3, b, 0.42, 1.3, 0.42, { b: 0.04, ao: 0.2 });
        K.mat(C.marble, 'stone'); K.box(sx * hw, y + 0.98, b, 0.52, 0.1, 0.52, { b: 0.03 });
        globe(K, sx * hw, y + 1.25, b, 0.16);
      }
    }
    K.mat(C.stone2, 'stone'); K.grid(1, 12, (u, v) => { const b = (v * 2 - 1) * half * 0.6, t = b / (half * 0.62); return [(u * 2 - 1) * hw, lerp(top - 0.75, top - 0.22, Math.sqrt(1 - t * t)), b, 0.6]; });
  } else {
    const n = Math.round((half * 2) / 0.32), paint = style === 'red' ? 0xd0503c : C.blue;
    for (let i = 0; i < n; i++) {
      const b0 = -half + (i / n) * 2 * half, b1 = b0 + (2 * half) / n - 0.025, y0 = Y(b0), y1 = Y(b1), w = hw + K.rnd(0, 0.04), sl = (y1 - y0) / (b1 - b0);
      K.mat(K.vary(K.pick([0xc89460, 0xbe8a56, 0xd2a06c]), 0.07), 'wood');
      K.face([[-w, y0, b0], [w, y0, b0], [w, y1, b1], [-w, y1, b1]], [0, 1, -sl]);
      for (const sx of [-1, 1]) K.face([[sx * w, y0, b0], [sx * w, y1, b1], [sx * w, y1 - 0.1, b1], [sx * w, y0 - 0.1, b0]], [sx, 0, 0], 0.8);
    }
    K.mat(0x6a4630, 'planks');
    K.grid(1, 16, (u, v) => { const b = -half + 2 * half * v; return [(u * 2 - 1) * hw, Y(b) - 0.03, b]; }, { flip: true });
    K.grid(1, 16, (u, v) => { const b = -half + 2 * half * v; return [(u * 2 - 1) * hw, Y(b) - 0.12, b, 0.7]; });
    for (const sx of [-1, 1]) {
      const a = sx * (hw - 0.06);
      K.mat(C.woodDark, 'wood'); K.sweep(path(a, -0.2), chamferRect(0.16, 0.26, 0.03));
      K.mat(paint, 'wood'); K.sweep(path(a, 0.9, half - 0.15), chamferRect(0.16, 0.11, 0.035));
      K.sweep(path(a, 0.48, half - 0.2), chamferRect(0.07, 0.08, 0.02));
      const m = 6;
      for (let i = 0; i <= m; i++) {
        const b = -half + 0.2 + ((2 * half - 0.4) * i) / m, y = Y(b), end = i === 0 || i === m, w = end ? 0.2 : 0.12;
        K.mat(paint, 'wood'); K.box(a, y + 0.4, b, w, end ? 1.5 : 1.1, w, { b: 0.025, ao: 0.2 });
        if (end) { K.mat(C.gold, 'plain', FX.gloss); K.lathe(a, y + 1.15, b, [[0.12, 0], [0.08, 0.05], [0.13, 0.14], [0.06, 0.26], [0, 0.36]], 8); }
        else if (i < m) { K.mat(C.wood, 'wood'); const b2 = b + (half - 0.2) / m; K.box(a, Y(b2) + 0.24, b2, 0.06, 0.48, 0.06, { b: 0 }); }
      }
    }
  }
  K.pop();
  if (walk) {
    X.deck({ x, z, c, s, hw: hw + 0.1, half, Y });
    for (const sx of [-1, 1]) { const [px, pz] = W(sx * (hw + 0.05), 0); X.area.rect(px, pz, 0.12, half - 0.5, ry); }
  }
  for (const e of [-1, 1]) { const [px, pz] = W(0, e * (half + 0.8)); X.take(px, pz, 1.6); Cc.mow(px, pz, hw, 1, ry, 0.2); }
}

/**
 * Raised ornamental canal. pts run downstream. bridges: [[t, style]].
 * Returns the sampled spline.
 */
export function canal(X, Cc, pts, o = {}) {
  const { w = 1.1, lift = 0.32, bridges = [], speed = 0.7, petals = 0.8, lilies = 0.5, head = true, tail = true, rustic = false, decor = true, depth = 0.75 } = o;
  const { K } = Cc, S = spline(pts, 0.75);
  let top = -1e9; for (const p of S) top = Math.max(top, X.h(p.x, p.z));
  const y = o.y ?? top + lift;
  const width = typeof w === 'function' ? w : () => w;
  for (const p of S) { p.y = y; p.w = width(p.t, p.s); }

  const gaps = bridges.map(([t, style = 'wood', hw = 1.25]) => {
    const p = S.at(t * S.len), half = p.w + WALL + 1.7;
    return { p, hw, half, style };
  });
  const inGap = (s, m = 0) => gaps.some((g) => Math.abs(s - g.p.s) < g.hw + m);

  const wallC = rustic ? 0xb4a898 : C.stone, capC = rustic ? 0xc8bcaa : C.marble;
  // head spout
  if (head) { const p = S.at(1.0); X.water.splash(p.x, p.z, 0.9, 0.9); }
  X.water.ribbon(S, { speed, petals, depth, caps: false });

  // walls: one closed loop around the channel so the ends are rounded
  const loop = [];
  const side = (p, sg, d) => [p.x + p.nx * sg * d, p.z + p.nz * sg * d];
  const cap = (p, dir) => {
    const out = [];
    for (let i = 1; i < 8; i++) {
      const a = (i / 8) * Math.PI, cs = Math.cos(a) * dir, sn = Math.sin(a) * dir, d = p.w + WALL / 2;
      out.push([p.x + (p.nx * cs + p.tx * sn) * d, p.z + (p.nz * cs + p.tz * sn) * d]);
    }
    return out;
  };
  for (const p of S) loop.push(side(p, 1, p.w + WALL / 2));
  loop.push(...cap(S[S.length - 1], 1));
  for (let i = S.length - 1; i >= 0; i--) loop.push(side(S[i], -1, S[i].w + WALL / 2));
  loop.push(...cap(S[0], -1));
  loop.push(loop[0]);
  const L3 = loop.map(([a, b]) => [a, y, b]);
  const hw2 = WALL / 2;
  K.mat(wallC, 'masonry'); K.sweep(L3, [[-hw2, -2.5, 0.7], [hw2, -2.5, 0.7], [hw2, LIP - 0.1, 1], [-hw2, LIP - 0.1, 1]], { cap: false });
  K.mat(capC, 'stone'); K.sweep(L3, [[-hw2 - 0.06, LIP - 0.12, 0.85], [hw2 + 0.06, LIP - 0.12, 0.85], [hw2 + 0.07, LIP - 0.03, 1], [hw2 + 0.03, LIP, 1.05], [-hw2 - 0.03, LIP, 1.05], [-hw2 - 0.07, LIP - 0.03, 1]], { cap: false });
  if (!rustic) { K.mat(C.blue, 'plain', FX.gloss); K.sweep(L3, [[-hw2 - 0.012, -0.08], [hw2 + 0.012, -0.08], [hw2 + 0.012, 0.0], [-hw2 - 0.012, 0.0]], { cap: false }); }
  // rounded water under the end caps
  for (const [p, dir] of [[S[0], -1], [S[S.length - 1], 1]]) {
    X.water.S.grid(8, 3, (u, v) => {
      const a = u * Math.PI, d = v * p.w, ox = (p.nx * Math.cos(a) + p.tx * dir * Math.sin(a)), oz = (p.nz * Math.cos(a) + p.tz * dir * Math.sin(a));
      const px = p.x + ox * d, pz = p.z + oz * d;
      return [[px, y, pz], [Math.cos(a) * d, p.s + dir * Math.sin(a) * d, p.w - d, depth * Math.min(1, 0.15 + (p.w - d) / Math.min(2.2, p.w))], [p.tx, p.tz, speed, petals], X.water.fx(px, pz)];
    });
  }

  // collision, spacing, grass
  for (let i = 0; i < S.length - 1; i += 2) {
    const a = S[i], b = S[Math.min(S.length - 1, i + 2)], mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, l = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z), ww = Math.max(a.w, b.w) + WALL;
    Cc.mow(mx, mz, ww + 0.2, l / 2 + 0.3, ry);
    X.take(mx, mz, ww + 0.3);
    if (!X.clear(mx, mz, ww - 0.3) && X.G.edgeDist(mx, mz) < 3) X.skipped.push(['canal', +mx.toFixed(1), +mz.toFixed(1)]);
    if (X.G.edgeDist(mx, mz) > 4) continue;
    // split around bridge openings
    let s0 = a.s, s1 = b.s;
    for (const g of gaps) {
      const g0 = g.p.s - g.hw, g1 = g.p.s + g.hw;
      if (s1 <= g0 || s0 >= g1) continue;
      if (s0 >= g0 && s1 <= g1) { s1 = s0; break; }
      if (s0 < g0) s1 = g0; else s0 = g1;
    }
    if (s1 - s0 < 0.05) continue;
    const m = S.at((s0 + s1) / 2);
    X.area.rect(m.x, m.z, ww, (s1 - s0) / 2 + 0.05, Math.atan2(m.tx, m.tz));
  }
  for (const p of [S[0], S[S.length - 1]]) { if (X.G.edgeDist(p.x, p.z) < 4) X.area.circ(p.x, p.z, p.w + WALL); X.take(p.x, p.z, p.w + 0.8); Cc.mow(p.x, p.z, p.w + 0.4, p.w + 0.4); }

  for (const g of gaps) footbridge(X, Cc, g.p.x, g.p.z, Math.atan2(g.p.nx, g.p.nz), { half: g.half, hw: g.hw, top: y + LIP + 0.42, style: g.style, walk: o.walk ?? true });

  // fountain head
  if (head) {
    const p = S[0], d = p.w + WALL / 2, hx = p.x - p.tx * d, hz = p.z - p.tz * d;
    K.push(hx, y, hz, Math.atan2(p.tx, p.tz));
    K.mat(wallC, 'masonry'); K.box(0, 0.3, -0.1, 1.5, 2.4, 0.6, { b: 0.06, ao: 0.25 });
    K.mat(capC, 'stone'); K.box(0, 1.55, -0.1, 1.7, 0.16, 0.75, { b: 0.04 });
    K.mat(capC, 'stone'); K.push(0, 1.6, -0.1); K.extrude(Array.from({ length: 11 }, (_, i) => [Math.cos((i / 10) * Math.PI) * 0.7, Math.sin((i / 10) * Math.PI) * 0.55]), -0.25, 0.25, { b: 0.04 }); K.pop();
    K.mat(C.blue, 'plain', FX.gloss); K.extrude(Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI; return [Math.cos(a) * 0.45, 0.75 + Math.sin(a) * 0.45]; }).concat([[-0.45, 0.3], [0.45, 0.3]]), 0.18, 0.23, { b: 0.01 });
    K.mat(C.gold, 'plain', FX.gloss); K.rod([0, 0.85, 0.2], [0, 0.85, 0.5], 0.09, 0.07, 8);
    drop(K, 0, 1.8, 0.17, 0.13, C.sky, FX.gloss, 0.4);
    finial(K, 0, 2.12, -0.1, 0.9);
    K.pop();
    const a = [hx + p.tx * 0.5, y + 0.85, hz + p.tz * 0.5], b = S.at(1.0);
    X.water.jet(a, [b.x, y, b.z], 0.35, 0.06, { n: 8 });
    X.water.drops(b.x, y, b.z, 10, { up: 1.5, out: 0.6, spread: 0.15 });
    if (X.G.edgeDist(hx, hz) < 4) X.area.circ(hx, hz, 0.7);
  }
  if (tail && decor) { const p = S[S.length - 1]; urn(K, p.x + p.tx * (p.w + WALL / 2), y + LIP, p.z + p.tz * (p.w + WALL / 2), 0.8, BLOOM[1]); }

  // piers with urns and lamps along the coping
  if (decor && !rustic) {
    let k = 0;
    for (let s = 3; s < S.len - 2; s += o.every || 6.5, k++) {
      if (inGap(s, 1.2)) continue;
      const p = S.at(s);
      for (const sg of [-1, 1]) {
        const [px, pz] = side(p, sg, p.w + WALL / 2);
        K.push(px, y, pz, Math.atan2(p.tx, p.tz));
        K.mat(C.marble2, 'stone'); K.box(0, -0.1, 0, 0.6, 1.2, 0.6, { b: 0.04, ao: 0.2 });
        K.mat(C.marble, 'stone'); K.box(0, 0.53, 0, 0.7, 0.1, 0.7, { b: 0.03 });
        if (k % 2) urn(K, 0, 0.58, 0, 0.7, BLOOM[k % 4]); else globe(K, 0, 0.82, 0, 0.17);
        K.pop();
      }
    }
  }
  // lilies
  for (let s = 2.5; s < S.len - 1; s += 2.2 + X.R() * 3) {
    if (X.R() > lilies || inGap(s, 1)) continue;
    const p = S.at(s), off = (X.R() < 0.5 ? -1 : 1) * Math.max(0, p.w - 0.75);
    X.add('lily', p.x + p.nx * off, p.z + p.nz * off, 0.55 + X.R() * 0.3, { y });
  }
  S.y = y; S.gaps = gaps;
  return S;
}

/** Round garden basin with a small jet. */
export function basin(X, Cc, x, z, r, { lift = 0.4, jet = true } = {}) {
  const { K } = Cc, g = X.h(x, z), y = g + lift;
  K.mat(C.stone, 'masonry'); K.lathe(x, g - 0.6, z, [[r + 0.4, 0, 0.75], [r + 0.4, lift + 0.7]], 32);
  K.mat(C.blue, 'plain', FX.gloss); K.lathe(x, y - 0.1, z, [[r + 0.41, 0], [r + 0.41, 0.1]], 32);
  K.mat(C.marble, 'stone'); K.lathe(x, y + 0.08, z, [[r + 0.4, 0, 0.8], [r + 0.5, 0.04], [r + 0.5, 0.14], [r + 0.44, 0.2], [r + 0.02, 0.2], [r - 0.02, 0.15], [r - 0.02, -0.3, 0.6]], 32);
  if (jet) {
    K.mat(C.marble2, 'stone'); K.lathe(x, y - 0.1, z, [[0.5, 0], [0.4, 0.3], [0.22, 0.5], [0.2, 1.0], [0.7, 1.3, 0.8], [0.85, 1.45], [0.75, 1.48], [0.2, 1.4], [0.12, 1.8], [0, 1.85]], 16);
    X.water.disc(x, y + 1.34, z, 0.78, { seg: 16, rings: 2, petals: 0, depth: 0.4 });
    X.water.sheet((u, v) => { const a = u * TAU, d = 0.86 + 0.25 * Math.sqrt(v); return [x + Math.cos(a) * d, y + 1.36 - 1.38 * v, z + Math.sin(a) * d]; }, 5.4, 1.4, { kind: 2, nu: 24, nv: 5, closed: true });
    X.water.plume(x, y + 1.7, z, 1.1, 0.05, { pulse: 0.5, phase: x });
    X.water.drops(x, y + 2.6, z, 16, { up: 1.2, out: 0.8, floor: y + 1.3 });
  }
  X.water.disc(x, y, z, r + 0.02, { ring: jet ? [[1.1, 0.8, 0.4]] : null, petals: 0.6 });
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + x; X.add('lily', x + Math.cos(a) * r * 0.72, z + Math.sin(a) * r * 0.72, 0.7, { y }); }
  X.area.circ(x, z, r + 0.45); X.take(x, z, r + 1); Cc.mow(x, z, r, r);
  return y;
}
