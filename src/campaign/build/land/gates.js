import { FX, chamferRect, archPts, curve, sag, mul, mix } from '../../../hd/town/kit.js';
import { PAL, FLOWERS, bush, tuft, flower, stone, stoneWall, gableRoof, lantern } from '../../../hd/town/parts.js';
import { flag, bunting, clothPanel } from '../../../hd/town/props.js';
import { QUALITY } from '../../../hd/shared.js';
import { AREAS } from '../../registry.js';
import { AREA_INFO } from '../../world.js';

// Default gateways for portals. Built in a frame whose +Z faces into the area; the way out is -Z.

const HP = Math.PI / 2;
const BACK = { south: 'Cerulean City', east: 'Route 25', league: 'Route 22', sea_n: 'Pallet Town' };
const LOW = QUALITY.k < 0.6;

export function gateText(p) {
  if (p.sign !== undefined) return p.sign ? String(p.sign).toUpperCase() : '';
  if (p.hidden) return '';
  // the label usually names the nearest destination
  const said = typeof p.label === 'string' && /^(?:(?:go|travel|return|head|surf|sail|continue|walk|ride|cross)(?: (?:on|back|north|south|east|west))? (?:to|toward|towards|into|for)|enter|board|leave for) (?:the )?([^.,!:]{3,24})$/i.exec(p.label.trim());
  const n = (said && said[1]) || (p.to === 'world' ? BACK[p.link] : AREAS[p.to]?.name || AREA_INFO[p.to]?.name);
  return n ? n.toUpperCase() : '';
}

function sign(C, text, y, z, w, h, o, frame = 0x6e4430, hang = 0) {
  const { K } = C;
  K.mat(frame, 'wood'); K.box(0, y, z, w + 0.24, h + 0.24, 0.16, { b: 0.05 });
  if (hang) { K.mat(PAL.iron, 'plain', FX.gloss); for (const s of [-1, 1]) K.rod([s * w * 0.35, y + h / 2, z], [s * w * 0.35, y + h / 2 + hang, z], 0.035, 0.035, 5); }
  C.label(text, 0, y, z + 0.09, w, h, { bg: o.sign || '#2f6a50', fg: '#fff3d6', edge: '#f0c060' }, 128);
}

function lamp(K, x, y, z, s = 1.4, glow) {
  if (!glow) return lantern(K, x, y, z, s);
  K.push(x, y, z, 0.785, 0, 0, s);
  K.mat(glow, 'plain', FX.glow); K.lathe(0, -0.16, 0, [[0.09, 0], [0.13, 0.3]], 4, { crease: 2 });
  K.mat(PAL.iron, 'plain', FX.gloss);
  K.lathe(0, 0.13, 0, [[0, 0], [0.2, 0], [0.2, 0.03], [0.08, 0.12], [0.03, 0.16], [0, 0.24]], 4, { crease: 0.3 });
  K.lathe(0, -0.24, 0, [[0, -0.04], [0.05, 0], [0.13, 0.06], [0.13, 0.1], [0, 0.1]], 4, { crease: 0.3 });
  K.pop();
}
function bracket(K, x, y, z, glow) {
  K.mat(PAL.iron, 'plain', FX.gloss); K.tube(curve([[x, y, z], [x, y + 0.3, z + 0.3], [x, y + 0.25, z + 0.6], [x, y + 0.1, z + 0.65]], 6), 0.035, 5);
  lamp(K, x, y - 0.2, z + 0.65, 1.4, glow);
}
function plinth(K, x, z, r, h, cols = [0xc4b6a0, 0xb4a898, 0xcfbfa4], cap = 0xdccfb8) {
  K.mat(mul(cols[0], 0.6), 'stone'); K.cyl(x, -1.5, z, r, r * 0.95, h + 1.5, 12);
  const rows = Math.round(h / 0.36), n = Math.max(6, Math.round(r * 12));
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const a = ((i + (j % 2) * 0.5) / n) * 6.2832;
    K.push(x + Math.sin(a) * r, 0, z + Math.cos(a) * r, a); stone(K, 0, (j + 0.5) * (h / rows), ((6.28 * r) / n) * 0.98, (h / rows) * 0.94, 0.1, K.pick(cols)); K.pop();
  }
  K.mat(cap, 'stone'); K.lathe(x, h - 0.02, z, [[r * 0.9, 0], [r + 0.16, 0.04], [r + 0.18, 0.18], [r + 0.12, 0.24], [0, 0.24]], 14);
}
function pier(K, x, z, hw, h, col, cap, y0 = -1.5) {
  K.mat(mul(col, 0.55), 'stone'); K.box(x, (h + y0) / 2, z, hw * 2 - 0.08, h - y0, hw * 2 - 0.08, { b: 0 });
  for (let i = 0; i < 4; i++) { K.push(x, 0, z, i * HP); K.push(0, 0, hw - 0.05); stoneWall(K, -hw, hw, -0.3, h, { row: LOW ? 0.6 : 0.42, col, mortar: false, d: 0.08 }); K.pop(); K.pop(); }
  K.mat(cap, 'stone'); K.box(x, h + 0.1, z, hw * 2 + 0.3, 0.22, hw * 2 + 0.3, { b: 0.05 });
}

