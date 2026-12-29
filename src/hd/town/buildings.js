import * as THREE from 'three';
import { Kit, FX, mix, mul, chamferRect, circlePts, curve } from './kit.js';
import { mesh } from './mat.js';
import { PAL, FLOWERS, tuft, bush, leaf, pot, stone, stoneWall, wall, hole, windowUnit, roundWindow, archWindow, door, gableRoof, gableFill, coneRoof, tiles, lantern, wallLantern, chimney } from './parts.js';

const HP = Math.PI / 2;
// Enter the frame of one facade: 0 front (+Z), 1 right (+X), 2 back, 3 left. Returns half width.
function facade(K, i, hw, hd, fn) { const off = i % 2 ? hw : hd; K.push(0, 0, 0, i * HP); K.push(0, 0, off); fn(i % 2 ? hd : hw); K.pop(); K.pop(); }

function foundation(K, hw, hd, h, o = {}) {
  K.mat(mul(o.col ?? PAL.stone, 0.55), 'stone'); K.box(0, h / 2 - 0.5, -0.2, hw * 2 + 0.1, h + 1, hd * 2 - 0.3, { b: 0, skip: 'y' });
  { const g = o.gap || 0; for (const s of [-1, 1]) K.box(s * (g + (hw - g) / 2 + 0.025), h / 2 - 0.5, hd - 0.15, hw - g + 0.05, h + 1, 0.4, { b: 0, skip: 'y' }); }
  for (let i = 0; i < 4; i++) facade(K, i, hw + 0.06, hd + 0.06, (w) => {
    const gap = i === 0 ? o.gap || 0 : 0;
    const so = { row: 0.3, col: o.col ?? PAL.stone, cols: o.cols, mortar: false, d: 0.1 };
    if (gap) { stoneWall(K, -w - 0.05, -gap, -0.05, h, so); stoneWall(K, gap, w + 0.05, -0.05, h, so); } else stoneWall(K, -w - 0.05, w + 0.05, -0.05, h, so);
    K.mat(o.cap ?? PAL.stoneWarm, 'stone');
    if (gap) for (const s of [-1, 1]) K.box(s * (gap + (w - gap) / 2 + 0.05), h + 0.04, 0.04, w - gap + 0.2, 0.12, 0.26, { skip: 'z' });
    else K.box(0, h + 0.04, 0.04, w * 2 + 0.3, 0.12, 0.26, { skip: 'z' });
  });
}

function frame(K, w, y0, y1, col, posts = [], o = {}) {
  K.mat(col, 'wood');
  K.box(0, y1 - 0.13, 0.06, w * 2 + 0.3, 0.28, 0.2, { skip: 'z' });
  if (o.sill !== false) {
    if (o.gap) for (const s of [-1, 1]) K.box(s * (o.gap + (w - o.gap) / 2), y0 + 0.18, 0.05, w - o.gap, 0.18, 0.16, { skip: 'z' });
    else K.box(0, y0 + 0.18, 0.05, w * 2, 0.18, 0.16, { skip: 'z' });
  }
  for (const x of posts) K.box(x, (y0 + y1) / 2, 0.06, 0.22, y1 - y0, 0.18, { skip: 'z', ao: 0.15 });

}
function brace(K, a, b, c, d, w = 0.16) { K.beam([a, b, 0.05], [c, d, 0.05], w, 0.13, { up: [0, 0, 1], b: 0.03 }); }

function corners(K, hw, hd, y0, y1, col) { K.mat(col, 'wood'); for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.box(sx * hw, (y0 + y1) / 2, sz * hd, 0.34, y1 - y0, 0.34, { b: 0.05, ao: 0.2 }); }

function steps(K, z, w, depth = 1.0, col = PAL.stoneWarm) {
  K.mat(col, 'stone');
  K.box(0, -0.05, z + depth * 0.3, w, 0.34, depth * 0.6 + 0.3, { b: 0.04 });
  K.col(mul(col, 0.95)); K.box(0, -0.08, z + depth * 0.75, w + 0.5, 0.28, depth * 0.5, { b: 0.03 });
}

/** Timbered gable end in the XY plane. */
function gableEnd(K, R, hd, y, xAt, st, o = {}) {
  K.mat(st.wall, st.wallTex || 'plaster'); gableFill(K, R, hd, y, xAt);
  const top = R.Y(xAt, 0);
  K.mat(st.timber, 'wood');
  K.box(0, y + 0.05, 0.08, hd * 2 + 0.2, 0.26, 0.22, { skip: 'z' });
  const cy = y + (top - y) * 0.62; let cx = 0; while (cx < hd && R.Y(xAt, cx) > cy) cx += 0.05;
  if (o.style !== 'plain') {
    K.box(0, cy, 0.06, cx * 2, 0.2, 0.16, { skip: 'z' });
    K.box(0, (cy + top) / 2, 0.06, 0.2, top - cy, 0.16, { skip: 'z' });
    for (const s of [-1, 1]) {
      const px = s * (o.px ?? 1.0), ph = Math.min(cy, R.Y(xAt, Math.abs(px)));
      K.box(px, (y + ph) / 2, 0.06, 0.2, ph - y, 0.16, { skip: 'z' });
      brace(K, s * (hd - 0.9), y + 0.1, px, y + (ph - y) * 0.75);
    }
  }
  if (o.win !== false) roundWindow(K, 0, y + (cy - y) * 0.52, o.r ?? 0.45, { trim: st.trim, frame: st.timber, lit: o.lit, spokes: true });
}

