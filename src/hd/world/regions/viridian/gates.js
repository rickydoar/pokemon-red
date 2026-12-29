import { FX, mul, chamferRect, archPts, circlePts, curve, sag } from '../../../town/kit.js';
import { PAL, lantern, coneRoof, gableRoof, gableFill, archWindow, roundWindow, stoneWall, stone } from '../../../town/parts.js';
import { flag, barrel, crate } from '../../../town/props.js';
import { TAU, HP, COL } from './util.js';

const L = { stone: 0xd6cbb8, warm: 0xc2b49e, dark: 0x8e8690, roof: 0x3c4a9a, roof2: 0x5468b8, roofD: 0x2c346e, red: 0xb8323a, gold: 0xeab648, door: 0x5a3a4a, iron: 0x34364a };

/** Hanging heraldic banner with a gold border and emblem. */
function banner(W, w, h, col, trim = L.gold, amp = 0.25) {
  const ph = W.R(); W.phase = ph;
  const sway = (x, y) => Math.pow(Math.max(0, -y / h), 1.3) * amp;
  const at = (u, v, o = 0) => { const notch = v > 0.8 ? ((v - 0.8) / 0.2) * 0.14 * (1 - Math.abs(u * 2 - 1)) : 0; return [(u - 0.5) * w, -(v - notch) * h, Math.sin(u * 7 + ph * 6) * 0.03 + o]; };
  W.mat(col, 'cloth', FX.cloth); W.swayFn = sway;
  const n = () => [0, 0.3, 1];
  W.grid(6, 10, (u, v) => at(u, v), { n, su: w, sv: h });
  W.mat(trim, 'cloth', FX.cloth);
  for (const o of [0.025, -0.025]) {
    for (const u0 of [0.06, 0.86]) W.grid(1, 10, (u, v) => at(u0 + u * 0.08, v, o), { n });
    W.grid(6, 1, (u, v) => at(u, 0.06 + v * 0.03, o * 1.2), { n });
    // emblem: ring and diamond
    const cy = 0.36, asp = w / h;
    W.grid(16, 1, (u, v) => { const a = u * TAU, r = 0.2 + v * 0.07; return at(0.5 + Math.cos(a) * r, cy + Math.sin(a) * r * asp, o * 1.2); }, { n });
    W.grid(1, 1, (u, v) => { const dx = (u - v) * 0.11, dy = (u + v - 1) * 0.14; return at(0.5 + dx, cy + dy * asp, o * 1.2); }, { n });
  }
  W.swayFn = null;
}

function brazier(K, s = 1) {
  K.push(0, 0, 0, 0, 0, 0, s);
  K.mat(L.dark, 'stone'); K.lathe(0, -0.3, 0, [[0.6, 0, 0.7], [0.6, 0.55], [0.42, 0.7], [0.32, 1.3], [0.45, 1.45]], 8, { a0: 0.39 });
  K.mat(L.iron, 'plain', FX.gloss); K.lathe(0, 1.1, 0, [[0.2, 0], [0.55, 0.2], [0.72, 0.5], [0.78, 0.55], [0.66, 0.55], [0.5, 0.4, 0.5]], 12);
  K.mat(L.gold, 'plain', FX.gloss); K.lathe(0, 1.5, 0, [[0.68, 0], [0.73, 0.08]], 12);
  K.mat(0xff6a20, 'plain', FX.glow); K.ball(0, 1.55, 0, 0.55, 0.15, 0.55, 8, 4);
  K.pop();
  return 1.6 * s;
}

/** Crest: a Poké Ball medallion framed by wings, facing +Z. */
function crest(K, r) {
  const half = (a0) => Array.from({ length: 13 }, (_, i) => { const a = a0 + (i / 12) * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r]; });
  K.mat(L.gold, 'plain', FX.gloss); K.extrude(circlePts(r * 1.25, 28), 0, 0.2, { b: 0.06, back: false });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const len = r * (2.3 - i * 0.38), y = r * (0.55 - i * 0.42);
    K.col(mul(L.gold, 1 - i * 0.07));
    K.extrude([[s * r, y - r * 0.2], [s * (r + len * 0.8), y + r * 0.1 + r * 0.3], [s * (r + len), y + r * 0.75 - i * 0.05 * r], [s * r, y + r * 0.25]], 0, 0.14, { b: 0.03, back: false });
  }
  K.mat(L.iron, 'plain', FX.gloss); K.extrude(circlePts(r * 1.06, 24), 0.15, 0.3, { b: 0.02, back: false });
  K.col(0xd8403a); K.extrude(half(0).map(([x, y]) => [x, y + r * 0.1]), 0.25, 0.38, { b: 0.03, back: false });
  K.col(0xf6efe2); K.extrude(half(Math.PI).map(([x, y]) => [x, y - r * 0.1]), 0.25, 0.38, { b: 0.03, back: false });
  K.col(L.iron); K.extrude(circlePts(r * 0.38, 16), 0.3, 0.44, { b: 0.02, back: false });
  K.col(0xffffff); K.extrude(circlePts(r * 0.24, 14), 0.4, 0.5, { b: 0.03, back: false });
}