// ---------- timber gate ----------
function timber(C, w, text, o) {
  const { K, W } = C, wood = o.wood || 0x9a6038, dark = mul(wood, 0.72), roof = o.roof || 0xc8503a, alt = o.alt || 0xd8703a, top = 4.9;
  for (const s of [-1, 1]) {
    const x = s * w;
    plinth(K, x, 0, 0.55, 1.1);
    K.mat(o.white ? 0xf4ecdc : wood, 'wood'); K.box(x, (top + 1.2) / 2 + 0.3, 0, 0.52, top - 0.6, 0.52, { b: 0.07, ao: 0.15 });
    K.mat(o.white ? roof : dark, 'wood'); for (const y of [1.5, 3.6]) K.box(x, y, 0, 0.62, 0.18, 0.62, { b: 0.04 });
    K.mat(dark, 'wood'); K.sweep(curve([[x, 3.6, 0], [x - s * 0.3, 4.3, 0], [x - s * 0.8, 4.75, 0], [x - s * 1.3, 4.95, 0]], 8), chamferRect(0.26, 0.24, 0.05), { up: [0, 0, 1] });
    K.beam([x + s * 1.2, 0.1, 0], [x + s * 0.2, 2.8, 0], 0.26, 0.26, { b: 0.05 });
    K.mat(0xb8aa96, 'stone'); K.box(x + s * 1.2, -0.3, 0, 0.6, 1.4, 0.6, { b: 0.08 });
    bracket(K, x, 3.3, 0.26);
    if (!o.white) for (let i = 0; i < (LOW ? 6 : 12); i++) {
      const t = i / (LOW ? 6 : 12), a = t * 8 + s, r = t < 0.3 ? 0.72 : 0.36, y = 0.3 + t * 3.8, bx = x + Math.cos(a) * r, bz = Math.sin(a) * r;
      K.mat(K.vary(o.leaf || PAL.leaf, 0.1), 'leaf', FX.leaf); tuft(K, bx, y, bz, 0.26, 0.28, 0.26, 8);
      if (!o.leaf) flower(K, bx + Math.cos(a) * 0.26, y + 0.05, bz + Math.sin(a) * 0.26, 0.12, i % 3 ? 0xff6a7a : 0xfff0e0, [Math.cos(a), 0.3, Math.sin(a)]);
    }
    bush(K, x + s * 1.0, 0.35, 0.9, 0.6, { col: o.leaf, flowers: o.leaf ? null : FLOWERS[s > 0 ? 0 : 1], nf: 8, fs: 0.11 });
  }
  const L = w + 1.3, lift = (x) => top + 0.3 * (x / L) ** 4 + 0.18 * (1 - (x / L) ** 2);
  K.mat(wood, 'wood'); K.sweep(Array.from({ length: 17 }, (_, i) => { const x = -L + (i * L) / 8; return [x, lift(x), 0]; }), chamferRect(0.6, 0.44, 0.07));
  K.mat(dark, 'wood'); K.box(0, top + 0.85, 0, w * 2 + 1.4, 0.26, 0.7);
  K.mat(0xf3e2c0, 'plaster'); K.box(0, top + 0.52, 0, w * 2 + 0.6, 0.5, 0.36, { b: 0.02 });
  K.mat(wood, 'wood'); for (let x = -w; x <= w + 0.01; x += (w * 2) / 7) K.box(x, top + 0.52, 0, 0.2, 0.6, 0.46);
  K.mat(dark, 'wood'); K.push(0, 0, 0, HP); K.extrude([[-0.55, top + 0.95], [0.55, top + 0.95], [0, top + 1.9]], -w - 0.7, w + 0.7, { b: 0 }); K.pop();
  gableRoof(K, { hl: w + 0.7, hd: 0.5, y: top + 1.0, rise: 1.05, over: 0.55, gover: 0.55, thick: 0.18, flare: 0.4, sagY: 0.25, col: roof, alt, trim: dark, under: 0xb07a4c, barge: 0xfff0d8, arch: 0.07, tw: 0.5, step: 0.36, ridge: mul(roof, 0.75) });
  if (text) sign(C, text, top - 0.75, 0.1, Math.min(3.6, w * 1.1), 0.85, o, dark, 0.5);
  for (const s of [-1, 1]) {
    K.mat(dark, 'wood'); K.rod([s * (w + 1.1), top + 2, 0], [s * (w + 1.1), top + 3.4, 0], 0.05, 0.04, 6);
    K.mat(PAL.brass, 'plain', FX.gloss); K.ball(s * (w + 1.1), top + 3.45, 0, 0.09, 0.09, 0.09, 8, 5);
    W.push(s * (w + 1.1), top + 3.1, 0, -0.64); flag(W, 1.2, 0.5, s < 0 ? roof : 0xf6c445, { pennant: true, amp: 0.35 }); W.pop();
  }
}