/** Small dormer sitting on a slope, facing +Z, front at z=0. */
function dormer(K, st, w = 1.7, h = 1.5, depth = 2.6, lit = false) {
  const hw = w / 2;
  K.mat(st.wall, st.wallTex || 'plaster');
  const hl = hole(0, h / 2 + 0.05, w - 0.6, h - 0.5);
  wall(K, -hw, hw, -0.6, h, [hl]);
  for (const s of [-1, 1]) K.face([[s * hw, -0.6, 0], [s * hw, -0.6, -depth], [s * hw, h, -depth], [s * hw, h, 0]], [s, 0, 0], 0.9);
  windowUnit(K, hl.x, hl.y, hl.w, hl.h, { trim: st.trim, lit, flowers: st.flowers, curtain: st.curtain });
  K.mat(st.timber, 'wood'); for (const s of [-1, 1]) K.box(s * hw, h / 2 - 0.2, 0, 0.18, h + 0.5, 0.18);
  K.push(0, 0, 0, HP);
  const R = gableRoof(K, { hl: depth / 2, hd: hw, y: h, rise: hw * 1.05, over: 0.3, x0: -0.4, x1: depth, barge1: false, thick: 0.14, col: st.roof, alt: st.roof2, trim: st.timber, barge: st.barge, rafters: false, sagY: 0, tw: 0.4, step: 0.3, rr: 0.14, arch: st.arch, round: st.round });
  K.pop();
  gableEnd(K, R, hw, h, 0, st, { style: 'plain', win: false });
}

function ivy(K, x, y, h, spread = 0.8) {
  for (let i = 0; i < 26; i++) {
    const t = i / 26, px = x + Math.sin(t * 9) * spread * 0.4 + K.rnd(-0.5, 0.5) * spread * (1.2 - t), py = y + t * h;
    K.mat(K.vary(mix(PAL.leafDark, PAL.leafLight, K.rnd(0.1, 0.7)), 0.1), 'leaf', FX.leaf);
    const r = K.rnd(0.18, 0.32) * (1.15 - t * 0.5);
    tuft(K, px, py, 0.12, r, r * 0.9, 0.16, 8);
  }
}

