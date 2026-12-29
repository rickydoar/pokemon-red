import { FX, curve, chamferRect } from '../../../town/kit.js';
import { PAL, lantern, gableRoof } from '../../../town/parts.js';
import { flag, clothPanel } from '../../../town/props.js';
import { ST, pier, slab, emblem, bowl, banner, ivy, shrub, wallRun } from './stone.js';

const SIGN = { bg: '#4a4f5c', fg: '#ffe9b8', edge: '#d9a548', shadow: 'rgba(15,15,25,0.7)' };

/** Find where a gate of half-span `half` can stand: the listed spot, or the nearest one along its axis whose piers are clear. */
function seat(W, g, half, m) {
  const c = Math.cos(g.ry), s = Math.sin(g.ry);
  for (let i = 0; i <= 40; i++) {
    const d = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 0.5, x = g.x + s * d, z = g.z + c * d;
    if (W.G.pathDist(x, z) > 0) continue;
    if ([-1, 1].every((k) => W.ok(x + c * k * half, z - s * k * half, m))) return { x, z };
  }
  return { x: g.x, z: g.z };
}

function bothLabels(C, text, back, y, z, w, h, o) {
  C.label(text, 0, y, z, w, h, o);
  C.K.push(0, 0, 0, Math.PI); C.label(back, 0, y, z, w, h, o); C.K.pop();
}