function column(K, x, y, z, r, h) {
  K.mat(L.warm, 'stone'); K.box(x, y + r * 0.5, z, r * 2.8, r, r * 2.8, { b: 0.06 });
  K.mat(L.stone, 'stone');
  K.lathe(x, y + r, z, [[r * 1.3, 0], [r * 1.25, r * 0.4], [r * 1.05, r * 0.6, 0.85], [r, h * 0.5], [r * 0.88, h - r * 2.6, 0.9], [r * 1.15, h - r * 2.2], [r * 1.4, h - r * 1.7]], 14);
  K.mat(L.gold, 'plain', FX.gloss); K.lathe(x, y + h - r * 1.75, z, [[r * 0.9, 0], [r * 1.02, r * 0.15], [r * 0.9, r * 0.3]], 14);
  K.mat(L.warm, 'stone'); K.box(x, y + h - r * 0.35, z, r * 3, r * 0.7, r * 3, { b: 0.06 });
}

function merlons(K, x0, x1, y, z, w = 1.1, h = 1.1, d = 0.8) {
  const n = Math.max(1, Math.round((x1 - x0) / (w * 1.8)));
  for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) * (x1 - x0)) / n; K.mat(K.vary(L.stone, 0.04), 'stone'); K.box(x, y + h / 2, z, w, h, d, { b: 0.08, skip: 'y' }); }
}

/** Alternating corner blocks up a vertical edge. */
function quoins(K, x, z, y0, y1, sx, sz) {
  for (let i = 0, y = y0; y < y1 - 0.3; i++, y += 0.9) {
    const a = i % 2 ? 1.5 : 0.9, b = i % 2 ? 0.9 : 1.5;
    K.mat(K.vary(0xe4dac6, 0.05), 'stone'); K.box(x - sx * (a / 2 - 0.1), y + 0.42, z - sz * (b / 2 - 0.1), a, 0.8, b, { b: 0.07 });
  }
}
/** Scattered raised blocks that break up a flat masonry face in the XY plane. */
function relief(K, x0, x1, y0, y1, z, n) {
  for (let i = 0; i < n; i++) {
    const w = K.rnd(1.0, 1.8), h = 0.6, x = K.rnd(x0 + w / 2, x1 - w / 2), y = y0 + Math.floor(K.rnd(0, (y1 - y0) / h)) * h + h / 2;
    stone(K, x, y, w, h - 0.05, 0.08, K.pick([0xd8ccb6, 0xc8bba4, 0xe2d8c4]), z);
  }
}

function flagPole(C, x, y, z, h, col, ry) {
  const { K, W } = C;
  K.mat(L.iron, 'plain', FX.gloss); K.rod([x, y, z], [x, y + h, z], 0.1, 0.07, 6);
  K.mat(L.gold, 'plain', FX.gloss); K.ball(x, y + h + 0.15, z, 0.25, 0.25, 0.25, 8, 6);
  W.push(x, y + h - 0.9, z, ry); flag(W, 3.6, 1.6, col, { pennant: true, amp: 0.7 }); W.pop();
}

