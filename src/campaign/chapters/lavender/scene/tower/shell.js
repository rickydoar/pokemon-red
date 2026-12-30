import { mul, archPts, curve } from '../../../../../hd/town/kit.js';
import { wall } from '../../../../../hd/town/parts.js';
import { TFX } from './mat.js';
import { plan, LOW, seg } from './core.js';
import { HP, drape, candle, crescent, GOLD, IRON } from './props.js';

// Walls, windows, stairs and doors. Wall bays are built in a local frame: x along the wall,
// +z into the room, the wall face at z = 0.

const TH = 0.7;

/** Pointed arch outline, base at y=0. */
export function lancet(w, h, n = 5) {
  const r = w / 2, rise = Math.min(w * 0.85, h * 0.5), sy = h - rise, side = [];
  for (let i = 0; i < n; i++) { const t = (i / n) * HP; side.push([r * Math.cos(t) * (1 - 0.25 * Math.sin(t)), sy + Math.sin(t) * rise]); }
  return [[-r, 0], [r, 0], ...side, [0, h], ...side.slice().reverse().map(([x, y]) => [-x, y])];
}
const up = (pts, x, y) => pts.map(([a, b]) => [a + x, b + y]);

function archFrame(K, pts, z, r, col) {
  K.mat(col, 'stone');
  K.tube(pts.slice(1).concat([pts[0]]).map(([a, b]) => [a, b, z]), r, LOW ? 4 : 6);
}

function glassPane(K, pts, z, col) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  K.mat(col, 'plain', TFX.moon);
  const ids = pts.map(([x, y]) => K.rawUV(K.v(x, y, z, 0, 0, 1), (x - x0) / (x1 - x0), (y - y0) / (y1 - y0)));
  for (let i = 1; i < ids.length - 1; i++) K.otri(ids[0], ids[i], ids[i + 1]);
}

/** Casts the light of a window in the current wall frame onto the floor. */
export function castMoon(C, w, y0, h, col, o = {}) {
  const K = C.cur, run = o.run ?? 1.25, skew = o.skew ?? C.o.skew ?? 0.25;
  const P = (x, y, z = 0) => K.world(x, y, z);
  const F = (x, y) => P(x + skew * y, 0, y * run);
  const a = P(-w / 2, y0, 0.1), b = P(w / 2, y0, 0.1), fa = F(-w / 2, y0);
  const mid = (y0 + h / 2);
  C.shafts.add([a.x, a.y, a.z], [b.x, b.y, b.z], [0, h, 0], [fa.x - a.x, -y0, fa.z - a.z], col, o.shaft ?? 0.16, C.bay);
  // panes of the projected window
  const panes = [], cols = 2, rows = 4;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const u0 = -w / 2 + (i * w) / cols + 0.07, u1 = -w / 2 + ((i + 1) * w) / cols - 0.07, v0 = y0 + (j * h) / rows + 0.08, v1 = y0 + ((j + 1) * h) / rows - 0.08;
    const narrow = j === rows - 1 ? 0.6 : 1;
    panes.push({ q: [F(u0, v0), F(u1, v0), F(u1 * narrow, v1), F(u0 * narrow, v1)], k: 1 - j * 0.12 });
  }
  const c = F(0, mid), k = o.k ?? 1.3;
  C.moon.push({ col, k, draw: (g, css) => {
    const R = h * run * 0.75, gr = g.createRadialGradient(c.x, c.z, 0, c.x, c.z, R);
    gr.addColorStop(0, css(0.12)); gr.addColorStop(1, 'rgb(0,0,0)'); g.fillStyle = gr; g.fillRect(c.x - R, c.z - R, R * 2, R * 2);
    for (const p of panes) { g.fillStyle = css(p.k); g.beginPath(); p.q.forEach((v, i) => (i ? g.lineTo(v.x, v.z) : g.moveTo(v.x, v.z))); g.fill(); }
  } });
  const m = P(skew * mid * 0.5, mid * 0.5, mid * run * 0.5);
  C.lightAt(c.x, 1.2, c.z, col, (o.k ?? 1.3) * 0.55, 5.5);
  C.use(C.K, () => { const bay = C.bay; C.bay = 0; C.motes(m.x, m.y, m.z, 1, 1, 1, o.motes ?? 10, 0xd8e4ff, { rise: 1.2, drift: 0.4, k: 2.2, s: 0.045 }); C.bay = bay; });
}