// ------------------------------------------------------------------ home
function home(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 0.6, H = 3.7;
  const st = { wall: 0xf8e7c8, timber: 0x8c5634, trim: 0xfff4de, roof: 0xd2482f, roof2: 0xe8743a, barge: 0x8c5634, shutter: 0x4f8f78, flowers: FLOWERS[0], curtain: 0xf2c9a0, arch: 0.07, round: 0.15 };
  const W = (h, o = {}) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: st.trim, shutter: st.shutter, flowers: st.flowers, curtain: st.curtain, ...o });
  foundation(K, hw, hd, F0, { gap: 0.95, cols: [0xbcae9a, 0xc9b79c, 0xaaa39c] });
  corners(K, hw, hd, F0, H, st.timber);
  // front
  facade(K, 0, hw, hd, (w) => {
    const D = hole(0, 0.1 + 1.3, 1.5, 2.6), ws = [hole(-2.85, 2.15, 1.3, 1.4), hole(2.85, 2.15, 1.3, 1.4)];
    K.mat(st.wall, 'plaster'); wall(K, -w, w, 0, H, [D, ...ws]);
    door(K, 0, 0.1, 1.5, 2.6, { col: 0x3f7f6c, frame: st.timber, wall: st.wall });
    W(ws[0], { lit: true }); W(ws[1], { flowers: FLOWERS[1] });
    frame(K, w, F0, H, st.timber, [], { gap: 0.95 });
    wallLantern(K, 1.22, 2.3);
  });
  facade(K, 2, hw, hd, (w) => {
    const ws = [hole(-2.2, 2.15, 1.3, 1.4), hole(2.2, 2.15, 1.3, 1.4)];
    K.mat(st.wall, 'plaster'); wall(K, -w, w, 0, H, ws);
    W(ws[0], { flowers: null }); W(ws[1], { lit: true, flowers: null });
    frame(K, w, F0, H, st.timber, [0]); K.mat(st.timber, 'wood'); for (const s of [-1, 1]) brace(K, s * 0.1, F0 + 0.3, s * 0.75, 1.6);
  });
  for (const i of [1, 3]) facade(K, i, hw, hd, (w) => {
    const ws = i === 1 ? [hole(1.6, 2.15, 1.1, 1.4)] : [hole(-1.5, 2.15, 1.2, 1.4), hole(1.6, 2.15, 1.2, 1.4)];
    K.mat(st.wall, 'plaster'); wall(K, -w, w, 0, H, ws);
    ws.forEach((h, k) => W(h, { lit: k === 1, sw: 0.4, flowers: i === 1 ? FLOWERS[1] : null }));
    frame(K, w, F0, H, st.timber, [0]);
  });
  // main roof
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 3.3, over: 0.75, gover: 0.65, thick: 0.24, col: st.roof, alt: st.roof2, trim: st.timber, arch: st.arch, round: st.round, gutter: 0x6f8f86, gutterGap: 2.1, spouts: [-hw + 0.3], tw: 0.46, step: 0.4 });
  for (const i of [1, 3]) facade(K, i, hw, hd, () => gableEnd(K, R, hd, H, hw, st, { lit: i === 1 }));
  // cross gable carried forward over the porch
  K.push(0, 0, hd);
  const cw = 1.6, cy = H + 0.05, dep = 1.35;
  K.push(0, 0, 0, HP);
  const R2 = gableRoof(K, { hl: 2, hd: cw, y: cy, rise: 2.3, over: 0.5, x0: -dep - 0.5, x1: 3.4, barge1: false, thick: 0.22, col: st.roof, alt: st.roof2, trim: st.timber, arch: st.arch, round: st.round, rafters: false, sagY: 0.06, tw: 0.46, step: 0.4, rr: 0.18, flare: 0.3 });
  K.pop();
  K.mat(st.timber, 'wood');
  for (const s of [-1, 1]) {
    K.box(s * cw, cy / 2, dep, 0.24, cy, 0.24, { b: 0.04, ao: 0.2 });
    K.box(s * cw, cy - 0.12, dep / 2, 0.22, 0.28, dep + 0.5);
    K.sweep(curve([[s * cw, cy - 1.1, dep], [s * (cw - 0.15), cy - 0.55, dep], [s * (cw - 0.7), cy - 0.2, dep]], 6), chamferRect(0.14, 0.14, 0.03), { up: [0, 0, 1] });
    K.beam([s * cw, cy - 1.0, dep], [s * cw, cy - 0.25, dep - 0.75], 0.14, 0.14);
    K.box(s * cw, cy - 0.1, -0.6, 0.24, 0.3, 1.4);
    C.circ(s * cw, hd + dep, 0.16);
  }
  K.box(0, cy - 0.14, dep, cw * 2 + 0.5, 0.26, 0.24);
  K.mat(0xb07a4c, 'planks'); K.box(0, cy - 0.02, dep / 2, cw * 2, 0.06, dep, { b: 0, grain: 0 });
  K.mat(PAL.stoneWarm, 'stone'); for (const s of [-1, 1]) K.box(s * cw, 0.22, dep, 0.42, 0.5, 0.42, { b: 0.06 });
  K.push(0, 0, dep);
  gableEnd(K, R2, cw, cy, -dep, st, { style: 'plain', r: 0.45, lit: true });
  K.mat(st.timber, 'wood'); K.box(0, cy + 1.75, 0.06, 0.18, 0.9, 0.14);
  for (const s of [-1, 1]) brace(K, s * 1.25, cy + 0.1, s * 0.6, cy + 0.75, 0.14);
  K.pop();
  K.mat(PAL.iron); K.rod([0, cy, dep * 0.55], [0, cy - 0.35, dep * 0.55], 0.015, 0.015, 4);
  lantern(K, 0, cy - 0.55, dep * 0.55, 1.0);
  K.pop();
  // dormer on the back
  K.push(-1.8, H + 0.75, -2.3, Math.PI); dormer(K, st); K.pop();
  // chimney breast on the sunny east gable
  const sc = [0xc4b29a, 0xb5a898, 0xcdb89c, 0xa9a29c];
  K.push(hw + 0.3, 0, 1.3);
  chimney(K, 0, 0, -0.3, 2.6, 1.0, 1.9, { cols: sc, col: 0xbcae9a, bare: true, row: 0.36 });
  chimney(K, -0.05, 0, 2.6, 3.3, 0.98, 1.5, { cols: sc, col: 0xbcae9a, bare: true, row: 0.35 });
  C.smoke.push(chimney(K, -0.1, 0, 3.3, 7.6, 0.95, 1.1, { cols: sc, col: 0xbcae9a, row: 0.34 }));
  K.pop();
  C.rect(hw + 0.3, 1.3, 0.55, 1.0, 0, 8);
  facade(K, 3, hw, hd, () => ivy(K, -3.0, 0.3, 3.6, 1.0));
  steps(K, hd, 2.2, 1.1);
  pot(K, -2.2, 0, hd + 1.2, 1.0, FLOWERS[0]); pot(K, 2.2, 0, hd + 1.2, 1.0, FLOWERS[1]);
  for (const s of [-1, 1]) { bush(K, s * 3.3, 0.35, hd + 0.6, 0.6, { sx: 1.5, flowers: s < 0 ? FLOWERS[1] : FLOWERS[2], nf: 12 }); C.rect(s * 3.1, hd + 0.5, 1.4, 0.4); }
  return 7;
}