// ---------- stone arch ----------
function archRing(K, r, y, th, depth, col, n = 13) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI + 0.008, a1 = ((i + 1) / n) * Math.PI - 0.008, key = i === (n >> 1), R = r + th + (key ? 0.2 : 0);
    K.mat(K.vary(key ? mul(col, 1.12) : col, 0.07), 'stone');
    K.extrude([[Math.cos(a0) * r, y + Math.sin(a0) * r], [Math.cos(a0) * R, y + Math.sin(a0) * R], [Math.cos(a1) * R, y + Math.sin(a1) * R], [Math.cos(a1) * r, y + Math.sin(a1) * r]], -depth - (key ? 0.08 : 0), depth + (key ? 0.08 : 0), { b: 0.04 });
  }
}
function brazier(K, x, y, z, glow = 0xff9a40) {
  K.mat(PAL.iron, 'plain', FX.gloss); K.lathe(x, y, z, [[0.15, 0], [0.1, 0.3], [0.45, 0.5], [0.5, 0.7], [0.4, 0.7], [0, 0.6, 0.5]], 10);
  K.mat(glow, 'plain', FX.glow); K.lathe(x, y + 0.62, z, [[0.36, 0], [0.28, 0.25], [0.12, 0.55], [0, 0.85]], 8);
  K.col(mix(glow, 0xfff0a0, 0.6)); K.lathe(x + 0.05, y + 0.7, z + 0.12, [[0.18, 0], [0.12, 0.25], [0, 0.5]], 6);
}
function stoneGate(C, w, text, o) {
  const { K, W } = C, col = o.stone || 0xb4a894, cap = o.cap || 0xd2c6b0, y = 3.2, r = w - 0.5;
  for (const s of [-1, 1]) {
    const x = s * (w + 0.2);
    pier(K, x, 0, 0.75, 5.6, col, cap);
    K.mat(cap, 'stone'); K.box(x, y, 0, 1.75, 0.3, 1.75, { b: 0.05 }); K.box(x, 0.2, 0, 1.8, 0.8, 1.8, { b: 0.06 });
    brazier(K, x, 5.8, 0, o.glow);
    K.mat(mul(col, 0.9), 'masonry'); K.box(x + s * 1.6, 0.6, 0, 1.8, 3.6, 1.0, { b: 0.08 });
    K.mat(cap, 'stone'); K.box(x + s * 1.6, 2.5, 0, 1.9, 0.25, 1.2, { b: 0.05 });
    W.push(x, 5.2, 0.9); clothPanel(W, 0.8, 1.7, o.glow ? 0xa83a2a : 0x3a5a8a, { amp: 0.12, shape: (v) => (v > 0.8 ? 1 - (v - 0.8) * 4 : 1) }); W.pop();
    K.mat(PAL.brass, 'plain', FX.gloss); K.rod([x - 0.5, 5.22, 0.9], [x + 0.5, 5.22, 0.9], 0.04, 0.04, 5);
  }
  archRing(K, r, y, 0.75, 0.55, col);
  // spandrels
  K.mat(mul(col, 0.85), 'masonry');
  const topY = y + r + 0.95;
  for (const s of [-1, 1]) { const pts = [[s * (w - 0.4), y + 0.5]]; for (let i = 0; i <= 6; i++) { const a = (i / 6) * HP; pts.push([s * Math.cos(a) * (r + 0.6), y + Math.sin(a) * (r + 0.6)]); } pts.push([0, topY], [s * (w - 0.4), topY]); K.extrude(pts, -0.45, 0.45, { b: 0 }); }
  K.mat(cap, 'stone'); K.box(0, topY + 0.12, 0, w * 2 + 0.4, 0.3, 1.2, { b: 0.06 });
  if (text) sign(C, text, topY + 0.75, 0, Math.min(3.8, w * 1.2), 0.9, { sign: o.sign || '#4a4038' }, mul(col, 0.6));
}