// ---------------- bay fillings ----------------
export const BAYS = {
  plain(C, K, w, H, S) {
    if (w < 2.4) return;
    const aw = Math.min(w - 1.4, 2.6), ah = H - 2.2;
    K.mat(mul(S.wall, 0.72), S.tex || 'masonry'); K.extrude(up(lancet(aw, ah), 0, 1.3), 0, 0.03, { b: 0, back: false });
    archFrame(K, up(lancet(aw, ah), 0, 1.3), 0.06, 0.09, S.trim);
  },
  window(C, K, w, H, S) {
    const ww = Math.min(1.9, w - 1.6), y0 = S.sill ?? 1.5, wh = H - y0 - 0.9, pts = up(lancet(ww, wh), 0, y0);
    K.mat(mul(S.wall, 0.5), 'stone'); K.extrude(up(lancet(ww + 0.7, wh + 0.5), 0, y0 - 0.15), 0, 0.04, { b: 0, back: false });
    glassPane(K, pts, 0.06, S.glass);
    archFrame(K, pts, 0.12, 0.13, S.trim);
    archFrame(K, up(lancet(ww + 0.6, wh + 0.45), 0, y0 - 0.15), 0.1, 0.1, mul(S.trim, 0.85));
    K.mat(S.frame || 0x2e2a40, 'plain');
    K.box(0, y0 + wh * 0.45, 0.1, 0.08, wh * 0.9, 0.08, { b: 0 });
    for (let i = 1; i < 4; i++) K.box(0, y0 + (i * wh) / 4.3, 0.1, ww, 0.07, 0.07, { b: 0 });
    K.torus(0, y0 + wh - ww * 0.5, 0.1, ww * 0.2, 0.04, 12, 4);
    K.mat(S.trim, 'stone'); K.box(0, y0 - 0.12, 0.18, ww + 0.9, 0.2, 0.4, { b: 0.04 });
    C.halo(0, y0 + wh * 0.55, 0.5, ww * 1.7, S.moon, 0.22);
    C.light(0, y0 + 1, 1.5, S.moon, 0.7, 5);
    if (S.cast !== false) castMoon(C, ww, y0, wh, S.moon, S.castO);
    if (S.broken && C.chance(S.broken)) { K.mat(0x120e1c, 'plain', TFX.dark); K.face([[-ww / 2 + 0.05, y0 + 1.0, 0.08], [-0.1, y0 + 1.05, 0.08], [-0.3, y0 + 1.5, 0.08], [-0.15, y0 + 1.9, 0.08], [-ww / 2 + 0.05, y0 + 1.8, 0.08]], [0, 0, 1]); }
  },
  banner(C, K, w, H, S) {
    BAYS.plain(C, K, w, H, S);
    const bw = Math.min(1.5, w - 1.2), bh = H - 2.6, top = H - 1.0;
    K.mat(IRON, 'plain', TFX.gloss); K.rod([-bw / 2 - 0.2, top, 0.3], [bw / 2 + 0.2, top, 0.3], 0.04, 0.04, 5);
    for (const s of [-1, 1]) { K.mat(GOLD, 'plain', TFX.gloss); K.ball(s * (bw / 2 + 0.22), top, 0.3, 0.08, 0.08, 0.08, 6, 4); }
    K.push(0, top, 0.3);
    drape(K, bw, bh, S.cloth, { folds: 2, amp: 0.03, sway: 0.05, rag: S.rag, shape: (u) => 0.82 + 0.18 * (1 - Math.abs(u - 0.5) * 2), band: S.band });
    K.swayFn = (x, y) => Math.pow(Math.max(0, -y / bh), 1.3) * 0.05;
    crescent(K, 0, -bh * 0.38, 0.08, bw * 0.28, S.band || GOLD, S.sigil || 0);
    K.swayFn = null; K.pop();
  },
  // columbarium: rows of niches holding urns and candles
  niches(C, K, w, H, S) {
    const cols = Math.max(2, Math.floor((w - 1.2) / 0.85)), rows = 3, cw = (w - 1.2) / cols, ch = 0.95, y0 = 1.25;
    K.mat(mul(S.wall, 0.35), 'stone'); K.face([[-(w - 1.2) / 2, y0, 0.03], [(w - 1.2) / 2, y0, 0.03], [(w - 1.2) / 2, y0 + rows * ch, 0.03], [-(w - 1.2) / 2, y0 + rows * ch, 0.03]], [0, 0, 1], 0.6);
    K.mat(S.trim, 'stone');
    for (let j = 0; j <= rows; j++) K.box(0, y0 + j * ch, 0.2, w - 1.0, 0.12, 0.4, { b: 0.02 });
    for (let i = 0; i <= cols; i++) K.box(-(w - 1.2) / 2 + i * cw, y0 + (rows * ch) / 2, 0.18, 0.1, rows * ch, 0.36, { b: 0 });
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const x = -(w - 1.2) / 2 + (i + 0.5) * cw, y = y0 + j * ch + 0.06, r = C.R();
      if (r < 0.5) {
        K.mat(C.pick([0xd8d4e8, 0x6a7ab0, 0x8aa8a0, 0xb08aa0, 0x4a4460]), 'plain', TFX.gloss);
        K.lathe(x, y, 0.2, [[0.1, 0, 0.7], [0.17, 0.15], [0.16, 0.32], [0.09, 0.4], [0.11, 0.44], [0, 0.52]], LOW ? 6 : 8, { crease: 0.4 });
      } else if (r < 0.5 + (S.nicheCandles ?? 0.3)) candle(C, x, y, 0.22, C.r(0.15, 0.3), 0.05, { col: S.flame });
      else if (r < 0.92) { K.mat(mul(S.trim, 0.8), 'stone'); K.box(x, y + 0.4, 0.3, cw - 0.12, ch - 0.14, 0.06, { b: 0 }); }
    }
    C.light(0, 2.4, 1.2, S.flame || C.o.flame || 0xffa050, 0.9, 5);
    C.halo(0, 2.6, 0.5, 2.2, S.flame || C.o.flame || 0xffa050, 0.12, 1);
  },
  // memorial tablets
  tablets(C, K, w, H, S) {
    const n = Math.floor((w - 1.2) / 0.42);
    K.mat(0x3e2e3a, 'wood'); K.box(0, 2.6, 0.08, w - 1.0, 2.6, 0.16, { b: 0.03 });
    for (let j = 0; j < 3; j++) {
      const y = 1.45 + j * 0.82; K.mat(0x5a4048, 'wood'); K.box(0, y, 0.25, w - 1.1, 0.07, 0.3, { b: 0 });
      for (let i = 0; i < n; i++) {
        const x = -(w - 1.2) / 2 + (i + 0.5) * ((w - 1.2) / n);
        K.mat(0x2a2230, 'plain', TFX.gloss); K.box(x, y + 0.32, 0.24, 0.22, 0.58, 0.06, { b: 0 });
        K.mat(GOLD, 'plain', TFX.flat); K.face([[x - 0.025, y + 0.15, 0.275], [x + 0.025, y + 0.15, 0.275], [x + 0.025, y + 0.52, 0.275], [x - 0.025, y + 0.52, 0.275]], [0, 0, 1]);
      }
    }
  },
  sconce(C, K, w, H, S) {
    BAYS.plain(C, K, w, H, S);
    sconce(C, 0, 2.6, S.flame);
  },
  curtain(C, K, w, H, S) {
    const cw = w - 1.0, top = H - 1.2;
    K.mat(0x15101e, 'plain', TFX.dark); K.face([[-cw / 2, 0.6, 0.04], [cw / 2, 0.6, 0.04], [cw / 2, top, 0.04], [-cw / 2, top, 0.04]], [0, 0, 1]);
    K.mat(IRON, 'plain', TFX.gloss); K.rod([-cw / 2 - 0.1, top, 0.35], [cw / 2 + 0.1, top, 0.35], 0.05, 0.05, 5);
    K.push(0, top, 0.35); drape(K, cw, top - 0.6, S.curtain || S.cloth, { amp: 0.1, sway: 0.04, rag: S.rag ?? 0.3, band: S.band }); K.pop();
  },
  cracked(C, K, w, H, S) {
    cracks(C, K, 0, H * 0.5, Math.min(w, 4) * 0.45, S.crackCol);
    for (let i = 0; i < 5; i++) { K.mat(K.vary(mul(S.wall, 1.1), 0.1), 'stone'); K.rbox(C.r(-w / 3, w / 3), C.r(1.5, H - 1.5), 0.06, C.r(0.5, 0.9), 0.4, 0.16, 0, 0, C.r(-0.2, 0.2), { b: 0.03 }); }
  },
};