// ------------------------------------------------------------------ rival
function rival(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 0.55, H = 3.9;
  const st = { wall: 0xf3eee2, wallTex: 'boards', timber: 0xfdf8ee, trim: 0xffffff, roof: 0x3568b8, roof2: 0x4a8ad0, barge: 0xfdf8ee, shutter: 0x2f5c9e, flowers: FLOWERS[3], curtain: 0xcfe0f5, arch: 0, round: 0.6 };
  const W = (h, o = {}) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: st.trim, shutter: st.shutter, flowers: st.flowers, curtain: st.curtain, boxCol: 0x3d6aa8, rows: 3, louver: true, ...o });
  foundation(K, hw, hd, F0, { gap: 0.95, col: 0xa8a8aa, cols: [0xa9a8aa, 0xb8b2a8, 0x9c9ea6], cap: 0xd8d2c6 });
  corners(K, hw, hd, F0, H, st.timber);
  facade(K, 0, hw, hd, (w) => {
    const D = hole(0, 1.4, 1.5, 2.6), ws = [hole(-2.9, 2.2, 1.25, 1.6), hole(2.9, 2.2, 1.25, 1.6)];
    K.mat(st.wall, 'boards'); wall(K, -w, w, 0, H, [D, ...ws]);
    door(K, 0, 0.1, 1.5, 2.6, { col: 0xe8a93a, frame: st.trim, wall: st.wall, wallTex: 'boards', rise: 0.3 });
    W(ws[0]); W(ws[1], { lit: true, flowers: FLOWERS[1] });
    frame(K, w, F0, H, st.timber, [], { gap: 0.95 });
    wallLantern(K, -1.3, 2.4);
  });
  facade(K, 2, hw, hd, (w) => {
    const ws = [hole(-2.2, 2.2, 1.25, 1.6), hole(2.2, 2.2, 1.25, 1.6)];
    K.mat(st.wall, 'boards'); wall(K, -w, w, 0, H, ws); ws.forEach((h) => W(h, { flowers: null })); frame(K, w, F0, H, st.timber);
  });
  for (const i of [1, 3]) facade(K, i, hw, hd, (w) => {
    const ws = [hole(-1.65, 2.2, 1.1, 1.6), hole(1.65, 2.2, 1.1, 1.6)];
    K.mat(st.wall, 'boards'); wall(K, -w, w, 0, H, ws); ws.forEach((h, k) => W(h, { sw: 0.38, lit: i === 3 && k === 0, flowers: i === 3 ? FLOWERS[3] : null })); frame(K, w, F0, H, st.timber, [0]);
  });
  // front-facing gable: ridge along Z
  K.push(0, 0, 0, HP);
  const R = gableRoof(K, { hl: hd, hd: hw, y: H, rise: 3.9, over: 0.7, gover: 0.7, thick: 0.24, flare: 0.5, col: st.roof, alt: st.roof2, trim: st.timber, under: 0xc9a27a, round: st.round, gutter: 0xd8dde4, spouts: [hd - 0.3], tw: 0.5, step: 0.38 });
  K.pop();
  for (const i of [0, 2]) facade(K, i, hw, hd, () => {
    K.mat(st.wall, 'boards'); gableFill(K, R, hw, H, hd);
    K.mat(st.timber, 'wood'); K.box(0, H + 0.08, 0.1, hw * 2 + 0.3, 0.3, 0.3, { skip: 'z' });
    if (i === 0) {
      archWindow(K, 0, H + 0.7, 1.2, 1.55, { trim: st.trim, lit: true, flowers: FLOWERS[2], boxCol: 0x3d6aa8, key: 0xe8a93a });
      for (const s of [-1, 1]) { K.mat(st.shutter, 'wood'); K.box(s * 1.08, H + 1.3, 0.08, 0.42, 1.2, 0.07, { grain: 1 }); K.col(mul(st.shutter, 0.7)); for (let k = 0; k < 6; k++) K.box(s * 1.08, H + 0.82 + k * 0.19, 0.12, 0.3, 0.07, 0.03, { b: 0 }); }
      // decorative truss in the gable overhang
      K.mat(st.timber, 'wood');
      const zz = 0.62, ty = H + 2.85;
      K.push(0, 0, zz); K.box(0, ty, 0, 2.7, 0.16, 0.12); K.box(0, ty + 0.5, 0, 0.14, 1.0, 0.12); brace(K, -1.0, ty, 0, ty + 0.75); brace(K, 1.0, ty, 0, ty + 0.75); K.pop();
      K.lathe(0, ty - 0.45, zz, [[0, 0], [0.08, 0.1], [0.05, 0.2], [0.08, 0.4]], 8);
    } else roundWindow(K, 0, H + 1.3, 0.55, { trim: st.trim, frame: st.shutter, spokes: true });
  });
  // side dormers
  K.push(-3.2, H + 0.85, 0.6, -HP); dormer(K, { ...st, flowers: null }, 1.8, 1.5, 2.8, true); K.pop();
  K.push(3.2, H + 0.85, 0.9, HP); dormer(K, { ...st, flowers: null }, 1.8, 1.5, 2.8); K.pop();
  C.smoke.push(chimney(K, 2.0, -1.9, H, 8.3, 1.05, 1.0, { col: 0xc0705a, cols: [0xc4705a, 0xb86450, 0xcc8062], cap: 0xe4ddd0, row: 0.24 }));
  // gabled portico
  K.push(0, 0, hd);
  const px = 1.4, dep = 1.3, py = 3.0;
  for (const s of [-1, 1]) {
    K.mat(st.trim, 'wood');
    K.lathe(s * px, 0, dep, [[0.17, 0], [0.17, 0.35], [0.12, 0.42], [0.1, py - 0.3], [0.16, py - 0.2], [0.16, py]], 12);
    K.box(s * px, py, dep / 2, 0.24, 0.26, dep + 0.2);
    C.circ(s * px, hd + dep, 0.17);
  }
  K.box(0, py, dep, px * 2 + 0.3, 0.28, 0.26);
  K.mat(0xe9e2d4, 'planks'); K.box(0, py + 0.1, dep / 2, px * 2, 0.06, dep, { b: 0 });
  K.push(0, py + 0.14, dep + 0.1);
  K.push(0, 0, 0, HP);
  const R3 = gableRoof(K, { hl: 0.7, hd: px + 0.05, y: 0, rise: 0.95, over: 0.3, x0: -0.3, x1: dep + 0.3, barge1: false, thick: 0.14, col: st.roof, alt: st.roof2, trim: st.timber, under: 0xe9e2d4, rafters: false, sagY: 0, flare: 0.1, tw: 0.4, step: 0.3, rr: 0.13, round: 0.6 });
  K.pop();
  K.mat(0x9fc0e0, 'boards'); gableFill(K, R3, px + 0.05, 0, 0);
  K.mat(0xe8a93a, 'plain', FX.gloss); K.extrude(circlePts(0.2, 12).map(([a, c]) => [a, c + 0.35]), 0, 0.08);
  K.pop();
  lantern(K, 0, py - 0.3, dep * 0.6, 0.9);
  K.pop();
  steps(K, hd, 2.4, 1.2, 0xd8d2c6);
  for (const s of [-1, 1]) {
    K.mat(0xfdf8ee, 'wood'); K.box(s * 3.0, 0.25, hd + 0.5, 2.2, 0.5, 0.6, { ao: 0.2 });
    K.mat(st.shutter, 'wood'); K.box(s * 3.0, 0.5, hd + 0.5, 2.3, 0.08, 0.7);
    for (let i = 0; i < 3; i++) bush(K, s * 3.0 + (i - 1) * 0.7, 0.75, hd + 0.5, 0.42, { flowers: i === 1 ? [0x8fb0ff, 0xb8a0ff] : [0x7fa8ff, 0xffffff], nf: 9, fs: 0.11 });
    C.rect(s * 3.0, hd + 0.5, 1.15, 0.35);
  }
  return 7.5;
}