export function buildLeagueGate(V) {
  const { G, F, site } = V, g = G.LEAGUE_GATE, y0 = F.height(g.x, g.z), c = Math.cos(g.ry), s = Math.sin(g.ry);
  const wx = (a, b) => g.x + a * c + b * s, wz = (a, b) => g.z - a * s + b * c;
  const windRy = -0.64 - g.ry;

  // forecourt: a round paved court that opens toward the road
  const fx = wx(0, 8.5), fz = wz(0, 8.5);
  V.spurDisc(fx, fz, 7.6);
  V.spurLine([wx(0, 1), wz(0, 1)], [fx, fz], 6.5);
  V.pave.patch(fx, fz, 7.2, { ry: g.ry, inlay: 1 });

  site.chunk(g.x, y0, g.z, g.ry, (C) => {
    const { K, W } = C;
    const base = 1.0; // height of the terrace
    // ---- terrace and stairs ----
    K.mat(L.dark, 'masonry'); K.box(0, base / 2 - 2, -5, 34, base + 4, 14, { b: 0.1, ao: 0.3 });
    K.mat(L.warm, 'stone'); K.box(0, base - 0.08, -5, 34.3, 0.2, 14.3, { b: 0.05 });
    for (let i = 0; i < 5; i++) { const h = base - (i + 1) * 0.18; K.mat(K.vary(L.stone, 0.03), 'stone'); K.box(0, h / 2 - 0.2, 2.25 + i * 0.5, 11, h + 0.4, 0.55, { b: 0.04, ao: 0.2, skip: 'y' }); }
    K.mat(L.red, 'cloth');
    K.box(0, base + 0.03, 0.8, 3.2, 0.03, 2.7, { b: 0 });
    for (let i = 0; i < 5; i++) { const h = base - (i + 1) * 0.18; K.box(0, h + 0.01, 2.27 + i * 0.5, 3.2, 0.03, 0.55, { b: 0 }); K.box(0, h + 0.09, 2.02 + i * 0.5 + 0.02, 3.2, 0.2, 0.04, { b: 0 }); }
    for (const sd of [-1, 1]) {
      K.mat(L.warm, 'masonry'); K.box(sd * 6.1, 0.5, 3.3, 1.3, 2.0, 2.8, { b: 0.08, ao: 0.3 });
      K.mat(L.stone, 'stone'); K.box(sd * 6.1, 1.55, 3.3, 1.5, 0.2, 3.0, { b: 0.05 });
      K.push(sd * 6.1, 1.65, 3.9); const fy = brazier(K, 0.9); K.pop();
      const p = K.world(sd * 6.1, 1.65 + fy, 3.9); V.fire(p.x, p.y, p.z, 1.3);
    }
    C.rect(0, -3.6, 17, 6.2); C.rect(0, 3.3, 6.8, 1.3);

    // ---- central block ----
    const dw = 8, dh = 11, bw = 9, bh = 17, fz = 0; // door width/height, half width, height, front face
    K.mat(L.stone, 'masonry'); K.us *= 0.6;
    for (const sd of [-1, 1]) K.box(sd * (dw / 2 + (bw - dw / 2) / 2), base + bh / 2, -5, bw - dw / 2, bh, 10, { b: 0.1, ao: 0.2 });
    K.box(0, base + bh / 2, -6, dw + 0.2, bh, 8, { b: 0 });
    // spandrel over the arch
    const sy = base + dh - dw / 2;
    for (const sd of [-1, 1]) {
      const pts = [[0, base + bh], [sd * (dw / 2 + 0.05), base + bh]];
      for (let i = 0; i <= 10; i++) { const a = (i / 10) * HP; pts.push([sd * Math.cos(a) * (dw / 2), sy + Math.sin(a) * (dw / 2)]); }
      K.extrude(pts, -2.2, fz, { b: 0, ks: 0.7 });
    }
    for (const sd of [-1, 1]) { relief(K, sd < 0 ? -bw : 5.6, sd < 0 ? -5.6 : bw, base, base + 12, fz, 10); relief(K, sd < 0 ? -bw : 1.5, sd < 0 ? -1.5 : bw, base + 10.5, base + 12.5, fz, 5); }
    // archivolts
    for (let k = 0; k < 3; k++) {
      const rr = dw / 2 + 0.25 + k * 0.55, z = -1.4 + k * 0.8;
      const path = [[rr, base, z]]; for (let i = 0; i <= 16; i++) { const a = (i / 16) * Math.PI; path.push([Math.cos(a) * rr, sy + Math.sin(a) * rr, z]); } path.push([-rr, base, z]);
      K.mat(k === 1 ? L.gold : k === 2 ? 0xe8e0d0 : L.warm, k === 1 ? 'plain' : 'stone', k === 1 ? FX.gloss : 0);
      K.sweep(path, chamferRect(k === 1 ? 0.3 : 0.6, 0.7, 0.1), { up: [0, 0, 1] });
    }
    for (let i = 0; i < 15; i++) {
      if (i === 7) continue;
      const a = ((i + 0.5) / 15) * Math.PI, rr = dw / 2 + 1.45;
      K.mat(K.vary(0xe6dcc8, 0.06), 'stone'); K.rbox(Math.cos(a) * rr, sy + Math.sin(a) * rr, 0.3, 1.0, 1.05, 0.9, 0, 0, a, { b: 0.08 });
    }
    K.mat(L.gold, 'plain', FX.gloss); K.extrude([[-0.5, base + dh - 0.2], [0.5, base + dh - 0.2], [0.8, base + dh + 1.9], [-0.8, base + dh + 1.9]], 0, 0.8, { b: 0.08 });

    // ---- the closed doors ----
    const dz = -1.9;
    K.mat(L.door, 'boards'); K.extrude(archPts(dw, dh, dw / 2, 16).map(([a, b]) => [a, b + base]), dz - 0.2, dz + 0.1, { b: 0, back: false, swap: true });
    for (const sd of [-1, 1]) {
      for (const [py, ph] of [[1.0, 2.6], [4.4, 2.6]]) {
        K.mat(mul(L.door, 0.75), 'wood'); K.box(sd * 2.0, base + py + ph / 2, dz + 0.12, 2.8, ph, 0.08, { b: 0.03 });
        K.mat(L.gold, 'plain', FX.gloss);
        for (const q of [-1, 1]) { K.box(sd * 2.0, base + py + ph / 2 + (q * ph) / 2, dz + 0.18, 2.9, 0.12, 0.1, { b: 0.02 }); K.box(sd * 2.0 + q * 1.4, base + py + ph / 2, dz + 0.18, 0.12, ph, 0.1, { b: 0.02 }); }
        K.rbox(sd * 2.0, base + py + ph / 2, dz + 0.2, 0.9, 0.9, 0.1, 0, 0, 0.785, { b: 0.03 });
      }
      K.mat(L.gold, 'plain', FX.gloss); K.torus(sd * 0.7, base + 3.6, dz + 0.35, 0.4, 0.08, 14, 6); K.ball(sd * 0.7, base + 4.0, dz + 0.25, 0.2, 0.2, 0.15, 8, 5);
    }
    K.mat(L.iron, 'plain', FX.gloss); K.box(0, base + dh / 2, dz + 0.15, 0.16, dh, 0.12, { b: 0.02 });
    // locking bar and chains
    K.box(0, base + 2.6, dz + 0.45, dw - 0.6, 0.5, 0.3, { b: 0.06 });
    for (const x of [-3, -1.2, 1.2, 3]) { K.mat(L.gold, 'plain', FX.gloss); K.box(x, base + 2.6, dz + 0.45, 0.3, 0.75, 0.45, { b: 0.04 }); }
    K.mat(L.gold, 'plain', FX.gloss); K.box(0, base + 1.9, dz + 0.7, 1.1, 1.0, 0.4, { b: 0.12 }); K.torus(0, base + 2.4, dz + 0.7, 0.36, 0.1, 10, 6, Math.PI);
    K.mat(L.iron); K.box(0, base + 1.85, dz + 0.91, 0.14, 0.35, 0.03, { b: 0 });
    K.push(0, base + 8.6, dz + 0.1); crest(K, 1.15); K.pop();

    // ---- facade columns, sign and entablature ----
    for (const sd of [-1, 1]) {
      for (const x of [6.3, 8.3]) column(K, sd * x, base, 0.9, 0.55, 12.6);
      K.mat(L.iron, 'plain', FX.gloss); K.rod([sd * 7.3 - 1.5, base + 12.0, 2.0], [sd * 7.3 + 1.5, base + 12.0, 2.0], 0.08, 0.08, 6, { bottom: true });
      for (const q of [-1.2, 1.2]) K.rod([sd * 7.3 + q, base + 12.0, 1.4], [sd * 7.3 + q, base + 12.0, 2.0], 0.06, 0.06, 4);
      W.push(sd * 7.3, base + 12.0, 2.05); banner(W, 2.6, 8.5, L.red, L.gold, 0.18); W.pop();
    }
    K.mat(L.warm, 'stone'); K.box(0, base + 13.3, -4.2, bw * 2 + 0.8, 1.4, 12.2, { b: 0.1 });
    K.mat(L.gold, 'plain', FX.gloss); K.box(0, base + 14.1, -4.2, bw * 2 + 1.0, 0.25, 12.4, { b: 0.05 });
    K.mat(0xe8e0d0, 'stone'); K.box(0, base + 14.5, -4.2, bw * 2 + 1.6, 0.6, 13, { b: 0.12 });
    K.mat(L.warm, 'stone'); for (let i = -14; i <= 14; i++) K.box(i * 0.66, base + 14.05 - 0.2, 2.05, 0.32, 0.3, 0.3, { b: 0 });
    // name plaque
    K.mat(L.gold, 'plain', FX.gloss); K.box(0, base + 13.3, 1.95, 12.6, 2.3, 0.3, { b: 0.1 });
    C.label('POKÉMON LEAGUE', 0, base + 13.3, 2.12, 12.1, 1.9, { bg: '#2c346e', fg: '#ffd878', edge: '#eab648', shadow: 'rgba(10,10,40,0.8)' }, 200);
    // eight badge sockets above
    const gems = [0x9a9a9a, 0x4aa8f0, 0xf0a030, 0xe86aa0, 0xf08ab0, 0xf0d040, 0xe04030, 0x50b060];
    gems.forEach((gm, i) => {
      const x = (i - 3.5) * 1.9;
      K.push(x, base + 15.9, 0.02);
      K.mat(L.gold, 'plain', FX.gloss); K.extrude(circlePts(0.72, 8), 0, 0.2, { b: 0.05, back: false });
      K.col(gm); K.extrude(circlePts(0.5, i % 2 ? 6 : 8), 0.15, 0.36, { b: 0.1, back: false });
      K.pop();
    });
    K.mat(0xe8e0d0, 'stone'); K.box(0, base + bh, -5, bw * 2 + 1.2, 0.7, 11.2, { b: 0.12 });

    // ---- upper hall ----
    const uy = base + bh + 0.3;
    K.mat(L.stone, 'masonry'); K.us *= 0.6; K.box(0, uy + 3, -5, 13, 6, 8, { b: 0.1, ao: 0.15 });
    for (const sd of [-1, 1]) quoins(K, sd * 6.5, -1, uy, uy + 6, sd, 1);
    merlons(K, -bw, -6.8, uy, -0.2, 0.9, 0.9, 0.7); merlons(K, 6.8, bw, uy, -0.2, 0.9, 0.9, 0.7);
    K.push(0, 0, -1);
    for (const x of [-4.2, 4.2]) archWindow(K, x, uy + 1.2, 1.6, 3.4, { trim: L.warm, lit: true, key: L.gold });
    K.pop();
    K.push(0, uy + 3.0, -1); crest(K, 1.3); K.pop();
    K.mat(0xe8e0d0, 'stone'); K.box(0, uy + 6.2, -5, 14, 0.6, 9, { b: 0.1 });
    K.push(0, 0, -5, HP);
    const roof = { col: L.roof, alt: L.roof2, ridge: L.gold, trim: L.gold, barge: 0xe8e0d0, under: L.roofD, tw: 0.9, step: 0.7, th: 0.12, lite: true, rafters: false, rr: 0.3 };
    const R1 = gableRoof(K, { ...roof, hl: 4.2, hd: 6.7, y: uy + 6.5, rise: 5.5, over: 0.8, gover: 0.8, thick: 0.4, flare: 0.35, sagY: 0 });
    K.pop();
    for (const [z, r] of [[-0.8, 0], [-9.2, Math.PI]]) { K.push(0, 0, z, r); K.mat(L.warm, 'stone'); gableFill(K, R1, 6.5, uy + 6.5, 4); K.pop(); }
    K.push(0, 0, -0.8); roundWindow(K, 0, uy + 8.4, 1.1, { trim: L.gold, lit: true, spokes: true }); K.pop();
    // dome behind
    K.mat(L.stone, 'masonry'); K.cyl(0, uy + 4, -14, 6.5, 6.5, 9, 20);
    K.mat(L.stone, 'masonry'); K.box(0, uy / 2 + 2, -14, 16, uy + 4, 10, { b: 0.1 });
    K.mat(L.gold, 'plain', FX.gloss); K.cyl(0, uy + 13, -14, 7, 7, 0.6, 20);
    K.mat(L.roof, 'clay'); K.lathe(0, uy + 13.5, -14, Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * HP; return [Math.cos(a) * 6.6, Math.sin(a) * 7.5, 0.85 + i * 0.03]; }), 20);
    K.mat(L.gold, 'plain', FX.gloss);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; K.tube(Array.from({ length: 7 }, (_, k) => { const e = (k / 6) * HP * 0.95; return [Math.cos(a) * Math.cos(e) * 6.7, uy + 13.5 + Math.sin(e) * 7.6, -14 + Math.sin(a) * Math.cos(e) * 6.7]; }), 0.14, 4); }
    K.lathe(0, uy + 20.5, -14, [[1.2, 0], [1.0, 2], [1.3, 2.2], [0.3, 4], [0, 7]], 10);

    // ---- twin towers ----
    for (const sd of [-1, 1]) {
      const tx = sd * 12.5, tz = -3.5, tr = 4.2, th = 24;
      const TS = 28;
      K.mat(L.dark, 'masonry'); K.us *= 0.6; K.lathe(tx, -3, tz, [[tr + 0.9, 0, 0.6], [tr + 0.75, 4, 0.8], [tr + 0.3, 7, 1]], TS);
      K.mat(L.stone, 'masonry'); K.us *= 0.6; K.lathe(tx, 4, tz, [[tr + 0.1, 0, 0.82], [tr + 0.05, 8, 0.95], [tr, th - 6, 1.0], [tr + 0.6, th - 5, 0.85], [tr + 0.7, th - 4]], TS);
      K.mat(L.warm, 'stone'); for (const y of [4, 12, 18.5]) K.lathe(tx, y - 0.15, tz, [[tr - 0.1, 0, 0.7], [tr + 0.3, 0.2], [tr + 0.3, 0.65, 1.05], [tr - 0.1, 0.8]], TS);
      K.mat(L.gold, 'plain', FX.gloss); K.lathe(tx, th - 0.1, tz, [[tr + 0.6, 0], [tr + 0.85, 0.08], [tr + 0.85, 0.35], [tr + 0.5, 0.4]], TS);
      for (let i = 0; i < 26; i++) {
        const a = K.rnd(-1.6, 1.6), y = K.rnd(5, 21); if (Math.abs(a) < 0.5 && y < 17.5) continue;
        K.push(tx + Math.sin(a) * (tr + 0.02), 0, tz + Math.cos(a) * (tr + 0.02), a); stone(K, 0, y, K.rnd(0.9, 1.4), 0.55, 0.1, K.pick([0xd8ccb6, 0xc8bba4, 0xe2d8c4])); K.pop();
      }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; K.mat(L.warm, 'stone'); K.rbox(tx + Math.cos(a) * (tr + 0.15), th - 2.2, tz + Math.sin(a) * (tr + 0.15), 0.6, 1.0, 0.6, 0, -a, 0, { b: 0.06 }); }
      for (const [a, y] of [[0, 13.6], [sd * 1.2, 13.6], [sd * 0.6, 19.6], [-sd * 0.5, 19.6]]) {
        K.push(tx + Math.sin(a) * (tr - 0.02), 0, tz + Math.cos(a) * (tr - 0.02), a);
        archWindow(K, 0, y, 1.3, y > 19 ? 1.9 : 3.4, { trim: L.warm, lit: true, key: L.gold, bars: 1 }); K.pop();
      }
      K.mat(L.iron, 'plain', FX.gloss); K.rod([tx - 1.6, 11.6, tz + tr + 0.5], [tx + 1.6, 11.6, tz + tr + 0.5], 0.08, 0.08, 6, { bottom: true });
      for (const q of [-1.3, 1.3]) K.rod([tx + q, 11.6, tz + tr - 0.4], [tx + q, 11.6, tz + tr + 0.5], 0.06, 0.06, 4);
      W.push(tx, 11.6, tz + tr + 0.55); banner(W, 2.8, 7, L.roof, L.gold, 0.2); W.pop();
      coneRoof(K, tx, th + 0.3, tz, tr + 1.3, 12, { seg: 20, col: L.roof, alt: L.roof2, flare: 0.6, tw: 1.0, step: 0.8, th: 0.12, lite: true, under: L.roofD });
      flagPole(C, tx, th + 12.5, tz, 4.5, L.red, windRy);
      // lucarne on the tower roof
      K.push(tx, th + 1.4, tz + tr + 0.1);
      K.mat(L.stone, 'stone'); K.box(0, 1.2, -0.8, 2.0, 2.6, 2.4, { b: 0.06 });
      archWindow(K, 0, 0.5, 0.9, 1.5, { trim: L.warm, lit: true, key: L.gold, bars: 1 });
      K.mat(L.roof, 'clay'); K.extrude([[-1.3, 2.4], [1.3, 2.4], [0, 4.4]], -2.4, 0.7, { b: 0.05 });
      K.mat(L.gold, 'plain', FX.gloss); K.lathe(0, 4.3, 0.5, [[0.12, 0], [0.18, 0.2], [0, 0.9]], 6);
      K.pop();

      // ---- curtain wall running into the hills ----
      let prev = [sd * 15, -4];
      for (let i = 1; i <= 5; i++) {
        const nx = sd * (15 + i * 6), nz = -4 + i * i * 0.35, mx = (prev[0] + nx) / 2, mz = (prev[1] + nz) / 2;
        const len = Math.hypot(nx - prev[0], nz - prev[1]), a = Math.atan2(-(nz - prev[1]), nx - prev[0]);
        const gy = C.gy(mx, mz), top = Math.max(10 - i * 0.6, gy + 6);
        K.push(mx, 0, mz, a);
        K.mat(L.warm, 'masonry'); K.us *= 0.6; K.box(0, (top + gy - 4) / 2, 0, len + 0.4, top - gy + 4, 3, { b: 0.08, ao: 0.35 });
        K.mat(0xe0d8c8, 'stone'); K.box(0, top, 0, len + 0.5, 0.5, 3.6, { b: 0.08 });
        for (const q of [-1, 1]) merlons(K, -len / 2, len / 2, top + 0.2, q * 1.4, 1.1, 1.0, 0.6);
        K.push(0, 0, 0, sd > 0 ? 0 : Math.PI);
        relief(K, -len / 2, len / 2, gy + 0.5, top - 1, 1.5, 7);
        K.mat(L.dark, 'masonry'); K.box(0, gy - 0.5, 1.6, len + 0.4, 3.4, 0.5, { b: 0.1, ao: 0.4 });
        if (i % 2) { K.mat(L.iron); K.rod([0.9, top - 0.6, 2.5], [2.7, top - 0.6, 2.5], 0.06, 0.06, 4, { bottom: true }); W.push(mx, 0, mz, a + (sd > 0 ? 0 : Math.PI)); W.push(1.8, top - 0.6, 2.5); banner(W, 1.5, 4.2, i === 1 ? L.red : L.roof, L.gold, 0.15); W.pop(); W.pop(); }
        K.pop();
        K.mat(L.dark, 'masonry'); K.box(0, (top * 0.7 + gy - 3) / 2, 1.8, 1.3, top * 0.7 - gy + 3, 1.0, { b: 0.08, ao: 0.3 }); K.box(0, (top * 0.7 + gy - 3) / 2, -1.8, 1.3, top * 0.7 - gy + 3, 1.0, { b: 0.08, ao: 0.3 });
        K.pop();
        V.take(wx(mx, mz), wz(mx, mz), 4.5);
        prev = [nx, nz];
        if (i === 5) {
          const by = C.gy(nx, nz);
          K.mat(L.stone, 'masonry'); K.us *= 0.6; K.cyl(nx, by - 4, nz, 3.2, 2.9, top - by + 8, 20, { k0: 0.7 });
          K.mat(L.warm, 'stone'); K.cyl(nx, top + 3.6, nz, 3.4, 3.4, 0.6, 20);
          coneRoof(K, nx, top + 4.3, nz, 3.9, 6.5, { seg: 16, col: L.roof, alt: L.roof2, flare: 0.5, tw: 1.0, step: 0.8, lite: true, under: L.roofD });
        }
      }
    }
  }, 600);
  for (const [a, b, r] of [[0, -5, 12], [12, -4, 8], [-12, -4, 8], [0, -14, 12]]) V.take(wx(a, b), wz(a, b), r);
  V.shadeGround(wx(0, -3), wz(0, -3), 14, 0.6);

  // ---- ceremonial approach ----
  site.chunk(g.x, y0, g.z, g.ry, (C) => {
    for (const [b, off] of [[9, 9.3], [18.5, 6.2]]) for (const sd of [-1, 1]) {
      const a = sd * off, X = wx(a, b), Z = wz(a, b);
      if (!V.ok(X, Z, 0.8, true)) { V.skipped.push(['obelisk', X, Z]); continue; }
      C.put(a, b, 0, (q) => {
        const K = q.K;
        K.mat(L.dark, 'stone'); K.box(0, 0.15, 0, 1.4, 0.9, 1.4, { b: 0.08, ao: 0.3 });
        K.mat(L.warm, 'stone'); K.box(0, 0.7, 0, 1.15, 0.25, 1.15, { b: 0.05 });
        K.mat(L.stone, 'stone'); K.lathe(0, 0.8, 0, [[0.6, 0, 0.85], [0.42, 4.6], [0.56, 4.75], [0.56, 5.0], [0, 5.0]], 4, { a0: Math.PI / 4, crease: 0.3 });
        K.mat(L.gold, 'plain', FX.gloss); K.lathe(0, 5.8, 0, [[0.42, 0], [0.2, 0.3], [0.28, 0.5], [0, 1.1]], 8);
        K.lathe(0, 1.3, 0, [[0.62, 0], [0.6, 0.18]], 4, { a0: Math.PI / 4 });
        K.mat(L.iron, 'plain', FX.gloss); K.rod([0, 5.2, 0], [-sd * 1.6, 5.2, 0], 0.05, 0.05, 5);
        q.W.push(-sd * 1.0, 5.18, 0); banner(q.W, 1.05, 2.9, b < 10 ? L.red : L.roof, L.gold, 0.3); q.W.pop();
        q.rect(0, 0, 0.7, 0.7); q.mow(0, 0, 0.7, 0.7);
      });
      V.take(X, Z, 1.4);
      // clipped cypresses flanking the approach
      for (const [da, db, h] of [[2.4, -1.5, 6.5], [3.6, 1.8, 5]]) {
        const cx = wx(a + sd * da, b + db), cz = wz(a + sd * da, b + db);
        if (!V.ok(cx, cz, 0.7)) continue;
        V.fol.cypress(cx, V.h(cx, cz), cz, h, h * 0.14); V.take(cx, cz, 1.2);
        if (G.edgeDist(cx, cz) < 1) V.area.circ(cx, cz, 0.7);
      }
    }
  }, 250);
  V.take(wx(0, 6), wz(0, 6), 9);
}