export function cracks(C, K, x, y, r, glow) {
  const branch = (px, py, a, len, wd, depth) => {
    let cx = px, cy = py;
    for (let i = 0; i < 5; i++) {
      a += C.r(-0.6, 0.6); const l = len / 5, nx = cx + Math.cos(a) * l, ny = Math.max(0.7, cy + Math.sin(a) * l), w1 = wd * (1 - (i + 1) / 6), w0 = wd * (1 - i / 6);
      const ox = -Math.sin(a), oy = Math.cos(a);
      K.mat(0x14101c, 'plain', TFX.dark); K.face([[cx - ox * w0, cy - oy * w0, 0.05], [nx - ox * w1, ny - oy * w1, 0.05], [nx + ox * w1, ny + oy * w1, 0.05], [cx + ox * w0, cy + oy * w0, 0.05]], [0, 0, 1]);
      if (glow && depth === 0) { K.mat(glow, 'plain', TFX.rune); const g = 0.35; K.face([[cx - ox * w0 * g, cy - oy * w0 * g, 0.06], [nx - ox * w1 * g, ny - oy * w1 * g, 0.06], [nx + ox * w1 * g, ny + oy * w1 * g, 0.06], [cx + ox * w0 * g, cy + oy * w0 * g, 0.06]], [0, 0, 1]); }
      if (depth < 1 && i === 2) branch(nx, ny, a + C.pick([-1, 1]) * 0.9, len * 0.5, w1, 1);
      cx = nx; cy = ny;
    }
  };
  const a0 = C.r(0.6, 1.3); branch(x, y, a0, r * 1.3, 0.045, 0); branch(x, y, a0 + Math.PI + C.r(-0.4, 0.4), r * 1.2, 0.045, 0);
}