// ------------------------------------------------------------------ lab
export function rotor(radius, n, o = {}) {
  const K = new Kit(7);
  const wood = o.wood ?? PAL.timber, sail = o.sail ?? 0xfff3dc;
  K.push(0, 0, 0, 0, HP); // lathe axis -> Z
  K.mat(o.hub ?? 0x6a4a3a, 'plain', FX.gloss);
  const hr = radius * 0.07;
  K.lathe(0, -hr, 0, [[0, 0], [hr, 0], [hr * 1.1, hr], [hr, hr * 1.8], [hr * 0.6, hr * 2.4], [0, hr * 2.7]], 14);
  K.mat(PAL.brass, 'plain', FX.gloss); K.ball(0, hr * 1.75, 0, hr * 0.4, hr * 0.4, hr * 0.4, 10, 6);
  K.pop();
  for (let i = 0; i < n; i++) {
    K.push(0, 0, 0, 0, 0, (i / n) * Math.PI * 2);
    const r0 = radius * 0.25, L = radius - r0, w = radius * (o.w ?? 0.26), t = radius * 0.035;
    K.mat(wood, 'wood'); K.box(0, radius / 2, 0, t * 1.3, radius, t * 1.3, { b: t * 0.3 });
    K.push(0, r0, 0, 0.22);
    K.box(w, L / 2, 0, t * 0.6, L, t * 0.6, { b: 0 });
    const bars = o.bars ?? 6;
    for (let k = 0; k <= bars; k++) K.box(w * 0.42, (L * k) / bars, -t * 0.2, w * 1.2, t * (k === 0 || k === bars ? 0.6 : 0.4), t * 0.4, { b: 0 });
    K.mat(sail, 'cloth');
    const s0 = 1 / bars, nv = (bars - 1) * 2;
    K.cells(4, nv, (u, v) => { const seg = (v * (bars - 1)) % 1; return [u * w, L * (s0 + (1 - s0) * v), t * 0.15 + Math.sin(u * Math.PI) * w * (0.06 + 0.05 * Math.sin(seg * Math.PI)), 0.95 + 0.1 * Math.sin(seg * Math.PI)]; }, (i, j) => (o.stripe && j >= nv - 2 ? o.stripe : sail), { two: true });
    K.pop();
  }
  return mesh(K);
}

function weathervane(C, x, y, z) {
  const { K } = C;
  K.mat(PAL.iron, 'plain', FX.gloss);
  K.rod([x, y, z], [x, y + 1.9, z], 0.04, 0.03, 6);
  for (let i = 0; i < 2; i++) K.rbox(x, y + 0.9, z, 1.1, 0.04, 0.04, 0, i * HP + 0.4, 0, { b: 0 });
  K.mat(PAL.brass, 'plain', FX.gloss); K.ball(x, y + 0.5, z, 0.13, 0.13, 0.13, 10, 6);
  for (let i = 0; i < 4; i++) { const a = i * HP + 0.4; K.ball(x + Math.cos(a) * 0.56, y + 0.9, z - Math.sin(a) * 0.56, 0.06, 0.06, 0.06, 6, 4); }
  const V = new Kit(3);
  V.mat(PAL.brass, 'plain', FX.gloss);
  V.box(0, 0, 0, 1.7, 0.06, 0.06, { b: 0.01 });
  V.extrude([[1.15, 0], [0.75, 0.2], [0.85, 0], [0.75, -0.2]], -0.03, 0.03, { b: 0.01 });
  V.extrude([[-0.6, 0], [-0.85, 0.3], [-1.15, 0.3], [-0.95, 0], [-1.15, -0.3], [-0.85, -0.3]], -0.03, 0.03, { b: 0.01 });
  // a little bird silhouette riding the arrow
  V.mat(0xd98a4a, 'plain', FX.gloss);
  V.extrude([[-0.55, 0.55], [-0.3, 0.42], [-0.05, 0.5], [0.1, 0.72], [0.28, 0.78], [0.42, 0.7], [0.6, 0.66], [0.42, 0.6], [0.38, 0.42], [0.2, 0.22], [-0.1, 0.2], [-0.35, 0.32], [-0.65, 0.35]], -0.04, 0.04, { b: 0.015 });
  V.box(0.05, 0.12, 0, 0.05, 0.25, 0.05, { b: 0 });
  const m = mesh(V); m.position.copy(K.world(x, y + 1.6, z)); C.add(m);
  C.anim((dt, t) => { m.rotation.y = -0.64 + Math.sin(t * 0.5) * 0.25 + Math.sin(t * 1.7) * 0.05; });
}