// ---------- civic gate ----------
function civic(C, w, text, o) {
  const { K } = C, wall = o.wall || 0xf0e6d2, trim = o.trim || 0x3a6a8a, roof = o.roof || 0x3f6a9a, top = 5.2;
  for (const s of [-1, 1]) {
    const x = s * (w + 0.9);
    K.push(0, 0, 0, 0, 0, 0, [1, 1, 0.7]);
    K.mat(0xa8a094, 'masonry'); K.box(x, 0, 0, 2.8, 2.4, 2.8, { b: 0.06 });
    K.mat(wall, 'plaster'); K.box(x, 3.6, 0, 2.5, 5, 2.5, { b: 0.06, ao: 0.1 });
    K.mat(trim, 'wood'); for (const y of [1.3, top + 0.9]) K.box(x, y, 0, 2.75, 0.3, 2.75, { b: 0.05 });
    for (const f of [0, Math.PI]) {
      K.push(x, 0, 0, f);
      K.mat(trim, 'wood'); K.extrude(archPts(1.1, 1.8).map(([a, b]) => [a, b + 2.4]), 1.2, 1.32);
      K.mat(0xffd890, 'plain', FX.lit); K.extrude(archPts(0.8, 1.5).map(([a, b]) => [a, b + 2.55]), 1.3, 1.35);
      K.mat(trim, 'wood'); K.box(0, 3.3, 1.37, 0.07, 1.5, 0.05, { b: 0 }); K.box(0, 3.2, 1.37, 0.8, 0.07, 0.05, { b: 0 });
      K.pop();
    }
    K.mat(roof, 'clay'); K.lathe(x, top + 1.05, 0, [[2.2, 0], [2.1, 0.15], [1.2, 0.9], [0.3, 2.1], [0, 2.3]], 4, { a0: Math.PI / 4, crease: 0.9 });
    K.mat(PAL.brass, 'plain', FX.gloss); K.lathe(x, top + 3.2, 0, [[0.15, 0], [0.2, 0.2], [0.05, 0.5], [0, 1.1]], 8);
    bracket(K, x - s * 0.9, 4.6, 1.25);
    K.mat(0xb8aa96, 'stone'); K.box(x, 0.3, 1.9, 2.2, 0.8, 0.8, { b: 0.06 });
    for (let i = -1; i <= 1; i++) bush(K, x + i * 0.65, 0.95, 1.9, 0.42, { flowers: FLOWERS[(i + 2) % 4], nf: 6, n: 3 });
    K.pop();
  }
  const span = w * 2;
  K.mat(wall, 'plaster'); K.box(0, top, 0, span, 1.5, 1.4, { b: 0.05 });
  K.mat(trim, 'wood'); K.box(0, top - 0.8, 0, span, 0.25, 1.6, { b: 0.05 }); K.box(0, top + 0.8, 0, span, 0.25, 1.7, { b: 0.05 });
  for (const s of [-1, 1]) { K.mat(trim, 'wood'); K.sweep(curve([[s * (w - 0.3), top - 2.2, 0], [s * (w - 0.6), top - 1.4, 0], [s * (w - 1.5), top - 0.9, 0]], 6), chamferRect(0.5, 0.3, 0.05), { up: [0, 0, 1] }); }
  gableRoof(K, { hl: w - 0.4, hd: 0.7, y: top + 0.95, rise: 0.9, over: 0.4, gover: 0, thick: 0.16, col: roof, alt: mul(roof, 1.2), trim, under: 0xb07a4c, tw: 0.5, step: 0.36, rafters: false });
  if (text) sign(C, text, top, 0.72, Math.min(4, w * 1.3), 0.95, { sign: o.sign || '#2a4a70' }, trim);
  bunting(C, [-w + 0.4, top - 1.0, 0.8], [w - 0.4, top - 1.0, 0.8], 0.6, 10);
}