export function sconce(C, x, y, col) {
  const K = C.cur; col ||= C.o.flame || 0xffa050;
  K.mat(IRON, 'plain', TFX.gloss); K.box(x, y, 0.05, 0.2, 0.5, 0.1, { b: 0.02 });
  K.tube(curve([[x, y - 0.1, 0.05], [x, y - 0.2, 0.3], [x, y, 0.45]], 5), 0.03, 4);
  K.lathe(x, y, 0.45, [[0.04, 0], [0.18, 0.12], [0.16, 0.14], [0, 0.1]], 8);
  C.flame(x, y + 0.1, 0.45, 0.13, col, 2.4);
  C.halo(x, y + 0.35, 0.55, 1.8, col, 0.4, 1);
  C.light(x, y + 0.3, 1.2, col, 1.8, 7);
}

function cobweb(K, x, y, s, dir) {
  K.mat(0x8a86a8, 'plain');
  const P = (a, r) => [x + dir * Math.cos(a) * r * s, y - Math.sin(a) * r * s, 0.5 - r * 0.2];
  const line = (a, b) => { const w = 0.008; K.face([[a[0], a[1] - w, a[2]], [b[0], b[1] - w, b[2]], [b[0], b[1] + w, b[2]], [a[0], a[1] + w, a[2]]], [0, 0.3, 1], 0.6); K.face([[a[0] - w, a[1], a[2]], [b[0] - w, b[1], b[2]], [b[0] + w, b[1], b[2]], [a[0] + w, a[1], a[2]]], [0, 0.3, 1], 0.6); };
  const n = 5;
  for (let i = 0; i <= n; i++) line(P(0, 0), P((i / n) * HP, 1));
  for (let r = 0.3; r < 1; r += 0.22) for (let i = 0; i < n; i++) { const a = (i / n) * HP, b = ((i + 1) / n) * HP, m = P((a + b) / 2, r * 0.9); line(P(a, r), m); line(m, P(b, r)); }
}

function pilaster(K, x, H, S) {
  K.mat(S.trim, 'stone');
  K.box(x, 0.3, 0.2, 0.9, 0.6, 0.6, { ao: 0.3, b: 0.04 });
  K.box(x, 0.75, 0.18, 0.78, 0.3, 0.5, { b: 0.04 });
  K.box(x, (0.9 + H - 0.9) / 2, 0.14, 0.6, H - 1.8, 0.4, { ao: 0.2, b: 0.05 });
  if (!LOW) for (const s of [-1, 1]) K.cyl(x + s * 0.3, 0.9, 0.3, 0.1, 0.1, H - 1.8, 6, { top: false, k0: 0.8 });
  K.box(x, H - 0.8, 0.2, 0.85, 0.25, 0.55, { b: 0.05 });
  K.box(x, H - 0.55, 0.24, 1.0, 0.25, 0.65, { b: 0.05 });
}