// ---------------- Route 2 gate ----------------
export function buildRouteGate(V) {
  const { G, F, site, fol } = V, g = G.GATES.find((q) => q.text === 'ROUTE 2') || G.GATES[0];
  const y0 = F.height(g.x, g.z), c = Math.cos(g.ry), s = Math.sin(g.ry);
  const wx = (a, b) => g.x + a * c + b * s, wz = (a, b) => g.z - a * s + b * c;
  site.chunk(g.x, y0, g.z, g.ry, (C) => {
    const { K, W } = C, px = 4.6, pd = 1.5, H = 5.6, wood = 0x93603c, dark = 0x6e4630;
    for (const sd of [-1, 1]) {
      const x = sd * px;
      // long stone footing carrying a pair of posts
      K.mat(0x8a8074, 'stone'); K.box(x, 0.4, 0, 1.3, 1.6, pd * 2 + 1.3, { b: 0 });
      for (let i = 0; i < 4; i++) {
        const hw = i % 2 ? pd + 0.65 : 0.65, off = i % 2 ? 0.65 : pd + 0.65;
        K.push(x, 0, 0, i * HP); K.push(0, 0, off - 0.03);
        stoneWall(K, -hw, hw, -0.2, 1.2, { row: 0.35, cols: [0xc4b6a0, 0xb4a898, 0xcfbfa4], mortar: false, d: 0.1 });
        K.pop(); K.pop();
      }
      K.mat(0xdccfb8, 'stone'); K.box(x, 1.3, 0, 1.65, 0.24, pd * 2 + 1.65, { b: 0.06 });
      for (const q of [-1, 1]) {
        K.mat(wood, 'wood'); K.box(x, (1.4 + H) / 2, q * pd, 0.55, H - 1.4, 0.55, { b: 0.08, ao: 0.15 });
        K.mat(dark, 'wood'); for (const y of [1.6, 4.2]) K.box(x, y, q * pd, 0.66, 0.2, 0.66, { b: 0.04 });
        K.sweep(curve([[x, 3.9, q * pd], [x - sd * 0.4, 4.8, q * pd], [x - sd * 1.0, 5.35, q * pd], [x - sd * 1.7, 5.55, q * pd]], 8), chamferRect(0.28, 0.28, 0.05), { up: [0, 0, 1] });
        K.mat(PAL.iron, 'plain', FX.gloss); K.tube(curve([[x, 3.7, q * (pd + 0.25)], [x, 4.0, q * (pd + 0.6)], [x, 3.95, q * (pd + 0.95)], [x, 3.8, q * (pd + 1.0)]], 6), 0.035, 5);
        lantern(K, x, 3.5, q * (pd + 1.0), 1.5);
        const b0 = K.world(x + sd * 0.35, 1.4, q * (pd + 0.3)), b1 = K.world(x + sd * 0.3, 3.2, q * (pd - 0.2)), b2 = K.world(x + sd * 0.2, H, q * (pd + 0.3));
        fol.wrap([b0.toArray(), b1.toArray(), b2.toArray()], 0.3, { bloom: [0xfff4e0, 0xffd84a], nb: 0.12 });
      }
      K.mat(dark, 'wood'); K.beam([x, 1.8, -pd], [x, 5.2, pd], 0.2, 0.22); K.beam([x, 1.8, pd], [x, 5.2, -pd], 0.2, 0.22);
      K.mat(wood, 'wood'); K.box(x, H, 0, 0.5, 0.5, pd * 2 + 1.6, { b: 0.06 });
      C.rect(x, 0, 0.8, pd + 0.8, 0, 6);
      // open gate leaves swung back against the sides
      K.mat(0xb07a4c, 'wood');
      for (let i = 0; i < 6; i++) K.box(x - sd * 0.1, 2.5, -1.0 + i * 0.4, 0.08, 1.8, 0.3, { b: 0.02 });
    }
    for (const q of [-1, 1]) { K.mat(wood, 'wood'); K.box(0, H + 0.1, q * pd, px * 2 + 2.4, 0.6, 0.5, { b: 0.08 }); }
    K.mat(0xf3e2c0, 'plaster'); K.box(0, H + 0.75, 0, px * 2 + 0.6, 0.8, pd * 2 + 0.2, { b: 0.02 });
    K.mat(dark, 'wood'); for (let i = -4; i <= 4; i++) K.box(i * 1.2, H + 0.75, 0, 0.24, 0.85, pd * 2 + 0.35, { b: 0.03 });
    K.box(0, H + 1.25, 0, px * 2 + 1.4, 0.3, pd * 2 + 0.8);
    const roof = { col: 0x3d7f5c, alt: 0x5a9a64, trim: 0xc8553a, under: 0xb07a4c, barge: 0xfff0d8, arch: 0.07, tw: 0.55, step: 0.4, ridge: 0x2c6448 };
    const R = gableRoof(K, { ...roof, hl: px + 0.6, hd: pd + 0.3, y: H + 1.4, rise: 2.3, over: 1.0, gover: 1.0, thick: 0.24, flare: 0.45, sagY: 0.35 });
    for (const sd of [-1, 1]) { K.push(sd * (px + 0.5), 0, 0, sd * HP); K.mat(0xf3e2c0, 'plaster'); gableFill(K, R, pd + 0.3, H + 1.4, px + 0.5); K.mat(wood, 'wood'); K.box(0, H + 2.3, 0.05, 0.25, 1.9, 0.15); K.pop(); }
    // dormer facing the road
    K.push(0, 0, 0, HP);
    const D = gableRoof(K, { ...roof, hl: pd + 0.9, hd: 1.7, y: H + 1.7, rise: 1.9, over: 0.4, gover: 0.4, thick: 0.2, flare: 0.4, sagY: 0, rafters: false });
    K.pop();
    for (const f of [0, Math.PI]) {
      K.push(0, 0, 0, f); K.push(0, 0, pd + 0.85);
      K.mat(0xf3e2c0, 'plaster'); gableFill(K, D, 1.7, H + 1.7, pd + 0.85); K.box(0, H + 1.5, -0.6, 3.4, 0.5, 1.2, { b: 0 });
      K.mat(wood, 'wood'); K.box(0, H + 1.7, 0.05, 3.7, 0.26, 0.26);
      // leaf emblem
      K.mat(COL.green, 'plain', FX.gloss); K.extrude([[0, H + 1.95], [0.35, H + 2.3], [0.3, H + 2.75], [0, H + 3.15], [-0.3, H + 2.75], [-0.35, H + 2.3]], 0, 0.1, { b: 0.03 });
      K.pop(); K.pop();
    }
    // signs
    const sw = 4.2, sh = 1.05, sy = H - 0.95;
    for (const [q, text] of [[1, g.text], [-1, 'VIRIDIAN CITY']]) {
      K.push(0, 0, q * pd, q > 0 ? 0 : Math.PI);
      K.mat(dark, 'wood'); K.box(0, sy, 0, sw + 0.3, sh + 0.3, 0.2, { b: 0.06 });
      K.mat(PAL.iron, 'plain', FX.gloss); for (const sd of [-1, 1]) K.rod([sd * 1.5, sy + 0.5, 0], [sd * 1.5, H, 0], 0.04, 0.04, 5);
      C.label(text, 0, sy, 0.11, sw, sh, { bg: '#2f6a50', fg: '#fff3d6', edge: '#f0c060' });
      K.pop();
      // garland
      const gp = sag([-px + 0.3, H - 0.3, q * (pd + 0.35)], [px - 0.3, H - 0.3, q * (pd + 0.35)], 0.25, 8).map((p) => K.world(...p).toArray());
      fol.wrap(gp, 0.22, { bloom: [0xfff4e0, 0xffd84a], nb: 0.15 });
    }
    K.mat(PAL.iron); K.rod([0, H + 0.4, 0], [0, H - 0.4, 0], 0.03, 0.03, 4); lantern(K, 0, H - 0.75, 0, 1.8);
    for (const sd of [-1, 1]) {
      K.mat(dark, 'wood'); K.rod([sd * (px + 1.4), H + 3.9, 0], [sd * (px + 1.4), H + 5.8, 0], 0.05, 0.04, 6);
      K.mat(PAL.brass, 'plain', FX.gloss); K.ball(sd * (px + 1.4), H + 5.85, 0, 0.11, 0.11, 0.11, 8, 5);
      W.push(sd * (px + 1.4), H + 5.5, 0, -0.64 - g.ry); flag(W, 1.5, 0.6, sd < 0 ? 0x4aa86a : 0xf6c445, { pennant: true, amp: 0.35 }); W.pop();
    }
    K.push(px + 1.6, C.gy(px + 1.6, 1.6), 1.6); barrel(K); K.pop(); C.circ(px + 1.6, 1.6, 0.4);
    K.push(px + 1.7, C.gy(px + 1.7, 0.6), 0.6, 0.3); crate(K, 0.8); K.pop(); C.circ(px + 1.7, 0.6, 0.5);
    C.mow(0, 0, px + 1, pd + 1, 0, 0.2);
  }, 350);
  for (const sd of [-1, 1]) V.take(wx(sd * 4.6, 0), wz(sd * 4.6, 0), 3);
  V.shadeGround(g.x, g.z, 5, 0.75);
  return { g, wx, wz, px: 4.6 };
}