// ---------- shrine gate ----------
function toro(K, x, z, glow = 0xc8a0ff, s = 1) {
  K.push(x, 0, z, 0, 0, 0, s);
  K.mat(0x9a94a4, 'stone');
  K.lathe(0, -0.3, 0, [[0.45, 0], [0.45, 0.5], [0.2, 0.7], [0.16, 1.5], [0.42, 1.65], [0.42, 1.78], [0, 1.78]], 6, { crease: 0.5 });
  for (let i = 0; i < 4; i++) { const a = i * HP + 0.785; K.box(Math.cos(a) * 0.28, 1.75, Math.sin(a) * 0.28, 0.1, 0.55, 0.1, { b: 0.01 }); }
  K.lathe(0, 2.0, 0, [[0.3, 0], [0.62, 0.05], [0.6, 0.14], [0.25, 0.4], [0.1, 0.5], [0.14, 0.6], [0, 0.78]], 6, { crease: 0.5 });
  K.mat(glow, 'plain', FX.glow); K.box(0, 1.75, 0, 0.36, 0.42, 0.36, { b: 0.02 });
  K.pop();
}
export { toro };
function shrine(C, w, text, o) {
  const { K } = C, col = o.wood || 0x8a4a6a, dark = 0x3a3044, top = 5.0;
  for (const s of [-1, 1]) {
    const x = s * w;
    K.mat(dark, 'stone'); K.cyl(x, -1.5, 0, 0.48, 0.42, 2.4, 12);
    K.mat(col, 'wood'); K.rod([x, 0.8, 0], [x - s * 0.15, top + 0.6, 0], 0.32, 0.27, 12);
    K.mat(PAL.brass, 'plain', FX.gloss); K.cyl(x - s * 0.02, 1.0, 0, 0.34, 0.34, 0.12, 12);
    toro(K, x + s * 1.6, 1.4, o.glow || 0xc8a0ff, 1.1);
    // paper lantern
    const lx = x - s * 1.1;
    K.mat(dark); K.rod([lx, top - 0.8, 0], [lx, top - 1.2, 0], 0.02, 0.02, 4);
    K.mat(o.glow || 0xd8b0ff, 'plain', FX.glow); K.ball(lx, top - 1.55, 0, 0.26, 0.36, 0.26, 10, 6);
    K.mat(dark); K.cyl(lx, top - 1.25, 0, 0.15, 0.15, 0.08, 8); K.cyl(lx, top - 1.95, 0, 0.15, 0.15, 0.08, 8);
  }
  K.mat(col, 'wood'); K.box(0, top - 0.7, 0, w * 2 + 1.6, 0.36, 0.3, { b: 0.05 });
  K.box(0, top, 0, 0.4, 1.2, 0.3);
  const L = w + 1.8, path = (dy) => Array.from({ length: 21 }, (_, i) => { const x = -L + (i * L) / 10; return [x, top + 0.7 + dy + 0.6 * (Math.abs(x) / L) ** 3, 0]; });
  K.sweep(path(0), chamferRect(0.5, 0.4, 0.06));
  K.mat(dark, 'wood'); K.sweep(path(0.32), chamferRect(0.8, 0.26, 0.08));
  // sacred rope with paper streamers
  const rope = sag([-w + 0.3, top - 1.0, 0.25], [w - 0.3, top - 1.0, 0.25], 0.5, 12);
  K.mat(0xd8c090, 'rope'); K.tube(rope, (t) => 0.08 + 0.08 * Math.sin(t * Math.PI), 6);
  K.mat(0xf8f4ff, 'cloth', FX.cloth);
  for (const i of [3, 5, 7, 9]) { const [x, y, z] = rope[i]; for (let q = 0; q < 3; q++) K.rbox(x + (q % 2 ? 0.06 : -0.06), y - 0.25 - q * 0.2, z, 0.14, 0.22, 0.02, 0, 0, q % 2 ? 0.3 : -0.3, { b: 0 }); }
  if (text) sign(C, text, top + 0.02, 0.3, Math.min(2.8, w * 0.9), 0.7, { sign: o.sign || '#3a2c58' }, dark);
}