/**
 * Builds the shell. style(x, z, bay) returns the look of the wall at that point:
 * { H, wall, trim, tex, glass, moon, cloth, band, fill: [names] | fn }.
 * features: [{ at: [x, z], w, build(C, K, w, H, S) }] claim the stretch of wall nearest `at`.
 */
export function buildShell(C, style, features = []) {
  C.plan = plan([...C.rooms, ...C.recess], C.holes);
  const W = C.W;
  for (const e of C.plan.edges) {
    // local +x = (nz, -nx) when +z = (nx, nz)
    const ry = Math.atan2(e.nx, e.nz), lx = e.nz, lz = -e.nx;
    const flip = lx * e.dx + lz * e.dz < 0;
    const ox = flip ? e.x + e.dx * e.len : e.x, oz = flip ? e.z + e.dz * e.len : e.z;
    const at = (t) => [ox + lx * t, oz + lz * t];
    // split into spans
    const claims = [];
    for (const f of features) {
      const rx = f.at[0] - ox, rz = f.at[1] - oz, t = rx * lx + rz * lz, d = Math.abs(rx * e.nx + rz * e.nz);
      if (d < 0.3 && t > -0.01 && t < e.len + 0.01) { const a = Math.max(0, t - f.w / 2), b = Math.min(e.len, t + f.w / 2); claims.push({ a, b, f }); }
    }
    claims.sort((p, q) => p.a - q.a);
    const spans = []; let t0 = 0;
    const fillTo = (t1) => { const L = t1 - t0; if (L < 0.05) return; const n = Math.max(1, Math.round(L / (C.o.bay || 5))); for (let i = 0; i < n; i++) spans.push({ a: t0 + (L * i) / n, b: t0 + (L * (i + 1)) / n }); };
    for (const c of claims) { fillTo(c.a); spans.push(c); t0 = c.b; }
    fillTo(e.len);
    // convex corners of the room outline need the wall extended
    const ext = (t, s) => { const [x, z] = at(t + s * 0.2); return C.plan.inside(x + e.nx * 0.2, z + e.nz * 0.2) ? 0 : TH; };
    const e0 = ext(0, -1), e1 = ext(e.len, 1);
    spans.forEach((sp, i) => {
      const w = sp.b - sp.a, [x, z] = at((sp.a + sp.b) / 2);
      let S = style(x, z, { i, n: spans.length, w, nx: e.nx, nz: e.nz, len: e.len });
      if (!sp.f && C.exitList?.some((q) => Math.abs(q.B.x + q.B.bx * q.depth / 2 - x) < q.depth / 2 + q.hw && Math.abs(q.B.z + q.B.bz * q.depth / 2 - z) < q.depth / 2 + q.hw && !C.rooms.some((r) => x + e.nx * 0.3 > r[0] && x + e.nx * 0.3 < r[2] && z + e.nz * 0.3 > r[1] && z + e.nz * 0.3 < r[3]))) S = { ...S, fill: null, pilaster: false, web: 0 };
      const H = S.H ?? 6;
      const id = C.bays.length; C.bays.push({ x, z, nx: e.nx, nz: e.nz, hw: w / 2, h: H, k: 0, short: e.len < 3.5 && !sp.f, ...(sp.f?.bay || {}) });
      W.bay = C.bay = id;
      const a0 = -w / 2 - (i === 0 ? e0 : 0), a1 = w / 2 + (i === spans.length - 1 ? e1 : 0);
      C.at(x, 0, z, ry, (K) => {
        // body
        K.mat(S.wall, S.tex || 'masonry');
        K.face([[-w / 2, 0, 0], [w / 2, 0, 0], [w / 2, 0.55, 0], [-w / 2, 0.55, 0]], [0, 0, 1], 0.7);
        K.push(0, 0.55, 0); wall(K, -w / 2, w / 2, 0, H - 0.55, [], [0.75, 1, 0.8]); K.pop();
        K.mat(mul(S.wall, 0.55), 'masonry');
        K.face([[a0, -10, -TH], [a1, -10, -TH], [a1, 0.55, -TH], [a0, 0.55, -TH]], [0, 0, -1]);
        K.face([[a0, 0.55, -TH], [a1, 0.55, -TH], [a1, H, -TH], [a0, H, -TH]], [0, 0, -1]);
        K.face([[a0, 0, 0], [a0, 0, -TH], [a0, 0.55, -TH], [a0, 0.55, 0]], [-1, 0, 0]); K.face([[a0, 0.55, 0], [a0, 0.55, -TH], [a0, H, -TH], [a0, H, 0]], [-1, 0, 0]);
        K.face([[a1, 0, 0], [a1, 0, -TH], [a1, 0.55, -TH], [a1, 0.55, 0]], [1, 0, 0]); K.face([[a1, 0.55, 0], [a1, 0.55, -TH], [a1, H, -TH], [a1, H, 0]], [1, 0, 0]);
        // plinth, dado and cornice
        const L = a1 - a0, cx = (a0 + a1) / 2;
        K.mat(mul(S.trim, 0.8), 'stone'); K.box(cx, 0.25, -TH / 2 + 0.06, L, 0.5, TH + 0.12, { b: 0, ao: 0.3 });
        K.mat(S.trim, 'stone'); K.box(cx, 0.52, -TH / 2 + 0.08, L, 0.08, TH + 0.16, { b: 0 });
        if (S.dado !== false) { K.mat(S.dado || mul(S.wall, 0.75), S.dadoTex || 'stone'); K.face([[-w / 2, 0.56, 0.02], [w / 2, 0.56, 0.02], [w / 2, 1.1, 0.02], [-w / 2, 1.1, 0.02]], [0, 0, 1], [0.8, 0.8, 1, 1]); K.mat(S.trim, 'stone'); K.box(0, 1.12, 0.06, w, 0.1, 0.14, { b: 0 }); }
        K.mat(mul(S.trim, 0.9), 'stone'); K.box(cx, H - 0.3, -TH / 2 + 0.1, L, 0.3, TH + 0.2, { b: 0 });
        K.mat(S.cap || mul(S.trim, 0.7), 'stone'); K.box(cx, H, -TH / 2 + 0.12, L, 0.3, TH + 0.4, { b: 0.04 });
        if (S.band2) { K.mat(S.band2, 'plain', TFX.gloss); K.box(0, H - 0.55, 0.03, w, 0.08, 0.06, { b: 0 }); }
        if (sp.f) sp.f.build(C, K, w, H, S);
        else if (w > 2.6 && S.fill) {
          const f = typeof S.fill === 'function' ? S.fill(i, spans.length) : S.fill[(i + (C.o.seed || 0)) % S.fill.length];
          (typeof f === 'function' ? f : BAYS[f])?.(C, K, w, H, S);
        }
        if (S.pilaster !== false && e.len > 3 && i > 0) pilaster(K, -w / 2, H, S);
        if (S.web && !LOW && C.chance(S.web)) cobweb(K, -w / 2 + 0.35, H - 0.95, C.r(0.9, 1.5), 1);
      }, W);
    });
  }
  W.bay = C.bay = 0;
}