function cityGate(W, g) {
  const half = 4.9, { x, z } = seat(W, g, half, 1.0), { F, ctx } = W;
  W.site.chunk(x, F.height(x, z), z, g.ry, (C) => {
    const { K, W: Wc } = C, R = half - 0.85, spring = 4.6, rise = 2.3, top = 8.9, D = 0.8;
    for (const s of [-1, 1]) {
      const px = s * (half + 0.1);
      slab(K, px, 0.1, 0, 2.3, 1.4, 2.5, ST.base, 0.08);
      slab(K, px, 0.9, 0, 2.1, 0.25, 2.3);
      pier(K, px, 1.0, 0, 1.9, top - 1.0, 2.0, { row: 0.5, d: 0.12 });
      slab(K, px, spring, 0, 2.2, 0.3, 2.3);
      slab(K, px, top + 0.15, 0, 2.4, 0.35, 2.5, ST.trim, 0.07);
      slab(K, px, top + 0.5, 0, 1.9, 0.4, 2.0, ST.base);
      K.push(px, top + 0.7, 0); bowl(W, K, 0, 0, 0, 0.85); K.pop();
      for (const f of [0, Math.PI]) { K.push(px, 0, 0, f); Wc.push(px, 0, 0, f); banner(C, 0, 8.2, 1.2, 1.25, 3.0); K.pop(); Wc.pop(); }
      for (const f of [-1, 1]) {
        K.mat(PAL.iron, 'plain', FX.gloss); K.tube(curve([[px, 3.5, f * 1.0], [px, 3.8, f * 1.3], [px, 3.75, f * 1.6], [px, 3.6, f * 1.65]], 6), 0.04, 5);
        lantern(K, px, 3.25, f * 1.65, 1.6);
      }
      // stepped buttress
      pier(K, px + s * 1.4, -0.4, 0, 1.0, 3.4, 1.5, { row: 0.5 });
      K.mat(ST.trim, 'stone'); K.rbox(px + s * 1.4, 3.25, 0, 1.3, 0.3, 1.7, 0, 0, -s * 0.5, { b: 0.05 });
      K.mat(ST.base, 'stone'); K.extrude([[px + s * 0.9, 2.9], [px + s * 1.9, 2.9], [px + s * 0.9, 3.6]], -0.72, 0.72, { b: 0 });
      C.rect(px + s * 0.4, 0, 1.5, 1.15, 0, 9);
      ivy(K, px + s * 1.3, 0.2, 0.85, 3.0, 0.4, 9); ivy(K, px + s * 1.3, 0.2, -0.85, 2.6, 0.4, 8);
      shrub(K, px + s * 1.5, 0.45, 1.4, 0.75, { col: 0xd9822a }); shrub(K, px + s * 1.5, 0.45, -1.4, 0.75, { col: 0xc9542a });
    }
    // spandrel
    const arc = (a, r, q) => [Math.cos(a) * r, spring + Math.sin(a) * q];
    const out = [[-half, spring]];
    for (let i = 0; i <= 16; i++) out.push(arc(Math.PI - (i / 16) * Math.PI, R, rise));
    out.push([half, spring], [half, top - 0.3], [-half, top - 0.3]);
    K.mat(ST.base, 'masonry'); K.extrude(out, -D, D, { b: 0 });
    // voussoirs
    const n = 15;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI + 0.006, a1 = ((i + 1) / n) * Math.PI - 0.006, key = i === 7, e = key ? 0.95 : 0.7;
      K.mat(K.vary(key ? ST.gold : ST.trim, 0.05), 'stone');
      K.extrude([arc(a0, R - 0.05, rise - 0.05), arc(a1, R - 0.05, rise - 0.05), arc(a1, R + e, rise + e * 0.8), arc(a0, R + e, rise + e * 0.8)], -D - (key ? 0.2 : 0.12), D + (key ? 0.2 : 0.12), { b: 0.05 });
    }
    // entablature and sign
    slab(K, 0, top - 0.25, 0, half * 2, 0.3, D * 2 + 0.4);
    K.mat(ST.cols[1], 'masonry'); K.box(0, top + 0.6, 0, half * 2 - 1.5, 1.5, 1.3, { b: 0.04 });
    slab(K, 0, top + 1.45, 0, half * 2 - 1.2, 0.3, 1.7);
    slab(K, 0, top + 0.62, 0, 5.6, 1.35, 1.5, ST.trim);
    bothLabels(C, g.text, 'VIRIDIAN FOREST', top + 0.62, 0.765, 5.2, 1.1, SIGN);
    // crest
    K.mat(ST.base, 'stone'); K.extrude([[-2.2, top + 1.6], [2.2, top + 1.6], [1.2, top + 2.3], [0, top + 3.1], [-1.2, top + 2.3]], -0.5, 0.5, { b: 0.08 });
    for (const f of [0, Math.PI]) { K.push(0, 0, 0, f); emblem(K, 0, top + 2.25, 0.5, 0.55); K.pop(); }
    K.mat(ST.bronze, 'plain', FX.gloss); K.rod([0, top + 3, 0], [0, top + 5.2, 0], 0.06, 0.04, 6);
    Wc.push(0, top + 4.75, 0, -0.64 - g.ry); flag(Wc, 1.8, 0.8, ST.red, { pennant: true, amp: 0.4 }); Wc.pop();
    for (const s of [-1, 1]) for (const f of [0, Math.PI]) { K.push(0, 0, 0, f); emblem(K, s * 3.2, 7.75, D, 0.32, ST.trim); K.pop(); }
  }, 320);
  const c = Math.cos(g.ry), s = Math.sin(g.ry), at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
  ctx.take(x, z, 4);
  for (const k of [-1, 1]) ctx.take(...at(k * 5.5, 0), 2.6);
  return { x, z, at };
}