// ---------- safari gate ----------
function safari(C, w, text, o) {
  const { K, W } = C, log = 0x8a6444, top = 4.6;
  for (const s of [-1, 1]) {
    const x = s * w;
    for (const [dx, dz, h] of [[0, 0, top + 0.8], [0.45, 0.2, top - 0.4], [0.2, -0.4, top + 0.2]]) {
      K.mat(K.vary(log, 0.1), 'wood'); K.lathe(x + s * dx, -1, dz, [[0.3, 0, 0.7], [0.26, h + 1], [0, h + 1.5]], 9);
    }
    K.mat(PAL.rope, 'rope'); for (const y of [1.2, 3.4, top - 0.2]) for (let i = 0; i < 3; i++) K.lathe(x + s * 0.15, y + i * 0.09, 0, [[0.5, 0, 0.7], [0.56, 0.045], [0.5, 0.09, 0.7]], 10);
    // palisade
    for (let i = 0; i < 7; i++) { const h = 2.6 - i * 0.18 + K.rnd(-0.15, 0.15), px = x + s * (0.9 + i * 0.36); K.mat(K.vary(log, 0.12), 'wood'); K.lathe(px, -1, K.rnd(-0.05, 0.05), [[0.18, 0, 0.7], [0.17, h + 1], [0, h + 1.35]], 7); }
    K.mat(mul(log, 0.8), 'wood'); K.rod([x + s * 0.8, 1.4, 0.2], [x + s * 3.2, 1.1, 0.2], 0.09, 0.09, 6);
    // torch
    K.mat(log, 'wood'); K.rod([x - s * 0.2, 2.4, 0.3], [x - s * 0.5, 3.2, 0.6], 0.06, 0.1, 6);
    K.mat(0xffa040, 'plain', FX.glow); K.lathe(x - s * 0.52, 3.2, 0.62, [[0.1, 0], [0.14, 0.12], [0, 0.5]], 7);
  }
  K.mat(log, 'wood'); K.rod([-w - 1, top, 0], [w + 1, top, 0], 0.28, 0.26, 10, { bottom: true });
  K.rod([-w - 0.6, top + 0.9, 0], [w + 0.6, top + 0.9, 0], 0.18, 0.18, 8, { bottom: true });
  for (let i = -3; i <= 3; i++) K.rod([i * (w / 3.5), top, 0], [i * (w / 3.5) + 0.3, top + 0.9, 0], 0.08, 0.08, 5);
  // thatched roof in overlapping courses
  for (let c = 0; c < 4; c++) {
    K.mat(K.vary(0xd8b060, 0.07), 'thatch');
    const t0 = c / 4, t1 = Math.min(1, t0 + 0.36), L = w + 1.6 - c * 0.5, D0 = 1.7;
    const at = (u, v) => {
      const a = u * Math.PI * 2, t = t0 + (t1 - t0) * v, k = 1 - t * 0.85, ca = Math.cos(a), sa = Math.sin(a);
      const bulge = 0.18 * (1 - v) + 0.06 * Math.sin(a * 40) * (1 - v);
      const ex = Math.sign(ca) * Math.abs(ca) ** 0.35, ez = Math.sign(sa) * Math.abs(sa) ** 0.5;
      return [ex * (L * (1 - v * 0.12) + bulge), top + 0.9 + t * 1.9 + bulge * 0.5, ez * (D0 * k + bulge), 0.75 + v * 0.3];
    };
    K.grid(64, 2, at, { two: true, su: L * 4, sv: 1 });
  }
  K.mat(0x9a7a40, 'thatch'); K.rod([-w + 0.4, top + 2.8, 0], [w - 0.4, top + 2.8, 0], 0.2, 0.2, 7, { bottom: true });
  if (text) sign(C, text, top - 0.85, 0.15, Math.min(3.6, w * 1.1), 0.85, { sign: o.sign || '#6a4a20' }, 0x5a3c28, 0.5);
  for (const s of [-1, 1]) { W.push(s * (w - 0.7), top - 0.3, 0.3); clothPanel(W, 0.5, 1.0, s < 0 ? 0xd87a30 : 0x6a8a3a, { amp: 0.2, shape: (v) => 1 - v * 0.5 }); W.pop(); }
}