/** Recesses a stretch of wall at (x, z), whose room lies toward (nx, nz), and returns the feature for its back. */
export function nook(C, x, z, nx, nz, w, d, build) {
  const tx = Math.abs(nz) * w / 2, tz = Math.abs(nx) * w / 2;
  C.recess.push(span(x + nx * 0.1 - tx, z + nz * 0.1 - tz, x - nx * d + tx, z - nz * d + tz));
  return { at: [x - nx * d, z - nz * d], w, build: build || (() => {}) };
}

/** A free-standing piece of wall that sinks like the rest. (nx, nz) is the side it faces. */
export function partition(C, x, z, nx, nz, w, h, build, o = {}) {
  const id = C.bays.length; C.bays.push({ x, z, nx, nz, hw: w / 2, h, k: 0, ...o });
  C.W.bay = C.bay = id;
  C.at(x, 0, z, Math.atan2(nx, nz), (K) => build(K), C.W);
  C.W.bay = C.bay = 0;
  return id;
}

// ---------------- stairs and doors ----------------
/** Where the wall behind a portal is. */
function behind(C, p) {
  const bx = -Math.round(Math.sin(p.yaw)), bz = -Math.round(Math.cos(p.yaw)), pl = plan(C.rooms);
  let d = 0; while (d < 12 && pl.inside(p.x + bx * d, p.z + bz * d)) d += 0.05;
  d = Math.round(d * 10) / 10;
  return { bx, bz, d, x: p.x + bx * d, z: p.z + bz * d };
}
const span = (x0, z0, x1, z1) => [Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)];

/**
 * Plans the stairwells and doors of every portal. Call before buildShell; returns its features.
 * o: { stone, col (light), carpet, kind(p) }
 */