function lab(C, b) {
  const { K } = C, hw = b.w / 2, hd = b.d / 2, F0 = 0.8, M = 4.0, H = 6.6;
  const st = { wall: 0xf7ead0, timber: 0x7d5238, trim: 0xfff6e4, roof: 0x7a5aa8, roof2: 0x9a6cb8, barge: 0xfff6e4, shutter: 0x6a5496, flowers: FLOWERS[2], arch: 0.03, round: 0.7 };
  const stoneC = [0xd2c2a8, 0xc6b49a, 0xdccdb4];
  foundation(K, hw, hd, F0, { gap: 1.5, col: 0xc6b49a, cols: stoneC, cap: 0xe6dac4 });
  // stone quoins
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 8; i++) {
    K.mat(K.vary(0xdccdb4, 0.05), 'stone'); const a = i % 2 ? 0.7 : 0.45, c = i % 2 ? 0.45 : 0.7;
    K.box(sx * (hw - a / 2 + 0.1), F0 + 0.3 + i * 0.4, sz * (hd - c / 2 + 0.1), a, 0.37, c, { b: 0.04 });
  }
  const AW = (h, o = {}) => archWindow(K, h.x, h.y0, h.w, h.h, { recess: true, trim: st.trim, wall: st.wall, key: 0xdccdb4, sill: 0xe6dac4, ...o });
  const UW = (h, o = {}) => windowUnit(K, h.x, h.y, h.w, h.h, { trim: st.trim, shutter: st.shutter, sw: 0.4, louver: true, ...o });
  const band = (w) => {
    K.mat(st.timber, 'wood'); K.box(0, M, 0.1, w * 2 + 0.4, 0.3, 0.3, { skip: 'z' }); K.box(0, H - 0.15, 0.08, w * 2 + 0.4, 0.32, 0.26, { skip: 'z' });
    for (let x = -w + 0.5; x < w; x += 1.0) K.box(x, M - 0.25, 0.12, 0.16, 0.22, 0.26, { b: 0.03, skip: 'z' });
  };
  const wains = (a, c) => { K.mat(0xc9a57c, 'planks'); K.push((a + c) / 2, F0 + 0.33, 0.03, 0, 0, HP); K.box(0, 0, 0, 0.5, c - a, 0.08, { grain: 0, b: 0, skip: 'z' }); K.pop(); K.mat(st.timber, 'wood'); K.box((a + c) / 2, F0 + 0.6, 0.06, c - a, 0.09, 0.14, { b: 0.02, skip: 'z' }); };
  const upper = (w, xs, litI = -1, fl = null) => {
    const hs = xs.map((x) => hole(x, M + 1.3, 1.15, 1.35));
    K.mat(st.wall, 'plaster'); wall(K, -w, w, M, H, hs, [0.9, 1, 0.72]);
    hs.forEach((h, i) => UW(h, { lit: i === litI, flowers: fl, curtain: 0xe8d8f0 }));
    K.mat(st.timber, 'wood');
    const edges = [-w, ...xs.slice(1).map((x, i) => (x + xs[i]) / 2), w];
    for (const x of edges) K.box(Math.max(-w + 0.1, Math.min(w - 0.1, x)), (M + H) / 2, 0.06, 0.24, H - M, 0.2, { skip: 'z' });
    return hs;
  };
  // front
  facade(K, 0, hw, hd, (w) => {
    const D = hole(0, 0.1 + 1.55, 2.4, 3.1), ws = [-4.6, 4.6].map((x) => hole(x, 2.45, 1.5, 2.1));
    K.mat(st.wall, 'plaster'); wall(K, -w, w, 0, M, [D, ...ws]);
    door(K, 0, 0.1, 2.4, 3.1, { double: true, col: 0x5d8a6a, frame: 0xe6dac4, stoneFrame: true, fw: 0.3, rise: 0.6, wall: st.wall });
    AW(ws[0], { lit: true, flowers: FLOWERS[1] }); AW(ws[1], { flowers: FLOWERS[0] });
    wains(-w + 0.5, -1.6); wains(1.6, w - 0.5); band(w); upper(w, [-4.6, 4.6], 1, FLOWERS[2]);
    for (const s of [-1, 1]) { wallLantern(K, s * 2.75, 2.5); K.mat(st.timber, 'wood'); K.box(s * 3.1, (M + H) / 2, 0.06, 0.24, H - M, 0.2, { skip: 'z' }); }
  });
  facade(K, 2, hw, hd, (w) => {
    const xs = [-4.2, 0, 4.2], ws = xs.map((x) => hole(x, 2.45, 1.4, 2.0));
    K.mat(st.wall, 'plaster'); wall(K, -w, w, 0, M, ws); ws.forEach((h, i) => AW(h, { lit: i === 1 })); wains(-w + 0.5, w - 0.5); band(w); upper(w, xs, 0);
  });
  for (const i of [1, 3]) facade(K, i, hw, hd, (w) => {
    const xs = [-2, 2], ws = xs.map((x) => hole(x, 2.45, 1.4, 2.0));
    K.mat(st.wall, 'plaster'); wall(K, -w, w, 0, M, ws); ws.forEach((h, k) => AW(h, { lit: k === 0 && i === 1, flowers: i === 1 ? FLOWERS[k + 1] : null })); wains(-w + 0.5, w - 0.5); band(w); upper(w, xs, i === 1 ? 1 : -1);
  });
  const R = gableRoof(K, { hl: hw, hd, y: H, rise: 3.6, over: 0.8, gover: 0.7, thick: 0.28, col: st.roof, alt: st.roof2, trim: st.timber, barge: st.barge, arch: st.arch, round: st.round, gutter: PAL.copper, gutterGap: 2.9, spouts: [-hw + 0.9, hw - 0.9], tw: 0.62, step: 0.46, rr: 0.24 });
  for (const i of [1, 3]) facade(K, i, hw, hd, () => gableEnd(K, R, hd, H, hw, st, { r: 0.6, px: 1.3, lit: i === 1 }));

  // projecting central bay with the sign
  const bw = 2.5, bz = hd + 0.35, by = H + 0.3;
  K.mat(st.wall, 'plaster'); K.box(0, (M + by) / 2 + 0.1, bz - 2, bw * 2, by - M - 0.2, 4, { b: 0.03 });
  K.mat(st.timber, 'wood');
  for (const s of [-1, 1]) { K.box(s * bw, (M + by) / 2, bz, 0.3, by - M, 0.3); K.beam([s * (bw - 0.2), M - 0.9, hd], [s * (bw - 0.2), M, bz + 0.05], 0.24, 0.24); }
  K.box(0, M + 0.05, bz - 0.1, bw * 2 + 0.5, 0.34, 0.6);
  K.push(0, 0, bz);
  K.push(0, 0, 0, HP);
  const R2 = gableRoof(K, { hl: 2.5, hd: bw, y: by, rise: 2.7, over: 0.55, x0: -0.7, x1: 4.8, barge1: false, thick: 0.24, col: st.roof, alt: st.roof2, trim: st.timber, barge: st.barge, arch: st.arch, round: st.round, rafters: false, sagY: 0.06, tw: 0.55, step: 0.42, rr: 0.22 });
  K.pop();
  gableEnd(K, R2, bw, by, 0, st, { style: 'plain', win: false });
  // clock in the gable
  K.push(0, by + 1.0, 0.05);
  K.mat(0xfff8e8); K.extrude(circlePts(0.62, 24), 0, 0.06, { b: 0 });
  K.mat(PAL.brass, 'plain', FX.gloss); K.torus(0, 0, 0.08, 0.66, 0.09, 24, 6);
  K.mat(PAL.iron); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; K.rbox(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.08, i % 3 ? 0.07 : 0.13, 0.04, 0.02, 0, 0, a, { b: 0 }); }
  K.rbox(0.12, 0.1, 0.1, 0.34, 0.06, 0.03, 0, 0, 0.7, { b: 0 }); K.rbox(-0.1, 0.17, 0.11, 0.42, 0.04, 0.03, 0, 0, 2.1, { b: 0 });
  K.pop();
  // OAK LAB sign
  const sw = 4.3, sh = 1.15, sy = M + 1.45;
  K.mat(st.timber, 'wood'); K.box(0, sy, 0.1, sw + 0.36, sh + 0.36, 0.2, { b: 0.06 });
  K.mat(PAL.brass, 'plain', FX.gloss); for (const sx of [-1, 1]) for (const q of [-1, 1]) K.ball(sx * (sw / 2 + 0.08), sy + q * (sh / 2 + 0.08), 0.21, 0.06, 0.06, 0.04, 6, 4);
  C.label(b.label || 'OAK LAB', 0, sy, 0.215, sw, sh, { bg: '#4a3a72', fg: '#fff3d6', edge: '#f0c060', icon: 'ball' });
  K.pop();
  // entrance canopy on brackets
  K.push(0, 0, hd);
  {
    const w = 2.0, z1 = 1.35, y = 3.72, S = (u, t) => [u, y + 0.1 + t * 0.3, z1 * (1 - t)];
    K.mat(st.timber, 'planks'); K.grid(1, 1, (u, v) => { const p = S(-w + 2 * w * u, v); return [p[0], p[1] - 0.12, p[2], 0.7]; }, { flip: true, su: 4, sv: z1 });
    K.mat(mul(st.roof, 0.45)); K.grid(1, 1, (u, v) => S(-w + 2 * w * u, v));
    tiles(K, S, 1.4, () => [-w, w], { col: st.roof, alt: st.roof2, arch: st.arch, round: st.round, tw: 0.45, step: 0.35 });
    K.mat(st.barge, 'wood'); K.box(0, y + 0.03, z1, w * 2 + 0.1, 0.22, 0.12);
    for (const s of [-1, 1]) {
      K.beam([s * w, y + 0.05, z1], [s * w, y + 0.35, 0], 0.12, 0.24);
      K.mat(st.timber, 'wood'); K.sweep(curve([[s * 1.75, 2.8, 0], [s * 1.75, 3.35, 0.4], [s * 1.75, 3.58, 1.1]], 6), chamferRect(0.16, 0.16, 0.03), { up: [1, 0, 0] });
      K.mat(st.barge, 'wood');
    }
  }
  K.pop();
  steps(K, hd, 3.2, 1.1, 0xe6dac4);
  for (const s of [-1, 1]) { pot(K, s * 2.3, 0, hd + 0.6, 1.4, FLOWERS[s < 0 ? 0 : 1], 0xe6dac4); C.circ(s * 2.3, hd + 0.6, 0.4); }

  // dormers
  K.push(-4.6, H + 0.8, 3.0); dormer(K, { ...st, flowers: null }, 1.9, 1.6, 3, true); K.pop();
  K.push(4.6, H + 0.8, 3.0); dormer(K, { ...st, flowers: null }, 1.9, 1.6, 3); K.pop();

  // windmill tower rising from the south half of the roof
  const tx = 3.4, tz = -0.4, t0 = H + 1.5, t1 = 13.8, tr = 1.35;
  K.push(tx, 0, tz);
  K.mat(st.wall, 'plaster'); K.lathe(0, t0, 0, [[tr + 0.15, 0, 0.8], [tr, t1 - t0 - 1.2], [tr - 0.05, t1 - t0, 0.8]], 8, { a0: Math.PI / 8 });
  K.mat(st.timber, 'wood');
  for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + (i * Math.PI) / 4; K.rod([Math.cos(a) * (tr + 0.14), t0, Math.sin(a) * (tr + 0.14)], [Math.cos(a) * (tr - 0.03), t1, Math.sin(a) * (tr - 0.03)], 0.1, 0.1, 5, { top: false }); }
  K.lathe(0, t1 - 3.0, 0, [[tr, -0.15], [tr + 0.25, -0.1], [tr + 0.25, 0.12], [tr, 0.15]], 8, { a0: Math.PI / 8 });
  K.lathe(0, t1 - 0.1, 0, [[tr - 0.1, -0.2], [tr + 0.2, -0.15], [tr + 0.2, 0.15], [tr - 0.1, 0.15]], 8, { a0: Math.PI / 8 });
  for (let i = 0; i < 8; i += 2) { K.push(0, 0, 0, i * Math.PI / 4); K.push(0, 0, tr * 0.93); archWindow(K, 0, t1 - 2.5, 0.6, 1.3, { trim: st.trim, lit: i === 0 || i === 2, bars: 1 }); K.pop(); K.pop(); }
  coneRoof(K, 0, t1, 0, tr + 0.6, 2.8, { col: st.roof, alt: st.roof2, seg: 8, flat: true, a0: Math.PI / 8, tw: 0.45, step: 0.36, round: 0.6, flare: 0.3 });
  // rotor faces between the front (+Z) and the sunny south side (+X)
  const yaw = 0.5;
  K.push(0, t1 - 0.5, 0, yaw);
  K.mat(st.timber, 'wood'); K.box(0, 0, 1.3, 0.9, 0.9, 1.0, { b: 0.1 });
  K.rod([0, 0, 1.5], [0, 0, 2.9], 0.16, 0.14, 8);
  const hub = K.world(0, 0, 2.9);
  K.pop(); K.pop();
  const rot = rotor(3.0, 4, { wood: 0x8a5a3a, sail: 0xfff6e6, stripe: 0xd8503c, w: 0.3, bars: 5 });
  const pivot = new THREE.Group(); pivot.position.copy(hub); pivot.rotation.y = b.ry + yaw; pivot.add(rot); C.add(pivot);
  C.anim((dt, t) => { rot.rotation.z = t * 0.9 + Math.sin(t * 0.3) * 0.4; });

  // cupola with weathervane
  K.push(-3.8, R.top - 0.6, 0);
  K.mat(st.trim, 'wood'); K.box(0, 0.6, 0, 1.5, 1.6, 1.5, { b: 0.05 });
  for (let i = 0; i < 4; i++) { K.push(0, 0, 0, i * HP); K.mat(0x4a4058); K.box(0, 0.85, 0.75, 0.9, 0.8, 0.04, { b: 0 }); K.mat(st.trim, 'wood'); for (let k = 0; k < 4; k++) K.rbox(0, 0.55 + k * 0.2, 0.79, 0.95, 0.14, 0.04, 0.5, 0, 0, { b: 0 }); K.pop(); }
  coneRoof(K, 0, 1.4, 0, 1.35, 1.3, { col: PAL.copper, alt: 0x7cc0a8, seg: 4, flat: true, a0: Math.PI / 4, tw: 0.4, step: 0.3, flare: 0.2 });
  K.pop();
  weathervane(C, -3.8, R.top + 2.3, 0);
  C.smoke.push(chimney(K, -0.8, -2.4, H, 11.0, 1.1, 1.0, { col: 0xc08068, cols: [0xc08068, 0xb07058, 0xcc9070], cap: 0xe6dac4 }));
  for (const s of [-1, 1]) { bush(K, s * 4.6, 0.4, hd + 0.65, 0.65, { sx: 1.8, flowers: FLOWERS[s < 0 ? 2 : 3], nf: 14 }); C.rect(s * 4.6, hd + 0.55, 1.3, 0.4); }
  facade(K, 1, hw, hd, () => ivy(K, 0, 0.4, 5.5, 1.1));
  return 10;
}

export function buildBuilding(C, b) {
  const fn = b.kind === 'lab' ? lab : b.id === 'rivalhome' ? rival : home;
  const h = fn(C, b);
  C.rect(0, 0, b.w / 2 + 0.15, b.d / 2 + 0.15, 0, h);
}