// ---------- cave mouth ----------
function cave(C, w, text, o) {
  const { K } = C, col = o.stone || 0x9c9284, r = Math.min(w, 2.6), y = 2.2;
  // dark throat
  K.mat(0x14121a, 'plain'); K.extrude(archPts(r * 2, y + r), -2.6, -2.5, { b: 0 });
  K.mat(mul(col, 0.5), 'stone');
  K.grid(12, 4, (u, v) => { const a = u * Math.PI, px = Math.cos(a) * (r + 0.1), py = y + Math.sin(a) * (r + 0.1); return [px, u === 0 || u === 1 ? -0.5 : py, -v * 2.6, 1 - v * 0.85]; }, { two: true, su: 8, sv: 3 });
  for (const s of [-1, 1]) K.grid(1, 4, (u, v) => [s * (r + 0.1), -0.5 + u * (y + 0.5), -v * 2.6, 1 - v * 0.85], { two: true, su: 3, sv: 3 });
  // a core of rock behind the opening; crags from the nature set cover it
  const rock = (x, yy, z, s, sy = 1) => { K.mat(K.vary(col, 0.1), 'stone'); K.push(x, yy, z, K.rnd(0, 6), K.rnd(-0.25, 0.25), K.rnd(-0.25, 0.25)); K.ball(0, 0, 0, s * 1.15, s * sy, s, 7, 5, { wob: 0.25, ao: 0.4 }); K.pop(); };
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; rock(Math.cos(a) * (r + 0.8), y + Math.sin(a) * (r + 0.7), -0.9, 1.1, 0.85); }
  for (const s of [-1, 1]) { rock(s * (r + 0.9), 0.8, -0.8, 1.2, 1.3); rock(s * (r + 2.4), 1.2, -2.6, 2.2, 1.2); }
  rock(0, 2.5, -5.0, 3.4);
  // timber shoring
  K.mat(0x7a5a40, 'wood');
  for (const s of [-1, 1]) { K.box(s * (r - 0.25), 1.6, 0.2, 0.36, 3.8, 0.36, { b: 0.05, ao: 0.2 }); K.beam([s * (r - 0.25), 2.6, 0.2], [s * (r - 1.1), 3.4, 0.2], 0.2, 0.2); }
  K.box(0, 3.5, 0.2, r * 2 + 0.8, 0.42, 0.42, { b: 0.06 });
  for (const s of [-1, 1]) { K.mat(PAL.iron); K.rod([s * (r - 0.7), 3.3, 0.45], [s * (r - 0.7), 3.05, 0.45], 0.02, 0.02, 4); lamp(K, s * (r - 0.7), 2.8, 0.45, 1.2, o.glow); }
  if (text) sign(C, text, 4.25, 0.75, 3.0, 0.7, { sign: o.sign || '#4a3a2c' }, 0x5a3c28);
}

// ---------- sea marker ----------
function buoy(K, x, z, col, s = 1) {
  K.push(x, 0, z, 0, 0, 0, s);
  K.mat(col, 'plain', FX.gloss); K.lathe(0, -0.6, 0, [[0.5, 0], [0.9, 0.5], [0.9, 1.0], [0.6, 1.4]], 14);
  K.col(0xfff6ea); K.lathe(0, 0.8, 0, [[0.6, 0], [0.45, 0.6]], 14);
  K.col(col); K.lathe(0, 1.4, 0, [[0.45, 0], [0.3, 0.6], [0, 0.6]], 14);
  K.mat(0x4a505c, 'plain', FX.gloss);
  for (let i = 0; i < 4; i++) { const a = i * HP + 0.785; K.rod([Math.cos(a) * 0.3, 1.9, Math.sin(a) * 0.3], [Math.cos(a) * 0.15, 3.4, Math.sin(a) * 0.15], 0.04, 0.04, 5); }
  K.cyl(0, 3.35, 0, 0.28, 0.28, 0.08, 10); K.lathe(0, 3.85, 0, [[0.3, 0], [0, 0.3]], 10);
  K.mat(0xffe080, 'plain', FX.glow); K.cyl(0, 3.43, 0, 0.18, 0.18, 0.42, 10);
  K.pop();
}
function seaGate(C, w, text, o) {
  const { K, W } = C;
  for (const s of [-1, 1]) {
    const x = s * (w + 1.5), col = s < 0 ? 0xe8503a : 0x3aa860;
    buoy(K, x, 0, col, 1.3);
    K.mat(0x4a505c, 'plain', FX.gloss); K.rod([x, 5.2, 0], [x, 7, 0], 0.04, 0.03, 5);
    W.push(x, 6.6, 0, -0.64); flag(W, 1.4, 0.7, col, { pennant: true, amp: 0.4 }); W.pop();
    for (let i = 1; i <= 2; i++) buoy(K, x + s * i * 1.5, -i * 9, 0xf2b83a, 0.7);
  }
  if (text) {
    // a floating board beside the channel
    K.push(-(w + 1.5), 0, 1.3); sign(C, text, 2.9, 0, 2.6, 0.65, { sign: o.sign || '#245a8a' }, 0x4a505c); K.pop();
  }
}