export function planExits(C, o) {
  const feats = [];
  for (const p of Object.values(C.D.portals)) {
    const B = behind(C, p), kind = o.kind?.(p) || (p.stairs ? 'up' : 'down');
    const hw = 1.9, depth = kind === 'door' ? 1.2 : 5, sx = Math.abs(B.bz), sz = Math.abs(B.bx);
    const R = (d0, d1, h = hw) => span(B.x + B.bx * d0 - sx * h, B.z + B.bz * d0 - sz * h, B.x + B.bx * d1 + sx * h, B.z + B.bz * d1 + sz * h);
    C.recess.push(R(-0.1, depth));
    const lead = Math.min(B.d - 0.2, kind === 'door' ? 0 : 1.3); // how far the flight reaches into the room
    if (kind === 'down') C.holes.push(R(-lead, depth));
    // frame at the wall line, +z into the room
    const ry = Math.atan2(-B.bx, -B.bz);
    feats.push({ at: [B.x + B.bx * depth, B.z + B.bz * depth], w: hw * 2, build: (C2, K, w, H, S) => exitBack(C2, K, w, H, S, kind, o) });
    (C.exitList ||= []).push({ B, kind, hw, depth, lead, ry, o });
    // keep walkers out of the sides of the flight
    if (lead > 0) for (const s of [-1, 1]) {
      const cx = B.x - B.bx * lead / 2 + sx * s * (hw + 0.15), cz = B.z - B.bz * lead / 2 + sz * s * (hw + 0.15);
      C.A.rect(cx, cz, sx ? 0.2 : lead / 2, sz ? 0.2 : lead / 2);
    }
  }
  return feats;
}

function exitBack(C, K, w, H, S, kind, o) {
  const col = o.col || 0xa890ff;
  if (kind === 'door') {
    K.mat(0x4a3040, 'planks'); K.extrude(archPts(3.0, 4.2, 1.5, 10), 0, 0.12, { b: 0.03, back: false });
    K.mat(mul(S.trim, 1.1), 'stone'); K.tube(archPts(3.2, 4.3, 1.6, 10).slice(1).concat([[-1.6, 0]]).map(([a, b]) => [a, b, 0.15]), 0.2, 6);
    K.mat(IRON, 'plain', TFX.gloss); K.box(0, 2.0, 0.14, 0.06, 4.0, 0.05, { b: 0 });
    for (const y of [0.8, 2.4]) K.box(0, y, 0.14, 2.9, 0.12, 0.05, { b: 0 });
    K.mat(GOLD, 'plain', TFX.gloss); for (const s of [-1, 1]) K.torus(s * 0.3, 1.5, 0.2, 0.14, 0.03, 10, 4);
    K.mat(0xffc890, 'plain', TFX.soft); K.extrude(up(archPts(2.2, 1.0, 1.0, 8), 0, 2.9), 0.12, 0.14, { b: 0, back: false });
    C.halo(0, 3.3, 0.5, 2.5, 0xffb080, 0.25);
    return;
  }
  const y = kind === 'up' ? 2.6 : -2.6;
  if (kind === 'down') { K.mat(mul(S.wall, 0.6), 'masonry'); K.face([[-w / 2, -4, 0], [w / 2, -4, 0], [w / 2, 0.55, 0], [-w / 2, 0.55, 0]], [0, 0, 1]); }
  K.mat(col, 'plain', TFX.soft); K.extrude(up(archPts(2.4, 3.0, 1.2, 8), 0, y), 0, 0.05, { b: 0, back: false, k: 0.55 });
  K.mat(S.trim, 'stone'); K.tube(up(archPts(2.6, 3.1, 1.3, 8), 0, y).slice(1).concat([[-1.3, y]]).map(([a, b]) => [a, b, 0.1]), 0.16, 6);
  C.halo(0, y + 1.5, 0.6, 3, col, 0.35);
}