function routeGate(W, g) {
  const half = 4.5, { x, z } = seat(W, g, half, 0.8), { F, ctx } = W;
  W.site.chunk(x, F.height(x, z), z, g.ry, (C) => {
    const { K, W: Wc } = C, wood = 0x9a5c38, dark = 0x74452e;
    for (const s of [-1, 1]) {
      const px = s * half;
      slab(K, px, 0.0, 0, 1.6, 1.0, 1.6, ST.base, 0.08);
      pier(K, px, 0.5, 0, 1.3, 2.6, 1.3, { row: 0.44, d: 0.1 });
      slab(K, px, 3.2, 0, 1.6, 0.25, 1.6);
      K.mat(wood, 'wood');
      for (const f of [-0.3, 0.3]) K.box(px, 4.6, f, 0.42, 2.7, 0.36, { b: 0.06 });
      K.mat(dark, 'wood'); K.box(px, 4.2, 0, 0.5, 0.25, 1.1, { b: 0.04 });
      K.sweep(curve([[px, 4.6, 0], [px - s * 0.3, 5.2, 0], [px - s * 0.8, 5.65, 0], [px - s * 1.4, 5.85, 0]], 8), chamferRect(0.3, 0.28, 0.05), { up: [0, 0, 1] });
      for (const f of [-1, 1]) { K.mat(PAL.iron, 'plain', FX.gloss); K.tube(curve([[px, 4.3, f * 0.5], [px, 4.55, f * 0.8], [px, 4.4, f * 1.1]], 5), 0.035, 5); lantern(K, px, 4.05, f * 1.1, 1.5); }
      C.rect(px, 0, 0.8, 0.8, 0, 6);
      shrub(K, px + s * 1.1, 0.4, 0.9, 0.7, { col: 0xe0a82e }); shrub(K, px + s * 1.1, 0.4, -0.9, 0.7, { col: 0xd9822a });
      ivy(K, px, 0.2, 0.75, 2.6, 0.4, 8);
    }
    const lift = (u) => 5.95 + 0.3 * (u / 6) ** 4;
    K.mat(wood, 'wood'); K.sweep(Array.from({ length: 21 }, (_, i) => { const u = -6 + i * 0.6; return [u, lift(u), 0]; }), chamferRect(0.8, 0.5, 0.08));
    K.mat(dark, 'wood'); K.box(0, 6.75, 0, 10.4, 0.3, 1.0); for (let i = -4; i <= 4; i++) K.box(i * 1.15, 6.45, 0, 0.24, 0.6, 0.6);
    gableRoof(K, { hl: 5.2, hd: 0.6, y: 6.95, rise: 1.3, over: 0.7, gover: 0.7, thick: 0.2, flare: 0.45, sagY: 0.3, col: 0xc8642e, alt: 0xdc8a36, trim: 0x6e4430, under: 0xa8704a, barge: 0xf0dcb8, arch: 0.07, tw: 0.5, step: 0.36, ridge: 0x8a4028 });
    K.mat(dark, 'wood'); K.push(0, 0, 0, Math.PI / 2); K.extrude([[-0.7, 6.85], [0.7, 6.85], [0, 8.0]], -5.2, 5.2, { b: 0 }); K.pop();
    const sy = 5.0;
    K.mat(dark, 'wood'); K.box(0, sy, 0, 4.1, 1.25, 0.22, { b: 0.06 });
    K.mat(PAL.iron, 'plain', FX.gloss); for (const s of [-1, 1]) K.rod([s * 1.4, sy + 0.5, 0], [s * 1.4, 5.9, 0], 0.04, 0.04, 5);
    bothLabels(C, g.text, 'PEWTER CITY', sy, 0.12, 3.8, 0.98, { bg: '#8a3e22', fg: '#fff0cc', edge: '#f0c060' });
    for (const s of [-1, 1]) {
      for (let i = 0; i < 2; i++) { Wc.push(s * (2.45 + i * 0.6), 5.72, 0.42); clothPanel(Wc, 0.45, 0.8, i ? 0xf2b83a : 0xd8502e, { nu: 1, nv: 3, shape: (v) => 1 - v * 0.9, amp: 0.2 }); Wc.pop(); }
      K.mat(PAL.brass, 'plain', FX.gloss); K.lathe(s * 5.6, 8.5, 0, [[0.12, 0], [0.18, 0.2], [0.05, 0.4], [0, 0.8]], 8);
    }
  }, 260);
  const c = Math.cos(g.ry), s = Math.sin(g.ry), at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
  ctx.take(x, z, 4);
  for (const k of [-1, 1]) ctx.take(...at(k * 5, 0), 2);
  return { x, z, at };
}

export function buildGates(W) {
  const out = {};
  for (const g of W.G.GATES) {
    if (g.text === 'PEWTER CITY') out.city = cityGate(W, g);
    if (g.text === 'ROUTE 3') out.route = routeGate(W, g);
  }
  W.site.chunk(0, 0, 0, 0, (C) => {
    if (out.city) for (const k of [-1, 1]) wallRun(W, C, [out.city.at(k * 8.4, 0), out.city.at(k * 11, -0.5), out.city.at(k * 13.5, -2)], { lamp: true });
    if (out.route) for (const k of [-1, 1]) wallRun(W, C, [out.route.at(k * 7.4, 0), out.route.at(k * 11, 0.3), out.route.at(k * 14, 1.5)], { lamp: true, h: 0.7 });
  }, 180);
  return out;
}