// A pair of lamp posts and a hanging board for a portal at the end of a pier.
function landing(C, w, text, o) {
  const { K, W } = C, wood = o.wood || 0x8a6040;
  for (const s of [-1, 1]) {
    K.mat(wood, 'wood'); K.lathe(s * w, -6, 0, [[0.24, 0, 0.5], [0.22, 6, 0.8], [0.2, 10.4], [0, 10.6]], 10);
    K.mat(PAL.rope, 'rope'); for (let i = 0; i < 3; i++) K.lathe(s * w, 0.9 + i * 0.08, 0, [[0.22, 0, 0.7], [0.27, 0.04], [0.22, 0.08, 0.7]], 10);
    lamp(K, s * w, 4.9, 0, 1.6, o.glow);
    W.push(s * w, 3.9, 0.25); clothPanel(W, 0.5, 1.2, s < 0 ? 0x2f78b0 : 0xe8503a, { amp: 0.15, shape: (v) => 1 - v * 0.6 }); W.pop();
  }
  K.mat(wood, 'wood'); K.box(0, 4.1, 0, w * 2 + 0.8, 0.26, 0.26, { b: 0.05 });
  if (text) sign(C, text, 3.45, 0, Math.min(3, w * 1.3), 0.7, { sign: o.sign || '#245a8a' }, mul(wood, 0.7), 0.3);
}

const STYLES = { timber, stone: stoneGate, civic, shrine, safari, cave, buoy: seaGate, landing };

/**
 * Builds the default gateway of portal `g` (see terrain.js). Returns the half width used.
 */
export function buildGate(ctx, g, T, items) {
  const { A, site } = ctx, p = g.p;
  const style = STYLES[g.kind] ? g.kind : STYLES[T.gate] ? T.gate : 'timber';
  const w = clampW(p.w ?? (style === 'landing' ? g.half || 3 : Math.max(3.2, Math.min(4.2, (p.r || 2.2) + 1.2))));
  const text = gateText(p), o = { ...(T.gateLook || {}) };
  // a cave mouth sits where the ground ends
  const back = style === 'cave' ? clampB(g.back - 0.5) : 0;
  const x = g.x - g.fx * back, z = g.z - g.fz * back;
  const y = style === 'buoy' ? ctx.WATER_Y : back > 2 ? A.ground(g.x - g.fx * (back - 2), g.z - g.fz * (back - 2)) : A.ground(p.x, p.z);
  site.chunk(x, y, z, p.yaw, (C) => {
    C.K.shade = (X, Y) => 0.85 + 0.15 * Math.min(1, Math.max(0, (Y - y) / 1.5));
    STYLES[style](C, w, text, o);
    C.K.shade = null;
  }, 260);
  ctx.take(x, z, w + 3);
  if (style === 'cave') {
    ctx.take(x - g.fx * 4, z - g.fz * 4, 7);
    const c = Math.cos(p.yaw), sn = Math.sin(p.yaw), r = Math.min(w, 2.6);
    const put = (kind, lx, ly, lz, s, turn, variant) => items.push({ kind: (T.stone || '') + kind, x: x + lx * c + lz * sn, y: y + ly, z: z - lx * sn + lz * c, s, r: p.yaw + turn, variant });
    put('cliff', 0, -0.5, -6.5, 1.5, 0, 1); put('boulder', 0, 4.6, -2.6, 1.3, 0.3, 1);
    put('cliff', -(r + 4.2), -0.6, -2.6, 1.1, 0.35, 0);
    put('cliff', r + 4.2, -0.6, -2.6, 1.1, -0.35, 2);
    put('boulder', -(r + 1.6), -0.3, -0.6, 1.0, 0.4, 0);
    put('boulder', r + 1.6, -0.3, -0.6, 1.1, 2.0, 2);
    put('rock', -(r + 2.4), 0, 0.9, 1.1, 1, 1); put('rock', r + 2.2, 0, 1.0, 0.9, 2, 3);
  }
  return w;
}
const clampB = (b) => (b > 8 ? 2 : Math.max(1.5, b));
const clampW = (w) => Math.max(2.2, Math.min(7, w));