/** Builds the flights planned by planExits. */
export function buildExits(C) {
  for (const { B, kind, hw, depth, lead, ry, o } of C.exitList || []) {
    const st = o.stone || 0x9a94ac, col = o.col || 0xa890ff;
    C.at(B.x, 0, B.z, ry, (K) => {
      if (kind === 'door') {
        C.light(0, 2, 1.5, 0xffb080, 1.4, 7);
        K.mat(0x5a3a60, 'cloth'); K.box(0, 0.015, B.d, 2.8, 0.03, 1.6, { b: 0 });
        K.mat(GOLD, 'cloth'); for (const s of [-1, 1]) K.box(0, 0.035, B.d + s * 0.65, 2.6, 0.01, 0.08, { b: 0 });
        return;
      }
      const n = 12, run = (lead + depth - 1.2) / n, rise = 2.6 / n, dir = kind === 'up' ? 1 : -1;
      for (let i = 0; i <= n; i++) {
        const z1 = lead - i * run, len = i === n ? 1.2 : run, top = dir > 0 ? (i + 1) * rise * (i === n ? n / (n + 1) : 1) : -(i + 1) * rise * (i === n ? n / (n + 1) : 1);
        const zc = z1 - len / 2, k = dir > 0 ? 1 - i * 0.02 : Math.max(0.25, 1.1 - i * 0.075);
        K.mat(mul(st, k), 'stone');
        const bot = dir > 0 ? 0 : top - 0.6;
        K.box(0, (top + bot) / 2, zc, hw * 2, top - bot, len, { b: 0.025, skip: 'y' });
        if (dir < 0 && i < n) { K.mat(col, 'plain', TFX.soft); K.k = Math.max(0.15, 0.7 - i * 0.06); K.face([[-hw + 0.3, top + 0.01, z1 - len], [hw - 0.3, top + 0.01, z1 - len], [hw - 0.3, top + 0.01, z1 - len + 0.06], [-hw + 0.3, top + 0.01, z1 - len + 0.06]], [0, 1, 0]); K.k = 1; }
        if (o.carpet) { K.mat(mul(o.carpet, k), 'cloth'); K.box(0, top + 0.012, zc, 1.8, 0.025, len, { b: 0 }); if (dir > 0) K.box(0, top - rise / 2, z1 + 0.012, 1.8, rise, 0.025, { b: 0 }); else K.box(0, top + rise / 2, z1 - 0.012, 1.8, rise, 0.025, { b: 0 }); }
      }
      // glowing chevrons on the approach
      K.mat(col, 'plain', TFX.rune);
      for (let i = 0; i < 3; i++) {
        const z = lead + 0.5 + i * 0.5, s = -1; K.phase = -i * 0.2;
        for (const m of [-1, 1]) K.face([[0, 0.02, z + s * 0.22], [m * 0.5, 0.02, z - s * 0.08], [m * 0.5, 0.02, z - s * 0.2], [0, 0.02, z + s * 0.1]], [0, 1, 0], 0.6);
      }
      K.phase = 0;
      if (dir < 0) { K.mat(mul(st, 0.6), 'stone'); K.face([[-hw, -1, lead], [hw, -1, lead], [hw, 0, lead], [-hw, 0, lead]], [0, 0, -1]); }
      for (const s of [-1, 1]) {
        const x = s * (hw + 0.15);
        if (dir < 0) { K.mat(mul(st, 0.6), 'masonry'); K.face([[s * hw, -4, lead], [s * hw, -4, -depth], [s * hw, 0, -depth], [s * hw, 0, lead]], [-s, 0, 0], [0.3, 0.3, 1, 1]); }
        // balustrade beside the lead-in
        K.mat(mul(st, 0.9), 'stone'); K.box(x, 0.4, lead / 2, 0.35, 0.8, lead, { ao: 0.3, b: 0.04 });
        K.mat(st, 'stone'); K.box(x, 0.85, lead / 2, 0.45, 0.12, lead + 0.05, { b: 0.03 });
        K.box(x, 0.65, lead, 0.55, 1.3, 0.55, { ao: 0.3, b: 0.05 });
        K.box(x, 1.35, lead, 0.68, 0.14, 0.68, { b: 0.04 });
        K.mat(col, 'plain', TFX.glow); K.ball(x, 1.62, lead, 0.2, 0.22, 0.2, seg(10, 6), 6);
        C.halo(x, 1.62, lead, 1.4, col, 0.4);
        if (dir > 0) { K.mat(mul(st, 0.85), 'stone'); K.beam([s * (hw - 0.12), 0.5, lead], [s * (hw - 0.12), 3.1, -depth + 1.2], 0.24, 0.3, { b: 0.03 }); }
      }
      C.light(0, dir > 0 ? 3.5 : 0.8, -depth + 1.5, col, 2.2, 7);
      C.light(0, 1.5, lead + 1, col, 0.9, 5);
      C.motes(0, 1.5 + dir, -1.5, 1.4, 1, 2, 14, col, { rise: 2 });
    });
  }
}
